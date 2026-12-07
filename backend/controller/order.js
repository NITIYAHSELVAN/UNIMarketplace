const express = require("express");
const router = express.Router();
const cloudinary = require("cloudinary");
const ErrorHandler = require("../utils/ErrorHandler");
const catchAsyncErrors = require("../middleware/catchAsyncErrors");
const { isAuthenticated, isSeller } = require("../middleware/auth");
const Order = require("../model/order");
const Shop = require("../model/shop");
const Product = require("../model/product");
const Event = require("../model/event");
const CoupounCode = require("../model/coupounCode");

const PROCESSING_FEE_RATE = 0.1; // matches the "Processing Fee" shown at checkout
const round2 = (n) => Math.round(n * 100) / 100;

const orderShopId = (order) =>
  String(order.shopId || (order.cart[0] && order.cart[0].shopId) || "");

const isOrderOwner = (order, user) =>
  user && String(order.user && order.user._id) === String(user._id);

const isOrderSeller = (order, seller) =>
  seller && orderShopId(order) === String(seller._id);

// cart items can be regular products or event (flash sale) products
const findCartItem = async (id) =>
  (await Product.findById(id)) || (await Event.findById(id));

// adjust stock / sold count for every item in an order
const adjustStock = async (order, direction) => {
  for (const item of order.cart) {
    const product = await findCartItem(item._id);
    if (!product) continue;
    product.stock -= direction * item.qty;
    product.sold_out = (product.sold_out || 0) + direction * item.qty;
    await product.save({ validateBeforeSave: false });
  }
};

// receipts can be an image or a PDF
const uploadProof = (dataUrl) => {
  if (typeof dataUrl !== "string" || !/^data:(image\/[\w.+-]+|application\/pdf);base64,/.test(dataUrl)) {
    throw new ErrorHandler("Please upload the receipt as an image or PDF", 400);
  }
  return cloudinary.v2.uploader.upload(dataUrl, {
    folder: "payment-proofs",
    resource_type: "auto",
  });
};

// create orders (one per shop) -- prices are taken from the database,
// not from the browser, so the amount each seller sees is trustworthy
router.post(
  "/create-order",
  isAuthenticated,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { cart, shippingAddress, couponCode } = req.body;

      if (!Array.isArray(cart) || cart.length === 0) {
        return next(new ErrorHandler("Your cart is empty", 400));
      }
      if (!shippingAddress) {
        return next(new ErrorHandler("Please choose your delivery address", 400));
      }

      // build trusted line items, grouped by shop
      const shopItemsMap = new Map();
      for (const cartItem of cart) {
        const product = await findCartItem(cartItem._id);
        const qty = Math.max(1, parseInt(cartItem.qty, 10) || 1);
        if (!product) {
          return next(new ErrorHandler(`"${cartItem.name}" is no longer available`, 400));
        }
        if (product.stock < qty) {
          return next(new ErrorHandler(`Only ${product.stock} left of "${product.name}"`, 400));
        }
        const item = { ...product.toObject(), qty };
        const shopId = String(product.shopId);
        if (!shopItemsMap.has(shopId)) shopItemsMap.set(shopId, []);
        shopItemsMap.get(shopId).push(item);
      }

      // every seller must have a payment QR set up
      const shops = await Shop.find({ _id: { $in: [...shopItemsMap.keys()] } });
      for (const shopId of shopItemsMap.keys()) {
        const shop = shops.find((s) => String(s._id) === shopId);
        if (!shop || !shop.paymentQr || !shop.paymentQr.url) {
          const name = shop ? shop.name : "A seller";
          return next(
            new ErrorHandler(`${name} has not set up QR payment yet, so their items can't be ordered`, 400)
          );
        }
      }

      const coupon = couponCode
        ? await CoupounCode.findOne({ name: couponCode })
        : null;

      const orders = [];
      for (const [shopId, items] of shopItemsMap) {
        const subTotalPrice = round2(
          items.reduce((acc, i) => acc + i.qty * i.discountPrice, 0)
        );
        const shippingPrice = round2(subTotalPrice * PROCESSING_FEE_RATE);
        const discountPrice =
          coupon && String(coupon.shopId) === shopId
            ? round2((subTotalPrice * coupon.value) / 100)
            : 0;

        const order = await Order.create({
          cart: items,
          shopId,
          shippingAddress,
          user: req.user,
          subTotalPrice,
          shippingPrice,
          discountPrice,
          couponCode: discountPrice ? coupon.name : undefined,
          totalPrice: round2(subTotalPrice + shippingPrice - discountPrice),
          paymentInfo: { type: "QR", status: "Awaiting Payment" },
        });
        orders.push(order);
      }

      res.status(201).json({
        success: true,
        orders,
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, error.statusCode || 500));
    }
  })
);

// buyer uploads (or re-uploads) the payment receipt
router.put(
  "/upload-payment-proof/:id",
  isAuthenticated,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const order = await Order.findById(req.params.id);
      if (!order) {
        return next(new ErrorHandler("Order not found with this id", 404));
      }
      if (!isOrderOwner(order, req.user)) {
        return next(new ErrorHandler("This is not your order", 403));
      }
      const current = order.paymentInfo && order.paymentInfo.status;
      if (!["Awaiting Payment", "Rejected", "Pending Verification"].includes(current)) {
        return next(new ErrorHandler("Payment for this order is already confirmed", 400));
      }

      const uploaded = await uploadProof(req.body.proof);
      const old = order.paymentInfo.proof && order.paymentInfo.proof.public_id;

      order.paymentInfo.proof = {
        public_id: uploaded.public_id,
        url: uploaded.secure_url,
      };
      order.paymentInfo.status = "Pending Verification";
      order.paymentInfo.proofUploadedAt = new Date();
      order.paymentInfo.rejectReason = undefined;
      order.markModified("paymentInfo");
      await order.save();

      if (old) {
        cloudinary.v2.uploader.destroy(old).catch(() => {});
      }

      res.status(200).json({
        success: true,
        order,
        message: "Receipt uploaded. The seller will verify your payment.",
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, error.statusCode || 500));
    }
  })
);

