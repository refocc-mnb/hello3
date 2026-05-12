# SSO 认证项目文档

## 1. 项目结构

当前项目由一个 Nuxt 前端和两个 Express 后端组成：

```text
Nuxt 前端
  /shop/       业务首页
  /shop/auth   认证中心页面

认证中心后端
  backend/auth-server.cjs
  默认端口 3001

业务系统后端
  backend/business-server.cjs
  默认端口 3002

JSON 数据
  backend/data/auth-store.json
  backend/data/business-store.json
```

## 2. 页面职责

### 业务首页 `/shop/`

文件：

```text
app/pages/index.vue
```

职责：

- 展示用户头像。
- 页面加载时请求业务后端检查业务 session。
- 如果已登录，头像显示用户名首字母。
- 如果未登录，头像显示 `public/fav.jpg`。
- 点击头像后发起 SSO 登录流程。

前端状态：

```ts
username: string | null
sessionLoaded: boolean
loading: boolean
message: string
```

### 认证页面 `/shop/auth`

文件：

```text
app/pages/auth.vue
app/components/GoogleAuthForm.vue
```

职责：

- 加载 CSRF token。
- 检查认证中心 `sid` session。
- 如果已有 `sid`，显示当前用户和“继续 / 切换其他用户”。
- 如果没有 `sid`，显示登录/注册表单。
- 登录或注册成功后，请求认证中心生成一次性 `code`。
- 通过 POST Form 把 `code + status` 发送回业务后端 callback。

## 3. 整体流程图

```mermaid
sequenceDiagram
  participant User as 用户浏览器
  participant AppFE as 业务前端 /shop/
  participant Biz as 业务后端 :3002
  participant AuthFE as 认证前端 /shop/auth
  participant Auth as 认证后端 :3001

  User->>AppFE: 打开 /shop/
  AppFE->>Biz: POST /biz-api/session
  Biz-->>AppFE: 当前业务用户或 null

  User->>AppFE: 点击头像
  AppFE->>Biz: POST /biz-api/start-auth
  Biz-->>AppFE: action + redirect_uri + status
  AppFE->>Auth: POST Form /auth-api/entry
  Auth->>Biz: POST /biz-api/status/verify
  Biz-->>Auth: status 是否有效
  Auth-->>User: 303 跳转 /shop/auth?redirect_uri=...&status=...

  User->>AuthFE: 打开认证页
  AuthFE->>Auth: POST /auth-api/csrf
  Auth-->>AuthFE: csrf_token
  AuthFE->>Auth: POST /auth-api/session
  Auth-->>AuthFE: 当前认证用户或 null

  alt 没有 sid
    User->>AuthFE: 输入账号密码
    AuthFE->>Auth: POST /auth-api/login 或 register
    Auth-->>AuthFE: Set-Cookie sid
  end

  AuthFE->>Auth: POST /auth-api/authorize
  Auth->>Biz: POST /biz-api/status/verify
  Biz-->>Auth: status 有效
  Auth-->>AuthFE: action + code + status
  AuthFE->>Biz: POST Form /biz-api/callback
  Biz->>Auth: POST /auth-api/token
  Auth-->>Biz: username
  Biz-->>User: Set-Cookie biz_session + 303 回 /shop/
```

## 4. 前端交互流程

### 4.1 业务首页加载

```mermaid
flowchart TD
  A[进入 /shop/] --> B[显示头像骨架]
  B --> C[POST /biz-api/session]
  C --> D{是否有 biz_session}
  D -->|有| E[头像显示用户名首字母]
  D -->|无| F[头像显示 fav.jpg]
```

请求：

```http
POST http://当前host:3002/biz-api/session
```

响应：

```json
{
  "authenticated": true,
  "username": "admin"
}
```

或：

```json
{
  "authenticated": false,
  "username": null
}
```

### 4.2 点击头像发起认证

