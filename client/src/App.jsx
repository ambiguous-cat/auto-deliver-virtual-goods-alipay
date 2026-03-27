import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import ProductPage from "./components/ProductPage";
import SuccessPage from "./components/SuccessPage";
import SearchPage from "./components/SearchPage"; // 新增的查询页面

function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <BrowserRouter basename="/shop">
        <Routes>
          <Route path="/" element={<ProductPage />} />
          <Route path="/success" element={<SuccessPage />} />
          <Route path="/search" element={<SearchPage />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

export default App;
