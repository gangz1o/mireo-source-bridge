# Mireo Source Bridge — 通用觅乐（Mireo）音源转换与管理平台

一个**零外部依赖**的开源自托管服务，提供内置 **Web 管理转换台**，同一仓库同时支持 **Docker / Node.js、腾讯云 EdgeOne Pages、阿里云 ESA Pages、Cloudflare Workers** 四种部署方式，让用户把任意 **洛雪音乐（LX Music）`.js` 自定义音源** 或 **通用 HTTP 取流接口** 转换成符合 **[Mireo Open Source API v1](https://openapi.mmusic.vip/)**（OpenAPI 3.1.0）规范的音源服务，直接导入 Mireo（iOS / iPadOS / macOS）。

[![Deploy with EdgeOne Pages](https://pages.edgeone.ai/128.png)](https://console.edgeone.ai/pages/deploy?repository=https://github.com/gangz1o/mireo-source-bridge)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/gangz1o/mireo-source-bridge)

---

## 四种部署方式对比

| 部署方式 | 国内直连体验 | 洛雪 `.js` 转换能力 | 持久化存储 | 适用人群 |
|---|---|---|---|---|
| **Docker / Node.js** | 极佳（自选国内/亚洲节点，免备案可直连 IP） | **完整 VM 沙箱**（兼容含加密/混淆的任意 `.js`） | 本地 `./data/config.json` | 有 NAS / 轻量服务器 / 1Panel 的用户（最稳最全） |
| **腾讯云 EdgeOne Makers** | 优秀（国际版亚太优化免备案；国内版大陆节点需备案） | 零 `eval` 静态转换（完美支持 CIT 等标准 API 类 `.js`）+ 通用 HTTP 模板 | **EdgeOne Blob（强一致、免审批自动创建）** | 零服务器、面向国内直连用户 |
| **阿里云 ESA Pages** | 优秀（国内节点极多，大陆加速需域名备案） | 零 `eval` 静态转换 + 通用 HTTP 模板 | 阿里云 EdgeKV（命名空间 `mireo_kv`） | 已有阿里云备案域名 & ESA 套餐用户 |
| **Cloudflare Workers** | 一般（建议绑定自定义域名） | 零 `eval` 静态转换 + 通用 HTTP 模板 | Cloudflare KV（自动置备 `MIREO_KV`） | 零配置免费海外一键部署 |

---

## 方式一：腾讯云 EdgeOne Makers / Pages 一键部署（免审批、开箱即用）

仓库已内置 [`edgeone.json`](./edgeone.json) 与 [`cloud-functions/`](./cloud-functions/) 云函数路由（`/v1/*`、`/admin/api/*`、`/health`，前端静态页面直接托管 `./public`），持久化使用 **EdgeOne Blob（`@edgeone/pages-blob`，强一致性）**，**首次访问自动创建存储空间，无需在控制台申请或手动绑定 KV**。

1. 点击上方 **Deploy with EdgeOne Pages** 按钮，或在 EdgeOne 控制台 → **Pages** → **导入 Git 仓库**（输出目录保持 `public`）。
2. 部署完成后直接打开分配的域名，按向导设置管理员密码并粘贴你的 `.js` 链接即可使用！
3. 正式接入觅乐（Mireo）客户端时，在项目控制台绑定你的自定义域名即可（避免预览链接的临时令牌过期）。

---

## 方式二：阿里云 ESA Pages 部署

仓库已内置 [`esa.jsonc`](./esa.jsonc)（声明了 `assets: ./public`、`entry: ./esa/index.js` 和 `edgeFunctionFirst`）与 [`esa/index.js`](./esa/index.js)。

1. 在阿里云 **ESA 控制台 → 边缘存储（EdgeKV）** 创建一个名为 **`mireo_kv`** 的命名空间（如自定义其他名称，可在环境变量配置 `ESA_KV_NAMESPACE`）。
2. 进入 **ESA 控制台 → 函数和 Pages → 创建项目**，关联你的 GitHub 仓库（ESA 会自动读取根目录的 `esa.jsonc`，无需填写构建命令）。
3. 绑定自定义域名并等待部署完成，打开浏览器访问首页完成管理员初始化即可。

---

## 方式三：Cloudflare Workers 一键部署

仓库已内置 [`wrangler.jsonc`](./wrangler.jsonc) 与 [`cf/worker.mjs`](./cf/worker.mjs)。

- **一键部署**：推送到 GitHub（公开前请移除 `wrangler.jsonc` 中可能写入的个人 KV `id`），点击顶部 **Deploy to Cloudflare** 按钮，Cloudflare 会自动创建并绑定 `MIREO_KV`。
- **CLI 本地测试 / 部署**：
  ```bash
  npm run cf:dev      # 本地模拟 Workers + KV
  npm run cf:deploy   # 部署到当前 Cloudflare 账号
  ```

---

## 方式四：Docker / Node.js 全功能部署（推荐自建服务器 / NAS）

```bash
# Docker Compose 一键启动（配置持久化在 ./data）
docker compose up -d --build

# 或本机 Node.js 18+ 直接运行
npm start
```

### 发布 Release 自动构建多架构 Docker 镜像
在 GitHub 创建并发布新的 **Release**（如 `v1.0.0`，或手动触发 Actions）时，[`.github/workflows/docker-publish.yml`](./.github/workflows/docker-publish.yml) 会自动构建 `linux/amd64` + `linux/arm64` 镜像到 GHCR（正式版自动更新 `latest`，预发布版不覆盖 `latest`）：

```bash
docker run -d \
  --name mireo-source-bridge \
  --restart unless-stopped \
  -p 8787:8787 \
  -v $(pwd)/data:/app/data \
  ghcr.io/gangz1o/mireo-source-bridge:latest
```

---

## 官方 CLI 契约自检

```bash
curl -fsSL https://openapi.mmusic.vip/v1/mireo-source-check.mjs -o mireo-source-check.mjs
node mireo-source-check.mjs --config ./mireo-source.mireosource --query "周杰伦"
```
