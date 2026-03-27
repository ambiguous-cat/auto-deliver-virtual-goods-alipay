import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card,
  Button,
  Typography,
  Input,
  message,
  List,
  Tag,
  Space,
  Empty,
  Form,
  Row,
  Col,
} from "antd";
import {
  SearchOutlined,
  ArrowLeftOutlined,
  CopyOutlined,
  FileTextOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";

const { Title, Paragraph, Text } = Typography;
import API_BASE_URL from "../config";

const API_BASE = API_BASE_URL;

function SearchPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [captchaUrl, setCaptchaUrl] = useState(
    `${API_BASE}/api/captcha?t=${Date.now()}`,
  );
  const [form] = Form.useForm();

  const refreshCaptcha = () => {
    setCaptchaUrl(`${API_BASE}/api/captcha?t=${Date.now()}`);
    form.setFieldsValue({ captcha: "" });
  };

  const handleSearch = async (values) => {
    const { orderId, phone, captcha } = values;
    if (!orderId && !phone) {
      message.warning("请输入订单号或联系方式进行查询");
      return;
    }

    setLoading(true);
    setHasSearched(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/search-order?orderId=${orderId || ""}&phone=${phone || ""}&captcha=${captcha}`,
        {
          credentials: "include", // 允许跨域携带 cookie
        },
      );
      const data = await res.json();

      if (data.success) {
        setOrders(data.orders);
        if (data.orders.length === 0) {
          message.info("未找到符合条件的订单，请检查输入信息");
        }
      } else {
        message.error(data.message || "查询失败");
        setOrders([]);
        if (data.message && data.message.includes("验证码")) {
          refreshCaptcha();
        }
      }
    } catch (err) {
      console.error(err);
      message.error("网络错误，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      message.success("复制成功");
    });
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f0f2f5",
        padding: "40px 20px",
      }}
    >
      <div style={{ maxWidth: 800, margin: "0 auto" }}>
        <Button
          type="link"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate("/")}
          style={{ marginBottom: 20, paddingLeft: 0 }}
        >
          返回
        </Button>

        <Card
          title={
            <Title level={3} style={{ margin: 0 }}>
              订单查询
            </Title>
          }
        >
          <Paragraph type="secondary" style={{ marginBottom: 30 }}>
            请输入<Text strong>订单号</Text>或<Text strong>联系方式</Text>
            进行查询（只需输入一项即可）。
          </Paragraph>
          <Paragraph type="secondary" style={{ marginBottom: 30 }}>
            *订单号支持<Text strong>商家订单号</Text>或
            <Text strong>支付宝订单号</Text>。
          </Paragraph>
          <Form form={form} onFinish={handleSearch} layout="vertical">
            <Form.Item
              name="orderId"
              label="订单号"
              rules={[
                {
                  validator: async (_, value) => {
                    if (!value && !form.getFieldValue("phone")) {
                      return Promise.reject(
                        new Error("订单号和联系方式至少填写一项"),
                      );
                    }
                  },
                },
              ]}
            >
              <Input
                prefix={
                  <FileTextOutlined style={{ color: "rgba(0,0,0,.25)" }} />
                }
                placeholder="商家订单号 或 支付宝订单号"
                size="large"
              />
            </Form.Item>
            <Form.Item
              name="phone"
              label="联系方式"
              dependencies={["orderId"]}
              rules={[
                {
                  validator: async (_, value) => {
                    if (!value && !form.getFieldValue("orderId")) {
                      return Promise.reject(
                        new Error("订单号和联系方式至少填写一项"),
                      );
                    }
                  },
                },
              ]}
            >
              <Input
                prefix={<PhoneOutlined style={{ color: "rgba(0,0,0,.25)" }} />}
                placeholder="购买时填写的手机号或邮箱"
                size="large"
              />
            </Form.Item>

            <Form.Item label="验证码" required>
              <Row gutter={8}>
                <Col span={14}>
                  <Form.Item
                    name="captcha"
                    noStyle
                    rules={[{ required: true, message: "请输入验证码" }]}
                  >
                    <Input
                      prefix={
                        <SafetyCertificateOutlined
                          style={{ color: "rgba(0,0,0,.25)" }}
                        />
                      }
                      placeholder="验证码"
                      size="large"
                    />
                  </Form.Item>
                </Col>
                <Col span={10}>
                  <img
                    src={captchaUrl}
                    alt="验证码"
                    onClick={refreshCaptcha}
                    style={{
                      height: "40px",
                      width: "100%",
                      cursor: "pointer",
                      border: "1px solid #d9d9d9",
                      borderRadius: "2px",
                    }}
                    title="点击刷新验证码"
                  />
                </Col>
              </Row>
            </Form.Item>

            <Form.Item>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SearchOutlined />}
                loading={loading}
                size="large"
                style={{ width: "100%" }}
              >
                立即查询
              </Button>
            </Form.Item>
          </Form>

          {loading ? (
            <div style={{ textAlign: "center", padding: "50px 0" }}>
              <Text type="secondary">正在查询，请稍候...</Text>
            </div>
          ) : hasSearched && orders.length === 0 ? (
            <Empty description="未找到相关的发货记录" />
          ) : (
            <List
              itemLayout="vertical"
              dataSource={orders}
              renderItem={(item) => (
                <Card
                  type="inner"
                  style={{ marginBottom: 16 }}
                  title={
                    <Space>
                      <Text type="secondary">订单号：{item.order_id}</Text>
                      <Tag color="success">已发货</Tag>
                    </Space>
                  }
                  extra={
                    <Text type="secondary">
                      购买时间：{new Date(item.paid_at).toLocaleString()}
                    </Text>
                  }
                >
                  <Space direction="vertical" style={{ width: "100%" }}>
                    <Text>您的产品序列号：</Text>
                    <div
                      style={{
                        background: "#f6ffed",
                        border: "1px solid #b7eb8f",
                        padding: "16px",
                        borderRadius: "8px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Text
                        strong
                        style={{
                          fontSize: 18,
                          letterSpacing: 2,
                          color: "#389e0d",
                          wordBreak: "break-all",
                        }}
                      >
                        {item.serialNumber}
                      </Text>
                      <Button
                        type="primary"
                        icon={<CopyOutlined />}
                        onClick={() => handleCopy(item.serialNumber)}
                      >
                        复制
                      </Button>
                    </div>
                  </Space>
                </Card>
              )}
            />
          )}
        </Card>
      </div>
    </div>
  );
}

export default SearchPage;
