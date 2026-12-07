const mongoose = require("mongoose");

// Payment flow (QR, paid directly to the seller):
//   "Awaiting Payment"      order placed, buyer has not uploaded a receipt yet
//   "Pending Verification"  buyer uploaded a receipt, seller must check it
//   "Rejected"              seller rejected the receipt; buyer can upload again
//   "Succeeded"             seller confirmed the money arrived
const PAYMENT_STATUSES = [
  "Awaiting Payment",
  "Pending Verification",
  "Rejected",
  "Succeeded",
];

const orderSchema = new mongoose.Schema({
  cart: {
    type: Array,
    required: true,
  },
  shopId: {
    type: String,
    index: true,
  },
  shippingAddress: {
    type: Object,
    required: true,
  },
  user: {
    type: Object,
    required: true,
  },
  subTotalPrice: {
    type: Number,
  },
  shippingPrice: {
    type: Number,
  },
  discountPrice: {
    type: Number,
    default: 0,
  },
  couponCode: {
    type: String,
  },
  totalPrice: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    default: "Processing",
  },
  paymentInfo: {
    type: {
      type: String,
      default: "QR",
    },
    status: {
      type: String,
      default: "Awaiting Payment",
    },
    proof: {
      public_id: String,
      url: String,
    },
    proofUploadedAt: Date,
    verifiedAt: Date,
    rejectReason: String,
  },
  paidAt: {
    type: Date,
  },
  deliveredAt: {
    type: Date,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

orderSchema.statics.PAYMENT_STATUSES = PAYMENT_STATUSES;

module.exports = mongoose.model("Order", orderSchema);
