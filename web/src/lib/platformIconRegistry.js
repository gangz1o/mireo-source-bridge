/**
 * Extensible Official-Style Music & Media Platform Icon Registry
 *
 * Design principles:
 * - Zero background boxes (no rounded-rect / circular backdrop containers).
 * - Minimalist 24x24 bare SVG glyphs compatible with both Light & Dark themes.
 * - Automatic case-insensitive ID / alias normalization & matching.
 * - Runtime extensible via `registerPlatformIcon(definition)`.
 * - Clean minimalist music-note fallback when unmatched.
 */

export const CORE_PLATFORM_IDS = ["wy", "tx", "kw", "kg"];

export const PLATFORM_CATEGORIES = [
  { id: "cn", label: "国内主流" },
  { id: "global", label: "海外主流" },
  { id: "selfhosted", label: "自建与聚合" },
];

export const FALLBACK_MUSIC_NOTE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M9 18V6.5L19 4.5V16" stroke="#64748B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" stroke="#64748B" stroke-width="2"/><circle cx="16.5" cy="16" r="2.5" stroke="#64748B" stroke-width="2"/></svg>`;

const BUILTIN_PLATFORMS = [
  // =========================================================================
  // 国内主流 (10)
  // =========================================================================
  {
    id: "wy",
    name: "网易云音乐",
    shortName: "网易云",
    category: "cn",
    color: "#E60026",
    aliases: ["wy", "netease", "neteasecloudmusic", "cloudmusic", "ncm", "music163", "163", "网易云", "网易云音乐", "网易"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M16.8 6.4C15.5 4.9 14.3 4.2 13.7 4.4C13.1 4.6 13.2 5.9 13.5 7.4L14.2 12.1C14.5 14 13.3 15.6 11.4 15.8C9.8 16 8.5 14.8 8.6 13.2C8.7 11.7 10 10.7 11.4 10.9C12.1 11 12.7 11.3 13 11.8M18.4 9.5C19.2 10.9 19.6 12.6 19.3 14.4C18.6 18.2 15.1 20.8 11.3 20.3C7.1 19.8 4.2 16 4.7 11.8C5.1 8.4 7.7 5.8 10.9 5.2" stroke="#E60026" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M13.6 4.5C15.2 4.3 17.1 4.9 18.4 6.1" stroke="#E60026" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  },
  {
    id: "tx",
    name: "QQ 音乐",
    shortName: "QQ 音乐",
    category: "cn",
    color: "#12B76A",
    aliases: ["tx", "tencent", "qq", "qqmusic", "yqq", "qq音乐", "腾讯音乐", "腾讯"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M10.4 19.4C7.9 19.4 6 17.7 6 15.5C6 13.3 7.9 11.6 10.4 11.6C11.6 11.6 12.6 12 13.4 12.7V5.4C13.4 4.8 13.9 4.3 14.5 4.4C16.7 4.8 18.6 6.1 19.5 8.1C19.8 8.8 19.2 9.6 18.4 9.4C17 9.1 15.8 8.6 15 7.9V15.3C15 17.6 13 19.4 10.4 19.4Z" fill="#12B76A"/><path d="M10.4 17.6C8.9 17.6 7.8 16.7 7.8 15.5C7.8 14.3 8.9 13.4 10.4 13.4C11.9 13.4 13 14.3 13 15.5C13 16.7 11.9 17.6 10.4 17.6Z" fill="#F5B700"/></svg>`,
  },
  {
    id: "kw",
    name: "酷我音乐",
    shortName: "酷我音乐",
    category: "cn",
    color: "#F59E0B",
    aliases: ["kw", "kuwo", "kuwomusic", "酷我", "酷我音乐"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M6.2 4.8V19.2" stroke="#FF8A00" stroke-width="2.7" stroke-linecap="round"/><path d="M17.4 5.2L10.3 11.8L17.6 18.8" stroke="#FF5A1F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17.8" cy="11.9" r="2.1" fill="#FFB020"/></svg>`,
  },
  {
    id: "kg",
    name: "酷狗音乐",
    shortName: "酷狗音乐",
    category: "cn",
    color: "#1677FF",
    aliases: ["kg", "kugou", "kugoumusic", "酷狗", "酷狗音乐"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M6.5 4.8V19.2" stroke="#1677FF" stroke-width="2.8" stroke-linecap="round"/><path d="M16.8 5.2L9.8 11.9L17.2 18.8" stroke="#1677FF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M15.4 4.8C17.4 5.1 19 6.3 19.7 8" stroke="#38BDF8" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  },
  {
    id: "mg",
    name: "咪咕音乐",
    shortName: "咪咕音乐",
    category: "cn",
    color: "#E11D48",
    aliases: ["mg", "migu", "migumusic", "咪咕", "咪咕音乐"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M4.2 17.5V9.2C4.2 7.2 5.7 6 7.4 6C9.1 6 10.3 7.2 10.6 9.1L11.4 13.8L12.6 8.9C13.1 6.9 14.5 6 16.2 6C18.1 6 19.8 7.3 19.8 9.5V17.5" stroke="#E11D48" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19.8" cy="17.5" r="1.4" fill="#FB7185"/></svg>`,
  },
  {
    id: "qs",
    name: "汽水音乐",
    shortName: "汽水音乐",
    category: "cn",
    color: "#06B6D4",
    aliases: ["qs", "qishui", "qishuimusic", "sodamusic", "soda", "luna", "汽水", "汽水音乐"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M10 18.8C7.8 18.8 6.2 17.3 6.2 15.4C6.2 13.5 7.8 12 10 12C11.1 12 12 12.4 12.7 13V5.4C14.7 5.6 16.7 6.5 18 8" stroke="#00C4B4" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17.8" cy="13.2" r="1.4" fill="#22D3EE"/><circle cx="15.4" cy="16.8" r="1.1" fill="#34D399"/></svg>`,
  },
  {
    id: "bd",
    name: "波点音乐",
    shortName: "波点音乐",
    category: "cn",
    color: "#8B5CF6",
    aliases: ["bd", "bodian", "bodianmusic", "波点", "波点音乐"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="6.2" cy="12" r="2.2" fill="#8B5CF6"/><circle cx="12" cy="7.2" r="2.3" fill="#EC4899"/><circle cx="12" cy="16.8" r="2.3" fill="#6366F1"/><circle cx="17.8" cy="12" r="2.2" fill="#A855F7"/><path d="M8.5 10.2L10 8.8M14 8.8L15.5 10.2M8.5 13.8L10 15.2M14 15.2L15.5 13.8" stroke="#A855F7" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  },
  {
    id: "bili",
    name: "哔哩哔哩",
    shortName: "B 站",
    category: "cn",
    color: "#FB7299",
    aliases: ["bili", "bilibili", "b站", "哔哩哔哩", "哔哩", "bilibili音乐"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M8.2 4.5L10.6 7M15.8 4.5L13.4 7" stroke="#FB7299" stroke-width="2" stroke-linecap="round"/><rect x="4" y="7" width="16" height="12" rx="3.2" stroke="#FB7299" stroke-width="2"/><path d="M9 11.8V14.2M15 11.8V14.2" stroke="#00AEEC" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  },
  {
    id: "xmly",
    name: "喜马拉雅",
    shortName: "喜马拉雅",
    category: "cn",
    color: "#F86442",
    aliases: ["xmly", "ximalaya", "喜马拉雅", "喜马"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M3.5 17.5L8 8.8L11.5 14.8L15.4 6.5L20.5 17.5" stroke="#F86442" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 17.5H15.5" stroke="#FB923C" stroke-width="2" stroke-linecap="round"/></svg>`,
  },
  {
    id: "qianqian",
    name: "千千音乐",
    shortName: "千千音乐",
    category: "cn",
    color: "#2563EB",
    aliases: ["qianqian", "qqm", "taihe", "baidu", "baidumusic", "千千", "千千音乐", "千千静听", "百度音乐"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="11.2" cy="11.2" r="6.5" stroke="#2563EB" stroke-width="2.2"/><path d="M8.8 11.2C8.8 9.8 9.9 8.7 11.2 8.7C12.6 8.7 13.7 9.8 13.7 11.2" stroke="#06B6D4" stroke-width="2" stroke-linecap="round"/><path d="M15.8 15.8L19.5 19.5" stroke="#2563EB" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },

  // =========================================================================
  // 海外主流 (9)
  // =========================================================================
  {
    id: "apple_music",
    name: "Apple Music",
    shortName: "Apple Music",
    category: "global",
    color: "#FA243C",
    aliases: ["applemusic", "apple", "am", "itunes", "苹果音乐"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M9.5 17.6V6.8L18.5 4.8V15.4" stroke="#FA243C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.5 9.8L18.5 7.8" stroke="#FA243C" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="7.2" cy="17.8" rx="2.6" ry="2" fill="#FA243C"/><ellipse cx="16.2" cy="15.8" rx="2.6" ry="2" fill="#FA243C"/></svg>`,
  },
  {
    id: "spotify",
    name: "Spotify",
    shortName: "Spotify",
    category: "global",
    color: "#1DB954",
    aliases: ["spotify", "sp", "声破天"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M4.8 8.7C9.6 7.3 15.1 7.6 19.4 9.7" stroke="#1DB954" stroke-width="2.4" stroke-linecap="round"/><path d="M6.2 12.9C10.2 11.8 14.6 12.1 18.1 13.8" stroke="#1DB954" stroke-width="2.1" stroke-linecap="round"/><path d="M7.6 16.9C10.8 16.1 14.1 16.3 16.8 17.6" stroke="#1DB954" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  },
  {
    id: "youtube_music",
    name: "YouTube Music",
    shortName: "YT Music",
    category: "global",
    color: "#FF0033",
    aliases: ["youtubemusic", "youtube", "ytm", "ytmusic", "yt"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.6" stroke="#FF0033" stroke-width="2"/><circle cx="12" cy="12" r="5.6" stroke="#FF0033" stroke-width="1.2" stroke-opacity="0.55"/><path d="M10.3 9.3L15.1 12L10.3 14.7V9.3Z" fill="#FF0033"/></svg>`,
  },
  {
    id: "tidal",
    name: "Tidal",
    shortName: "Tidal",
    category: "global",
    color: "#06B6D4",
    aliases: ["tidal", "td"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M6.2 6.8L8.8 9.4L6.2 12L3.6 9.4L6.2 6.8Z" fill="#06B6D4"/><path d="M12 6.8L14.6 9.4L12 12L9.4 9.4L12 6.8Z" fill="#06B6D4"/><path d="M17.8 6.8L20.4 9.4L17.8 12L15.2 9.4L17.8 6.8Z" fill="#06B6D4"/><path d="M12 12.6L14.6 15.2L12 17.8L9.4 15.2L12 12.6Z" fill="#06B6D4"/></svg>`,
  },
  {
    id: "qobuz",
    name: "Qobuz",
    shortName: "Qobuz",
    category: "global",
    color: "#3B82F6",
    aliases: ["qobuz", "qb"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="11.5" cy="11.5" r="7.2" stroke="#3B82F6" stroke-width="2.2"/><circle cx="11.5" cy="11.5" r="2.2" stroke="#3B82F6" stroke-width="1.8"/><path d="M15.6 15.6L19.8 19.8" stroke="#3B82F6" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },
  {
    id: "deezer",
    name: "Deezer",
    shortName: "Deezer",
    category: "global",
    color: "#A238FF",
    aliases: ["deezer", "dz"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 19.6C12 19.6 4.8 14.9 4.8 9.6C4.8 6.9 6.9 5 9.3 5C10.7 5 11.6 5.7 12 6.6C12.4 5.7 13.3 5 14.7 5C17.1 5 19.2 6.9 19.2 9.6C19.2 14.9 12 19.6 12 19.6Z" stroke="#A238FF" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 11.4V13.4M12 9.6V14.4M15 11.4V13.4" stroke="#C084FC" stroke-width="2" stroke-linecap="round"/></svg>`,
  },
  {
    id: "soundcloud",
    name: "SoundCloud",
    shortName: "SoundCloud",
    category: "global",
    color: "#FF5500",
    aliases: ["soundcloud", "sc"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M3.5 14.5V16.8M6 12.2V16.8M8.5 10.6V16.8" stroke="#FF5500" stroke-width="2.1" stroke-linecap="round"/><path d="M11 16.8H18.4C19.9 16.8 21 15.7 21 14.3C21 12.9 19.9 11.8 18.5 11.8C18.3 9.2 16.2 7.2 13.6 7.2C12.5 7.2 11.6 7.6 11 8.2V16.8Z" stroke="#FF5500" stroke-width="2.1" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "amazon_music",
    name: "Amazon Music",
    shortName: "Amazon Music",
    category: "global",
    color: "#00A8E1",
    aliases: ["amazonmusic", "amazon", "amzn"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7.5 11V7.5M12 11V5.2M16.5 11V8.4" stroke="#00A8E1" stroke-width="2.2" stroke-linecap="round"/><path d="M4.5 14.8C7.6 17.5 13.8 18 18.8 15.2" stroke="#00A8E1" stroke-width="2.2" stroke-linecap="round"/><path d="M16.6 14.3L19.4 14.8L18.4 17.5" stroke="#00A8E1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "bandcamp",
    name: "Bandcamp",
    shortName: "Bandcamp",
    category: "global",
    color: "#1DA0C3",
    aliases: ["bandcamp", "bc"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M3.5 17.2L8.4 6.8H20.5L15.6 17.2H3.5Z" fill="#1DA0C3"/></svg>`,
  },

  // =========================================================================
  // 常见自建 / 聚合 (6)
  // =========================================================================
  {
    id: "navidrome",
    name: "Navidrome",
    shortName: "Navidrome",
    category: "selfhosted",
    color: "#0084FF",
    aliases: ["navidrome", "nd"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="#0084FF" stroke-width="2"/><path d="M7.4 12C7.4 9.5 9.5 7.4 12 7.4M16.6 12C16.6 14.5 14.5 16.6 12 16.6" stroke="#38BDF8" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.1" fill="#0084FF"/></svg>`,
  },
  {
    id: "subsonic",
    name: "Subsonic",
    shortName: "Subsonic",
    category: "selfhosted",
    color: "#F59E0B",
    aliases: ["subsonic", "opensubsonic", "airsonic", "gonic"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M5.5 16.5C5.5 11.5 9.6 7.5 14.6 7.5H18.5" stroke="#F59E0B" stroke-width="2.2" stroke-linecap="round"/><path d="M9.5 16.5C9.5 13.7 11.8 11.5 14.6 11.5H18.5" stroke="#FBBF24" stroke-width="2.2" stroke-linecap="round"/><circle cx="15.5" cy="16.5" r="2.3" fill="#F59E0B"/></svg>`,
  },
  {
    id: "jellyfin",
    name: "Jellyfin",
    shortName: "Jellyfin",
    category: "selfhosted",
    color: "#8B5CF6",
    aliases: ["jellyfin", "jf"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 4.2C9.5 4.2 5.2 14.3 6.3 17.1C7.3 19.6 16.7 19.6 17.7 17.1C18.8 14.3 14.5 4.2 12 4.2Z" stroke="#8B5CF6" stroke-width="2.1" stroke-linejoin="round"/><path d="M12 9.4C10.9 9.4 9.1 13.9 9.6 15.1C10.1 16.2 13.9 16.2 14.4 15.1C14.9 13.9 13.1 9.4 12 9.4Z" stroke="#00A4DC" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "emby",
    name: "Emby",
    shortName: "Emby",
    category: "selfhosted",
    color: "#52B54B",
    aliases: ["emby"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 3.8L20.2 12L12 20.2L3.8 12L12 3.8Z" stroke="#52B54B" stroke-width="2.1" stroke-linejoin="round"/><path d="M10.2 8.9L15.6 12L10.2 15.1V8.9Z" fill="#52B54B"/></svg>`,
  },
  {
    id: "plex",
    name: "Plex",
    shortName: "Plex",
    category: "selfhosted",
    color: "#E5A00D",
    aliases: ["plex", "plexamp"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7.5 4.8H12.4L17.6 12L12.4 19.2H7.5L12.7 12L7.5 4.8Z" fill="#E5A00D"/></svg>`,
  },
  {
    id: "webdav",
    name: "WebDAV",
    shortName: "WebDAV",
    category: "selfhosted",
    color: "#0D9488",
    aliases: ["webdav", "dav", "alist", "openlist"],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M7.2 17.5H17.4C19.4 17.5 21 16 21 14.1C21 12.3 19.6 10.9 17.9 10.7C17.4 7.8 14.9 5.6 11.9 5.6C9.2 5.6 6.9 7.4 6.2 9.9C4.4 10.3 3 11.9 3 13.8C3 15.9 4.9 17.5 7.2 17.5Z" stroke="#0D9488" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 13.5H14.5M12 11V16" stroke="#14B8A6" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  },
];

// Internal mutable registry maps for runtime extensibility
const byId = new Map();
const byNormalizedAlias = new Map();
const dataUriCache = new Map();

export function normalizePlatformKey(raw) {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s._-]+/g, "");
}

export function registerPlatformIcon(definition) {
  if (!definition || typeof definition.id !== "string" || !definition.id.trim()) {
    throw new Error("Platform icon definition requires a non-empty string `id`.");
  }
  const canonicalId = definition.id.trim().toLowerCase();
  const entry = {
    id: canonicalId,
    name: definition.name || canonicalId,
    shortName: definition.shortName || definition.name || canonicalId,
    category: definition.category || "selfhosted",
    color: definition.color || "#64748B",
    aliases: Array.isArray(definition.aliases) ? definition.aliases : [canonicalId],
    svg: definition.svg || FALLBACK_MUSIC_NOTE_SVG,
  };

  byId.set(canonicalId, entry);
  byNormalizedAlias.set(normalizePlatformKey(canonicalId), entry);
  byNormalizedAlias.set(normalizePlatformKey(entry.name), entry);
  byNormalizedAlias.set(normalizePlatformKey(entry.shortName), entry);
  for (const alias of entry.aliases) {
    const norm = normalizePlatformKey(alias);
    if (norm) byNormalizedAlias.set(norm, entry);
  }
  dataUriCache.delete(canonicalId);
  return entry;
}

for (const item of BUILTIN_PLATFORMS) {
  registerPlatformIcon(item);
}

/**
 * Resolves a platform ID, alias, or label to a registered platform icon entry.
 * Returns `null` if unmatched (callers fall back to `FALLBACK_MUSIC_NOTE_SVG`).
 */
export function resolvePlatformIcon(idOrAlias, { allowSubstring = false } = {}) {
  if (idOrAlias === null || idOrAlias === undefined) return null;
  const raw = String(idOrAlias).trim();
  if (!raw) return null;

  const exact = byId.get(raw.toLowerCase());
  if (exact) return exact;

  const norm = normalizePlatformKey(raw);
  if (!norm) return null;

  const aliasHit = byNormalizedAlias.get(norm);
  if (aliasHit) return aliasHit;

  if (allowSubstring) {
    // Prefer longest alias match to avoid short 2-letter false positives inside English words
    let best = null;
    let bestLen = 0;
    for (const [aliasKey, entry] of byNormalizedAlias.entries()) {
      if (aliasKey.length >= 3 && norm.includes(aliasKey) && aliasKey.length > bestLen) {
        best = entry;
        bestLen = aliasKey.length;
      }
    }
    if (best) return best;
  }

  return null;
}

export function getPlatformMeta(idOrAlias, options) {
  const hit = resolvePlatformIcon(idOrAlias, options);
  if (hit) {
    return { ...hit, isFallback: false };
  }
  const label = String(idOrAlias ?? "").trim() || "未知平台";
  return {
    id: label.toLowerCase(),
    name: label,
    shortName: label,
    category: "other",
    color: "#64748B",
    svg: FALLBACK_MUSIC_NOTE_SVG,
    isFallback: true,
  };
}

export function getPlatformSvgString(idOrAlias, options) {
  const hit = resolvePlatformIcon(idOrAlias, options);
  return hit ? hit.svg : FALLBACK_MUSIC_NOTE_SVG;
}

export function getPlatformDataUri(idOrAlias, options) {
  const hit = resolvePlatformIcon(idOrAlias, options);
  const cacheKey = hit ? hit.id : "__fallback__";
  if (dataUriCache.has(cacheKey)) {
    return dataUriCache.get(cacheKey);
  }
  const svg = hit ? hit.svg : FALLBACK_MUSIC_NOTE_SVG;
  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  dataUriCache.set(cacheKey, uri);
  return uri;
}

export function getPlatformSvgHtml(idOrAlias, size = 14, options) {
  const svg = getPlatformSvgString(idOrAlias, options);
  return svg.replace(
    "<svg ",
    `<svg width="${size}" height="${size}" style="display:inline-block;vertical-align:-2px;flex-shrink:0;" `
  );
}

export function listRegisteredPlatforms(category = null) {
  const all = Array.from(byId.values());
  if (!category) return all;
  return all.filter((p) => p.category === category);
}
