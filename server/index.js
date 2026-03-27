require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
const AlipaySdk = require("alipay-sdk");
const session = require("express-session");
const svgCaptcha = require("svg-captcha");

// 创建数据库连接池
const dbPool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// 初始化支付宝 SDK
const alipaySdk = new AlipaySdk({
  appId: process.env.APP_ID,
  privateKey: process.env.APP_PRIVATE_KEY,
  alipayPublicKey: process.env.ALIPAY_PUBLIC_KEY,
  gateway: "https://openapi.alipay.com/gateway.do", // 修正为正式环境网关
});

const app = express();
// 我们将服务器运行在 3001 端口，以避免和前端的默认端口冲突
const port = 3001;

// 配置 Session 中间件
app.use(
  session({
    secret: process.env.SESSION_SECRET || "your-secret-key-here",
    resave: false,
    saveUninitialized: true,
    cookie: {
      secure: false, // 如果使用 https，这里应该为 true，但在本地测试或被反向代理时通常为 false
      maxAge: 1000 * 60 * 5, // 验证码有效期 5 分钟
    },
  }),
);

// 使用 cors 中间件，允许跨域请求，并允许携带 Cookie
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:3000",
      process.env.CORS_ORIGIN || "https://your-domain.com",
    ], // 明确指定允许的来源，以支持 credentials: true
    credentials: true, // 允许携带 cookie (session id)
  }),
);

// 解析 JSON 格式的请求体
app.use(express.json());

// 一个简单的测试接口，确保服务器正常工作
app.get("/", (req, res) => {
  res.send("自动发货网站后端服务已启动！");
});

// 创建订单接口
app.post("/api/create-order", async (req, res) => {
  // 从请求体获取手机号，如果不填则默认为空字符串
  const customer_phone = req.body.customer_phone || "";
  const order_date = new Date();
  const subject = "软件序列号"; // 商品标题，传给支付宝使用
  const totalAmount = "0.01"; // 支付金额，单位：元

  // 1. 生成一个唯一的订单号
  const outTradeNo = Date.now() + Math.random().toString().slice(2, 8);

  try {
    // 2. 将订单信息存入数据库 (使用您的 Orders 表)
    const sql =
      "INSERT INTO Orders (order_id, customer_phone, order_date, total_amount, status) VALUES (?, ?, ?, ?, ?)";
    await dbPool.query(sql, [
      outTradeNo,
      customer_phone,
      order_date,
      totalAmount,
      "pending",
    ]);

    // 3. 调用支付宝 SDK 生成电脑网页支付的表单 HTML
    // alipay.trade.page.pay 会返回一段 HTML 表单，前端提交后会跳转到支付宝支付页面
    const formHtml = await alipaySdk.pageExec("alipay.trade.page.pay", {
      notifyUrl: process.env.NOTIFY_URL || "http://your-domain.com/api/notify", // 异步回调地址
      returnUrl: process.env.RETURN_URL || "http://your-domain.com/api/return", // 支付成功后跳转地址
      bizContent: {
        outTradeNo,
        totalAmount,
        subject,
        productCode: "FAST_INSTANT_TRADE_PAY", // 电脑网页支付固定值
      },
    });

    // 4. 将支付表单 HTML 和订单号返回给前端
    res.json({
      success: true,
      orderId: outTradeNo,
      formHtml, // 前端拿到这段 HTML 后，插入页面并自动提交，即可跳转到支付宝
    });
  } catch (error) {
    console.error("创建订单失败:", error);
    res.status(500).json({ success: false, message: "创建订单失败" });
  }
});