```mermaid
flowchart TD
  A[点击头像] --> B[POST /biz-api/start-auth]
  B --> C[业务后端生成 status]
  C --> D[设置 biz_auth_status Cookie]
  D --> E[返回 POST Form 参数]
  E --> F[前端自动提交 POST Form 到认证后端]
```

请求：

```http
POST http://当前host:3002/biz-api/start-auth
Content-Type: application/json
```

请求体：

```json
{
  "return_url": "http://当前host/shop/"
}
```

响应：

```json
{
  "action": "http://当前host:3001/auth-api/entry",
  "fields": {
    "redirect_uri": "http://当前host:3002/biz-api/callback",
    "status": "status_xxx"
  }
}
```

浏览器随后自动提交：

```html
<form method="POST" action="http://当前host:3001/auth-api/entry">
  <input name="redirect_uri" value="http://当前host:3002/biz-api/callback">
  <input name="status" value="status_xxx">
</form>
```

## 5. 认证中心前端流程

```mermaid
flowchart TD
  A[进入 /shop/auth] --> B[POST /auth-api/csrf]
  B --> C[保存 csrf_token 到前端内存]
  C --> D[POST /auth-api/session]
  D --> E{是否有 sid}
  E -->|有| F[显示已登陆用户]
  E -->|无| G[显示登录/注册表单]
  G --> H[提交登录/注册]
  H --> I[携带 X-CSRF-Token 请求认证后端]
  I --> J[认证后端设置 sid]
  J --> K[POST /auth-api/authorize]
  F --> K
  K --> L[返回 code + status]
  L --> M[POST Form 回业务 callback]
```

## 6. 业务后端接口

业务后端文件：

```text
backend/business-server.cjs
```

默认地址：

```text
http://当前host:3002
```

### 6.1 查询业务 session

```http
POST /biz-api/session
```

Cookie：

```http
biz_session=...
```

响应：

```json
{
  "authenticated": true,
  "username": "admin"
}
```

### 6.2 发起认证

```http
POST /biz-api/start-auth
Content-Type: application/json
```

请求体：

```json
{
  "return_url": "http://当前host/shop/"
}
```

后端行为：

- 生成随机 `status`。
- 保存到 `business-store.json`。
- 设置临时 Cookie `biz_auth_status`。
- 返回认证中心 POST Form 参数。

响应：

```json
{
  "action": "http://当前host:3001/auth-api/entry",
  "fields": {
    "redirect_uri": "http://当前host:3002/biz-api/callback",
    "status": "status_xxx"
  }
}
```

Set-Cookie：

```http
biz_auth_status=status_xxx; HttpOnly; SameSite=Lax; Path=/; Max-Age=300
```

### 6.3 校验 status

认证中心会调用该接口，确认 `status` 是否真实由业务后端生成。

```http
POST /biz-api/status/verify
Content-Type: application/json
```

请求体：

```json
{
  "status": "status_xxx",
  "redirect_uri": "http://当前host:3002/biz-api/callback"
}
```

响应：

```json
{
  "ok": true
}
```

校验内容：

- `status` 是否存在。
- 是否过期。
- 是否已使用。
- `redirect_uri` 是否一致。

### 6.4 业务 callback

认证前端通过 POST Form 提交到该接口。

```http
POST /biz-api/callback
Content-Type: application/x-www-form-urlencoded
```

表单字段：

```text
code=code_xxx
status=status_xxx
```

Cookie：

```http
biz_auth_status=status_xxx
```

后端行为：

- 校验 POST 的 `status` 和 Cookie 中的 `biz_auth_status` 是否一致。
- 校验 `status` 是否存在、过期、已使用。
- 请求认证后端 `/auth-api/token`。
- 成功后创建业务 session。
- 设置 `biz_session`。
- 清除 `biz_auth_status`。
- 303 跳回 `return_url`。

Set-Cookie：

```http
biz_session=biz_xxx; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400
```

