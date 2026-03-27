# 自动在线商品发货平台

一个集成了云端协同、检索增强生成(RAG)技术的自动在线商品发货平台，支持支付宝支付和自动发货功能。

## 项目结构

```
.
├── client/          # 前端应用 (React + Vite)
├── server/          # 后端服务 (Node.js + Express)
├── .env.example     # 环境变量模板
└── README.md        # 项目文档
```

## 快速开始

### 前置要求

- Node.js 14+
- MySQL 5.7+
- npm 或 yarn

### 环境配置

1. 复制环境变量模板文件：

```bash
cp server/.env.example server/.env
```

2. 编辑 `server/.env` 文件，填入实际的配置信息：

```env
# 数据库配置
DB_HOST=your_db_host
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_DATABASE=your_database_name

# 支付宝配置（如需支付功能）
APP_ID=your_alipay_app_id
ALIPAY_PUBLIC_KEY=your_alipay_public_key
APP_PRIVATE_KEY=your_app_private_key

# 回调地址
NOTIFY_URL=https://your-domain.com/api/notify
RETURN_URL=https://your-domain.com/shop/success
SUCCESS_REDIRECT_URL=https://your-domain.com/shop/success
HOME_REDIRECT_URL=https://your-domain.com/shop

# Session 密钥
SESSION_SECRET=your_session_secret

# CORS 配置
CORS_ORIGIN=https://your-domain.com
```

### 安装依赖

**后端：**
```bash
cd server
npm install
```

**前端：**
```bash
cd client
npm install
```

### 启动应用

**后端服务（运行在 3001 端口）：**
```bash
cd server
npm start
```

**前端开发服务器（运行在 5173 端口）：**
```bash
cd client
npm run dev
```

## API 文档

详见 `server/API_DOC.md`

主要接口：
- `GET /` - 服务器状态检查
- `POST /api/create-order` - 创建订单
- `POST /api/notify` - 支付宝异步回调
- `GET /api/order-status` - 查询订单状态
- `GET /api/search-order` - 订单/序列号查询

## 测试

运行 API 测试脚本：

```bash
cd server
python test_api.py
```

## 功能特性

- ✅ 云端协同工作流
- ✅ RAG 智能检索增强
- ✅ 支付宝集成支付
- ✅ 自动发货系统
- ✅ 订单管理
- ✅ 序列号管理

## 部署

### 生产环境配置

1. 更新 `.env` 文件中的生产环境地址
2. 配置 CORS 白名单
3. 使用 HTTPS 和安全的 Session 密钥
4. 配置数据库备份策略

### 使用 IIS 反向代理

前端和后端可通过 IIS 反向代理部署在同一域名下。

### Docker 部署

创建 `Dockerfile`（后端）：

```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY server/package*.json ./
RUN npm install --production
COPY server/ .
EXPOSE 3001
CMD ["npm", "start"]
```

创建 `docker-compose.yml`：

```yaml
version: '3.8'
services:
  backend:
    build: .
    ports:
      - "3001:3001"
    environment:
      - DB_HOST=mysql
      - DB_USER=root
      - DB_PASSWORD=${DB_PASSWORD}
      - DB_DATABASE=shop
    depends_on:
      - mysql

  mysql:
    image: mysql:5.7
    environment:
      - MYSQL_ROOT_PASSWORD=${DB_PASSWORD}
      - MYSQL_DATABASE=shop
    volumes:
      - mysql_data:/var/lib/mysql
    ports:
      - "3306:3306"

volumes:
  mysql_data:
```

启动容器：

```bash
docker-compose up -d
```

### Linux/Ubuntu 部署

1. **安装依赖**：
```bash
sudo apt-get update
sudo apt-get install nodejs npm mysql-server
```

2. **克隆项目**：
```bash
git clone <your-repo-url>
cd auto-shop-platform
```

3. **配置环境**：
```bash
cp server/.env.example server/.env
# 编辑 .env 文件
nano server/.env
```

4. **安装依赖并启动**：
```bash
cd server
npm install
npm start
```

5. **使用 PM2 管理进程**：
```bash
npm install -g pm2
pm2 start index.js --name "shop-backend"
pm2 save
pm2 startup
```

6. **配置 Nginx 反向代理**：
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location /api {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        proxy_pass http://localhost:5173;
        proxy_set_header Host $host;
    }
}
```

### Windows 部署

1. **安装 Node.js 和 MySQL**
2. **配置环境变量**：
```bash
copy server\.env.example server\.env
# 编辑 .env 文件
```

3. **启动服务**：
```bash
cd server
npm install
npm start
```

4. **使用 IIS 配置反向代理**（参考 IIS 官方文档）

## 数据库初始化

创建必要的表结构。在 MySQL 中执行：

```sql
-- 订单表
CREATE TABLE Orders (
  order_id VARCHAR(50) PRIMARY KEY,
  customer_phone VARCHAR(20),
  order_date DATETIME,
  total_amount DECIMAL(10, 2),
  status VARCHAR(20),
  paid_at DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 序列号表
CREATE TABLE Sj_Soft (
  id INT AUTO_INCREMENT PRIMARY KEY,
  soft VARCHAR(100) UNIQUE,
  order_id VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES Orders(order_id)
);

-- 创建索引
CREATE INDEX idx_order_id ON Orders(order_id);
CREATE INDEX idx_customer_phone ON Orders(customer_phone);
CREATE INDEX idx_soft ON Sj_Soft(soft);
```

## 常见问题

### Q: 支付宝密钥如何获取？
A: 登录支付宝开放平台，在应用管理中生成应用私钥和支付宝公钥。

### Q: 如何修改支付金额？
A: 编辑 `server/index.js` 中的 `totalAmount` 变量。

### Q: 如何自定义序列号格式？
A: 修改 `server/index.js` 中的序列号生成逻辑。

### Q: 前端无法连接后端？
A: 检查 `.env` ��的 `CORS_ORIGIN` 配置，确保与前端域名一致。

### Q: 支付宝回调不工作？
A: 确保 `NOTIFY_URL` 是公网可访问的地址，并在支付宝后台配置正确。

## 安全建议

- 不要将 `.env` 文件提交到版本控制
- 定期更新依赖包
- 使用强密码和密钥
- 启用 HTTPS
- 定期备份数据库
- 限制数据库访问权限
- 使用 WAF 防护前端应用
- 定期审计日志

## 许可证

MIT

## 贡献

欢迎提交 Issue 和 Pull Request！

## 联系方式

如有问题，请通过 GitHub Issues 联系我们。
