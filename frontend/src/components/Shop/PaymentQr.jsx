import React, { useEffect, useState } from "react";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { AiOutlineQrcode } from "react-icons/ai";
import styles from "../../styles/styles";
import { server } from "../../server";
import { loadSeller } from "../../redux/actions/user";
import { readFileAsDataURL, MAX_UPLOAD_MB } from "../Payment/paymentUtils";

// Seller page: upload the QR code buyers scan to pay this shop.
const PaymentQr = () => {
  const { seller } = useSelector((state) => state.seller);
  const dispatch = useDispatch();
  const [preview, setPreview] = useState(null); // new image (data URL)
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNote(seller?.paymentNote || "");
  }, [seller?.paymentNote]);

  const currentQr = seller?.paymentQr?.url;

  const handleFile = async (e) => {
    try {
      setPreview(await readFileAsDataURL(e.target.files[0]));
    } catch (err) {
      toast.error(err.message);
    }
    e.target.value = "";
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!preview && !currentQr) {
      toast.error("Please choose your QR code image first");
      return;
    }
    setSaving(true);
    try {
      const { data } = await axios.put(
        `${server}/shop/update-payment-qr`,
        { qrImage: preview || undefined, paymentNote: note },
        { withCredentials: true }
      );
      toast.success(data.message || "Payment QR saved");
      setPreview(null);
      dispatch(loadSeller());
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save the QR code");
    } finally {
      setSaving(false);
    }
  };

  const shown = preview || currentQr;

  return (
    <div className="w-full flex justify-center pt-8 px-4">
      <form
        onSubmit={handleSave}
        className="w-full max-w-[640px] bg-white shadow rounded-md p-6"
      >
        <div className="flex items-center mb-2">
          <AiOutlineQrcode size={30} color="crimson" />
          <h1 className="pl-2 text-[24px] font-[600]">Payment QR</h1>
        </div>
        <p className="text-[#00000099] mb-6">
          Buyers scan this QR code to pay you directly (DuitNow, Touch 'n Go,
          bank QR, etc.), then upload their receipt. You confirm the payment
          from the order page before shipping.
        </p>

        {!currentQr && !preview && (
          <div className="mb-5 p-3 rounded-md bg-[#fff4e5] text-[#b26a00]">
            You have no payment QR yet. Buyers can't order from your shop until
            you add one.
          </div>
        )}

        <div className="w-full flex flex-col items-center">
          {shown ? (
            <img
              src={shown}
              alt="Payment QR"
              className="w-[260px] h-[260px] object-contain border rounded-md"
            />
          ) : (
            <div className="w-[260px] h-[260px] border-2 border-dashed rounded-md flex items-center justify-center text-[#00000066]">
              No QR uploaded
            </div>
          )}
          {preview && (
            <span className="mt-2 text-[14px] text-[#1a56db]">
              New QR selected — click Save to use it
            </span>
          )}
          <label className="mt-4 cursor-pointer px-4 py-2 border rounded-md hover:bg-[#f6f6f6]">
            {currentQr ? "Replace QR image" : "Choose QR image"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={handleFile}
            />
          </label>
          <span className="mt-1 text-[12px] text-[#00000066]">
            PNG or JPG, up to {MAX_UPLOAD_MB} MB
          </span>
        </div>

        <div className="mt-6">
          <label className="block pb-2 font-[500]">
            Payment note{" "}
            <span className="text-[#00000066] font-[400]">(optional)</span>
          </label>
          <textarea
            rows={3}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. DuitNow to Ali bin Abu (Maybank). Please put your order ID in the reference."
            className={`${styles.input} !h-auto p-2`}
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className={`${styles.button} !w-full mt-6 text-white disabled:opacity-60`}
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </form>
    </div>
  );
};

export default PaymentQr;