## 7. 认证后端接口

认证后端文件：

```text
backend/auth-server.cjs
```

默认地址：

```text
http://当前host:3001
```

### 7.1 获取 CSRF token

```http
POST /auth-api/csrf
```

响应：

```json
{
  "csrf_token": "csrf_xxx"
}
```

Set-Cookie：

```http
auth_csrf=csrf_xxx; HttpOnly; SameSite=Lax; Path=/
```

### 7.2 认证入口

```http
POST /auth-api/entry
Content-Type: application/x-www-form-urlencoded
```

表单字段：

```text
redirect_uri=http://当前host:3002/biz-api/callback
status=status_xxx
```

后端行为：

- 校验 `redirect_uri` 来源是否合法。
- 请求业务后端 `/biz-api/status/verify`。
- 校验 `status` 是否真实存在。
- 303 跳转到认证前端 `/shop/auth`。

跳转地址：

```text
http://当前host/shop/auth?redirect_uri=...&status=...
```

### 7.3 查询认证 session

```http
POST /auth-api/session
```

Cookie：

```http
sid=...
```

响应：

```json
{
  "authenticated": true,
  "username": "admin"
}
```

### 7.4 登录

```http
POST /auth-api/login
Content-Type: application/json
X-CSRF-Token: csrf_xxx
```

请求体：

```json
{
  "username": "admin",
  "password": "123456"
}
```

响应：

```json
{
  "sid": "sid_xxx",
  "username": "admin"
}
```

Set-Cookie：

```http
sid=sid_xxx; HttpOnly; SameSite=Lax; Path=/
```

### 7.5 注册

```http
POST /auth-api/register
Content-Type: application/json
X-CSRF-Token: csrf_xxx
```

请求体：

```json
{
  "username": "new_user",
  "password": "123456"
}
```

响应：

```json
{
  "sid": "sid_xxx",
  "username": "new_user"
}
```

### 7.6 授权生成 code

```http
POST /auth-api/authorize
Content-Type: application/json
```

请求体：

```json
{
  "redirect_uri": "http://当前host:3002/biz-api/callback",
  "status": "status_xxx"
}
```

Cookie：

```http
sid=sid_xxx
```

后端行为：

- 校验 `redirect_uri` 是否合法。
- 调用业务后端 `/biz-api/status/verify` 校验 `status`。
- 检查 `sid` 是否有效。
- 生成一次性 `code`。
- `code` 有效期 5 分钟。
- `code` 绑定 `redirect_uri`。

响应：

```json
{
  "action": "http://当前host:3002/biz-api/callback",
  "fields": {
    "code": "code_xxx",
    "status": "status_xxx"
  }
}
```

### 7.7 code 换用户名

业务后端调用该接口。

```http
POST /auth-api/token
Content-Type: application/json
```

请求体：

```json
{
  "code": "code_xxx",
  "redirect_uri": "http://当前host:3002/biz-api/callback"
}
```

校验内容：

- `code` 是否存在。
- `code` 是否过期。
- `code` 是否已使用。
- `redirect_uri` 是否一致。

响应：

```json
{
  "username": "admin"
}
```

### 7.8 退出认证中心

```http
POST /auth-api/logout
X-CSRF-Token: csrf_xxx
```

后端行为：

- 删除认证中心 `sid` session。
- 清除 `sid` Cookie。
- 清除 `auth_csrf` Cookie。

响应：

```json
{
  "ok": true
}
```

## 8. 后端架构

