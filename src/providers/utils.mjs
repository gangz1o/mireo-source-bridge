const DEFAULT_UPSTREAM_TIMEOUT_MS = 12000;

export const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const HTML_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

export function decodeHtml(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => HTML_ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .trim();
}

export function clampStr(str, maxLen) {
  const s = decodeHtml(String(str ?? ""));
  if (!s) return "";
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

export function cleanUrl(url) {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return null;
}

export function toHttpsUrl(url) {
  const c = cleanUrl(url);
  if (!c) return null;
  return c.startsWith("http://") ? `https://${c.slice(7)}` : c;
}

export function makeTrack({
  id,
  title,
  artist = "",
  album = "",
  artistNames = null,
  genreNames = null,
  duration = null,
  artworkUrl = null,
  artistId = null,
  albumId = null,
  fileExtension = null,
}) {
  const cleanId = String(id ?? "").trim();
  const cleanTitle = clampStr(title, 300);
  if (!cleanId || !cleanTitle) return null;

  let dur = null;
  if (typeof duration === "number" && Number.isFinite(duration) && duration >= 0) {
    dur = Math.round(duration * 100) / 100;
  }

  return {
    id: cleanId.slice(0, 256),
    title: cleanTitle,
    artist: clampStr(artist, 300),
    album: clampStr(album, 300),
    artistNames: Array.isArray(artistNames) && artistNames.length
      ? artistNames.map((n) => clampStr(n, 200)).filter(Boolean)
      : null,
    genreNames: Array.isArray(genreNames) && genreNames.length
      ? genreNames.map((n) => clampStr(n, 100)).filter(Boolean)
      : null,
    duration: dur,
    artworkUrl: cleanUrl(artworkUrl),
    artistId: artistId ? String(artistId).trim().slice(0, 256) : null,
    albumId: albumId ? String(albumId).trim().slice(0, 256) : null,
    fileExtension:
      fileExtension && /^[A-Za-z0-9]{1,10}$/.test(String(fileExtension))
        ? String(fileExtension)
        : null,
  };
}

export function makeAlbum({ id = null, title, artist = "", artworkUrl = null, notes = null }) {
  const cleanTitle = clampStr(title, 300);
  if (!cleanTitle) return null;
  return {
    id: id !== null && id !== undefined && String(id).trim() ? String(id).trim().slice(0, 256) : null,
    title: cleanTitle,
    artist: clampStr(artist, 300),
    artworkUrl: cleanUrl(artworkUrl),
    notes: notes ? clampStr(notes, 2000) : null,
  };
}

export function makeArtist({ id = null, name, artworkUrl = null }) {
  const cleanName = clampStr(name, 200);
  if (!cleanName) return null;
  return {
    id: id !== null && id !== undefined && String(id).trim() ? String(id).trim().slice(0, 256) : null,
    name: cleanName,
    artworkUrl: cleanUrl(artworkUrl),
  };
}

export function makePlaylist({
  id,
  title,
  curator = "",
  description = null,
  trackCount = null,
  artworkUrl = null,
}) {
  const cleanId = String(id ?? "").trim();
  const cleanTitle = clampStr(title, 300);
  if (!cleanId || !cleanTitle) return null;
  const count =
    typeof trackCount === "number" && Number.isInteger(trackCount) && trackCount >= 0
      ? trackCount
      : null;
  return {
    id: cleanId.slice(0, 256),
    title: cleanTitle,
    curator: clampStr(curator, 200),
    description: description ? clampStr(description, 2000) : null,
    trackCount: count,
    artworkUrl: cleanUrl(artworkUrl),
    version: null,
    isEditable: false,
  };
}

export function parseCursorPage(cursor) {
  if (!cursor) return 1;
  const m = String(cursor).match(/^p(\d+)$/);
  if (!m) return 1;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

export function nextCursorFromPage(currentPage, hasMore, maxPages = 10) {
  if (!hasMore || currentPage >= maxPages) return null;
  return `p${currentPage + 1}`;
}

export function sliceTracksByCursor(allTracks, cursor, pageSize = 30) {
  const page = parseCursorPage(cursor);
  const start = (page - 1) * pageSize;
  const tracks = allTracks.slice(start, start + pageSize);
  const hasMore = start + pageSize < allTracks.length;
  return {
    tracks,
    nextCursor: hasMore ? `p${page + 1}` : null,
  };
}

export async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "User-Agent": DEFAULT_UA,
      Accept: "application/json, text/plain, */*",
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_UPSTREAM_TIMEOUT_MS),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Upstream non-JSON response from ${url} (HTTP ${res.status})`);
  }
}
