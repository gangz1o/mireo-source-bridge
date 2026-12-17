export async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!res.ok) {
    const err = new Error(data?.error?.message || `请求失败 (HTTP ${res.status})`);
    err.status = res.status;
    err.code = data?.error?.code;
    throw err;
  }

  return data;
}

export const RUNTIME_LABELS = {
  "cloudflare-workers": "Cloudflare Workers",
  "edgeone-makers": "Tencent EdgeOne Makers",
  "edgeone-pages": "Tencent EdgeOne Pages",
  "aliyun-esa": "Aliyun ESA Pages",
  "node-docker": "Node.js / Docker",
};

export function formatRelativeTime(isoString) {
  if (!isoString) return "-";
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return isoString;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "刚刚";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${min}`;
}
