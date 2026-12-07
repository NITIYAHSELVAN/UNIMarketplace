import React, { useEffect, useState } from "react";
import { BsFillBagFill } from "react-icons/bs";
import { Link, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import styles from "../styles/styles";
import { getAllOrdersOfUser } from "../redux/actions/order";
import { server } from "../server";
import { RxCross1 } from "react-icons/rx";
import { AiFillStar, AiOutlineStar } from "react-icons/ai";
import axios from "axios";
import { toast } from "react-toastify";
import {
  PaymentBadge,
  ReceiptPreview,
  readFileAsDataURL,
  RECEIPT_TYPES,
  MAX_UPLOAD_MB,
} from "./Payment/paymentUtils";

const UserOrderDetails = () => {
  const { orders } = useSelector((state) => state.order);
  const { user } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [rating, setRating] = useState(1);
  const [shop, setShop] = useState(null);
  const [uploading, setUploading] = useState(false);

  const { id } = useParams();

  useEffect(() => {
    dispatch(getAllOrdersOfUser(user._id));
  }, [dispatch,user._id]);

  const data = orders && orders.find((item) => item._id === id);
  const payment = data?.paymentInfo || {};
  const canUploadReceipt =
    payment.type === "QR" &&
    ["Awaiting Payment", "Rejected", "Pending Verification"].includes(payment.status);
  const orderShopId = data?.shopId || data?.cart?.[0]?.shopId;

  useEffect(() => {
    if (!orderShopId || !canUploadReceipt) return;
    axios
      .get(`${server}/shop/get-shop-info/${orderShopId}`)
      .then((res) => setShop(res.data.shop))
      .catch(() => setShop(null));
  }, [orderShopId, canUploadReceipt]);

  const uploadReceipt = async (file) => {
    setUploading(true);
    try {
      const proof = await readFileAsDataURL(file, RECEIPT_TYPES);
      const res = await axios.put(
        `${server}/order/upload-payment-proof/${id}`,
        { proof },
        { withCredentials: true }
      );
      toast.success(res.data.message);
      dispatch(getAllOrdersOfUser(user._id));
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setUploading(false);
    }
  };

  const reviewHandler = async (e) => {
    await axios
      .put(
        `${server}/product/create-new-review`,
        {
          user,
          rating,
          comment,
          productId: selectedItem?._id,
          orderId: id,
        },
        { withCredentials: true }
      )
      .then((res) => {
        toast.success(res.data.message);
        dispatch(getAllOrdersOfUser(user._id));
        setComment("");
        setRating(null);
        setOpen(false);
      })
      .catch((error) => {
        toast.error(error);
      });
  };
  
  const refundHandler = async () => {
    await axios.put(`${server}/order/order-refund/${id}`,{
      status: "Processing refund"
    }, { withCredentials: true }).then((res) => {
       toast.success(res.data.message);
    dispatch(getAllOrdersOfUser(user._id));
    }).catch((error) => {
      toast.error(error.response.data.message);
    })
  };

  return (
    <div className={`py-4 min-h-screen ${styles.section}`}>
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center">
          <BsFillBagFill size={30} color="crimson" />
          <h1 className="pl-2 text-[25px]">Order Details</h1>
        </div>
      </div>

      <div className="w-full flex items-center justify-between pt-6">
        <h5 className="text-[#00000084]">
          Order ID: <span>#{data?._id?.slice(0, 8)}</span>
        </h5>
        <h5 className="text-[#00000084]">
          Placed on: <span>{data?.createdAt?.slice(0, 10)}</span>
        </h5>
      </div>

      {/* order items */}
      <br />
      <br />
      {data &&
        data?.cart.map((item, index) => {
          return(
          <div className="w-full flex items-start mb-5">
            <img
              src={`${item.images[0]?.url}`}
              alt=""
              className="w-[80x] h-[80px]"
            />
            <div className="w-full">
              <h5 className="pl-3 text-[20px]">{item.name}</h5>
              <h5 className="pl-3 text-[20px] text-[#00000091]">
                RM{item.discountPrice} x {item.qty}
              </h5>
            </div>
            {!item.isReviewed && data?.status === "Delivered" ?  <div
                className={`${styles.button} text-[#fff]`}
                onClick={() => setOpen(true) || setSelectedItem(item)}
              >
                Write a review
              </div> : (
             null
            )}
          </div>
          )
         })}

      {/* review popup */}
      {open && (
        <div className="w-full fixed top-0 left-0 h-screen bg-[#0005] z-50 flex items-center justify-center">
          <div className="w-[50%] h-min bg-[#fff] shadow rounded-md p-3">
            <div className="w-full flex justify-end p-3">
              <RxCross1
                size={30}
                onClick={() => setOpen(false)}
                className="cursor-pointer"
              />
            </div>
            <h2 className="text-[30px] font-[500] font-Poppins text-center">
              Give a Review
            </h2>
            <br />
            <div className="w-full flex">
              <img
                src={`${selectedItem?.images[0]?.url}`}
                alt=""
                className="w-[80px] h-[80px]"
              />
              <div>
                <div className="pl-3 text-[20px]">{selectedItem?.name}</div>
                <h4 className="pl-3 text-[20px]">
                  RM{selectedItem?.discountPrice} x {selectedItem?.qty}
                </h4>
              </div>
            </div>

            <br />
            <br />

            {/* ratings */}
            <h5 className="pl-3 text-[20px] font-[500]">
              Give a Rating <span className="text-red-500">*</span>
            </h5>
            <div className="flex w-full ml-2 pt-1">
              {[1, 2, 3, 4, 5].map((i) =>
                rating >= i ? (
                  <AiFillStar
                    key={i}
                    className="mr-1 cursor-pointer"
                    color="rgb(246,186,0)"
                    size={25}
                    onClick={() => setRating(i)}
                  />
                ) : (
                  <AiOutlineStar
                    key={i}
                    className="mr-1 cursor-pointer"
                    color="rgb(246,186,0)"
                    size={25}
                    onClick={() => setRating(i)}
                  />
                )
              )}
            </div>
            <br />
            <div className="w-full ml-3">
              <label className="block text-[20px] font-[500]">
                Write a comment
                <span className="ml-1 font-[400] text-[16px] text-[#00000052]">
                  (optional)
                </span>
              </label>
              <textarea
                name="comment"
                id=""
                cols="20"
                rows="5"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was your product? write your expresion about it!"
                className="mt-2 w-[95%] border p-2 outline-none"
              ></textarea>
            </div>
            <div
              className={`${styles.button} text-white text-[20px] ml-3`}
              onClick={rating > 1 ? reviewHandler : null}
            >
              Submit
            </div>
          </div>
        </div>
      )}

      <div className="border-t w-full text-right">
        <h5 className="pt-3 text-[18px]">
          Total Price: <strong>RM{data?.totalPrice}</strong>
        </h5>
      </div>
      <br />
      <br />
      <div className="w-full 800px:flex items-center">
        <div className="w-full 800px:w-[60%]">
          <h4 className="pt-3 text-[20px] font-[600]">Shipping Address:</h4>
          <h4 className="pt-3 text-[20px]">
            {data?.shippingAddress.address1 +
              " " +
              data?.shippingAddress.address2}
          </h4>
          <h4 className=" text-[20px]">{data?.shippingAddress.country}</h4>
          <h4 className=" text-[20px]">{data?.shippingAddress.city}</h4>
          <h4 className=" text-[20px]">{data?.user?.phoneNumber}</h4>
        </div>
        <div className="w-full 800px:w-[40%]">
          <h4 className="pt-3 text-[20px] font-[600]">Payment:</h4>
          <div className="pt-2">
            <PaymentBadge status={payment.status} />
          </div>
          {payment.status === "Rejected" && (
            <p className="pt-2 text-[#c81e1e]">
              The seller rejected your receipt: "{payment.rejectReason}".
              Please check and upload a new one.
            </p>
          )}
          {payment.status === "Pending Verification" && (
            <p className="pt-2 text-[#00000099]">
              The seller is checking your payment.
            </p>
          )}
          {payment.proof?.url && (
            <div className="pt-3">
              <p className="text-[#00000099] pb-1">Your receipt:</p>
              <ReceiptPreview url={payment.proof.url} className="max-h-[200px]" />
            </div>
          )}
          {canUploadReceipt && (
            <div className="pt-4">
              {payment.status !== "Pending Verification" && shop?.paymentQr?.url && (
                <div className="pb-3">
                  <p className="pb-2">
                    Scan to pay <strong>RM{data?.totalPrice}</strong>
                    {shop?.name ? ` to ${shop.name}` : ""}:
                  </p>
                  <a href={shop.paymentQr.url} target="_blank" rel="noreferrer">
                    <img
                      src={shop.paymentQr.url}
                      alt="Seller payment QR"
                      className="w-[200px] h-[200px] object-contain border rounded-md"
                    />
                  </a>
                  {shop.paymentNote && (
                    <p className="pt-2 text-[#000000b3] whitespace-pre-line">
                      {shop.paymentNote}
                    </p>
                  )}
                </div>
              )}
              <label className="inline-block cursor-pointer px-4 py-2 border rounded-md hover:bg-[#f6f6f6]">
                {uploading
                  ? "Uploading..."
                  : payment.proof?.url
                  ? "Replace receipt"
                  : "Upload receipt"}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(e) => {
                    if (e.target.files[0]) uploadReceipt(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              <span className="block pt-1 text-[12px] text-[#00000066]">
                Image or PDF, max {MAX_UPLOAD_MB} MB
              </span>
            </div>
          )}
          <br />
           {
            data?.status === "Delivered" && (
              <div className={`${styles.button} text-white`}
              onClick={refundHandler}
              >Refund</div>
            )
           }
        </div>
      </div>
      <br />
      <Link to="/">
        <div className={`${styles.button} text-white`}>Send Message</div>
      </Link>
      <br />
      <br />
    </div>
  );
};

export default UserOrderDetails;