// seller confirms or rejects the payment
router.put(
  "/verify-payment/:id",
  isSeller,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { approve, reason } = req.body;
      const order = await Order.findById(req.params.id);
      if (!order) {
        return next(new ErrorHandler("Order not found with this id", 404));
      }
      if (!isOrderSeller(order, req.seller)) {
        return next(new ErrorHandler("This order belongs to another shop", 403));
      }
      if (order.paymentInfo.status !== "Pending Verification") {
        return next(new ErrorHandler("There is no receipt waiting for verification", 400));
      }

      if (approve) {
        order.paymentInfo.status = "Succeeded";
        order.paymentInfo.verifiedAt = new Date();
        order.paymentInfo.rejectReason = undefined;
        order.paidAt = new Date();
        await adjustStock(order, +1);
      } else {
        order.paymentInfo.status = "Rejected";
        order.paymentInfo.rejectReason =
          (reason && String(reason).slice(0, 300)) || "Payment not received";
      }
      order.markModified("paymentInfo");
      await order.save();

      res.status(200).json({
        success: true,
        order,
        message: approve ? "Payment confirmed" : "Payment rejected",
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, error.statusCode || 500));
    }
  })
);

// get all orders of the logged-in user
router.get(
  "/get-all-orders/:userId",
  isAuthenticated,
  catchAsyncErrors(async (req, res, next) => {
    try {
      if (String(req.user._id) !== req.params.userId) {
        return next(new ErrorHandler("You can only view your own orders", 403));
      }
      const orders = await Order.find({ "user._id": req.user._id }).sort({
        createdAt: -1,
      });

      res.status(200).json({
        success: true,
        orders,
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// get all orders of the logged-in seller
router.get(
  "/get-seller-all-orders/:shopId",
  isSeller,
  catchAsyncErrors(async (req, res, next) => {
    try {
      if (String(req.seller._id) !== req.params.shopId) {
        return next(new ErrorHandler("You can only view your own shop's orders", 403));
      }
      const orders = await Order.find({
        "cart.shopId": req.params.shopId,
      }).sort({
        createdAt: -1,
      });

      res.status(200).json({
        success: true,
        orders,
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// update order status for seller
router.put(
  "/update-order-status/:id",
  isSeller,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const order = await Order.findById(req.params.id);

      if (!order) {
        return next(new ErrorHandler("Order not found with this id", 400));
      }
      if (!isOrderSeller(order, req.seller)) {
        return next(new ErrorHandler("This order belongs to another shop", 403));
      }
      if (
        order.paymentInfo &&
        order.paymentInfo.type === "QR" &&
        order.paymentInfo.status !== "Succeeded"
      ) {
        return next(
          new ErrorHandler("Confirm the buyer's payment before updating the order", 400)
        );
      }

      order.status = req.body.status;

      if (req.body.status === "Delivered") {
        order.deliveredAt = Date.now();
        order.paymentInfo.status = "Succeeded";
        order.markModified("paymentInfo");
        // QR payments go straight to the seller; only legacy online
        // payments were collected by the platform and owed to the seller
        if (order.paymentInfo.type !== "QR") {
          const serviceCharge = order.totalPrice * 0.1;
          req.seller.availableBalance =
            (req.seller.availableBalance || 0) + order.totalPrice - serviceCharge;
          await req.seller.save();
        }
      }

      await order.save({ validateBeforeSave: false });

      res.status(200).json({
        success: true,
        order,
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// give a refund ----- user
router.put(
  "/order-refund/:id",
  isAuthenticated,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const order = await Order.findById(req.params.id);

      if (!order) {
        return next(new ErrorHandler("Order not found with this id", 400));
      }
      if (!isOrderOwner(order, req.user)) {
        return next(new ErrorHandler("This is not your order", 403));
      }

      order.status = "Processing refund";

      await order.save({ validateBeforeSave: false });

      res.status(200).json({
        success: true,
        order,
        message: "Order Refund Request successfully!",
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// accept the refund ---- seller
router.put(
  "/order-refund-success/:id",
  isSeller,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const order = await Order.findById(req.params.id);

      if (!order) {
        return next(new ErrorHandler("Order not found with this id", 400));
      }
      if (!isOrderSeller(order, req.seller)) {
        return next(new ErrorHandler("This order belongs to another shop", 403));
      }

      const wasRefunded = order.status === "Refund Success";
      order.status = req.body.status;

      await order.save({ validateBeforeSave: false });

      // stock is only taken when a QR payment is confirmed, so only give it back then
      if (req.body.status === "Refund Success" && !wasRefunded && order.paymentInfo.type === "QR" && order.paidAt) {
        await adjustStock(order, -1);
      }

      res.status(200).json({
        success: true,
        message: "Order Refund successfull!",
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

module.exports = router;
