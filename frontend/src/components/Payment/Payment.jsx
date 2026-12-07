import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import styles from "../../styles/styles";
import { server } from "../../server";
import {
  readFileAsDataURL,
  RECEIPT_TYPES,
  MAX_UPLOAD_MB,
} from "./paymentUtils";

const PROCESSING_FEE_RATE = 0.1; // same as checkout and the server
const round2 = (n) => Math.round(n * 100) / 100;

// QR payment: the buyer pays each seller by scanning their QR code, then
// uploads the receipt. Each seller confirms the payment on their side.
const Payment = () => {
  const navigate = useNavigate();
  const [orderData, setOrderData] = useState(null);
  const [shops, setShops] = useState({}); // shopId -> shop info
  const [receipts, setReceipts] = useState({}); // shopId -> data URL
  const [receiptNames, setReceiptNames] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      setOrderData(JSON.parse(localStorage.getItem("latestOrder")));
    } catch {
      setOrderData(null);
    }
  }, []);

  // group the cart by seller and work out what to pay each one
  const groups = useMemo(() => {
    const cart = Array.isArray(orderData?.cart) ? orderData.cart : [];
    const coupon = orderData?.coupon;
    const map = new Map();
    for (const item of cart) {
      if (!map.has(item.shopId)) map.set(item.shopId, []);
      map.get(item.shopId).push(item);
    }
    return [...map.entries()].map(([shopId, items]) => {
      const subTotal = round2(
        items.reduce((acc, i) => acc + i.qty * i.discountPrice, 0)
      );
      const fee = round2(subTotal * PROCESSING_FEE_RATE);
      const discount =
        coupon && coupon.shopId === shopId
          ? round2((subTotal * coupon.value) / 100)
          : 0;
      return {
        shopId,
        items,
        subTotal,
        fee,
        discount,
        total: round2(subTotal + fee - discount),
      };
    });
  }, [orderData]);

  useEffect(() => {
    groups.forEach(({ shopId }) => {
      axios
        .get(`${server}/shop/get-shop-info/${shopId}`)
        .then(({ data }) =>
          setShops((prev) => ({ ...prev, [shopId]: data.shop }))
        )
        .catch(() =>
          setShops((prev) => ({ ...prev, [shopId]: { missing: true } }))
        );
    });
  }, [groups]);

  const grandTotal = round2(groups.reduce((acc, g) => acc + g.total, 0));
  const shopsMissingQr = groups.filter(
    (g) => shops[g.shopId] && !shops[g.shopId]?.paymentQr?.url
  );
  const allLoaded = groups.every((g) => shops[g.shopId]);
  const allReceipts = groups.every((g) => receipts[g.shopId]);

  const handleReceipt = async (shopId, file) => {
    try {
      const dataUrl = await readFileAsDataURL(file, RECEIPT_TYPES);
      setReceipts((prev) => ({ ...prev, [shopId]: dataUrl }));
      setReceiptNames((prev) => ({ ...prev, [shopId]: file.name }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const placeOrder = async (withReceipts) => {
    if (!groups.length) return;
    if (withReceipts && !allReceipts) {
      toast.error("Please upload a receipt for every seller");
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await axios.post(
        `${server}/order/create-order`,
        {
          cart: orderData.cart,
          shippingAddress: orderData.shippingAddress,
          couponCode: orderData.coupon?.name,
        },
        { withCredentials: true }
      );

      let failedUploads = 0;
      if (withReceipts) {
        for (const order of data.orders) {
          const proof = receipts[order.shopId];
          if (!proof) continue;
          try {
            await axios.put(
              `${server}/order/upload-payment-proof/${order._id}`,
              { proof },
              { withCredentials: true }
            );
          } catch {
            failedUploads += 1;
          }
        }
      }

      localStorage.setItem("cartItems", JSON.stringify([]));
      localStorage.setItem("latestOrder", JSON.stringify([]));
      if (!withReceipts) {
        toast.info("Order placed. Upload your receipt from My Orders after paying.");
      } else if (failedUploads) {
        toast.warn("Order placed, but a receipt failed to upload. Please upload it again from My Orders.");
      } else {
        toast.success("Order placed! The seller will verify your payment.");
      }
      navigate("/order/success");
      window.location.reload();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not place the order");
      setSubmitting(false);
    }
  };

  if (!groups.length) {
    return (
      <div className="w-full flex flex-col items-center py-16">
        <p className="text-[18px]">Your cart is empty.</p>
        <div
          className={`${styles.button} text-white mt-4`}
          onClick={() => navigate("/products")}
        >
          Browse products
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center py-8">
      <div className="w-[90%] 1000px:w-[70%] block 800px:flex gap-6">
        <div className="w-full 800px:w-[65%]">
          <div className="w-full bg-white rounded-md p-5 mb-4">
            <h2 className="text-[20px] font-[600]">Pay by QR</h2>
            <p className="text-[#00000099] pt-1">
              {groups.length > 1
                ? `Your cart has items from ${groups.length} sellers. Pay each seller separately using their QR code, then upload each receipt.`
                : "Scan the seller's QR code with your banking or e-wallet app, pay the exact amount, then upload a screenshot of the receipt."}
            </p>
          </div>

          {groups.map((g) => {
            const shop = shops[g.shopId];
            const qr = shop?.paymentQr?.url;
            return (
              <div key={g.shopId} className="w-full bg-white rounded-md p-5 mb-4">
                <div className="flex justify-between items-center border-b pb-3">
                  <h3 className="text-[18px] font-[600]">
                    {shop?.name || g.items[0]?.shop?.name || "Seller"}
                  </h3>
                  <span className="text-[18px] font-[700] text-[#e94560]">
                    RM{g.total.toFixed(2)}
                  </span>
                </div>

                <ul className="py-3 text-[15px] text-[#000000b3]">
                  {g.items.map((i) => (
                    <li key={i._id} className="flex justify-between">
                      <span>
                        {i.name} × {i.qty}
                      </span>
                      <span>RM{(i.qty * i.discountPrice).toFixed(2)}</span>
                    </li>
                  ))}
                  <li className="flex justify-between pt-1 text-[#00000080]">
                    <span>Processing fee</span>
                    <span>RM{g.fee.toFixed(2)}</span>
                  </li>
                  {g.discount > 0 && (
                    <li className="flex justify-between text-[#03543f]">
                      <span>Coupon</span>
                      <span>-RM{g.discount.toFixed(2)}</span>
                    </li>
                  )}
                </ul>

                {!shop ? (
                  <p className="text-[#00000080]">Loading payment details...</p>
                ) : !qr ? (
                  <div className="p-3 rounded-md bg-[#fde8e8] text-[#c81e1e]">
                    This seller hasn't set up QR payment yet, so these items
                    can't be ordered right now. Remove them from your cart or
                    message the seller.
                  </div>
                ) : (
                  <div className="800px:flex gap-6 items-start">
                    <div className="flex flex-col items-center">
                      <a href={qr} target="_blank" rel="noreferrer" title="Open full size">
                        <img
                          src={qr}
                          alt={`${shop.name} payment QR`}
                          className="w-[220px] h-[220px] object-contain border rounded-md"
                        />
                      </a>
                      <span className="text-[12px] text-[#00000066] pt-1">
                        Tap to enlarge
                      </span>
                    </div>
                    <div className="flex-1 pt-4 800px:pt-0">
                      <p>
                        Pay exactly <strong>RM{g.total.toFixed(2)}</strong>
                      </p>
                      {shop.paymentNote && (
                        <p className="pt-2 text-[#000000b3] whitespace-pre-line">
                          {shop.paymentNote}
                        </p>
                      )}
                      <label className="block pt-4 font-[500]">
                        Upload receipt{" "}
                        <span className="text-[#00000066] font-[400] text-[13px]">
                          (image or PDF, max {MAX_UPLOAD_MB} MB)
                        </span>
                      </label>
                      <label className="mt-2 inline-block cursor-pointer px-4 py-2 border rounded-md hover:bg-[#f6f6f6]">
                        {receipts[g.shopId] ? "Change file" : "Choose file"}
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          className="sr-only"
                          onChange={(e) => {
                            handleReceipt(g.shopId, e.target.files[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {receipts[g.shopId] && (
                        <div className="pt-2 text-[14px] text-[#03543f]">
                          ✓ {receiptNames[g.shopId]}
                          {receipts[g.shopId].startsWith("data:image/") && (
                            <img
                              src={receipts[g.shopId]}
                              alt="Receipt preview"
                              className="mt-2 max-h-[140px] border rounded-md"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="w-full 800px:w-[35%] mt-8 800px:mt-0">
          <div className="w-full bg-white rounded-md p-5 sticky top-4">
            <div className="flex justify-between">
              <h3 className="text-[16px] text-[#000000a4]">Sellers:</h3>
              <h5 className="text-[16px] font-[600]">{groups.length}</h5>
            </div>
            <div className="flex justify-between pt-2 border-b pb-3">
              <h3 className="text-[16px] text-[#000000a4]">Total to pay:</h3>
              <h5 className="text-[18px] font-[700]">RM{grandTotal.toFixed(2)}</h5>
            </div>

            <button
              disabled={submitting || !allLoaded || shopsMissingQr.length > 0 || !allReceipts}
              onClick={() => placeOrder(true)}
              className={`${styles.button} !w-full !rounded-[5px] mt-5 text-white disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {submitting ? "Placing order..." : "I've paid — place order"}
            </button>
            <button
              disabled={submitting || !allLoaded || shopsMissingQr.length > 0}
              onClick={() => placeOrder(false)}
              className="w-full mt-2 text-[14px] text-[#00000099] underline disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Place order now, upload receipt later
            </button>
            <p className="pt-4 text-[13px] text-[#00000080]">
              Your order is confirmed once the seller verifies your payment.
              You can follow it in Profile → Orders.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Payment;
