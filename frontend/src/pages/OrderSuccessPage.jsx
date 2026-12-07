import React from "react";
import Footer from "../components/Layout/Footer";
import Header from "../components/Layout/Header";
import Lottie from "react-lottie";
import animationData from "../Assests/animations/107043-success.json";

const OrderSuccessPage = () => {
  return (
    <div>
      <Header />
      <Success />
      <Footer />
    </div>
  );
};

const Success = () => {
  const defaultOptions = {
    loop: false,
    autoplay: true,
    animationData: animationData,
    rendererSettings: {
      preserveAspectRatio: "xMidYMid slice",
    },
  };
  return (
    <div>
      <Lottie options={defaultOptions} width={300} height={300} />
      <h5 className="text-center mb-14 text-[25px] text-[#000000a1]">
        Your order has been placed 😍
      </h5>
      <p className="text-center text-[16px] text-[#000000a1] px-4">
        The seller will check your payment receipt and confirm the order.
        You can follow it, or upload a receipt later, in Profile → Orders.
      </p>
      <br />
      <br />
    </div>
  );
};

export default OrderSuccessPage;
