import React, { useEffect, useState } from "react";
import styles from "../../styles/styles";
import { BsFillBagFill } from "react-icons/bs";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { getAllOrdersOfShop } from "../../redux/actions/order";
import { server } from "../../server";
import axios from "axios";
import { toast } from "react-toastify";
import { PaymentBadge, ReceiptPreview } from "../Payment/paymentUtils";

const ORDER_STEPS = ["Processing", "On the way", "Delivered"];
const REFUND_STEPS = ["Processing refund", "Refund Success"];

const OrderDetails = () => {
  const { orders } = useSelector((state) => state.order);
  const { seller } = useSelector((state) => state.seller);
  const dispatch = useDispatch();
  const [status, setStatus] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const { id } = useParams();

  useEffect(() => {
    dispatch(getAllOrdersOfShop(seller._id));
  }, [dispatch, seller._id]);

  const data = orders && orders.find((item) => item._id === id);
  const payment = data?.paymentInfo || {};
  const isQr = payment.type === "QR";
  const paymentConfirmed = !isQr || payment.status === "Succeeded";
  const inRefund = REFUND_STEPS.includes(data?.status);

  useEffect(() => {
    if (data?.status) setStatus(data.status);
  }, [data?.status]);

  const verifyPayment = async (approve) => {
    setBusy(true);
    try {
      const { data: res } = await axios.put(
        `${server}/order/verify-payment/${id}`,
        { approve, reason: rejectReason },
        { withCredentials: true }
      );
      toast.success(res.message);
      setRejectOpen(false);
      setRejectReason("");
      dispatch(getAllOrdersOfShop(seller._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const orderUpdateHandler = async () => {
    await axios
      .put(
        `${server}/order/update-order-status/${id}`,
        { status },
        { withCredentials: true }
      )
      .then(() => {
        toast.success("Order updated!");
        navigate("/dashboard-orders");
      })
      .catch((error) => {
        toast.error(error.response?.data?.message || "Something went wrong");
      });
  };

  const refundOrderUpdateHandler = async () => {
    await axios
      .put(
        `${server}/order/order-refund-success/${id}`,
        { status },
        { withCredentials: true }
      )
      .then(() => {
        toast.success("Order updated!");
        dispatch(getAllOrdersOfShop(seller._id));
      })
      .catch((error) => {
        toast.error(error.response?.data?.message || "Something went wrong");
      });
  };

  const steps = inRefund ? REFUND_STEPS : ORDER_STEPS;
  const stepOptions = steps.slice(Math.max(0, steps.indexOf(data?.status)));

  return (
    <div className={`py-4 min-h-screen ${styles.section}`}>
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center">
          <BsFillBagFill size={30} color="crimson" />
          <h1 className="pl-2 text-[25px]">Order Details</h1>
        </div>
        <Link to="/dashboard-orders">
          <div
            className={`${styles.button} !bg-[#fce1e6] !rounded-[4px] text-[#e94560] font-[600] !h-[45px] text-[18px]`}
          >
            Order List
          </div>
        </Link>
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
        data?.cart.map((item, index) => (
          <div className="w-full flex items-start mb-5" key={index}>
            <img
              src={`${item.images[0]?.url}`}
              alt=""
              className="w-[80px] h-[80px] object-cover"
            />
            <div className="w-full">
              <h5 className="pl-3 text-[20px]">{item.name}</h5>
              <h5 className="pl-3 text-[20px] text-[#00000091]">
                RM{item.discountPrice} x {item.qty}
              </h5>
            </div>
          </div>
        ))}

      <div className="border-t w-full text-right">
        <h5 className="pt-3 text-[18px]">
          Total Price: <strong>RM{data?.totalPrice}</strong>
        </h5>
      </div>
      <br />
      <br />
      <div className="w-full 800px:flex items-start">
        <div className="w-full 800px:w-[50%]">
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

        {/* payment */}
        <div className="w-full 800px:w-[50%] mt-6 800px:mt-0">
          <h4 className="pt-3 text-[20px] font-[600]">Payment:</h4>
          <div className="pt-2 flex items-center gap-2">
            <span className="text-[#00000099]">
              {isQr ? "QR transfer" : payment.type || "—"}
            </span>
            <PaymentBadge status={payment.status} />
          </div>

          {payment.proof?.url && (
            <div className="pt-3">
              <p className="text-[#00000099] pb-2">
                Buyer's receipt
                {payment.proofUploadedAt &&
                  ` (uploaded ${new Date(payment.proofUploadedAt).toLocaleString()})`}
                :
              </p>
              <ReceiptPreview url={payment.proof.url} />
            </div>
          )}

          {isQr && payment.status === "Awaiting Payment" && (
            <p className="pt-3 text-[#00000099]">
              The buyer hasn't uploaded a receipt yet.
            </p>
          )}
          {payment.status === "Rejected" && (
            <p className="pt-3 text-[#c81e1e]">
              You rejected this receipt: "{payment.rejectReason}". Waiting for
              the buyer to upload a new one.
            </p>
          )}

          {payment.status === "Pending Verification" && (
            <div className="pt-4">
              <p className="pb-2">
                Check that <strong>RM{data?.totalPrice}</strong> arrived in your
                account, then confirm.
              </p>
              {!rejectOpen ? (
                <div className="flex gap-3">
                  <button
                    disabled={busy}
                    onClick={() => verifyPayment(true)}
                    className="px-5 h-[42px] rounded-[5px] bg-[#03543f] text-white font-[600] disabled:opacity-60"
                  >
                    Confirm payment
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => setRejectOpen(true)}
                    className="px-5 h-[42px] rounded-[5px] bg-[#fde8e8] text-[#c81e1e] font-[600] disabled:opacity-60"
                  >
                    Reject
                  </button>
                </div>
              ) : (
                <div>
                  <input
                    type="text"
                    maxLength={300}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Reason, e.g. amount not received"
                    className={`${styles.input} h-[40px]`}
                  />
                  <div className="flex gap-3 pt-2">
                    <button
                      disabled={busy}
                      onClick={() => verifyPayment(false)}
                      className="px-5 h-[42px] rounded-[5px] bg-[#c81e1e] text-white font-[600] disabled:opacity-60"
                    >
                      Reject receipt
                    </button>
                    <button
                      onClick={() => setRejectOpen(false)}
                      className="px-5 h-[42px] rounded-[5px] border"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <br />
      <br />
      <h4 className="pt-3 text-[20px] font-[600]">Order Status:</h4>
      {!paymentConfirmed ? (
        <p className="pt-2 text-[#00000099]">
          Current status: {data?.status}. You can update it after you confirm
          the payment.
        </p>
      ) : (
        <>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-[200px] mt-2 border h-[35px] rounded-[5px]"
          >
            {stepOptions.map((option, index) => (
              <option value={option} key={index}>
                {option}
              </option>
            ))}
          </select>

          <div
            className={`${styles.button} mt-5 !bg-[#FCE1E6] !rounded-[4px] text-[#E94560] font-[600] !h-[45px] text-[18px]`}
            onClick={inRefund ? refundOrderUpdateHandler : orderUpdateHandler}
          >
            Update Status
          </div>
        </>
      )}
    </div>
  );
};

export default OrderDetails;
