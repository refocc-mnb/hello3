# 项目文档

## 技术栈

- Nuxt：用于构建 SSG 静态页面。
- Nuxt UI：用于统一页面组件和交互样式。
- Tailwind CSS：用于页面布局和视觉样式。
- SEO：通过 Nuxt 页面元信息、语义化 HTML、静态生成、`robots.txt`、站点图和规范链接提升搜索引擎收录质量。

## 项目结构

```text
hello3/
├── app/
│   ├── app.vue                 # Nuxt 根组件
│   ├── assets/
│   │   └── css/main.css        # Tailwind CSS 与 Nuxt UI 样式入口
│   └── pages/
│       ├── auth.vue            # 用户登录/注册 UI 页面
│       ├── index.vue           # SSG 首页
│       └── submit.php.vue      # 提交/支付页面
├── public/
│   ├── fav.jpg                 # 网站图标
│   ├── pay.jpg                 # 静态图片资源
│   └── robots.txt              # 搜索引擎抓取规则
├── nuxt.config.ts              # Nuxt 配置，包含 baseURL 与 head 配置
├── package.json                # 项目脚本与依赖
└── README.md                   # 项目文档
```

## 页面流程

```mermaid
flowchart TD
  A[用户访问 SSG 页面] --> B[Nuxt 渲染静态页面]
  B --> C[用户进入登录/注册页面]
  C --> D[UAuthForm 收集表单输入]
  D --> E[前端校验必填项和确认密码]
  E --> F[展示校验结果]
```

## 登录/注册页面

`app/pages/auth.vue` 使用 Nuxt UI 的 `UAuthForm` 构建登录和注册表单。页面支持登录/注册模式切换，并在前端完成基础校验：

- 登录：校验用户名和密码是否填写。
- 注册：校验用户名、密码和确认密码是否填写，并确认两次密码一致。
- 当前页面不包含接口请求、会话存储或后端认证逻辑。

## SEO 要求

- 每个页面设置独立的 `title`、`description` 和 canonical URL。
- 使用语义化标签，例如 `main`、`section`、`h1`、`button`。
- 图片必须设置准确的 `alt` 文本。
- SSG 页面应避免依赖首屏异步数据后才展示核心内容。
- 静态资源路径需要兼容 `nuxt.config.ts` 中的 `baseURL: '/shop/'`。

## 开发命令

- `npm install`：安装依赖。
- `npm run dev`：启动本地开发服务。
- `npm run build`：构建生产版本。
- `npm run generate`：生成静态页面。
- `npm run preview`：本地预览生产构建。
