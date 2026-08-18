# GotYourFiles

这是一个基于 [Next.js](https://nextjs.org) 的项目，用于展示项目列表、浏览目录并提供下载与下载日志查询功能。

## 快速开始

先确认你的使用场景：

- 只需要维护项目列表数据：不需要 Node.js / npm，直接编辑 `lib/projects.config.json` 即可
- 需要在本地运行项目：需要先安装 Node.js（会自带 npm）

### 1) 安装 Node.js

- 推荐版本：Node.js 20 LTS 或以上
- 官方下载地址：https://nodejs.org/

安装完成后，打开终端执行：

```bash
node -v
npm -v
```

能看到版本号就说明安装成功。

### 2) 安装项目依赖

进入项目目录后执行：

```bash
npm install
```

### 3) 启动开发环境

```bash
npm run dev
```
在浏览器打开 [http://localhost:3000](http://localhost:3000) 查看页面。

## 常用命令

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## 修改项目数据

项目数据配置文件在：

- `lib/projects.config.json`（首次运行自动从 example 生成）

可以用任意文本编辑器直接修改这个 JSON 文件（记事本、TextEdit、VS Code 等都可以），
也可以在网页上编辑：用 `http://localhost:3000/projects/settings` 打开"项目配置"页面
（该页面仅允许在运行服务器的本机访问）。

主要字段如下：

- `projectsZh[]`、`projectsEn[]`
  - `id`: 项目标识（用于路由）
  - `title`: 项目标题
  - `description`: 项目描述
  - `tags`: 标签数组
  - `link`: 项目根路径
    - 推荐写**相对路径**（如 `projects/webox`），会自动解析到 `PROJECTS_BASE_DIR` 下；
    - 也兼容**绝对路径**（老配置）。
- `directoryEntryIgnoreRules`
  - `exactNames`: 精确忽略的文件名
  - `startsWith`: 按前缀忽略（例如 `.`）

注意事项：

- 必须保持 JSON 格式合法（逗号、引号、括号正确）
- 建议不要随意修改 `id`，避免已有链接失效

## 部署者需要知道的事

- **项目路径映射**：默认部署基准目录是项目根目录下的 `data/`。相对路径 `projects/webox`
  会解析为 `<项目根>/data/projects/webox`。你可以直接把工程放进去，或用符号链接：
  ```bash
  mkdir -p data/projects
  ln -s /你的真实路径/WeBox data/projects/webox
  ```
  想换基准目录，设置环境变量 `PROJECTS_BASE_DIR` 即可。
- **启动自检**：访问 `http://localhost:3000/api/system/health` 可一次查看所有项目
  根路径是否存在（缺失的会在列表里标记 `exists: false`）。
- **环境变量**：`NEXT_PUBLIC_SITE_URL`（站点 URL）、`PROJECTS_BASE_DIR`（项目基准目录）、
  `ALLOW_PRIVATE_CRAWL=1`（图片抓取允许抓内网地址，默认禁止）。
- **安全模型**：本工具按"纯局域网使用"设计——下载、压缩、图片抓取、LAN 消息等接口
  仅允许局域网/本机来源访问；配置、下载日志、git 提交等管理功能仅允许本机访问。

## 目录说明

- `app/`: 页面与 API 路由
- `components/`: 前端组件
- `lib/`: 数据与工具逻辑
- `lib/projects.config.json`: 项目配置数据源

## 技术栈

- Next.js
- React
- TypeScript
- Tailwind CSS
