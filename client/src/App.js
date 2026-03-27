import React from "react";
import { ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import ProductPage from "./components/ProductPage";
import SuccessPage from "./components/SuccessPage";

function App() {
  // 简单的路由：根据 URL 路径决定显示哪个页面
  const path = window.location.pathname;

  return (
    <ConfigProvider locale={zhCN}>
      {path === "/success" ? <SuccessPage /> : <ProductPage />}
    </ConfigProvider>
  );
}

export default App;
