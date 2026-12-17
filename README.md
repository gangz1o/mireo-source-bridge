# Mireo Source Bridge — 通用觅乐（Mireo）音源转换与管理平台

一个**零外部依赖**（仅 EdgeOne Makers 云函数按需引入 `@edgeone/pages-blob`）的开源自托管服务，提供内置 **Web 管理转换台**，同一仓库同时支持 **Docker / Node.js、Cloudflare Workers、腾讯云 EdgeOne Makers、阿里云 ESA Pages** 四种部署方式，让用户把任意 **洛雪音乐（LX Music）`.js` 自定义音源** 或 **通用 HTTP 取流接口** 转换成符合 **[Mireo Open Source API v1](https://openapi.mmusic.vip/)**（OpenAPI 3.1.0）规范的音源服务，直接导入 **Mireo（觅乐）** iOS / iPadOS / macOS 客户端。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/gangz1o/mireo-source-bridge)
[![Deploy with EdgeOne Pages](https://pages.edgeone.ai/128.png)](https://console.edgeone.ai/pages/deploy?repository=https://github.com/gangz1o/mireo-source-bridge)

---

## 怎么选？官方推荐路线（基于真机实测）

不同部署方式在**冷启动速度、备案要求、洛雪 `.js` 兼容性**上差异很大，建议按下面优先级选择：

1. **🥇 首选（最快、最稳、100% 兼容）：Docker / Node.js 自托管（NAS / 飞牛 / 1Panel / 轻量服务器）**
   - **实测体感**：常驻进程 **0 冷启动**，搜歌 + 取流通常 **100~300ms 秒开**。
   - **最强兼容**：内置完整 Node `vm` 沙箱，支持**任意带加密/混淆的洛雪 `.js` 音源**。
   - **免域名免备案**：觅乐原生支持 `http://公网IP:8787` 或局域网地址，家里有 NAS 或一台低配服务器直接一把梭。

2. **🥈 零服务器首选（免费、快、免备案）：Cloudflare Workers + 自定义域名**
   - **实测体感**：V8 边缘原生 **~2ms 启动**，无 Node 云函数冷启动，自动置备 KV、零审批。
   - **建议**：免费自带 `*.workers.dev`，但国内访问容易波动，**强烈建议在 Cloudflare 免费绑定一个自己的未备案域名**（关闭后访问极稳）。
   - **注意**：Workers 禁止动态执行 JS，采用内置静态解析器，完美支持 CIT 等标准 HTTP 接口类 `.js` 及通用 HTTP 模板；若音源脚本做了重度混淆/自定义签名，请选 Docker 版。

3. **🥉 腾讯云 EdgeOne Makers（免审批，但需绑自定义域名）**
   - 本项目已改用 `cloud-functions/` + **强一致 Blob 存储（`@edgeone/pages-blob`）**，**免 KV 审批、零控制台配置**。
   - **实测注意点**：
     - 自带的预览域名（`*.edgeone.run` / `*.edgeone.dev`）有网关拦截（返回 `401`），**不能直接给觅乐 App 连接，必须绑定自定义域名**；
     - 若无 ICP 备案域名，部署时请务必选择 **`overseas`（海外/全球不含中国大陆）** 区域，即可免备案绑定域名；
     - 海外区 Node.js 云函数实测存在明显冷启动与跨境回源延迟（复用连接约 `0.8s`，冷启动 `2~5s`），体感慢于 Docker 与 Cloudflare Workers。

4. **阿里云 ESA Pages（适合已有阿里云已备案域名的用户）**
   - V8 边缘函数响应快，但需在控制台手动创建名为 `mireo_kv` 的 EdgeKV 命名空间（按量计费）并绑定自定义域名（大陆节点加速需 ICP 备案）。

---

## 四种部署方式详细对比

| 维度 | Docker / Node.js（推荐） | Cloudflare Workers（零服务器推荐） | 腾讯云 EdgeOne Makers | 阿里云 ESA Pages |
|---|---|---|---|---|
| **响应速度 / 冷启动** | **极快（0 冷启动，~100~300ms）** | **快（V8 ~2ms 启动）** | 偏慢（海外 Node 云函数 ~0.8s，冷启动 2~5s） | 快（V8 边缘函数） |
| **域名与 ICP 备案** | **免域名、免备案**（支持 IP 直连） | **免备案**（建议绑自定义域名防波动） | `overseas` 免备案；`global`/大陆需备案（**必绑自定义域名**） | 大陆加速需备案（**必绑自定义域名**） |
| **洛雪 `.js` 兼容性** | **近 100%**（Node `vm` 沙箱） | 静态解析标准 `.js` + HTTP 模板 | 静态解析标准 `.js` + HTTP 模板 | 静态解析标准 `.js` + HTTP 模板 |
| **存储与开通成本** | 本地 `./data/config.json`（免费） | CF KV（一键部署自动创建，免费） | EdgeOne Blob（**自动创建免审批**，强一致） | 阿里云 EdgeKV（需手动建 `mireo_kv`） |
| **国内音乐接口风控** | 低（国内/亚太 IP 最稳） | 偶发（海外边缘节点） | 偶发（海外区回源） | 低（大陆节点） |

---

## 避坑指南（导入觅乐必看）

1. **为什么不要填预览域名到觅乐 App？**
   - 觅乐（Mireo）客户端为保护凭据安全，**强制禁止所有 API 3xx 重定向**，也不会携带浏览器 Cookie。
   - EdgeOne 的 `*.edgeone.run` / `*.edgeone.dev` 以及阿里云 ESA 的 `*.debug.er.aliyun-esa.net` 都属于临时预览网关（带 Token 校验或 307 跳转），直接填进觅乐会报 `401 / API Key 无效`。**请务必绑定正式自定义域名**（或使用 Docker / Cloudflare Workers）。
2. **为什么点「一键唤起 Mireo」后提示 `API Key 无效或已过期`？**
   - 出于安全规范，`mireo://source/add?...` 链接默认不携带明文 Bearer Token，跳转后「令牌」一栏是空的。
   - **最省事的导入方式**：在 Web 管理台进入 **「觅乐接入与安全设置」** → 确认对外地址无误 → 点击 **「复制 JSON」** → 打开觅乐 App「导入开放音源」页点右上角绿色 **「粘贴」**（或下载 `.mireosource` 文件导入），即可自动填好地址与令牌！
3. **为什么要选 EdgeOne Blob 而不是 EdgeOne KV？**
   - 腾讯云 EdgeOne KV 目前需要提交申请理由等待人工审核，且为 60 秒最终一致性；改用 `cloud-functions/` + `@edgeone/pages-blob` 后完全免审批、首次请求自动创建存储且强一致。

---

## 方式一：Docker / Node.js 部署（体验最好，强烈推荐）

### Docker Compose（推荐服务器 / NAS / 1Panel）

```bash
docker compose up -d --build
```

启动后访问 `http://<你的服务器IP>:8787`：
1. 首次进入按向导设置管理员密码和对外访问地址（支持 `http://IP:8787` 或反代后的 `https://你的域名`）；
2. 在 **「音源转换与管理」** 粘贴你的洛雪 `.js` 直链（或上传 `.js` 文件 / 配置 HTTP 模板）并点击导入；
3. 在 **「在线契约自检 & 试听」** 确认搜歌、取流、Range 206 和歌词全部绿灯；
4. 在 **「觅乐接入与安全设置」** 点 **「复制 JSON」** 或 **「下载 .mireosource」** 导入觅乐客户端。

### 使用预构建多架构镜像

每次在 GitHub 发布新的 **Release**（如 `v1.0.0`）时，[`.github/workflows/docker-publish.yml`](./.github/workflows/docker-publish.yml) 会自动构建 `linux/amd64` + `linux/arm64` 镜像到 GHCR：

```bash
docker run -d \
  --name mireo-source-bridge \
  --restart unless-stopped \
  -p 8787:8787 \
  -v $(pwd)/data:/app/data \
  ghcr.io/gangz1o/mireo-source-bridge:latest
```

### 本机 Node.js 18+ 直接运行

```bash
npm start
```

---

## 方式二：Cloudflare Workers 一键部署（零服务器最推荐）

仓库已内置 [`wrangler.jsonc`](./wrangler.jsonc) 与 [`cf/worker.mjs`](./cf/worker.mjs)。

1. 点击顶部 **Deploy to Cloudflare** 按钮（或本机执行 `npm run cf:deploy`），Cloudflare 会自动创建并绑定 `MIREO_KV`。
2. *(强烈推荐)* 在 Cloudflare Worker 的 **Settings → Domains & Routes** 绑定一个你自己的自定义域名（免备案），避免国内访问 `*.workers.dev` 不稳定。
3. 打开你的域名完成首次初始化、导入音源，再复制 `.mireosource` JSON 粘贴到觅乐 App 即可。

---

## 方式三：腾讯云 EdgeOne Makers 部署

仓库已内置 [`edgeone.json`](./edgeone.json) 与 [`cloud-functions/`](./cloud-functions/) 云函数路由，默认使用强一致 Blob 存储（`@edgeone/pages-blob`），无需申请 KV。

- **CLI 部署（无备案域名请务必加 `-a overseas`）**：
  ```bash
  npm install -g edgeone@latest
  edgeone login
  edgeone makers deploy -n mireo-source-bridge-os -a overseas
  ```
- **或控制台导入**：点击顶部 **Deploy with EdgeOne Pages** 按钮导入仓库（无备案域名请选择海外/全球不含中国大陆区域，输出目录 `public`）。
- **重要**：部署完成后在项目 **「域名管理」** 绑定自定义域名（若 DNS 在 Cloudflare，请关闭橙色小黄云、设为仅 DNS），待 HTTPS 证书生效后通过自定义域名访问管理台并导入觅乐。

---

## 方式四：阿里云 ESA Pages 部署

仓库已内置 [`esa.jsonc`](./esa.jsonc)（`entry: ./esa/index.js`、`assets: ./public`、`edgeFunctionFirst`）与 [`esa/index.js`](./esa/index.js)。

1. 在阿里云 **ESA 控制台 → 边缘存储（EdgeKV）** 创建名为 **`mireo_kv`** 的命名空间（自定义名称请配置环境变量 `ESA_KV_NAMESPACE`）。
2. 在 **ESA 控制台 → 函数和 Pages** 关联 GitHub 仓库，或本机 CLI 部署：
   ```bash
   npx esa-cli login
   npx esa-cli deploy ./esa/index.js -n mireo-source-bridge -a ./public -e production
   ```
3. 使用 `esa-cli domain add <你的域名>` 或在控制台绑定自定义域名后访问管理台并导入觅乐。

---

## 官方 CLI 契约自检

```bash
curl -fsSL https://openapi.mmusic.vip/v1/mireo-source-check.mjs -o mireo-source-check.mjs
node mireo-source-check.mjs --config ./mireo-source.mireosource --query "晴天"
```
