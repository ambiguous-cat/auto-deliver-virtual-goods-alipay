import React, { useState, useEffect } from "react";
import { Result, Typography, Card, Button, Spin, Alert, Space } from "antd";
import { CopyOutlined, CheckCircleOutlined } from "@ant-design/icons";

const { Text, Paragraph } = Typography;
import API_BASE_URL from "../config";

const API_BASE = API_BASE_URL;

function SuccessPage() {
  const [orderInfo, setOrderInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // 从 URL 参数中获取订单号
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("orderId");

    if (!orderId) {
      setError("未找到订单信息");
      setLoading(false);
      return;
    }

    let pollingTimer = null;
    let attemptCount = 0;
    const MAX_ATTEMPTS = 30; // 最多轮询30次（30秒）

    // 查询订单状态和序列号
    const fetchOrder = async () => {
      try {
        attemptCount++;

        const res = await fetch(
          `${API_BASE}/api/order-status?orderId=${orderId}`,
        );
        const data = await res.json();

        if (data.success && data.status === "paid") {
          // 支付成功，获取到序列号
          setOrderInfo({ orderId, ...data });
          setLoading(false);
          if (pollingTimer) {
            clearInterval(pollingTimer);
          }
        } else if (attemptCount >= MAX_ATTEMPTS) {
          // 超过最大尝试次数
          setError("订单处理超时，请稍后在查询页面查询");
          setLoading(false);
          if (pollingTimer) {
            clearInterval(pollingTimer);
          }
        }
        // 否则继续轮询
      } catch (err) {
        console.error(err);
        if (attemptCount >= MAX_ATTEMPTS) {
          setError("网络错误，请稍后在查询页面查询");
          setLoading(false);
          if (pollingTimer) {
            clearInterval(pollingTimer);
          }
        }
      }
    };

    // 立即执行第一次查询
    fetchOrder();

    // 启动轮询，每1秒查询一次
    pollingTimer = setInterval(fetchOrder, 1000);

    // 清理函数
    return () => {
      if (pollingTimer) clearInterval(pollingTimer);
    };
  }, []);

  // 复制序列号到剪贴板
  const handleCopy = () => {
    if (orderInfo?.serialNumber) {
      navigator.clipboard.writeText(orderInfo.serialNumber).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  const navigate = () => {
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Spin
          size="large"
          tip="正在获取您的序列号，请耐心等候（约两分钟）请勿关闭网页..."
        />
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <Card style={{ maxWidth: 500, width: "100%" }}>
          <Alert
            type="error"
            message="获取订单信息失败"
            description={error}
            showIcon
            style={{ marginBottom: 20 }}
          />
          <Space
            direction="vertical"
            style={{ width: "100%", textAlign: "center" }}
          >
            <Text type="secondary" style={{ fontSize: 14 }}>
              如遇问题，请联系客服微信13395879821
            </Text>
            <Button type="primary" onClick={navigate} style={{ marginTop: 10 }}>
              返回首页
            </Button>
          </Space>
        </Card>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f0f2f5",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <Card style={{ maxWidth: 600, width: "100%", textAlign: "center" }}>
        <Result
          icon={<CheckCircleOutlined style={{ color: "#52c41a" }} />}
          status="success"
          title="支付成功！"
          subTitle="感谢您的购买，您的序列号如下"
        />

        {/* 序列号展示区域 */}
        <Card
          style={{
            background: "#f6ffed",
            border: "1px solid #b7eb8f",
            marginBottom: 24,
          }}
        >
          <Space direction="vertical" style={{ width: "100%" }}>
            <Text type="secondary">您的产品序列号</Text>
            <Paragraph
              style={{
                fontSize: 20,
                fontWeight: "bold",
                letterSpacing: 2,
                color: "#389e0d",
                margin: 0,
                wordBreak: "break-all",
              }}
            >
              {orderInfo?.serialNumber}
            </Paragraph>
          </Space>
        </Card>

        <Space direction="vertical" style={{ width: "100%" }}>
          <Button
            type="primary"
            icon={<CopyOutlined />}
            size="large"
            onClick={handleCopy}
            style={{ width: "100%" }}
          >
            {copied ? "已复制！" : "复制序列号"}
          </Button>

          <Text type="secondary" style={{ fontSize: 12 }}>
            订单号：{orderInfo?.orderId}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            请妥善保管您的序列号，丢失后无法找回
            请复制序列号及时完成注册，并妥善保管您的序列号！
          </Text>

          <Button type="link" onClick={navigate} style={{ marginTop: 8 }}>
            返回
          </Button>
        </Space>
      </Card>
    </div>
  );
}

export default SuccessPage;