// 支付宝异步回调接口（自动发货核心逻辑）
app.post(
  "/api/notify",
  express.urlencoded({ extended: false }),
  async (req, res) => {
    const params = req.body;
    console.log("收到支付宝回调:", params);

    try {
      // 1. 验证支付宝回调签名，防止伪造请求
      const isValid = alipaySdk.checkNotifySign(params);
      if (!isValid) {
        console.error("支付宝回调签名验证失败！");
        return res.send("fail");
      }

      // 2. 检查交易状态是否为支付成功
      if (params.trade_status !== "TRADE_SUCCESS") {
        return res.send("success"); // 其他状态不处理，但告诉支付宝我们收到了
      }

      const orderId = params.out_trade_no;

      // 3. 检查订单是否已经处理过（防止重复发货）
      const [orders] = await dbPool.query(
        "SELECT * FROM Orders WHERE order_id = ? AND status = 'pending'",
        [orderId],
      );
      if (orders.length === 0) {
        return res.send("success"); // 订单不存在或已处理
      }

      // 4. 从 Sj_Soft 表中取出一个未售出的序列号
      const [serials] = await dbPool.query(
        "SELECT sn, soft FROM Sj_Soft WHERE is_sold = FALSE LIMIT 1",
      );
      if (serials.length === 0) {
        console.error("库存不足，没有可用的序列号！订单号:", orderId);
        return res.send("fail"); // 告诉支付宝处理失败，它会重试
      }

      const serial = serials[0];

      // 5. 使用事务保证数据一致性：同时更新订单状态和序列号状态
      const conn = await dbPool.getConnection();
      try {
        await conn.beginTransaction();

        // 更新订单状态为已支付，并记录支付宝交易流水号 (alipay_id)
        await conn.query(
          "UPDATE Orders SET status = 'paid', paid_at = NOW(), alipay_id = ? WHERE order_id = ?",
          [params.trade_no, orderId],
        );

        // 将序列号标记为已售出，并关联订单
        await conn.query(
          "UPDATE Sj_Soft SET is_sold = TRUE, order_id = ?, sold_date = CURDATE() WHERE sn = ?",
          [orderId, serial.sn],
        );

        await conn.commit();
        console.log(`订单 ${orderId} 发货成功，序列号: ${serial.soft}`);
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      res.send("success"); // 告诉支付宝处理成功，不再重试
    } catch (error) {
      console.error("处理支付回调失败:", error);
      res.send("fail");
    }
  },
);

// 生成验证码接口
app.get("/api/captcha", (req, res) => {
  const captcha = svgCaptcha.create({
    size: 4, // 验证码长度
    ignoreChars: "0o1i", // 排除容易混淆的字符
    noise: 2, // 干扰线条数
    color: true, // 验证码字符是否有颜色
    background: "#f0f2f5", // 背景色
  });

  // 将验证码文本保存到 session 中（转为小写以便不区分大小写比较）
  req.session.captcha = captcha.text.toLowerCase();

  res.type("svg");
  res.status(200).send(captcha.data);
});

// 订单/序列号自助找回接口
app.get("/api/search-order", async (req, res) => {
  const { orderId, phone, captcha } = req.query;

  // 1. 验证验证码
  if (!captcha) {
    return res.status(400).json({ success: false, message: "请输入验证码" });
  }

  if (!req.session.captcha || req.session.captcha !== captcha.toLowerCase()) {
    return res
      .status(400)
      .json({ success: false, message: "验证码错误或已过期" });
  }

  // 验证成功后，清除 session 中的验证码，防止重复使用
  req.session.captcha = null;

  if (!orderId && !phone) {
    return res
      .status(400)
      .json({ success: false, message: "请输入订单号或联系方式进行查询" });
  }

  try {
    // 动态构建查询条件
    let query = `SELECT o.order_id, o.paid_at, s.Soft as serialNumber
       FROM Orders o
       LEFT JOIN Sj_Soft s ON s.order_id = o.order_id
       WHERE o.status = 'paid'`;
    let params = [];

    if (orderId && phone) {
      query += ` AND (o.order_id = ? OR o.alipay_id = ?) AND o.customer_phone = ?`;
      params.push(orderId, orderId, phone);
    } else if (orderId) {
      query += ` AND (o.order_id = ? OR o.alipay_id = ?)`;
      params.push(orderId, orderId);
    } else if (phone) {
      query += ` AND o.customer_phone = ?`;
      params.push(phone);
    }

    query += ` ORDER BY o.paid_at DESC`; // 按支付时间倒序排列

    const [rows] = await dbPool.query(query, params);

    if (rows.length === 0) {
      return res.json({
        success: false,
        message: "未找到相关的发货记录",
      });
    }

    res.json({
      success: true,
      orders: rows, // 返回所有匹配的记录
    });
  } catch (error) {
    console.error("找回订单失败:", error);
    res.status(500).json({ success: false, message: "查询失败，请稍后再试" });
  }
});

// 支付宝同步回调接口（处理支付成功后的页面跳转）
app.get("/api/return", async (req, res) => {
  try {
    // 从支付宝回调参数中获取订单号
    const orderId = req.query.out_trade_no;

    if (!orderId) {
      // 如果没有订单号，跳转到首页
      return res.redirect("https://gqrj.top/shop");
    }

    // 重定向到我们的成功页面，只带订单号参数
    const successUrl = process.env.SUCCESS_REDIRECT_URL || "http://localhost:5173/shop/success";
    res.redirect(`${successUrl}?orderId=${orderId}`);
  } catch (error) {
    console.error("处理支付宝同步回调失败:", error);
    // 出错时跳转到首页
    const homeUrl = process.env.HOME_REDIRECT_URL || "http://localhost:5173/shop";
    res.redirect(homeUrl);
  }
});

// 查询订单状态接口（前端轮询使用）
app.get("/api/order-status", async (req, res) => {
  const { orderId } = req.query;
  if (!orderId) {
    return res.status(400).json({ success: false, message: "缺少订单号" });
  }

  try {
    // 查询订单和对应的序列号
    const [rows] = await dbPool.query(
      `SELECT o.status, o.paid_at, s.soft as serialNumber
       FROM Orders o
       LEFT JOIN Sj_Soft s ON s.order_id = o.order_id
       WHERE o.order_id = ?`,
      [orderId],
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "订单不存在" });
    }

    const order = rows[0];
    res.json({
      success: true,
      status: order.status,
      paid_at: order.paid_at,
      serialNumber: order.status === "paid" ? order.serialNumber : null,
    });
  } catch (error) {
    console.error("查询订单状态失败:", error);
    res.status(500).json({ success: false, message: "查询失败" });
  }
});

// 启动服务器
// 启动服务器前，测试数据库连接
app.listen(port, async () => {
  try {
    const connection = await dbPool.getConnection();
    console.log("数据库连接成功！");
    connection.release(); // 释放连接
  } catch (error) {
    console.error("数据库连接失败:", error);
  }
  console.log(`服务器正在监听 http://localhost:${port}`);
});
