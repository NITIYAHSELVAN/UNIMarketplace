import React from "react";

export const MAX_UPLOAD_MB = 8;

// Read a chosen file as a base64 data URL (what the API expects).
export const readFileAsDataURL = (file, accept = /^image\//) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error("No file selected"));
    if (!accept.test(file.type)) {
      return reject(new Error("Unsupported file type"));
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      return reject(new Error(`File is larger than ${MAX_UPLOAD_MB} MB`));
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });

export const RECEIPT_TYPES = /^(image\/|application\/pdf$)/;

const STATUS_STYLES = {
  "Awaiting Payment": "bg-[#fff4e5] text-[#b26a00]",
  "Pending Verification": "bg-[#e8f0fe] text-[#1a56db]",
  Rejected: "bg-[#fde8e8] text-[#c81e1e]",
  Succeeded: "bg-[#def7ec] text-[#03543f]",
};

const STATUS_TEXT = {
  "Awaiting Payment": "Awaiting payment",
  "Pending Verification": "Waiting for seller to verify",
  Rejected: "Payment rejected",
  Succeeded: "Paid",
};

// Older orders (before QR payments) may have other or missing statuses.
export const paymentStatusText = (status, { seller = false } = {}) => {
  if (seller && status === "Pending Verification") return "Receipt to check";
  return STATUS_TEXT[status] || (status ? status : "Not paid");
};

export const PaymentBadge = ({ status }) => (
  <span
    className={`inline-block px-3 py-1 rounded-full text-[14px] font-[500] ${
      STATUS_STYLES[status] || "bg-[#f3f4f6] text-[#374151]"
    }`}
  >
    {paymentStatusText(status)}
  </span>
);

export const isPdf = (url = "") => /\.pdf($|\?)/i.test(url);

// Show an uploaded receipt: inline image, or a link for PDFs.
export const ReceiptPreview = ({ url, className = "" }) => {
  if (!url) return null;
  return isPdf(url) ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="text-[#1a56db] underline"
    >
      Open receipt (PDF)
    </a>
  ) : (
    <a href={url} target="_blank" rel="noreferrer" title="Open full size">
      <img
        src={url}
        alt="Payment receipt"
        className={`max-h-[320px] border rounded-md object-contain ${className}`}
      />
    </a>
  );
};
