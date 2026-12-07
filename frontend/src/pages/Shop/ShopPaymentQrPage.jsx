import React from "react";
import DashboardHeader from "../../components/Shop/Layout/DashboardHeader";
import DashboardSideBar from "../../components/Shop/Layout/DashboardSideBar";
import PaymentQr from "../../components/Shop/PaymentQr";

const ShopPaymentQrPage = () => {
  return (
    <div>
      <DashboardHeader />
      <div className="flex items-start justify-between w-full">
        <div className="w-[80px] 800px:w-[330px]">
          <DashboardSideBar active={12} />
        </div>
        <PaymentQr />
      </div>
    </div>
  );
};

export default ShopPaymentQrPage;