```mermaid
flowchart LR
  subgraph Frontend[Nuxt 前端]
    Index[/shop/ 业务首页]
    AuthPage[/shop/auth 认证页面]
  end

  subgraph Business[业务后端 :3002]
    BizSession[/biz-api/session]
    StartAuth[/biz-api/start-auth]
    VerifyStatus[/biz-api/status/verify]
    Callback[/biz-api/callback]
    BizStore[(business-store.json)]
  end

  subgraph Auth[认证后端 :3001]
    Csrf[/auth-api/csrf]
    Entry[/auth-api/entry]
    AuthSession[/auth-api/session]
    Login[/auth-api/login]
    Register[/auth-api/register]
    Authorize[/auth-api/authorize]
    Token[/auth-api/token]
    AuthStore[(auth-store.json)]
  end

  Index --> BizSession
  Index --> StartAuth
  StartAuth --> BizStore
  StartAuth --> Entry
  Entry --> VerifyStatus
  Entry --> AuthPage
  AuthPage --> Csrf
  AuthPage --> AuthSession
  AuthPage --> Login
  AuthPage --> Register
  AuthPage --> Authorize
  Authorize --> VerifyStatus
  Authorize --> AuthStore
  Authorize --> Callback
  Callback --> Token
  Callback --> BizStore
  Token --> AuthStore
```

## 9. 数据结构

### 9.1 认证中心数据

文件：

```text
backend/data/auth-store.json
```

结构：

```json
{
  "users": {
    "admin": {
      "username": "admin",
      "password": "123456"
    }
  },
  "sessions": {
    "sid_xxx": {
      "sid": "sid_xxx",
      "username": "admin",
      "created_at": 123456789,
      "expires_at": 123999999
    }
  },
  "codes": {
    "code_xxx": {
      "code": "code_xxx",
      "username": "admin",
      "redirect_uri": "http://当前host:3002/biz-api/callback",
      "used": false,
      "created_at": 123456789,
      "expires_at": 123457089
    }
  }
}
```

### 9.2 业务系统数据

文件：

```text
backend/data/business-store.json
```

结构：

```json
{
  "users": {
    "admin": {
      "username": "admin"
    }
  },
  "sessions": {
    "biz_xxx": {
      "session_id": "biz_xxx",
      "username": "admin",
      "created_at": 123456789,
      "expires_at": 123999999
    }
  },
  "statuses": {
    "status_xxx": {
      "status": "status_xxx",
      "return_url": "http://当前host/shop/",
      "redirect_uri": "http://当前host:3002/biz-api/callback",
      "used": false,
      "created_at": 123456789,
      "expires_at": 123457089
    }
  }
}
```

## 10. Cookie 说明

| Cookie | 所属服务 | 作用 | HttpOnly | SameSite |
| --- | --- | --- | --- | --- |
| `sid` | 认证中心 | 认证中心登录态 | 是 | Lax |
| `auth_csrf` | 认证中心 | CSRF token 绑定 | 是 | Lax |
| `biz_session` | 业务系统 | 业务系统登录态 | 是 | Lax |
| `biz_auth_status` | 业务系统 | 绑定本次认证请求和浏览器会话 | 是 | Lax |

## 11. 安全设计

当前已经实现：

- 认证中心和业务系统 session 分离。
- 业务系统使用 `status` 防止伪造 callback。
- `status` 绑定临时 HttpOnly Cookie。
- 认证中心在 entry 和 authorize 阶段校验业务 `status` 是否真实存在。
- 认证中心使用一次性 `code`。
- `code` 有效期 5 分钟。
- `code` 绑定 `redirect_uri`。
- 登录、注册、退出接口使用 CSRF token。
- 前端不保存 session 或长期 token。

仍需增强：

- 密码应使用 bcrypt 或 argon2 哈希。
- JSON 文件应替换为数据库或 Redis。
- 生产环境必须使用 HTTPS。
- Cookie 生产环境应增加 `Secure`。
- CORS 应改成明确域名白名单。
- 登录和注册应增加限流。
- `return_url` 应增加白名单校验。
- 错误页面应用户友好化。

## 12. 启动命令

认证中心后端：

```bash
npm run auth
```

业务系统后端：

```bash
npm run business
```

Nuxt 前端：

```bash
npm run dev
```
