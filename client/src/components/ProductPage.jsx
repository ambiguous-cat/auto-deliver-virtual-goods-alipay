import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card,
  Button,
  Modal,
  Spin,
  Typography,
  Row,
  Col,
  Statistic,
  Alert,
  Space,
  Input,
} from "antd";
import {
  SafetyCertificateOutlined,
  ThunderboltOutlined,
  SearchOutlined,
  PhoneOutlined,
  AlipaySquareFilled,
} from "@ant-design/icons";

const { Title, Paragraph, Text } = Typography;
import API_BASE_URL from "../config";
import bibleIcon from "../bible.png"; // 导入图片

// 后端 API 地址
const API_BASE = API_BASE_URL;

function ProductPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [payModalVisible, setPayModalVisible] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [polling, setPolling] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600); // 10分钟 = 600秒
  const [phone, setPhone] = useState("");
  const pollingTimer = useRef(null);
  const countdownTimer = useRef(null);
  const pollingCount = useRef(0);
  const MAX_POLLING_ATTEMPTS = 200; // 10分钟 (200次 × 3秒)

  // 格式化时间为 mm:ss
  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // 点击购买按钮
  const handleBuy = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_phone: phone }),
      });
      const data = await res.json();

      if (data.success) {
        setOrderId(data.orderId);
        setPayModalVisible(true);

        // 将支付表单插入页面并自动提交，跳转到支付宝支付页面
        // 我们在新标签页中打开支付宝，避免用户离开我们的页面
        const newWindow = window.open("", "_blank");
        newWindow.document.write(data.formHtml);
        newWindow.document.close();

        // 开始轮询订单状态
        startPolling(data.orderId);
      } else {
        Modal.error({ title: "创建订单失败", content: "请稍后重试" });
      }
    } catch (err) {
      console.error(err);
      Modal.error({
        title: "网络错误",
        content: "无法连接到服务器，请检查网络",
      });
    } finally {
      setLoading(false);
    }
  };

  // 开始轮询订单状态
  const startPolling = (oid) => {
    setPolling(true);
    setTimeLeft(600); // 重置倒计时为10分钟
    pollingCount.current = 0; // 重置计数器

    // 启动倒计时器
    countdownTimer.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(countdownTimer.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    pollingTimer.current = setInterval(async () => {
      pollingCount.current += 1;

      // 检查是否超时
      if (pollingCount.current > MAX_POLLING_ATTEMPTS) {
        stopPolling();
        Modal.info({
          title: "等待超时",
          content: (
            <div>
              <p>等待支付时间已超过10分钟。</p>
              <p>如果您已完成支付，请稍后通过"查询已购序列号"功能查询。</p>
              <p>订单号：{oid}</p>
            </div>
          ),
        });
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/order-status?orderId=${oid}`);
        const data = await res.json();

        if (data.success && data.status === "paid") {
          // 支付成功，停止轮询，跳转到成功页面
          stopPolling();
          navigate(`/success?orderId=${oid}`);
        }
      } catch (err) {
        console.error("轮询订单状态失败:", err);
      }
    }, 3000); // 每 3 秒查询一次
  };

  // 停止轮询
  const stopPolling = () => {
    if (pollingTimer.current) {
      clearInterval(pollingTimer.current);
      pollingTimer.current = null;
    }
    if (countdownTimer.current) {
      clearInterval(countdownTimer.current);
      countdownTimer.current = null;
    }
    setPolling(false);
  };

  // 用户关闭支付弹窗时停止轮询
  const handleCancelPay = () => {
    stopPolling();
    setPayModalVisible(false);
    setOrderId(null);
  };

  // 组件卸载时清理定时器
  useEffect(() => {
    return () => stopPolling();
  }, []);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f0f2f5",
        padding: "40px 20px",
      }}
    >
      <div style={{ maxWidth: 1250, margin: "0 auto" }}>
        {/* 页面标题 */}
        <div style={{ textAlign: "center", marginBottom: 40 }}></div>

        {/* 购买须知 */}
        <Row gutter={[24, 24]} justify="center" style={{ marginBottom: 24 }}>
          <Col xs={24} sm={20} md={16} lg={14}>
            <Alert
              message="XXX 软件序列号 购买须知"
              description={
                <div style={{ marginTop: 8 }}>
                  <p>
                    <strong>自由替换</strong>
                  </p>
                  <p>
                    <strong>
                      声明：本软件注册采用绑定机器（软件识别机器码）方式授权。
                    </strong>
                  </p>
                  <p>
                    正常情况下，软件序列号在同一个电脑上永久可用的（包括重装电脑系统，机器序列号是不变的）。
                  </p>
                  <p>
                    但以下情况，会或者可能会导致机器码改变，需要重新购买新的序列号注册：
                  </p>
                  <ol style={{ paddingLeft: 20 }}>
                    <li>换修电脑硬件（主要指主板和CPU）</li>
                    <li>用虚拟机安装软件</li>
                    <li>病毒篡改机器码（极少发生）</li>
                    <li>升级主板bios（可能会改变机器码）</li>
                  </ol>
                  <p
                    style={{
                      color: "#cf1322",
                      marginTop: 8,
                      fontWeight: "bold",
                    }}
                  >
                    同意上述声明，再购买软件序列号注册（建议在确保电脑或软件使用没问题后，再购买）！
                  </p>
                </div>
              }
              type="warning"
              showIcon
            />
          </Col>
        </Row>

        {/* 商品卡片 */}
        <Row gutter={[24, 24]} justify="center">
          <Col xs={24} sm={20} md={16} lg={14}>
            <div
              style={{
                background: "#fafafa",
                padding: 15,
                borderRadius: 8,
                border: "1px solid #f0f0f0",
              }}
            >
              <Text strong style={{ display: "block", marginBottom: 4 }}>
                购买信息（选填）
              </Text>
              <Text
                type="secondary"
                style={{ display: "block", marginBottom: 8, fontSize: 12 }}
              >
                填写联系方式可方便后续找回序列号
              </Text>
              <Input
                prefix={<PhoneOutlined style={{ color: "rgba(0,0,0,.25)" }} />}
                placeholder="联系方式（选填，建议填写以便找回）"
                size="large"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Button
                type="primary"
                size="large"
                icon={<AlipaySquareFilled />}
                loading={loading}
                onClick={handleBuy}
                style={{
                  width: "100%",
                  fontSize: 16,
                  margin: "10px auto auto auto",
                }}
              >
                同意并立即购买
              </Button>
              <Text
                type="secondary"
                style={{
                  display: "block",
                  marginBottom: 4,
                  textAlign: "center",
                  fontSize: 20,
                  color: "#cf1322",
                }}
              >
                微信支付或其他问题，请联系客服：XXXXXXXXXXX
              </Text>
            </div>

            <div style={{ textAlign: "center", marginTop: 24 }}>
              <Button
                type="default"
                icon={<SearchOutlined />}
                size="small"
                onClick={() => navigate("/search")}
              >
                查询已购序列号
              </Button>
            </div>
          </Col>
        </Row>

        {/* 支付等待弹窗 */}
        <Modal
          title="等待支付"
          open={payModalVisible}
          onCancel={handleCancelPay}
          footer={[
            <Button key="cancel" onClick={handleCancelPay}>
              取消支付
            </Button>,
          ]}
          centered
        >
          <Space
            direction="vertical"
            align="center"
            style={{ width: "100%", padding: "20px 0" }}
          >
            <Alert
              message="支付页面已在新标签页中打开"
              description="请在新标签页中完成支付宝付款，付款成功后本页面将自动跳转。"
              type="info"
              showIcon
            />

            {polling && (
              <div style={{ marginTop: 20, textAlign: "center" }}>
                <Space>
                  <Spin />
                  <Text type="secondary">正在等待支付结果...</Text>
                </Space>
                <div style={{ marginTop: 10 }}>
                  <Text type="secondary">
                    请在{" "}
                    <Text strong style={{ color: "#cf1322" }}>
                      {formatTime(timeLeft)}
                    </Text>{" "}
                    内完成付款
                  </Text>
                </div>
              </div>
            )}
            {orderId && (
              <Text type="secondary" style={{ marginTop: 10 }}>
                订单号：{orderId}
              </Text>
            )}
          </Space>
        </Modal>
      </div>
    </div>
  );
}

export default ProductPage;
