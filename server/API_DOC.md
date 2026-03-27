# 自动在线商品发货平台 API 接口文档

**基础 URL**: `http://localhost:3001` (开发环境)

---

## 1. 测试服务器状态

用于检查后端服务是否正常启动运行。

- **接口地址**: `/`
- **请求方式**: `GET`
- **请求参数**: 无
- **响应类型**: `text/html`
- **成功响应示例**:
  ```text
  自动发货网站后端服务已启动！
  ```

---

## 2. 创建订单并获取支付表单

前端用户点击“购买”按钮时调用此接口。后端将在数据库中创建一条状态为 `pending` 的订单，并调用支付宝 SDK 获取用于跳转支付的 HTML 表单。

- **接口地址**: `/api/create-order`
- **请求方式**: `POST`
- **请求头**: `Content-Type: application/json`
- **请求参数 (Body)**:
  ```json
  {
    "customer_phone": "13800000000" // (可选) 用户的联系方式/手机号
  }
  ```
- **响应类型**: `application/json`
- **成功响应示例**:

  ```json
  {
    "success": true,
    "orderId": "169876543210123456",
    "formHtml": "<form name=\"punchout_form\" method=\"post\" action=\"https://openapi.alipay.com/gateway.do?...\" >...</form>"
  }
  ```

- **失败响应示例**:
  ```json
  {
    "success": false,
    "message": "创建订单失败"
  }
  ```
- **前端处理建议**: 拿到 `formHtml` 后，将其写入一个新的页面或 iframe 中并自动提交，即可引导用户进入支付宝付款页面。同时应保存 `orderId` 用于后续查询状态。

---

## 3. 支付宝异步回调通知 (核心发货逻辑)

此接口**不由前端调用**，而是提供给支付宝服务器在用户支付成功后进行异步通知的地址。它包含了验证签名、验证交易状态、分配序列号（发货）以及更新数据库状态的核心逻辑。

- **接口地址**: `/api/notify`
- **请求方式**: `POST`
- **请求类型**: `application/x-www-form-urlencoded`
- **请求参数**: 支付宝官方返回的回调参数集合（包含 `out_trade_no`, `trade_status`, `sign` 等）。
- **响应要求**: 必须返回纯文本，不能是 JSON。
- **成功响应**:
  ```text
  success
  ```
  _(注：返回 success 代表我们已成功处理发货逻辑，支付宝将停止发送通知。)_
- **失败响应**:
  ```text
  fail
  ```
  _(注：如果验签失败、库存不足或处理出错，返回 fail，支付宝将在后续继续尝试重发通知。)_

---

## 4. 查询订单状态 (前端轮询)

前端在打开支付页面后，需要定时（例如每 3 秒）调用此接口，以获取该订单是否已经支付成功，并获取发货的序列号。

- **接口地址**: `/api/order-status`
- **请求方式**: `GET`
- **请求参数 (Query string)**:
  - `orderId` (String, 必填): 创建订单时获取的订单号。
- **响应类型**: `application/json`

- **成功响应示例 (未支付/支付中)**:

  ```json
  {
    "success": true,
    "status": "pending",
    "paid_at": null,
    "serialNumber": null
  }
  ```

- **成功响应示例 (已支付，发货成功)**:

  ```json
  {
    "success": true,
    "status": "paid",
    "paid_at": "2023-10-31T12:00:00.000Z",
    "serialNumber": "ABCD-EFGH-IJKL-MNOP"
  }
  ```

- **失败响应示例**:
  ```json
  {
    "success": false,
    "message": "缺少订单号"
  }
  ```
  或
  ```json
  {
    "success": false,
    "message": "订单不存在"
  }
  ```

---

## 5. 订单/序列号自助找回

允许买家通过输入订单号或者预留的手机号找回历史购买记录及序列号。

- **接口地址**: `/api/search-order`
- **请求方式**: `GET`
- **请求参数 (Query string)**:
  - `keyword` (String, 必填): 订单号(`order_id`) 或 手机号(`customer_phone`)
- **响应类型**: `application/json`

- **成功响应示例 (找到记录)**:
  ```json
  {
    "success": true,
    "orders": [
      {
        "order_id": "173000000000123456",
        "paid_at": "2023-10-31T12:00:00.000Z",
        "serialNumber": "ABCD-EFGH-IJKL-MNOP"
      }
    ]
  }
  ```
- **失败响应示例**:
  ```json
  {
    "success": false,
    "message": "未找到该订单的付款记录或暂未发货"
  }
  ```
