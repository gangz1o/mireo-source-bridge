// src/providers/utils.mjs
var DEFAULT_UPSTREAM_TIMEOUT_MS = 12e3;
var DEFAULT_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
var HTML_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " "
};
function decodeHtml(str) {
  if (typeof str !== "string") return "";
  return str.replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => HTML_ENTITIES[m] ?? m).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16))).trim();
}
function clampStr(str, maxLen) {
  const s = decodeHtml(String(str ?? ""));
  if (!s) return "";
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}
function cleanUrl(url) {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return null;
}
function toHttpsUrl(url) {
  const c = cleanUrl(url);
  if (!c) return null;
  return c.startsWith("http://") ? `https://${c.slice(7)}` : c;
}
function makeTrack({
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
  fileExtension = null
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
    artistNames: Array.isArray(artistNames) && artistNames.length ? artistNames.map((n) => clampStr(n, 200)).filter(Boolean) : null,
    genreNames: Array.isArray(genreNames) && genreNames.length ? genreNames.map((n) => clampStr(n, 100)).filter(Boolean) : null,
    duration: dur,
    artworkUrl: cleanUrl(artworkUrl),
    artistId: artistId ? String(artistId).trim().slice(0, 256) : null,
    albumId: albumId ? String(albumId).trim().slice(0, 256) : null,
    fileExtension: fileExtension && /^[A-Za-z0-9]{1,10}$/.test(String(fileExtension)) ? String(fileExtension) : null
  };
}
function makeAlbum({ id = null, title, artist = "", artworkUrl = null, notes = null }) {
  const cleanTitle = clampStr(title, 300);
  if (!cleanTitle) return null;
  return {
    id: id !== null && id !== void 0 && String(id).trim() ? String(id).trim().slice(0, 256) : null,
    title: cleanTitle,
    artist: clampStr(artist, 300),
    artworkUrl: cleanUrl(artworkUrl),
    notes: notes ? clampStr(notes, 2e3) : null
  };
}
function makeArtist({ id = null, name, artworkUrl = null }) {
  const cleanName = clampStr(name, 200);
  if (!cleanName) return null;
  return {
    id: id !== null && id !== void 0 && String(id).trim() ? String(id).trim().slice(0, 256) : null,
    name: cleanName,
    artworkUrl: cleanUrl(artworkUrl)
  };
}
function makePlaylist({
  id,
  title,
  curator = "",
  description = null,
  trackCount = null,
  artworkUrl = null
}) {
  const cleanId = String(id ?? "").trim();
  const cleanTitle = clampStr(title, 300);
  if (!cleanId || !cleanTitle) return null;
  const count = typeof trackCount === "number" && Number.isInteger(trackCount) && trackCount >= 0 ? trackCount : null;
  return {
    id: cleanId.slice(0, 256),
    title: cleanTitle,
    curator: clampStr(curator, 200),
    description: description ? clampStr(description, 2e3) : null,
    trackCount: count,
    artworkUrl: cleanUrl(artworkUrl),
    version: null,
    isEditable: false
  };
}
function parseCursorPage(cursor) {
  if (!cursor) return 1;
  const m = String(cursor).match(/^p(\d+)$/);
  if (!m) return 1;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}
function nextCursorFromPage(currentPage, hasMore, maxPages = 10) {
  if (!hasMore || currentPage >= maxPages) return null;
  return `p${currentPage + 1}`;
}
function sliceTracksByCursor(allTracks, cursor, pageSize = 30) {
  const page = parseCursorPage(cursor);
  const start = (page - 1) * pageSize;
  const tracks = allTracks.slice(start, start + pageSize);
  const hasMore = start + pageSize < allTracks.length;
  return {
    tracks,
    nextCursor: hasMore ? `p${page + 1}` : null
  };
}
async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "User-Agent": DEFAULT_UA,
      Accept: "application/json, text/plain, */*",
      ...options.headers || {}
    },
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_UPSTREAM_TIMEOUT_MS)
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Upstream non-JSON response from ${url} (HTTP ${res.status})`);
  }
}

// src/providers/kg.mjs
var PAGE_SIZE = 20;
var DISCOVER_RANK_IDS = {
  hotSongs: "8888",
  // 酷狗TOP500
  soaringSongs: "6666",
  // 酷狗飙升榜
  newSongs: "31308"
  // 华语新歌榜
};
function decodeBase64Utf8(b64) {
  const bin = atob(String(b64).replace(/\s+/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder("utf-8").decode(bytes);
}
function kgImg(url, size = "400") {
  if (!url || typeof url !== "string") return null;
  return toHttpsUrl(url.replace(/\{size\}/gi, size));
}
function splitKgFilename(filename) {
  const raw = String(filename || "").trim();
  const idx = raw.indexOf(" - ");
  if (idx > 0) {
    return {
      artist: raw.slice(0, idx).trim(),
      title: raw.slice(idx + 3).trim()
    };
  }
  return { artist: "", title: raw };
}
function mapKgSong(item) {
  if (!item) return null;
  const hash = item.hash || item.sqhash || item["320hash"];
  if (!hash) return null;
  let title = item.songname || item.songname_original || "";
  let artist = item.singername || "";
  if ((!title || !artist) && item.filename) {
    const parsed = splitKgFilename(item.filename);
    if (!title) title = parsed.title;
    if (!artist) artist = parsed.artist;
  }
  const artistNames = artist ? artist.split(/[、,&/]/).map((s) => s.trim()).filter(Boolean) : null;
  const duration = typeof item.duration === "number" && item.duration >= 0 ? item.duration : null;
  return makeTrack({
    id: String(hash).toLowerCase(),
    title,
    artist,
    album: item.album_name || "",
    artistNames: artistNames?.length ? artistNames : null,
    duration,
    artworkUrl: kgImg(item.trans_param?.union_cover || item.img || item.album_sizable_cover),
    albumId: item.album_id && String(item.album_id) !== "0" ? String(item.album_id) : null
  });
}
var kgProvider = {
  async searchTracks(query, page = 1) {
    const url = `http://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword=${encodeURIComponent(query)}&page=${page}&pagesize=${PAGE_SIZE}&showtype=1`;
    const data = await fetchJson(url);
    const list = data?.data?.info || [];
    const total = Number(data?.data?.total || 0);
    const tracks = list.map(mapKgSong).filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && tracks.length > 0;
    return { tracks, nextPage: hasMore ? page + 1 : null };
  },
  async getLyrics(trackId) {
    const search = await fetchJson(
      `http://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword=&duration=&hash=${encodeURIComponent(trackId)}`
    );
    const cand = search?.candidates?.[0];
    if (!cand?.id || !cand?.accesskey) return null;
    const dl = await fetchJson(
      `http://lyrics.kugou.com/download?ver=1&client=pc&id=${encodeURIComponent(cand.id)}&accesskey=${encodeURIComponent(cand.accesskey)}&fmt=lrc&charset=utf8`
    );
    if (!dl?.content) return null;
    const text = decodeBase64Utf8(dl.content).trim();
    if (!text) return null;
    return {
      text,
      translation: null,
      romanization: null
    };
  },
  async searchAlbums(query, page = 1) {
    const url = `http://mobilecdn.kugou.com/api/v3/search/album?format=json&keyword=${encodeURIComponent(query)}&page=${page}&pagesize=${PAGE_SIZE}`;
    const data = await fetchJson(url);
    const list = data?.data?.info || [];
    const total = Number(data?.data?.total || 0);
    const albums = list.map(
      (a) => makeAlbum({
        id: a.albumid,
        title: a.albumname,
        artist: a.singername || "",
        artworkUrl: kgImg(a.imgurl),
        notes: a.intro || null
      })
    ).filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && albums.length > 0;
    return { albums, nextPage: hasMore ? page + 1 : null };
  },
  async getAlbumTracks(albumId, page = 1) {
    const url = `http://mobilecdn.kugou.com/api/v3/album/song?albumid=${encodeURIComponent(albumId)}&page=${page}&pagesize=50&json=true`;
    const data = await fetchJson(url);
    const list = data?.data?.info;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKgSong).filter(Boolean);
    const total = Number(data?.data?.total || tracks.length);
    return { tracks, nextPage: page * 50 < total && tracks.length > 0 ? page + 1 : null };
  },
  async searchPlaylists(query, page = 1) {
    const url = `http://mobilecdn.kugou.com/api/v3/search/special?format=json&keyword=${encodeURIComponent(query)}&page=${page}&pagesize=${PAGE_SIZE}`;
    const data = await fetchJson(url);
    const list = data?.data?.info || [];
    const total = Number(data?.data?.total || 0);
    const playlists = list.map(
      (p) => makePlaylist({
        id: p.specialid,
        title: p.specialname,
        curator: p.nickname || "",
        description: p.intro || null,
        trackCount: typeof p.songcount === "number" ? p.songcount : null,
        artworkUrl: kgImg(p.imgurl)
      })
    ).filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && playlists.length > 0;
    return { playlists, nextPage: hasMore ? page + 1 : null };
  },
  async getPlaylistTracks(playlistId, cursor) {
    const page = parseCursorPage(cursor);
    const url = `http://mobilecdn.kugou.com/api/v3/special/song?specialid=${encodeURIComponent(playlistId)}&page=${page}&pagesize=30&json=true`;
    const data = await fetchJson(url);
    const list = data?.data?.info;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKgSong).filter(Boolean);
    const total = Number(data?.data?.total || 0);
    const hasMore = page * 30 < total && tracks.length > 0;
    return { tracks, nextCursor: nextCursorFromPage(page, hasMore) };
  },
  async listChartGroups() {
    const data = await fetchJson(
      "http://mobilecdn.kugou.com/api/v3/rank/list?plat=0&withsong=1&json=true"
    );
    const list = data?.data?.info || [];
    const official = [];
    const specialty = [];
    for (const item of list) {
      if (!item.rankid || !item.rankname) continue;
      const chart = {
        id: String(item.rankid),
        title: clampStr(item.rankname, 200),
        group: item.classify === 1 ? "\u70ED\u95E8\u699C\u5355" : "\u7279\u8272\u699C\u5355",
        updateFrequency: clampStr(item.update_frequency || "", 100),
        summary: clampStr(item.intro || "", 500),
        trackCount: null,
        artworkUrl: kgImg(item.imgurl || item.banner7url),
        isFeatured: item.classify === 1,
        previewTracks: (item.songinfo || []).slice(0, 5).map((s) => {
          const parsed = splitKgFilename(s.songname);
          return {
            title: clampStr(parsed.title || s.songname || "", 200),
            artist: clampStr(parsed.artist || "", 200)
          };
        })
      };
      if (item.classify === 1) official.push(chart);
      else specialty.push(chart);
    }
    const groups = [];
    if (official.length) {
      groups.push({
        id: "kg-official",
        kind: "official",
        customTitle: null,
        isFeatured: true,
        charts: official
      });
    }
    if (specialty.length) {
      groups.push({
        id: "kg-specialty",
        kind: "specialty",
        customTitle: null,
        isFeatured: false,
        charts: specialty
      });
    }
    return { groups };
  },
  async getChartTracks(chartId, cursor) {
    const page = parseCursorPage(cursor);
    const url = `http://mobilecdn.kugou.com/api/v3/rank/song?rankid=${encodeURIComponent(chartId)}&page=${page}&pagesize=30&json=true`;
    const data = await fetchJson(url);
    const list = data?.data?.info;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKgSong).filter(Boolean);
    const total = Number(data?.data?.total || 0);
    const hasMore = page * 30 < total && tracks.length > 0;
    return { tracks, nextCursor: nextCursorFromPage(page, hasMore) };
  },
  async discover(section, cursor) {
    const rankId = DISCOVER_RANK_IDS[section];
    if (!rankId) return null;
    const res = await this.getChartTracks(rankId, cursor);
    if (!res) return { tracks: [], nextCursor: null };
    return { tracks: res.tracks, nextCursor: res.nextCursor };
  }
};

// src/providers/kw.mjs
var PAGE_SIZE2 = 20;
var DISCOVER_BANG_IDS = {
  hotSongs: "16",
  // 酷我热歌榜
  soaringSongs: "93",
  // 酷我飙升榜
  newSongs: "17"
  // 酷我新歌榜
};
async function fetchKwJson(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": DEFAULT_UA,
      Referer: "https://www.kuwo.cn/"
    },
    signal: AbortSignal.timeout(12e3)
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    const fixed = text.replace(/'/g, '"');
    return JSON.parse(fixed);
  }
}
function kwPic(picPath, type = "album") {
  if (!picPath || typeof picPath !== "string") return null;
  const p = picPath.trim();
  if (!p) return null;
  if (p.startsWith("http://") || p.startsWith("https://")) return toHttpsUrl(p);
  if (type === "artist") {
    return `https://img2.kuwo.cn/star/starheads/${p.replace(/^\/+/, "")}`;
  }
  return `https://img4.kuwo.cn/star/albumcover/${p.replace(/^\/+/, "")}`;
}
function formatLrcTime(secRaw) {
  const sec = Number(secRaw);
  if (!Number.isFinite(sec) || sec < 0) return "[00:00.00]";
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `[${String(mins).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}]`;
}
function mapKwSong(item) {
  if (!item) return null;
  const rawId = item.DC_TARGETID || item.id || item.rid || (typeof item.musicrid === "string" || typeof item.musicrid === "number" ? String(item.musicrid).replace(/^MUSIC_/, "") : "") || (typeof item.MUSICRID === "string" ? item.MUSICRID.replace(/^MUSIC_/, "") : "");
  const id = String(rawId || "").trim();
  if (!id) return null;
  const title = item.SONGNAME || item.name || item.songname;
  const artistRaw = item.ARTIST || item.artist || "";
  const artistNames = decodeHtml(artistRaw).split(/[&、,/]/).map((s) => s.trim()).filter(Boolean);
  const album = item.ALBUM || item.album || "";
  const durRaw = Number(item.DURATION ?? item.duration);
  const duration = Number.isFinite(durRaw) && durRaw >= 0 ? durRaw : null;
  const artworkUrl = kwPic(item.hts_MVPIC || item.web_albumpic_short || item.albumpic || item.pic, "album");
  return makeTrack({
    id,
    title,
    artist: artistNames.join(" / ") || artistRaw,
    album,
    artistNames: artistNames.length ? artistNames : null,
    duration,
    artworkUrl,
    artistId: item.ARTISTID || item.artistid ? String(item.ARTISTID || item.artistid) : null,
    albumId: item.ALBUMID || item.albumid ? String(item.ALBUMID || item.albumid) : null
  });
}
var kwProvider = {
  async searchTracks(query, page = 1) {
    const pn = page - 1;
    const url = `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}&pn=${pn}&rn=${PAGE_SIZE2}&uid=794762570&ver=kwplayer_ar_9.2.2.1&vipver=1&show_copyright_off=1&newver=1&ft=music&cluster=0&strategy=2012&encoding=utf8&rformat=json&vermerge=1&mobi=1&issubtitle=1`;
    const data = await fetchKwJson(url);
    const tracks = (data?.abslist || []).map(mapKwSong).filter(Boolean);
    const total = Number(data?.TOTAL || 0);
    const hasMore = page * PAGE_SIZE2 < total && tracks.length > 0;
    return { tracks, nextPage: hasMore ? page + 1 : null };
  },
  async getLyrics(trackId) {
    const data = await fetchKwJson(
      `http://m.kuwo.cn/newh5/singles/songinfoandlrc?musicId=${encodeURIComponent(trackId)}`
    );
    const lrclist = data?.data?.lrclist;
    if (!Array.isArray(lrclist) || lrclist.length === 0) return null;
    const lines = lrclist.map((line) => `${formatLrcTime(line.time)}${decodeHtml(line.lineLyric || "")}`).filter(Boolean);
    if (!lines.length) return null;
    return {
      text: lines.join("\n"),
      translation: null,
      romanization: null
    };
  },
  async searchAlbums(query, page = 1) {
    const pn = page - 1;
    const url = `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}&pn=${pn}&rn=${PAGE_SIZE2}&ft=album&encoding=utf8&rformat=json&mobi=1&newver=1&vipver=1`;
    const data = await fetchKwJson(url);
    const albums = (data?.albumlist || []).map(
      (a) => makeAlbum({
        id: a.albumid || a.DC_TARGETID || a.id,
        title: a.name,
        artist: a.artist || "",
        artworkUrl: kwPic(a.hts_img || a.img || a.pic, "album"),
        notes: a.info || null
      })
    ).filter(Boolean);
    const total = Number(data?.total || 0);
    const hasMore = page * PAGE_SIZE2 < total && albums.length > 0;
    return { albums, nextPage: hasMore ? page + 1 : null };
  },
  async getAlbumTracks(albumId, page = 1) {
    const pn = page - 1;
    const url = `http://search.kuwo.cn/r.s?pn=${pn}&rn=50&stype=albuminfo&albumid=${encodeURIComponent(albumId)}&show_copyright_off=0&alflac=1&pcmp4=1&encoding=utf8&plat=pc&vipver=MUSIC_9.1.0.0_BCS2&devid=38668888&newver=1&pcjson=1`;
    const data = await fetchKwJson(url);
    const list = data?.musiclist;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKwSong).filter(Boolean);
    const total = Number(data?.songnum || tracks.length);
    return { tracks, nextPage: page * 50 < total && tracks.length > 0 ? page + 1 : null };
  },
  async searchArtists(query, page = 1) {
    const pn = page - 1;
    const url = `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}&pn=${pn}&rn=${PAGE_SIZE2}&ft=artist&encoding=utf8&rformat=json&mobi=1&newver=1&vipver=1`;
    const data = await fetchKwJson(url);
    const artists = (data?.abslist || []).map(
      (a) => makeArtist({
        id: a.ARTISTID || a.DC_TARGETID,
        name: a.ARTIST,
        artworkUrl: kwPic(a.hts_PICPATH || a.PICPATH, "artist")
      })
    ).filter(Boolean);
    const total = Number(data?.TOTAL || 0);
    const hasMore = page * PAGE_SIZE2 < total && artists.length > 0;
    return { artists, nextPage: hasMore ? page + 1 : null };
  },
  async getArtistProfile(artistId) {
    const url = `http://search.kuwo.cn/r.s?stype=artistinfo&artistid=${encodeURIComponent(artistId)}&encoding=utf8&pcjson=1`;
    const data = await fetchKwJson(url);
    if (!data?.name) return null;
    return {
      id: String(artistId),
      name: clampStr(data.name, 200),
      artworkUrl: kwPic(data.hts_pic || data.pic, "artist"),
      biography: data.info ? clampStr(data.info, 2e3) : null,
      albums: []
    };
  },
  async getArtistTracks(artistId, page = 1) {
    const pn = page - 1;
    const url = `http://search.kuwo.cn/r.s?stype=artist2music&sortby=0&alflac=1&pcmp4=1&encoding=utf8&artistid=${encodeURIComponent(artistId)}&pn=${pn}&rn=30&pcjson=1`;
    const data = await fetchKwJson(url);
    const list = data?.musiclist;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKwSong).filter(Boolean);
    const total = Number(data?.total || tracks.length);
    return { tracks, nextPage: page * 30 < total && tracks.length > 0 ? page + 1 : null };
  },
  async searchPlaylists(query, page = 1) {
    const pn = page - 1;
    const url = `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}&pn=${pn}&rn=${PAGE_SIZE2}&ft=playlist&encoding=utf8&rformat=json&mobi=1&newver=1&vipver=1`;
    const data = await fetchKwJson(url);
    const playlists = (data?.abslist || []).map(
      (p) => makePlaylist({
        id: p.playlistid || p.DC_TARGETID,
        title: p.name,
        curator: p.nickname || "",
        description: p.intro || null,
        trackCount: Number.isFinite(Number(p.songnum)) ? Number(p.songnum) : null,
        artworkUrl: toHttpsUrl(p.pic)
      })
    ).filter(Boolean);
    const total = Number(data?.TOTAL || 0);
    const hasMore = page * PAGE_SIZE2 < total && playlists.length > 0;
    return { playlists, nextPage: hasMore ? page + 1 : null };
  },
  async getPlaylistTracks(playlistId, cursor) {
    const page = parseCursorPage(cursor);
    const pn = page - 1;
    const url = `http://nplserver.kuwo.cn/pl.svc?op=getlistinfo&pid=${encodeURIComponent(playlistId)}&pn=${pn}&rn=30&encode=utf8&keyset=pl2012&identity=kuwo&pcmp4=1&vipver=MUSIC_9.0.5.0_W1`;
    const data = await fetchKwJson(url);
    const list = data?.musiclist;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKwSong).filter(Boolean);
    const total = Number(data?.total || 0);
    const hasMore = page * 30 < total && tracks.length > 0;
    return { tracks, nextCursor: nextCursorFromPage(page, hasMore) };
  },
  async listChartGroups() {
    const data = await fetchKwJson(
      "http://qukudata.kuwo.cn/q.k?op=query&cont=tree&node=2&pn=0&rn=40&fmt=json&level=2"
    );
    const children = data?.child || [];
    const charts = [];
    for (const item of children) {
      const id = String(item.sourceid || "").trim();
      const title = clampStr(item.name || "", 200);
      if (!id || !title || item.source !== "1") continue;
      charts.push({
        id,
        title,
        group: "\u9177\u6211\u6392\u884C\u699C",
        updateFrequency: clampStr(item.info || "", 100),
        summary: clampStr(item.disname || "", 500),
        trackCount: null,
        artworkUrl: toHttpsUrl(item.pic5 || item.pic2 || item.pic),
        isFeatured: ["93", "16", "17", "145"].includes(id),
        previewTracks: []
      });
    }
    const groups = [];
    if (charts.length) {
      groups.push({
        id: "kw-official",
        kind: "official",
        customTitle: null,
        isFeatured: true,
        charts
      });
    }
    return { groups };
  },
  async getChartTracks(chartId, cursor) {
    const page = parseCursorPage(cursor);
    const pn = page - 1;
    const url = `http://kbangserver.kuwo.cn/ksong.s?from=pc&fmt=json&pn=${pn}&rn=30&type=bang&data=content&id=${encodeURIComponent(chartId)}&show_copyright_off=0&pcmp4=1&isbang=1`;
    const data = await fetchKwJson(url);
    const list = data?.musiclist;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKwSong).filter(Boolean);
    const total = Number(data?.num || 0);
    const hasMore = page * 30 < total && tracks.length > 0;
    return { tracks, nextCursor: nextCursorFromPage(page, hasMore) };
  },
  async discover(section, cursor) {
    const bangId = DISCOVER_BANG_IDS[section];
    if (!bangId) return null;
    const res = await this.getChartTracks(bangId, cursor);
    if (!res) return { tracks: [], nextCursor: null };
    return { tracks: res.tracks, nextCursor: res.nextCursor };
  }
};

// src/providers/tx.mjs
var TX_HEADERS = {
  Referer: "https://y.qq.com/",
  Origin: "https://y.qq.com"
};
var PAGE_SIZE3 = 20;
var DISCOVER_TOP_IDS = {
  hotSongs: 26,
  // 热歌榜
  soaringSongs: 62,
  // 飙升榜
  newSongs: 27
  // 新歌榜
};
function txAlbumCover(albumMid) {
  if (!albumMid || typeof albumMid !== "string" || albumMid === "00000000000000") return null;
  return `https://y.gtimg.cn/music/photo_new/T002R500x500M000${albumMid}.jpg`;
}
function txSingerCover(singerMid) {
  if (!singerMid || typeof singerMid !== "string") return null;
  return `https://y.gtimg.cn/music/photo_new/T001R500x500M000${singerMid}.jpg`;
}
async function txRpc(reqBody) {
  return fetchJson("https://u.y.qq.com/cgi-bin/musicu.fcg", {
    method: "POST",
    headers: {
      ...TX_HEADERS,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      comm: { ct: "19", cv: "1859", uin: "0" },
      ...reqBody
    })
  });
}
function mapTxSong(song) {
  if (!song) return null;
  const info = song.songInfo || song;
  const mid = info.mid || info.songmid;
  if (!mid) return null;
  const singers = Array.isArray(info.singer) ? info.singer : [];
  const artistNames = singers.map((s) => s?.name).filter(Boolean);
  const albumObj = info.album || {};
  const albumMid = albumObj.mid || info.albummid || null;
  const albumName = albumObj.name || info.albumname || "";
  const title = info.name || info.songname || info.title;
  const duration = typeof info.interval === "number" && info.interval >= 0 ? info.interval : null;
  return makeTrack({
    id: String(mid),
    title,
    artist: artistNames.join(" / "),
    album: albumName,
    artistNames,
    duration,
    artworkUrl: txAlbumCover(albumMid),
    artistId: singers[0]?.mid ? String(singers[0].mid) : null,
    albumId: albumMid ? String(albumMid) : null
  });
}
function mapTxGroupKind(groupName) {
  const n = String(groupName || "");
  if (n.includes("\u5DC5\u5CF0") || n.includes("\u5B98\u65B9")) return "official";
  if (n.includes("\u5730\u533A")) return "regional";
  if (n.includes("\u7279\u8272")) return "specialty";
  if (n.includes("\u5168\u7403")) return "global";
  return "custom";
}
var txProvider = {
  async searchTracks(query, page = 1) {
    const data = await txRpc({
      req: {
        module: "music.search.SearchCgiService",
        method: "DoSearchForQQMusicDesktop",
        param: {
          grp: 1,
          num_per_page: PAGE_SIZE3,
          page_num: page,
          query,
          search_type: 0
        }
      }
    });
    const list = data?.req?.data?.body?.song?.list || [];
    const total = Number(data?.req?.data?.meta?.sum || 0);
    const tracks = list.map(mapTxSong).filter(Boolean);
    const hasMore = page * PAGE_SIZE3 < total && tracks.length > 0;
    return { tracks, nextPage: hasMore ? page + 1 : null };
  },
  async getLyrics(trackId) {
    const data = await fetchJson(
      `https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=${encodeURIComponent(trackId)}&format=json&nobase64=1`,
      { headers: TX_HEADERS }
    );
    const text = typeof data?.lyric === "string" ? data.lyric.trim() : "";
    if (!text) return null;
    const trans = typeof data?.trans === "string" ? data.trans.trim() : "";
    return {
      text,
      translation: trans || null,
      romanization: null
    };
  },
  async searchAlbums(query, page = 1) {
    const data = await txRpc({
      req: {
        module: "music.search.SearchCgiService",
        method: "DoSearchForQQMusicDesktop",
        param: {
          grp: 1,
          num_per_page: PAGE_SIZE3,
          page_num: page,
          query,
          search_type: 2
        }
      }
    });
    const list = data?.req?.data?.body?.album?.list || [];
    const total = Number(data?.req?.data?.meta?.sum || 0);
    const albums = list.map(
      (a) => makeAlbum({
        id: a.albumMID || a.albumMid || a.albumID,
        title: a.albumName,
        artist: a.singerName || (a.singer_list || []).map((s) => s.name).join(" / "),
        artworkUrl: toHttpsUrl(a.albumPic) || txAlbumCover(a.albumMID || a.albumMid),
        notes: a.publicTime ? `\u53D1\u884C\u65E5\u671F\uFF1A${a.publicTime}` : null
      })
    ).filter(Boolean);
    const hasMore = page * PAGE_SIZE3 < total && albums.length > 0;
    return { albums, nextPage: hasMore ? page + 1 : null };
  },
  async getAlbumTracks(albumId, page = 1) {
    const begin = (page - 1) * 50;
    const data = await txRpc({
      req: {
        module: "music.musichallAlbum.AlbumSongList",
        method: "GetAlbumSongList",
        param: { albumMid: String(albumId), begin, num: 50, order: 2 }
      }
    });
    const songList = data?.req?.data?.songList;
    if (!Array.isArray(songList)) return null;
    const tracks = songList.map(mapTxSong).filter(Boolean);
    const total = Number(data?.req?.data?.totalNum || tracks.length);
    return { tracks, nextPage: begin + 50 < total && tracks.length > 0 ? page + 1 : null };
  },
  async searchArtists(query, page = 1) {
    const data = await txRpc({
      req: {
        module: "music.search.SearchCgiService",
        method: "DoSearchForQQMusicDesktop",
        param: {
          grp: 1,
          num_per_page: PAGE_SIZE3,
          page_num: page,
          query,
          search_type: 1
        }
      }
    });
    const list = data?.req?.data?.body?.singer?.list || [];
    const total = Number(data?.req?.data?.meta?.sum || 0);
    const artists = list.map(
      (a) => makeArtist({
        id: a.singerMID || a.singerMid || a.singerID,
        name: a.singerName,
        artworkUrl: toHttpsUrl(a.singerPic) || txSingerCover(a.singerMID || a.singerMid)
      })
    ).filter(Boolean);
    const hasMore = page * PAGE_SIZE3 < total && artists.length > 0;
    return { artists, nextPage: hasMore ? page + 1 : null };
  },
  async getArtistProfile(artistId) {
    const data = await txRpc({
      songs: {
        module: "musichall.song_list_server",
        method: "GetSingerSongList",
        param: { singerMid: String(artistId), begin: 0, num: 1, order: 1 }
      },
      albums: {
        module: "music.musichallAlbum.AlbumListServer",
        method: "GetAlbumList",
        param: { singerMid: String(artistId), begin: 0, num: 20, order: 0 }
      }
    });
    const singerName = data?.songs?.data?.songList?.[0]?.songInfo?.singer?.find((s) => s.mid === artistId)?.name || data?.albums?.data?.albumList?.[0]?.singerName || "";
    if (!singerName) return null;
    const albums = (data?.albums?.data?.albumList || []).map(
      (al) => makeAlbum({
        id: al.albumMid,
        title: al.albumName,
        artist: singerName,
        artworkUrl: txAlbumCover(al.albumMid)
      })
    ).filter(Boolean);
    return {
      id: String(artistId),
      name: clampStr(singerName, 200),
      artworkUrl: txSingerCover(artistId),
      biography: null,
      albums
    };
  },
  async getArtistTracks(artistId, page = 1) {
    const begin = (page - 1) * 30;
    const data = await txRpc({
      req: {
        module: "musichall.song_list_server",
        method: "GetSingerSongList",
        param: { singerMid: String(artistId), begin, num: 30, order: 1 }
      }
    });
    const songList = data?.req?.data?.songList;
    if (!Array.isArray(songList)) return null;
    const tracks = songList.map(mapTxSong).filter(Boolean);
    const total = Number(data?.req?.data?.totalNum || tracks.length);
    return { tracks, nextPage: begin + 30 < total && tracks.length > 0 ? page + 1 : null };
  },
  async searchPlaylists(query, page = 1) {
    const data = await txRpc({
      req: {
        module: "music.search.SearchCgiService",
        method: "DoSearchForQQMusicDesktop",
        param: {
          grp: 1,
          num_per_page: PAGE_SIZE3,
          page_num: page,
          query,
          search_type: 3
        }
      }
    });
    const list = data?.req?.data?.body?.songlist?.list || [];
    const total = Number(data?.req?.data?.meta?.sum || 0);
    const playlists = list.map(
      (p) => makePlaylist({
        id: p.dissid,
        title: p.dissname,
        curator: p.creator?.name || "",
        description: p.introduction || null,
        trackCount: typeof p.song_count === "number" ? p.song_count : null,
        artworkUrl: toHttpsUrl(p.imgurl)
      })
    ).filter(Boolean);
    const hasMore = page * PAGE_SIZE3 < total && playlists.length > 0;
    return { playlists, nextPage: hasMore ? page + 1 : null };
  },
  async getPlaylistTracks(playlistId, cursor) {
    const data = await fetchJson(
      `https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlysong=0&disstid=${encodeURIComponent(playlistId)}&format=json`,
      { headers: TX_HEADERS }
    );
    const songlist = data?.cdlist?.[0]?.songlist;
    if (!Array.isArray(songlist)) return null;
    const allTracks = songlist.map(mapTxSong).filter(Boolean);
    return sliceTracksByCursor(allTracks, cursor, 30);
  },
  async listChartGroups() {
    const data = await txRpc({
      req: {
        module: "musicToplist.ToplistInfoServer",
        method: "GetAll",
        param: {}
      }
    });
    const rawGroups = data?.req?.data?.group || [];
    const groups = [];
    for (const g of rawGroups) {
      const kind = mapTxGroupKind(g.groupName);
      const charts = (g.toplist || []).filter((t) => t.topId && t.title).map((t) => ({
        id: String(t.topId),
        title: clampStr(t.title, 200),
        group: clampStr(g.groupName || "", 100),
        updateFrequency: clampStr(t.period || "", 100),
        summary: clampStr(t.intro || "", 500),
        trackCount: typeof t.totalNum === "number" ? t.totalNum : null,
        artworkUrl: toHttpsUrl(t.frontPicUrl || t.headPicUrl),
        isFeatured: kind === "official",
        previewTracks: (t.song || []).slice(0, 5).map((s) => ({
          title: clampStr(s.title || "", 200),
          artist: clampStr(s.singerName || "", 200)
        }))
      }));
      if (charts.length) {
        groups.push({
          id: `tx-group-${g.groupId ?? groups.length}`,
          kind,
          customTitle: kind === "custom" ? clampStr(g.groupName || "\u5176\u4ED6\u699C\u5355", 100) : null,
          isFeatured: kind === "official",
          charts
        });
      }
    }
    return { groups };
  },
  async getChartTracks(chartId, cursor) {
    const page = parseCursorPage(cursor);
    const offset = (page - 1) * 30;
    const data = await txRpc({
      req: {
        module: "musicToplist.ToplistInfoServer",
        method: "GetDetail",
        param: {
          topId: Number(chartId) || 26,
          offset,
          num: 30,
          period: ""
        }
      }
    });
    const list = data?.req?.data?.songInfoList;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapTxSong).filter(Boolean);
    const total = Number(data?.req?.data?.data?.totalNum || 0);
    const hasMore = offset + 30 < total && tracks.length > 0;
    return { tracks, nextCursor: nextCursorFromPage(page, hasMore) };
  },
  async discover(section, cursor) {
    const topId = DISCOVER_TOP_IDS[section];
    if (!topId) return null;
    const res = await this.getChartTracks(String(topId), cursor);
    if (!res) return { tracks: [], nextCursor: null };
    return { tracks: res.tracks, nextCursor: res.nextCursor };
  }
};

// src/providers/wy.mjs
var WY_HEADERS = {
  Referer: "https://music.163.com/",
  Origin: "https://music.163.com"
};
var PAGE_SIZE4 = 20;
var DISCOVER_PLAYLIST_IDS = {
  hotSongs: "3778678",
  soaringSongs: "19723756",
  newSongs: "3779629"
};
function mapWySong(song) {
  if (!song || !song.id) return null;
  const artists = Array.isArray(song.ar) ? song.ar : Array.isArray(song.artists) ? song.artists : [];
  const artistNames = artists.map((a) => a?.name).filter(Boolean);
  const albumObj = song.al || song.album || {};
  const durationMs = typeof song.dt === "number" ? song.dt : typeof song.duration === "number" ? song.duration : null;
  return makeTrack({
    id: String(song.id),
    title: song.name,
    artist: artistNames.join(" / "),
    album: albumObj.name || "",
    artistNames,
    duration: durationMs !== null ? durationMs / 1e3 : null,
    artworkUrl: toHttpsUrl(albumObj.picUrl),
    artistId: artists[0]?.id ? String(artists[0].id) : null,
    albumId: albumObj.id ? String(albumObj.id) : null
  });
}
async function wySearch(query, type, page = 1, limit = PAGE_SIZE4) {
  const offset = (page - 1) * limit;
  return fetchJson("https://music.163.com/api/cloudsearch/pc", {
    method: "POST",
    headers: {
      ...WY_HEADERS,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      s: query,
      type: String(type),
      limit: String(limit),
      offset: String(offset)
    })
  });
}
async function getPlaylistTracksAll(playlistId) {
  const data = await fetchJson(
    `https://music.163.com/api/v6/playlist/detail?id=${encodeURIComponent(playlistId)}&n=100`,
    { headers: WY_HEADERS }
  );
  const playlist = data?.playlist;
  if (!playlist) return null;
  const tracks = (playlist.tracks || []).map(mapWySong).filter(Boolean);
  if (tracks.length > 0) return tracks;
  const ids = (playlist.trackIds || []).slice(0, 50).map((x) => x.id).filter(Boolean);
  if (!ids.length) return [];
  const detail = await fetchJson(
    `https://music.163.com/api/song/detail/?ids=${encodeURIComponent(JSON.stringify(ids))}`,
    { headers: WY_HEADERS }
  );
  return (detail?.songs || []).map(mapWySong).filter(Boolean);
}
var wyProvider = {
  async searchTracks(query, page = 1) {
    const data = await wySearch(query, 1, page, PAGE_SIZE4);
    const result = data?.result || {};
    const tracks = (result.songs || []).map(mapWySong).filter(Boolean);
    const total = Number(result.songCount || 0);
    const hasMore = page * PAGE_SIZE4 < total && tracks.length > 0;
    return { tracks, nextPage: hasMore ? page + 1 : null };
  },
  async getTrack(trackId) {
    const data = await fetchJson(
      `https://music.163.com/api/song/detail/?ids=${encodeURIComponent(JSON.stringify([Number(trackId) || trackId]))}`,
      { headers: WY_HEADERS }
    );
    const song = data?.songs?.[0];
    return song ? mapWySong(song) : null;
  },
  async getLyrics(trackId) {
    const data = await fetchJson(
      `https://music.163.com/api/song/lyric?id=${encodeURIComponent(trackId)}&lv=1&tv=1&rv=1`,
      { headers: WY_HEADERS }
    );
    const text = data?.lrc?.lyric?.trim();
    if (!text) return null;
    return {
      text,
      translation: data?.tlyric?.lyric?.trim() || null,
      romanization: data?.romalrc?.lyric?.trim() || null
    };
  },
  async searchAlbums(query, page = 1) {
    const data = await wySearch(query, 10, page, PAGE_SIZE4);
    const result = data?.result || {};
    const albums = (result.albums || []).map(
      (a) => makeAlbum({
        id: a.id,
        title: a.name,
        artist: a.artist?.name || (a.artists || []).map((x) => x.name).join(" / "),
        artworkUrl: toHttpsUrl(a.picUrl),
        notes: a.company || null
      })
    ).filter(Boolean);
    const total = Number(result.albumCount || 0);
    const hasMore = page * PAGE_SIZE4 < total && albums.length > 0;
    return { albums, nextPage: hasMore ? page + 1 : null };
  },
  async getAlbumTracks(albumId, page = 1) {
    const data = await fetchJson(
      `https://music.163.com/api/v1/album/${encodeURIComponent(albumId)}`,
      { headers: WY_HEADERS }
    );
    if (!data || data.code !== 200 || !Array.isArray(data.songs)) return null;
    const allTracks = data.songs.map(mapWySong).filter(Boolean);
    const start = (page - 1) * 50;
    const tracks = allTracks.slice(start, start + 50);
    return { tracks, nextPage: start + 50 < allTracks.length ? page + 1 : null };
  },
  async searchArtists(query, page = 1) {
    const data = await wySearch(query, 100, page, PAGE_SIZE4);
    const result = data?.result || {};
    const artists = (result.artists || []).map(
      (a) => makeArtist({
        id: a.id,
        name: a.name,
        artworkUrl: toHttpsUrl(a.img1v1Url || a.picUrl)
      })
    ).filter(Boolean);
    const total = Number(result.artistCount || 0);
    const hasMore = page * PAGE_SIZE4 < total && artists.length > 0;
    return { artists, nextPage: hasMore ? page + 1 : null };
  },
  async getArtistProfile(artistId) {
    const [artistData, albumsData] = await Promise.all([
      fetchJson(`https://music.163.com/api/v1/artist/${encodeURIComponent(artistId)}`, {
        headers: WY_HEADERS
      }),
      fetchJson(
        `https://music.163.com/api/artist/albums/${encodeURIComponent(artistId)}?limit=20&offset=0`,
        { headers: WY_HEADERS }
      ).catch(() => null)
    ]);
    const a = artistData?.artist;
    if (!a) return null;
    const albums = (albumsData?.hotAlbums || []).map(
      (al) => makeAlbum({
        id: al.id,
        title: al.name,
        artist: a.name || al.artist?.name || "",
        artworkUrl: toHttpsUrl(al.picUrl)
      })
    ).filter(Boolean);
    return {
      id: String(a.id),
      name: clampStr(a.name, 200),
      artworkUrl: toHttpsUrl(a.img1v1Url || a.picUrl),
      biography: a.briefDesc ? clampStr(a.briefDesc, 2e3) : null,
      albums
    };
  },
  async getArtistTracks(artistId, page = 1) {
    const data = await fetchJson(
      `https://music.163.com/api/v1/artist/${encodeURIComponent(artistId)}`,
      { headers: WY_HEADERS }
    );
    if (!data || !Array.isArray(data.hotSongs)) return null;
    const allTracks = data.hotSongs.map(mapWySong).filter(Boolean);
    const start = (page - 1) * 30;
    const tracks = allTracks.slice(start, start + 30);
    return { tracks, nextPage: start + 30 < allTracks.length ? page + 1 : null };
  },
  async searchPlaylists(query, page = 1) {
    const data = await wySearch(query, 1e3, page, PAGE_SIZE4);
    const result = data?.result || {};
    const playlists = (result.playlists || []).map(
      (p) => makePlaylist({
        id: p.id,
        title: p.name,
        curator: p.creator?.nickname || "",
        description: p.description || null,
        trackCount: typeof p.trackCount === "number" ? p.trackCount : null,
        artworkUrl: toHttpsUrl(p.coverImgUrl)
      })
    ).filter(Boolean);
    const total = Number(result.playlistCount || 0);
    const hasMore = page * PAGE_SIZE4 < total && playlists.length > 0;
    return { playlists, nextPage: hasMore ? page + 1 : null };
  },
  async getPlaylistTracks(playlistId, cursor) {
    const allTracks = await getPlaylistTracksAll(playlistId);
    if (allTracks === null) return null;
    return sliceTracksByCursor(allTracks, cursor, 30);
  },
  async listChartGroups() {
    const data = await fetchJson("https://music.163.com/api/toplist/detail", {
      headers: WY_HEADERS
    });
    const list = data?.list || [];
    const official = [];
    const globalCharts = [];
    for (const item of list) {
      const chart = {
        id: String(item.id),
        title: clampStr(item.name, 200),
        group: item.ToplistType ? "\u5B98\u65B9\u699C" : "\u5168\u7403\u699C",
        updateFrequency: clampStr(item.updateFrequency || "", 100),
        summary: clampStr(item.description || "", 500),
        trackCount: typeof item.trackCount === "number" ? item.trackCount : null,
        artworkUrl: toHttpsUrl(item.coverImgUrl),
        isFeatured: Boolean(item.ToplistType),
        previewTracks: (item.tracks || []).slice(0, 5).map((t) => ({
          title: clampStr(t.first || "", 200),
          artist: clampStr(t.second || "", 200)
        }))
      };
      if (item.ToplistType) official.push(chart);
      else globalCharts.push(chart);
    }
    const groups = [];
    if (official.length) {
      groups.push({
        id: "wy-official",
        kind: "official",
        customTitle: null,
        isFeatured: true,
        charts: official
      });
    }
    if (globalCharts.length) {
      groups.push({
        id: "wy-global",
        kind: "global",
        customTitle: null,
        isFeatured: false,
        charts: globalCharts.slice(0, 30)
      });
    }
    return { groups };
  },
  async getChartTracks(chartId, cursor) {
    return this.getPlaylistTracks(chartId, cursor);
  },
  async discover(section, cursor) {
    if (DISCOVER_PLAYLIST_IDS[section]) {
      const allTracks = await getPlaylistTracksAll(DISCOVER_PLAYLIST_IDS[section]) || [];
      const page2 = sliceTracksByCursor(allTracks, cursor, 20);
      return { tracks: page2.tracks, nextCursor: page2.nextCursor };
    }
    const page = parseCursorPage(cursor);
    const offset = (page - 1) * PAGE_SIZE4;
    if (section === "playlists") {
      const data = await fetchJson(
        `https://music.163.com/api/playlist/list?cat=%E5%85%A8%E9%83%A8&order=hot&limit=${PAGE_SIZE4}&offset=${offset}`,
        { headers: WY_HEADERS }
      );
      const playlists = (data?.playlists || []).map(
        (p) => makePlaylist({
          id: p.id,
          title: p.name,
          curator: p.creator?.nickname || "",
          description: p.description || null,
          trackCount: typeof p.trackCount === "number" ? p.trackCount : null,
          artworkUrl: toHttpsUrl(p.coverImgUrl)
        })
      ).filter(Boolean);
      const hasMore = Boolean(data?.more) && playlists.length > 0;
      return { playlists, nextCursor: nextCursorFromPage(page, hasMore) };
    }
    if (section === "newAlbums") {
      const data = await fetchJson(
        `https://music.163.com/api/album/new?area=ALL&limit=${PAGE_SIZE4}&offset=${offset}`,
        { headers: WY_HEADERS }
      );
      const albums = (data?.albums || []).map(
        (a) => makeAlbum({
          id: a.id,
          title: a.name,
          artist: a.artist?.name || (a.artists || []).map((x) => x.name).join(" / "),
          artworkUrl: toHttpsUrl(a.picUrl)
        })
      ).filter(Boolean);
      const total = Number(data?.total || 0);
      const hasMore = offset + PAGE_SIZE4 < total && albums.length > 0;
      return { albums, nextCursor: nextCursorFromPage(page, hasMore) };
    }
    return null;
  }
};

// src/runners/http-runner.mjs
var DEFAULT_HTTP_TIMEOUT_MS = 2e4;
function getByDotPath(obj, pathStr) {
  if (!pathStr || typeof pathStr !== "string") return void 0;
  const segments = pathStr.split(".").map((s) => s.trim()).filter(Boolean);
  let cur = obj;
  for (const seg of segments) {
    if (cur === null || cur === void 0) return void 0;
    cur = cur[seg];
  }
  return cur;
}
function interpolate(str, vars, encodeValues = false) {
  if (typeof str !== "string") return "";
  return str.replace(/\{(platform|id|quality|key)\}/g, (_, k) => {
    const val = String(vars[k] ?? "");
    return encodeValues ? encodeURIComponent(val) : val;
  });
}
async function resolveWithHttpTemplate(source, platform, trackId, quality, timeoutMs = DEFAULT_HTTP_TIMEOUT_MS) {
  const tpl = source.template || {};
  if (!tpl.url || typeof tpl.url !== "string") {
    const err2 = new Error("HTTP \u6A21\u677F\u672A\u914D\u7F6E\u8BF7\u6C42 URL");
    err2.httpStatus = 500;
    err2.errorCode = "server_misconfigured";
    throw err2;
  }
  const mappedPlatform = tpl.platformMap?.[platform] || platform;
  const vars = {
    platform: mappedPlatform,
    id: trackId,
    quality,
    key: tpl.apiKey || ""
  };
  const url = interpolate(tpl.url, vars, true);
  const method = String(tpl.method || "GET").toUpperCase();
  const headers = {
    "User-Agent": "mireo-source-bridge/1.0",
    Accept: "application/json, text/plain, */*"
  };
  if (tpl.headers && typeof tpl.headers === "object") {
    for (const [k, v] of Object.entries(tpl.headers)) {
      if (k && v !== void 0 && v !== null) {
        headers[k] = interpolate(String(v), vars, false);
      }
    }
  }
  const fetchOpts = {
    method,
    headers,
    signal: AbortSignal.timeout(timeoutMs)
  };
  if (method !== "GET" && method !== "HEAD" && tpl.body) {
    fetchOpts.body = interpolate(String(tpl.body), vars, false);
    if (!headers["Content-Type"] && !headers["content-type"]) {
      headers["Content-Type"] = "application/json";
    }
  }
  const res = await fetch(url, fetchOpts);
  const text = await res.text();
  const trimmed = text.trim();
  if ((tpl.responseUrlPath === "$text" || !tpl.responseUrlPath) && /^https?:\/\//i.test(trimmed)) {
    return { url: trimmed, quality };
  }
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    const err2 = new Error(`\u4E0A\u6E38\u8FD4\u56DE\u975E JSON \u54CD\u5E94 (HTTP ${res.status})`);
    err2.httpStatus = 502;
    err2.errorCode = "upstream_error";
    throw err2;
  }
  if (tpl.successCodePath && tpl.successCodeValue !== void 0 && tpl.successCodeValue !== "") {
    const actualCode = getByDotPath(body, tpl.successCodePath);
    if (String(actualCode) !== String(tpl.successCodeValue)) {
      const msg = body?.message || body?.msg || `\u4E0A\u6E38\u8FD4\u56DE\u9519\u8BEF\u7801 (${actualCode ?? res.status})`;
      const err2 = new Error(msg);
      err2.httpStatus = Number(actualCode) === 403 || res.status === 403 ? 403 : Number(actualCode) === 404 ? 404 : 502;
      err2.errorCode = err2.httpStatus === 403 ? "forbidden" : err2.httpStatus === 404 ? "not_found" : "upstream_error";
      throw err2;
    }
  }
  const resolvedUrl = getByDotPath(body, tpl.responseUrlPath || "url");
  if (typeof resolvedUrl === "string" && /^https?:\/\//i.test(resolvedUrl.trim())) {
    const actualQuality = getByDotPath(body, "quality") || getByDotPath(body, "data.quality") || quality;
    return {
      url: resolvedUrl.trim(),
      quality: typeof actualQuality === "string" ? actualQuality : quality
    };
  }
  const err = new Error(body?.message || body?.msg || `\u672A\u4ECE\u54CD\u5E94\u5B57\u6BB5 "${tpl.responseUrlPath || "url"}" \u63D0\u53D6\u5230\u6709\u6548\u97F3\u9891 URL`);
  err.httpStatus = res.status === 403 ? 403 : 404;
  err.errorCode = err.httpStatus === 403 ? "forbidden" : "not_found";
  throw err;
}

// src/shared/platforms.mjs
var SUPPORTED_PLATFORMS = {
  wy: {
    id: "wy",
    displayName: "\u7F51\u6613\u4E91\u97F3\u4E50",
    defaultQualities: ["128k", "320k", "flac", "flac24bit", "hires", "atmos", "master"],
    capabilities: {
      search: true,
      searchAlbums: true,
      searchArtists: true,
      searchPlaylists: true,
      lyrics: true,
      chorus: false,
      discover: true,
      charts: true,
      radio: false,
      writePlaylists: false,
      syncFavorites: false,
      scrobble: false
    },
    discoverySections: ["hotSongs", "soaringSongs", "newSongs", "playlists", "newAlbums"]
  },
  tx: {
    id: "tx",
    displayName: "QQ \u97F3\u4E50",
    defaultQualities: ["128k", "320k", "flac", "master"],
    capabilities: {
      search: true,
      searchAlbums: true,
      searchArtists: true,
      searchPlaylists: true,
      lyrics: true,
      chorus: false,
      discover: true,
      charts: true,
      radio: false,
      writePlaylists: false,
      syncFavorites: false,
      scrobble: false
    },
    discoverySections: ["hotSongs", "soaringSongs", "newSongs"]
  },
  kw: {
    id: "kw",
    displayName: "\u9177\u6211\u97F3\u4E50",
    defaultQualities: ["128k", "320k", "flac"],
    capabilities: {
      search: true,
      searchAlbums: true,
      searchArtists: true,
      searchPlaylists: true,
      lyrics: true,
      chorus: false,
      discover: true,
      charts: true,
      radio: false,
      writePlaylists: false,
      syncFavorites: false,
      scrobble: false
    },
    discoverySections: ["hotSongs", "soaringSongs", "newSongs"]
  },
  kg: {
    id: "kg",
    displayName: "\u9177\u72D7\u97F3\u4E50",
    defaultQualities: ["128k", "320k", "flac", "hires", "atmos", "master"],
    capabilities: {
      search: true,
      searchAlbums: true,
      searchArtists: false,
      searchPlaylists: true,
      lyrics: true,
      chorus: false,
      discover: true,
      charts: true,
      radio: false,
      writePlaylists: false,
      syncFavorites: false,
      scrobble: false
    },
    discoverySections: ["hotSongs", "soaringSongs", "newSongs"]
  }
};
var PLATFORM_ORDER = ["wy", "tx", "kw", "kg"];
var EXT_TO_MIME = {
  mp3: "audio/mpeg",
  flac: "audio/flac",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  opus: "audio/opus",
  wav: "audio/wav"
};
var QUALITY_ORDER = [
  "32k",
  "128k",
  "320k",
  "flac",
  "flac24bit",
  "hires",
  "atmos",
  "master",
  "original"
];
function inferAudioFormat(streamUrl, quality) {
  let ext = null;
  try {
    const pathname = new URL(streamUrl).pathname.toLowerCase();
    const m = pathname.match(/\.([a-z0-9]{2,5})$/);
    if (m && EXT_TO_MIME[m[1]]) ext = m[1];
  } catch {
  }
  if (!ext) {
    const q = String(quality || "").toLowerCase();
    if (["flac", "flac24bit", "hires", "master", "atmos"].includes(q)) {
      ext = "flac";
    } else {
      ext = "mp3";
    }
  }
  return {
    fileExtension: ext,
    mimeType: EXT_TO_MIME[ext] || "audio/mpeg"
  };
}
function buildQualityCandidates(supportedQualities, requestedQuality, autoFallback) {
  const supported = Array.isArray(supportedQualities) && supportedQualities.length ? supportedQualities : [requestedQuality];
  if (!autoFallback) return [requestedQuality];
  const candidates = [requestedQuality];
  const reqIdx = QUALITY_ORDER.indexOf(requestedQuality);
  if (reqIdx > 0) {
    for (let i = reqIdx - 1; i >= 0; i -= 1) {
      const q = QUALITY_ORDER[i];
      if (supported.includes(q) && !candidates.includes(q)) {
        candidates.push(q);
      }
    }
  }
  if (requestedQuality === "128k" && supported.includes("320k") && !candidates.includes("320k")) {
    candidates.push("320k");
  }
  return candidates;
}
function buildChannelsForSource(source) {
  if (!source) return [];
  const detected = source.detectedPlatforms || {};
  const enabled = Array.isArray(source.enabledPlatforms) && source.enabledPlatforms.length ? source.enabledPlatforms : Object.keys(detected);
  const channels = [];
  for (const pid of PLATFORM_ORDER) {
    if (!enabled.includes(pid)) continue;
    const base = SUPPORTED_PLATFORMS[pid];
    if (!base) continue;
    const rawQualities = detected[pid]?.qualities;
    const qualities = Array.isArray(rawQualities) && rawQualities.length ? rawQualities.map((q) => String(q).trim()).filter((q) => /^[A-Za-z0-9._-]{1,32}$/.test(q)).slice(0, 16) : base.defaultQualities;
    channels.push({
      id: base.id,
      displayName: base.displayName,
      qualities: qualities.length ? qualities : ["128k", "320k"],
      capabilities: base.capabilities,
      discoverySections: base.discoverySections
    });
  }
  return channels;
}

// src/runners/lx-parser.mjs
function parseLxHeader(code) {
  const headerMatch = String(code || "").match(/\/\*\*([\s\S]*?)\*\//);
  const meta = {
    name: "",
    description: "",
    version: "",
    author: "",
    homepage: "",
    srcUrl: ""
  };
  if (!headerMatch) return meta;
  const block = headerMatch[1];
  for (const key of Object.keys(meta)) {
    const m = block.match(new RegExp(`@${key}\\s+([^\\r\\n]+)`));
    if (m) meta[key] = m[1].trim();
  }
  return meta;
}
function extractStringConsts(code) {
  const vars = {};
  const re = /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(['"`])((?:\\.|(?!\2)[^\\\r\n])*)\2/g;
  let m;
  while ((m = re.exec(code)) !== null) {
    const [, name, , value] = m;
    if (!vars[name]) {
      vars[name] = value;
    }
  }
  return vars;
}
function extractDetectedPlatforms(code, consts) {
  const detected = {};
  let allowSet = null;
  const allowRaw = consts.PLAT_ALLOW || consts.ALLOW_PLATFORMS || consts.SOURCES;
  if (allowRaw && !allowRaw.startsWith("__") && allowRaw.includes(",")) {
    allowSet = new Set(
      allowRaw.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
    );
  }
  for (const pid of PLATFORM_ORDER) {
    if (allowSet && !allowSet.has(pid)) continue;
    const entryRe = new RegExp(
      `(?:['"]?${pid}['"]?)\\s*:\\s*\\{[^{}]*?qualitys\\s*:\\s*\\[([^\\]]+)\\]`,
      "s"
    );
    const match = code.match(entryRe);
    if (match) {
      const qualities = [];
      const qRe = /['"]([^'"]+)['"]/g;
      let qm;
      while ((qm = qRe.exec(match[1])) !== null) {
        const q = qm[1].trim();
        if (/^[A-Za-z0-9._-]{1,32}$/.test(q) && !qualities.includes(q)) {
          qualities.push(q);
        }
      }
      if (qualities.length) {
        detected[pid] = {
          name: SUPPORTED_PLATFORMS[pid].displayName,
          qualities
        };
      }
    }
  }
  if (Object.keys(detected).length === 0) {
    for (const pid of PLATFORM_ORDER) {
      if (allowSet && !allowSet.has(pid)) continue;
      if (new RegExp(`['"]${pid}['"]|\\b${pid}\\s*:`).test(code)) {
        detected[pid] = {
          name: SUPPORTED_PLATFORMS[pid].displayName,
          qualities: SUPPORTED_PLATFORMS[pid].defaultQualities
        };
      }
    }
  }
  return detected;
}
function mapExprToPlaceholder(expr, consts, keyVarNames) {
  const clean = expr.trim().replace(/^encodeURIComponent\(([\s\S]+)\)$/, "$1").trim();
  const lit = clean.match(/^(['"])((?:\\.|(?!\1)[^\\])*)\1$/);
  if (lit) return lit[2];
  if (consts[clean] !== void 0) {
    if (keyVarNames.has(clean)) return "{key}";
    return consts[clean];
  }
  const lower = clean.toLowerCase();
  if (/\b(key|apikey|api_key|user_key|secret|token)\b/.test(lower)) return "{key}";
  if (/\b(quality|type|br|bitrate|level)\b/.test(lower)) return "{quality}";
  if (/\b(source|platform|plat|server)\b/.test(lower)) return "{platform}";
  if (/\b(id|songmid|songid|hash|mid|musicid|trackid|rid)\b/.test(lower)) return "{id}";
  return null;
}
function extractUrlTemplate(code, consts, keyVarNames) {
  const concatRe = /(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*([A-Za-z_$][\w$]*|['"]https?:\/\/[^'"]+['"])\s*\+\s*([^;]+);/g;
  let m;
  while ((m = concatRe.exec(code)) !== null) {
    const firstPart = m[1].trim();
    const firstVal = firstPart.startsWith("'") || firstPart.startsWith('"') ? firstPart.slice(1, -1) : consts[firstPart];
    if (!firstVal || !/^https?:\/\//i.test(firstVal)) continue;
    const restTokens = m[2].split(/\s*\+\s*/);
    let built = firstVal;
    let ok = true;
    for (const tok of restTokens) {
      const mapped = mapExprToPlaceholder(tok, consts, keyVarNames);
      if (mapped === null) {
        ok = false;
        break;
      }
      built += mapped;
    }
    if (ok && built.includes("{id}")) {
      return built;
    }
  }
  const tplRe = /`([^`]*\$\{[^`]+)`/g;
  while ((m = tplRe.exec(code)) !== null) {
    const raw = m[1];
    let ok = true;
    const replaced = raw.replace(/\$\{([^}]+)\}/g, (_, expr) => {
      const mapped = mapExprToPlaceholder(expr, consts, keyVarNames);
      if (mapped === null) {
        ok = false;
        return "";
      }
      return mapped;
    });
    if (ok && /^https?:\/\//i.test(replaced) && replaced.includes("{id}")) {
      return replaced;
    }
  }
  return null;
}
function extractHeaders(code, consts, keyVarNames) {
  const headers = {};
  const hBlock = code.match(/headers\s*:\s*\{([^{}]+)\}/s);
  if (!hBlock) return headers;
  const pairRe = /['"]?([A-Za-z0-9_-]+)['"]?\s*:\s*([^,\r\n}]+)/g;
  let m;
  while ((m = pairRe.exec(hBlock[1])) !== null) {
    const k = m[1].trim();
    if (/^(user-agent|accept|content-type)$/i.test(k)) continue;
    const v = mapExprToPlaceholder(m[2].trim(), consts, keyVarNames);
    if (v !== null) headers[k] = v;
  }
  return headers;
}
function extractResponseSpec(code) {
  let responseUrlPath = "url";
  if (/\b(?:body|data|res|resp)\s*\.\s*data\s*\.\s*url\b/.test(code)) {
    responseUrlPath = "data.url";
  } else if (/return\s+(?:body|res)\s*\.\s*url\b/.test(code)) {
    responseUrlPath = "url";
  } else if (/return\s+(?:body|res)\s*\.\s*data\b/.test(code)) {
    responseUrlPath = "data";
  }
  let successCodePath = "";
  let successCodeValue = "";
  const codeCheck = code.match(/\b(?:body|res|data)\.code\s*(?:!==|!=|===|==)\s*['"]?(\d+)['"]?/);
  if (codeCheck) {
    successCodePath = "code";
    successCodeValue = codeCheck[1];
  }
  return { responseUrlPath, successCodePath, successCodeValue };
}
function parseLxScriptToHttpTemplate(code) {
  if (typeof code !== "string" || !code.trim()) {
    throw new Error("\u811A\u672C\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
  }
  const meta = parseLxHeader(code);
  const consts = extractStringConsts(code);
  const keyVarNames = /* @__PURE__ */ new Set();
  let apiKey = "";
  for (const [k, v] of Object.entries(consts)) {
    if (/(?:^|_)(?:key|apikey|secret|token)$/i.test(k) && v && !v.startsWith("__")) {
      keyVarNames.add(k);
      if (!apiKey) apiKey = v;
    }
  }
  const urlTemplate = extractUrlTemplate(code, consts, keyVarNames);
  if (!urlTemplate) {
    throw new Error(
      "\u8BE5\u6D1B\u96EA .js \u811A\u672C\u5305\u542B\u81EA\u5B9A\u4E49\u7B7E\u540D/\u6DF7\u6DC6\u6216\u975E\u6807\u51C6\u8BF7\u6C42\u62FC\u88C5\uFF0C\u65E0\u6CD5\u5728 Cloudflare Workers \u9759\u6001\u8F6C\u6362\uFF08Workers \u7981\u6B62\u52A8\u6001\u6267\u884C JS\uFF09\u3002\u8BF7\u6539\u7528\u300C\u901A\u7528 HTTP \u53D6\u6D41\u6A21\u677F\u300D\u624B\u52A8\u914D\u7F6E\uFF0C\u6216\u4F7F\u7528 Docker \u5168\u529F\u80FD\u7248\uFF08\u652F\u6301\u5B8C\u6574 VM \u6C99\u7BB1\u6267\u884C\u4EFB\u610F .js\uFF09\u3002"
    );
  }
  const detectedPlatforms = extractDetectedPlatforms(code, consts);
  if (Object.keys(detectedPlatforms).length === 0) {
    throw new Error("\u672A\u5728\u811A\u672C\u4E2D\u8BC6\u522B\u5230\u53D7\u652F\u6301\u7684\u5E73\u53F0\uFF08wy / tx / kw / kg\uFF09\u3002");
  }
  const methodMatch = code.match(/method\s*:\s*['"](GET|POST)['"]/i);
  const method = methodMatch ? methodMatch[1].toUpperCase() : "GET";
  const headers = extractHeaders(code, consts, keyVarNames);
  const { responseUrlPath, successCodePath, successCodeValue } = extractResponseSpec(code);
  return {
    meta,
    detectedPlatforms,
    template: {
      url: urlTemplate,
      method,
      headers,
      body: "",
      apiKey,
      responseUrlPath,
      successCodePath,
      successCodeValue,
      platformMap: { wy: "wy", tx: "tx", kw: "kw", kg: "kg" }
    }
  };
}

// src/edge/handler.mjs
var PROVIDERS = {
  wy: wyProvider,
  tx: txProvider,
  kw: kwProvider,
  kg: kgProvider
};
var KV_STATE_KEY = "mireo_bridge_state_v1";
var COOKIE_NAME = "mireo_bridge_session";
var SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var encoder = new TextEncoder();
function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}
function randomHex(byteLength) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return toHex(buf);
}
async function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b))
  ]);
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(hashA, hashB);
  }
  const viewA = new Uint8Array(hashA);
  const viewB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < viewA.length; i += 1) diff |= viewA[i] ^ viewB[i];
  return diff === 0;
}
async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(password)),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 1e5, hash: "SHA-256" },
    baseKey,
    256
  );
  return `pbkdf2:${toHex(salt)}:${toHex(new Uint8Array(bits))}`;
}
async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "pbkdf2") return false;
  const [, saltHex, expectedHex] = parts;
  const baseKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(password ?? "")),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromHex(saltHex), iterations: 1e5, hash: "SHA-256" },
    baseKey,
    256
  );
  return constantTimeEqual(toHex(new Uint8Array(bits)), expectedHex);
}
async function signHmac(message, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return toHex(new Uint8Array(sig));
}
async function buildSessionCookieHeader(secret, isHttps) {
  const exp = String(Date.now() + SESSION_TTL_MS);
  const sig = await signHmac(exp, secret);
  const token = encodeURIComponent(`${exp}.${sig}`);
  const securePart = isHttps ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax${securePart}; Max-Age=${Math.floor(SESSION_TTL_MS / 1e3)}`;
}
async function verifySessionCookie(request, state) {
  if (!state.adminPasswordHash) return false;
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.split(";").map((s) => s.trim()).find((s) => s.startsWith(`${COOKIE_NAME}=`));
  if (!match) return false;
  let val;
  try {
    val = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
  } catch {
    return false;
  }
  const dot = val.indexOf(".");
  if (dot <= 0) return false;
  const payload = val.slice(0, dot);
  const sig = val.slice(dot + 1);
  const exp = Number(payload);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = await signHmac(payload, state.sessionSecret);
  return constantTimeEqual(sig, expected);
}
async function loadState(kv, envVars, requestOrigin, runtimeName) {
  if (!kv) {
    throw Object.assign(
      new Error(`\u672A\u914D\u7F6E\u6216\u672A\u7ED1\u5B9A\u8FB9\u7F18 KV \u5B58\u50A8\uFF08\u5F53\u524D\u8FD0\u884C\u73AF\u5883\uFF1A${runtimeName}\uFF09\uFF0C\u8BF7\u6309 README \u7ED1\u5B9A KV \u540E\u91CD\u8BD5\u3002`),
      { httpStatus: 500, errorCode: "kv_not_bound" }
    );
  }
  const raw = await kv.get(KV_STATE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      return {
        schemaVersion: 1,
        adminPasswordHash: parsed.adminPasswordHash ?? null,
        sessionSecret: parsed.sessionSecret || randomHex(32),
        service: {
          id: parsed.service?.id || "mireo-source-bridge",
          name: parsed.service?.name || "Mireo \u805A\u5408\u97F3\u6E90",
          description: parsed.service?.description || `\u8FD0\u884C\u5728 ${runtimeName} \u7684\u901A\u7528\u89C5\u4E50 Open Source API v1 \u97F3\u6E90\u8F6C\u6362\u670D\u52A1`,
          publicBaseUrl: (parsed.service?.publicBaseUrl || requestOrigin).replace(/\/+$/, "")
        },
        auth: {
          mireoToken: parsed.auth?.mireoToken || `mireo_${randomHex(24)}`,
          autoQualityFallback: parsed.auth?.autoQualityFallback ?? true
        },
        activeSourceId: parsed.activeSourceId ?? null,
        sources: Array.isArray(parsed.sources) ? parsed.sources : []
      };
    } catch {
    }
  }
  const initial = {
    schemaVersion: 1,
    adminPasswordHash: envVars?.ADMIN_PASSWORD ? await hashPassword(envVars.ADMIN_PASSWORD) : null,
    sessionSecret: envVars?.SESSION_SECRET || randomHex(32),
    service: {
      id: envVars?.SERVICE_ID || "mireo-source-bridge",
      name: envVars?.SERVICE_NAME || "Mireo \u805A\u5408\u97F3\u6E90",
      description: `\u8FD0\u884C\u5728 ${runtimeName} \u7684\u901A\u7528\u89C5\u4E50 Open Source API v1 \u97F3\u6E90\u8F6C\u6362\u670D\u52A1`,
      publicBaseUrl: (envVars?.PUBLIC_BASE_URL || requestOrigin).replace(/\/+$/, "")
    },
    auth: {
      mireoToken: envVars?.MIREO_TOKEN || `mireo_${randomHex(24)}`,
      autoQualityFallback: true
    },
    activeSourceId: null,
    sources: []
  };
  await saveState(kv, initial);
  return initial;
}
async function saveState(kv, state) {
  await kv.put(KV_STATE_KEY, JSON.stringify(state));
}
function getActiveSource(state) {
  if (!state.sources.length) return null;
  if (state.activeSourceId) {
    const found = state.sources.find((s) => s.id === state.activeSourceId);
    if (found) return found;
  }
  return state.sources[0];
}
function buildMireoConfig(state, overrideBaseUrl = null) {
  const baseURL = (overrideBaseUrl || state.service.publicBaseUrl).replace(/\/+$/, "");
  return {
    schema: "mireo.source.v1",
    name: state.service.name,
    baseURL,
    auth: { type: "bearer", token: state.auth.mireoToken }
  };
}
function buildMireoDeepLink(state, overrideBaseUrl = null) {
  const cfg = buildMireoConfig(state, overrideBaseUrl);
  const params = new URLSearchParams({
    v: "1",
    name: cfg.name,
    baseURL: cfg.baseURL,
    authType: "bearer"
  });
  return `mireo://source/add?${params.toString()}`;
}
function sanitizeSourceForUi(src) {
  return {
    id: src.id,
    name: src.name,
    kind: src.kind,
    sourceUrl: src.sourceUrl || null,
    meta: src.meta || {},
    template: src.template ? {
      ...src.template,
      apiKeyMasked: src.template.apiKey ? `${src.template.apiKey.slice(0, 6)}***${src.template.apiKey.slice(-4)}` : "",
      hasApiKey: Boolean(src.template.apiKey),
      apiKey: void 0
    } : null,
    detectedPlatforms: src.detectedPlatforms || {},
    enabledPlatforms: src.enabledPlatforms || [],
    createdAt: src.createdAt,
    updatedAt: src.updatedAt
  };
}
function jsonRes(status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}
function errorRes(status, code, message, extraHeaders = {}) {
  return jsonRes(status, { error: { code, message } }, extraHeaders);
}
function safeDecode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}
function parsePage(urlObj) {
  const raw = urlObj.searchParams.get("page");
  if (!raw) return 1;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return null;
  return n;
}
async function resolveStream(state, source, platform, trackId, requestedQuality) {
  if (!source) {
    throw Object.assign(new Error("\u5C1A\u672A\u914D\u7F6E\u4EFB\u4F55\u53EF\u7528\u97F3\u6E90\uFF0C\u8BF7\u5148\u6253\u5F00 Web \u7BA1\u7406\u9875\u9762\u5BFC\u5165\u97F3\u6E90\u3002"), {
      httpStatus: 503,
      errorCode: "no_source_configured"
    });
  }
  const detectedQualities = source.detectedPlatforms?.[platform]?.qualities || SUPPORTED_PLATFORMS[platform]?.defaultQualities || [requestedQuality];
  const candidates = buildQualityCandidates(
    detectedQualities,
    requestedQuality,
    Boolean(state.auth.autoQualityFallback)
  );
  let lastError = null;
  for (const q of candidates) {
    try {
      const resolved = await resolveWithHttpTemplate(source, platform, trackId, q);
      if (!resolved?.url || !/^https?:\/\//i.test(resolved.url)) {
        throw Object.assign(new Error("\u97F3\u6E90\u672A\u8FD4\u56DE\u6709\u6548\u7684 HTTP/HTTPS \u97F3\u9891\u5730\u5740"), {
          httpStatus: 502,
          errorCode: "upstream_error"
        });
      }
      const actualQuality = resolved.quality || q;
      const { fileExtension, mimeType } = inferAudioFormat(resolved.url, actualQuality);
      return {
        url: resolved.url,
        quality: actualQuality,
        mimeType,
        fileExtension,
        expiresAt: null,
        requiresAuth: false
      };
    } catch (err) {
      lastError = err;
      if (err?.httpStatus === 403) throw err;
    }
  }
  const finalErr = lastError || new Error("\u65E0\u6CD5\u89E3\u6790\u97F3\u9891\u6D41");
  if (!finalErr.httpStatus) finalErr.httpStatus = 502;
  if (!finalErr.errorCode) finalErr.errorCode = "upstream_error";
  throw finalErr;
}
async function handleMireoV1(request, urlObj, pathname, state) {
  if (request.method !== "GET") {
    return errorRes(405, "method_not_allowed", `Method ${request.method} is not supported.`);
  }
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  const authorized = token && await constantTimeEqual(token, state.auth.mireoToken);
  if (!authorized) {
    return errorRes(401, "unauthorized", "Missing or invalid Bearer token.", {
      "WWW-Authenticate": 'Bearer realm="Mireo"'
    });
  }
  const activeSource = getActiveSource(state);
  const channels = buildChannelsForSource(activeSource);
  if (pathname === "/v1/manifest") {
    return jsonRes(200, {
      protocolVersion: "1.0",
      service: {
        id: state.service.id,
        name: state.service.name,
        description: state.service.description,
        homepage: state.service.publicBaseUrl || "https://openapi.mmusic.vip"
      },
      auth: { methods: ["bearer"] },
      channels
    });
  }
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "v1" || parts[1] !== "channels" || parts.length < 4) {
    return errorRes(404, "not_found", "Endpoint not found.");
  }
  const channelId = safeDecode(parts[2]);
  if (!channelId) return errorRes(400, "bad_request", "Invalid channelId encoding.");
  const channel = channels.find((c) => c.id === channelId);
  const provider = channel ? PROVIDERS[channel.id] : null;
  if (!channel || !provider) {
    return errorRes(404, "not_found", `Unknown or disabled channel "${channelId}".`);
  }
  const sub = parts.slice(3);
  if (sub.length === 2 && sub[0] === "tracks" && sub[1] === "search") {
    const q = (urlObj.searchParams.get("q") || "").trim();
    if (!q) return errorRes(400, "bad_request", 'Query parameter "q" is required.');
    const page = parsePage(urlObj);
    if (page === null) return errorRes(400, "bad_request", '"page" must be an integer >= 1.');
    return jsonRes(200, await provider.searchTracks(q, page));
  }
  if (sub.length === 3 && sub[0] === "tracks" && sub[2] === "stream") {
    const trackId = safeDecode(sub[1]);
    const quality = (urlObj.searchParams.get("quality") || "").trim();
    if (!trackId) return errorRes(400, "bad_request", "Invalid trackId.");
    if (!quality) return errorRes(400, "bad_request", 'Query parameter "quality" is required.');
    if (!channel.qualities.includes(quality)) {
      return errorRes(400, "invalid_quality", `Unsupported quality "${quality}" for channel "${channel.id}".`);
    }
    return jsonRes(200, await resolveStream(state, activeSource, channel.id, trackId, quality));
  }
  if (sub.length === 3 && sub[0] === "tracks" && sub[2] === "lyrics") {
    if (!channel.capabilities.lyrics || !provider.getLyrics) {
      return errorRes(404, "not_supported", "Lyrics disabled.");
    }
    const trackId = safeDecode(sub[1]);
    if (!trackId) return errorRes(400, "bad_request", "Invalid trackId.");
    const lyrics = await provider.getLyrics(trackId);
    if (!lyrics || !lyrics.text) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    return jsonRes(200, lyrics);
  }
  if (sub.length === 2 && sub[0] === "tracks") {
    const trackId = safeDecode(sub[1]);
    if (!trackId || !provider.getTrack) return errorRes(404, "not_found", "Track not found.");
    const track = await provider.getTrack(trackId);
    return track ? jsonRes(200, track) : errorRes(404, "not_found", "Track not found.");
  }
  if (sub.length === 2 && sub[0] === "albums" && sub[1] === "search") {
    if (!channel.capabilities.searchAlbums || !provider.searchAlbums) {
      return errorRes(404, "not_supported", "Album search disabled.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    const page = parsePage(urlObj);
    if (!q || page === null) return errorRes(400, "bad_request", "Invalid query or page.");
    return jsonRes(200, await provider.searchAlbums(q, page));
  }
  if (sub.length === 3 && sub[0] === "albums" && sub[2] === "tracks") {
    if (!channel.capabilities.searchAlbums || !provider.getAlbumTracks) {
      return errorRes(404, "not_supported", "Album tracks disabled.");
    }
    const albumId = safeDecode(sub[1]);
    const page = parsePage(urlObj);
    if (!albumId || page === null) return errorRes(400, "bad_request", "Invalid parameters.");
    const data = await provider.getAlbumTracks(albumId, page);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Album not found.");
  }
  if (sub.length === 2 && sub[0] === "artists" && sub[1] === "search") {
    if (!channel.capabilities.searchArtists || !provider.searchArtists) {
      return errorRes(404, "not_supported", "Artist search disabled.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    const page = parsePage(urlObj);
    if (!q || page === null) return errorRes(400, "bad_request", "Invalid query or page.");
    return jsonRes(200, await provider.searchArtists(q, page));
  }
  if (sub.length === 3 && sub[0] === "artists" && sub[2] === "tracks") {
    if (!channel.capabilities.searchArtists || !provider.getArtistTracks) {
      return errorRes(404, "not_supported", "Artist tracks disabled.");
    }
    const artistId = safeDecode(sub[1]);
    const page = parsePage(urlObj);
    if (!artistId || page === null) return errorRes(400, "bad_request", "Invalid parameters.");
    const data = await provider.getArtistTracks(artistId, page);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Artist not found.");
  }
  if (sub.length === 2 && sub[0] === "artists") {
    if (!channel.capabilities.searchArtists || !provider.getArtistProfile) {
      return errorRes(404, "not_supported", "Artist profile disabled.");
    }
    const artistId = safeDecode(sub[1]);
    if (!artistId) return errorRes(400, "bad_request", "Invalid artistId.");
    const data = await provider.getArtistProfile(artistId);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Artist not found.");
  }
  if (sub.length === 2 && sub[0] === "playlists" && sub[1] === "search") {
    if (!channel.capabilities.searchPlaylists || !provider.searchPlaylists) {
      return errorRes(404, "not_supported", "Playlist search disabled.");
    }
    const q = (urlObj.searchParams.get("q") || "").trim();
    const page = parsePage(urlObj);
    if (!q || page === null) return errorRes(400, "bad_request", "Invalid query or page.");
    return jsonRes(200, await provider.searchPlaylists(q, page));
  }
  if (sub.length === 3 && sub[0] === "playlists" && sub[2] === "tracks") {
    if (!channel.capabilities.searchPlaylists || !provider.getPlaylistTracks) {
      return errorRes(404, "not_supported", "Playlist tracks disabled.");
    }
    const playlistId = safeDecode(sub[1]);
    if (!playlistId) return errorRes(400, "bad_request", "Invalid playlistId.");
    const data = await provider.getPlaylistTracks(playlistId, urlObj.searchParams.get("cursor") || null);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Playlist not found.");
  }
  if (sub.length === 1 && sub[0] === "charts") {
    if (!channel.capabilities.charts || !provider.listChartGroups) {
      return errorRes(404, "not_supported", "Charts disabled.");
    }
    return jsonRes(200, await provider.listChartGroups());
  }
  if (sub.length === 3 && sub[0] === "charts" && sub[2] === "tracks") {
    if (!channel.capabilities.charts || !provider.getChartTracks) {
      return errorRes(404, "not_supported", "Chart tracks disabled.");
    }
    const chartId = safeDecode(sub[1]);
    if (!chartId) return errorRes(400, "bad_request", "Invalid chartId.");
    const data = await provider.getChartTracks(chartId, urlObj.searchParams.get("cursor") || null);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Chart not found.");
  }
  if (sub.length === 2 && sub[0] === "discover") {
    const section = safeDecode(sub[1]);
    if (!channel.capabilities.discover || !provider.discover || !section || !channel.discoverySections.includes(section)) {
      return errorRes(404, "not_found", `Discovery section "${section}" not available.`);
    }
    const data = await provider.discover(section, urlObj.searchParams.get("cursor") || null);
    return data ? jsonRes(200, data) : errorRes(404, "not_found", "Discovery section not found.");
  }
  return errorRes(404, "not_found", "Endpoint not found.");
}
async function fetchRemoteScript(sourceUrl) {
  const parsed = new URL(sourceUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw Object.assign(new Error("\u4EC5\u652F\u6301 http:// \u6216 https:// \u97F3\u6E90\u5730\u5740"), { httpStatus: 400 });
  }
  const res = await fetch(parsed.href, {
    headers: { "User-Agent": "lx-music-desktop/2.0.0" },
    signal: AbortSignal.timeout(15e3)
  });
  if (!res.ok) {
    throw Object.assign(new Error(`\u62C9\u53D6\u811A\u672C\u5931\u8D25 (HTTP ${res.status})`), { httpStatus: 502 });
  }
  const text = await res.text();
  if (text.length > 512 * 1024) {
    throw Object.assign(new Error("\u811A\u672C\u6587\u4EF6\u8FC7\u5927\uFF08\u8D85\u8FC7 512KB\uFF09"), { httpStatus: 400 });
  }
  return text;
}
async function handleAdminApi(request, urlObj, pathname, kv, state, runtime) {
  const method = request.method.toUpperCase();
  const isHttps = urlObj.protocol === "https:";
  if (method === "GET" && pathname === "/admin/api/auth/status") {
    return jsonRes(200, {
      initialized: Boolean(state.adminPasswordHash),
      authenticated: await verifySessionCookie(request, state),
      hasSources: state.sources.length > 0,
      runtime
    });
  }
  if (method === "POST" && pathname === "/admin/api/auth/setup") {
    if (state.adminPasswordHash) {
      return errorRes(409, "already_initialized", "\u7BA1\u7406\u5458\u5BC6\u7801\u5DF2\u521D\u59CB\u5316\uFF0C\u8BF7\u76F4\u63A5\u767B\u5F55\u3002");
    }
    const body = await request.json().catch(() => ({}));
    const password = String(body.password || "");
    if (password.length < 6 || password.length > 128) {
      return errorRes(400, "bad_request", "\u5BC6\u7801\u957F\u5EA6\u9700\u5728 6 ~ 128 \u4F4D\u4E4B\u95F4\u3002");
    }
    state.adminPasswordHash = await hashPassword(password);
    if (typeof body.publicBaseUrl === "string" && body.publicBaseUrl.trim()) {
      state.service.publicBaseUrl = body.publicBaseUrl.trim().replace(/\/+$/, "");
    }
    await saveState(kv, state);
    return jsonRes(200, { ok: true }, {
      "Set-Cookie": await buildSessionCookieHeader(state.sessionSecret, isHttps)
    });
  }
  if (method === "POST" && pathname === "/admin/api/auth/login") {
    if (!state.adminPasswordHash) {
      return errorRes(400, "not_initialized", "\u8BF7\u5148\u521D\u59CB\u5316\u7BA1\u7406\u5458\u5BC6\u7801\u3002");
    }
    const body = await request.json().catch(() => ({}));
    if (!await verifyPassword(body.password, state.adminPasswordHash)) {
      return errorRes(401, "invalid_credentials", "\u7BA1\u7406\u5458\u5BC6\u7801\u9519\u8BEF\u3002");
    }
    return jsonRes(200, { ok: true }, {
      "Set-Cookie": await buildSessionCookieHeader(state.sessionSecret, isHttps)
    });
  }
  if (method === "POST" && pathname === "/admin/api/auth/logout") {
    return jsonRes(200, { ok: true }, {
      "Set-Cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
    });
  }
  if (!await verifySessionCookie(request, state)) {
    return errorRes(401, "unauthorized", "\u8BF7\u5148\u767B\u5F55\u7BA1\u7406\u540E\u53F0\u3002");
  }
  if (method === "GET" && pathname === "/admin/api/state") {
    const active = getActiveSource(state);
    const effectiveBase = state.service.publicBaseUrl || urlObj.origin;
    return jsonRes(200, {
      runtime,
      service: state.service,
      suggestedBaseUrl: urlObj.origin,
      auth: {
        mireoToken: state.auth.mireoToken,
        autoQualityFallback: state.auth.autoQualityFallback
      },
      activeSourceId: active?.id || null,
      activeChannels: buildChannelsForSource(active),
      sources: state.sources.map(sanitizeSourceForUi),
      mireoConfig: buildMireoConfig(state, effectiveBase),
      deepLink: buildMireoDeepLink(state, effectiveBase),
      supportedPlatforms: Object.values(SUPPORTED_PLATFORMS).map((p) => ({
        id: p.id,
        displayName: p.displayName,
        defaultQualities: p.defaultQualities
      }))
    });
  }
  if (method === "PUT" && pathname === "/admin/api/settings") {
    const body = await request.json().catch(() => ({}));
    if (typeof body.serviceName === "string" && body.serviceName.trim()) {
      state.service.name = body.serviceName.trim().slice(0, 80);
    }
    if (typeof body.serviceId === "string" && /^[A-Za-z0-9._-]{1,64}$/.test(body.serviceId.trim())) {
      state.service.id = body.serviceId.trim();
    }
    if (typeof body.serviceDescription === "string") {
      state.service.description = body.serviceDescription.trim().slice(0, 300);
    }
    if (typeof body.publicBaseUrl === "string" && body.publicBaseUrl.trim()) {
      const cleaned = body.publicBaseUrl.trim().replace(/\/+$/, "");
      try {
        const u = new URL(cleaned);
        if (u.protocol !== "http:" && u.protocol !== "https:" || u.search || u.hash || u.username || u.password) {
          throw new Error("invalid");
        }
      } catch {
        return errorRes(400, "bad_request", "publicBaseUrl \u5FC5\u987B\u662F\u5408\u6CD5\u7684 http:// \u6216 https:// \u5730\u5740\u3002");
      }
      state.service.publicBaseUrl = cleaned;
    }
    if (typeof body.autoQualityFallback === "boolean") {
      state.auth.autoQualityFallback = body.autoQualityFallback;
    }
    if (body.rotateToken === true) {
      state.auth.mireoToken = `mireo_${randomHex(24)}`;
    }
    if (typeof body.newAdminPassword === "string" && body.newAdminPassword.length >= 6) {
      state.adminPasswordHash = await hashPassword(body.newAdminPassword);
    }
    await saveState(kv, state);
    return jsonRes(200, { ok: true });
  }
  if (method === "GET" && pathname === "/admin/api/export/mireosource") {
    const cfg = buildMireoConfig(state, state.service.publicBaseUrl || urlObj.origin);
    return new Response(JSON.stringify(cfg, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="mireo-source.mireosource"',
        "Cache-Control": "no-store"
      }
    });
  }
  if (method === "POST" && pathname === "/admin/api/sources/import-lx") {
    const body = await request.json().catch(() => ({}));
    const sourceUrl = typeof body.sourceUrl === "string" && body.sourceUrl.trim() ? body.sourceUrl.trim() : null;
    let script = typeof body.script === "string" ? body.script : "";
    if (sourceUrl && !script.trim()) {
      script = await fetchRemoteScript(sourceUrl);
    }
    if (!script.trim()) {
      return errorRes(400, "bad_request", "\u8BF7\u63D0\u4F9B\u6D1B\u96EA .js \u97F3\u6E90\u94FE\u63A5\u6216\u7C98\u8D34\u811A\u672C\u5185\u5BB9\u3002");
    }
    const parsed = parseLxScriptToHttpTemplate(script);
    const enabledPlatforms = PLATFORM_ORDER.filter((p) => Boolean(parsed.detectedPlatforms[p]));
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const newSource = {
      id: `src_${randomHex(6)}`,
      name: typeof body.name === "string" && body.name.trim() || parsed.meta.name || "\u5DF2\u8F6C\u6362\u6D1B\u96EA\u97F3\u6E90",
      kind: "http-template",
      convertedFromLx: true,
      sourceUrl,
      meta: parsed.meta,
      template: parsed.template,
      detectedPlatforms: parsed.detectedPlatforms,
      enabledPlatforms,
      createdAt: now,
      updatedAt: now
    };
    state.sources.unshift(newSource);
    if (body.activate !== false || !state.activeSourceId) {
      state.activeSourceId = newSource.id;
    }
    await saveState(kv, state);
    return jsonRes(201, {
      source: sanitizeSourceForUi(newSource),
      activeSourceId: state.activeSourceId
    });
  }
  if (method === "POST" && pathname === "/admin/api/sources/import-http") {
    const body = await request.json().catch(() => ({}));
    const tplUrl = String(body.url || "").trim();
    if (!tplUrl || !/^https?:\/\//i.test(tplUrl)) {
      return errorRes(400, "bad_request", "\u8BF7\u63D0\u4F9B\u5408\u6CD5\u7684 http:// \u6216 https:// \u53D6\u6D41\u63A5\u53E3\u6A21\u677F\u5730\u5740\u3002");
    }
    const platforms = Array.isArray(body.platforms) && body.platforms.length ? body.platforms.filter((p) => SUPPORTED_PLATFORMS[p]) : ["wy", "tx", "kw", "kg"];
    const qualitiesInput = Array.isArray(body.qualities) && body.qualities.length ? body.qualities.map((q) => String(q).trim()).filter((q) => /^[A-Za-z0-9._-]{1,32}$/.test(q)) : ["128k", "320k", "flac"];
    const detectedPlatforms = {};
    for (const p of platforms) {
      detectedPlatforms[p] = {
        name: SUPPORTED_PLATFORMS[p].displayName,
        qualities: qualitiesInput.length ? qualitiesInput : SUPPORTED_PLATFORMS[p].defaultQualities
      };
    }
    const platformMap = { wy: "wy", tx: "tx", kw: "kw", kg: "kg" };
    if (body.platformMap && typeof body.platformMap === "object") {
      for (const p of PLATFORM_ORDER) {
        if (typeof body.platformMap[p] === "string" && body.platformMap[p].trim()) {
          platformMap[p] = body.platformMap[p].trim();
        }
      }
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const newSource = {
      id: `src_${randomHex(6)}`,
      name: typeof body.name === "string" && body.name.trim() || "\u81EA\u5B9A\u4E49 HTTP \u97F3\u6E90",
      kind: "http-template",
      sourceUrl: null,
      meta: { name: body.name || "\u81EA\u5B9A\u4E49 HTTP \u97F3\u6E90", version: "1.0", description: "\u901A\u7528 HTTP \u53D6\u6D41\u6A21\u677F" },
      template: {
        url: tplUrl,
        method: String(body.method || "GET").toUpperCase(),
        headers: body.headers && typeof body.headers === "object" ? body.headers : {},
        body: typeof body.body === "string" ? body.body : "",
        apiKey: typeof body.apiKey === "string" ? body.apiKey.trim() : "",
        responseUrlPath: typeof body.responseUrlPath === "string" ? body.responseUrlPath.trim() : "url",
        successCodePath: typeof body.successCodePath === "string" ? body.successCodePath.trim() : "",
        successCodeValue: body.successCodeValue !== void 0 ? String(body.successCodeValue).trim() : "",
        platformMap
      },
      detectedPlatforms,
      enabledPlatforms: platforms,
      createdAt: now,
      updatedAt: now
    };
    state.sources.unshift(newSource);
    if (body.activate !== false || !state.activeSourceId) {
      state.activeSourceId = newSource.id;
    }
    await saveState(kv, state);
    return jsonRes(201, {
      source: sanitizeSourceForUi(newSource),
      activeSourceId: state.activeSourceId
    });
  }
  const srcMatch = pathname.match(/^\/admin\/api\/sources\/([^/]+)(?:\/(activate|refresh))?$/);
  if (srcMatch) {
    const sourceId = safeDecode(srcMatch[1]);
    const action = srcMatch[2] || null;
    const idx = state.sources.findIndex((s) => s.id === sourceId);
    if (idx < 0) return errorRes(404, "not_found", "\u672A\u627E\u5230\u6307\u5B9A\u97F3\u6E90\u3002");
    const target = state.sources[idx];
    if (method === "POST" && action === "activate") {
      state.activeSourceId = target.id;
      await saveState(kv, state);
      return jsonRes(200, { ok: true, activeSourceId: target.id });
    }
    if (method === "POST" && action === "refresh") {
      if (!target.sourceUrl) {
        return errorRes(400, "bad_request", "\u4EC5\u901A\u8FC7\u8FDC\u7A0B\u94FE\u63A5\u5BFC\u5165\u7684\u97F3\u6E90\u652F\u6301\u5728\u7EBF\u5237\u65B0\u3002");
      }
      const script = await fetchRemoteScript(target.sourceUrl);
      const parsed = parseLxScriptToHttpTemplate(script);
      target.meta = parsed.meta;
      target.template = parsed.template;
      target.detectedPlatforms = parsed.detectedPlatforms;
      target.enabledPlatforms = target.enabledPlatforms.filter((p) => Boolean(parsed.detectedPlatforms[p]));
      if (!target.enabledPlatforms.length) {
        target.enabledPlatforms = PLATFORM_ORDER.filter((p) => Boolean(parsed.detectedPlatforms[p]));
      }
      target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await saveState(kv, state);
      return jsonRes(200, { source: sanitizeSourceForUi(target) });
    }
    if (method === "PATCH" && !action) {
      const body = await request.json().catch(() => ({}));
      if (typeof body.name === "string" && body.name.trim()) {
        target.name = body.name.trim().slice(0, 80);
      }
      if (Array.isArray(body.enabledPlatforms)) {
        const valid = body.enabledPlatforms.filter((p) => Boolean(target.detectedPlatforms?.[p]));
        if (!valid.length) return errorRes(400, "bad_request", "\u81F3\u5C11\u9700\u8981\u542F\u7528\u4E00\u4E2A\u5E73\u53F0\u3002");
        target.enabledPlatforms = valid;
      }
      target.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await saveState(kv, state);
      return jsonRes(200, { source: sanitizeSourceForUi(target) });
    }
    if (method === "DELETE" && !action) {
      state.sources.splice(idx, 1);
      if (state.activeSourceId === target.id) {
        state.activeSourceId = state.sources[0]?.id || null;
      }
      await saveState(kv, state);
      return jsonRes(200, { ok: true, activeSourceId: state.activeSourceId });
    }
  }
  if (method === "POST" && pathname === "/admin/api/test") {
    const body = await request.json().catch(() => ({}));
    const channel = String(body.channel || "wy").toLowerCase();
    const query = String(body.query || "\u5468\u6770\u4F26").trim() || "\u5468\u6770\u4F26";
    const quality = String(body.quality || "320k").trim() || "320k";
    const source = body.sourceId ? state.sources.find((s) => s.id === body.sourceId) : getActiveSource(state);
    const provider = PROVIDERS[channel];
    if (!provider) return errorRes(400, "bad_request", `\u4E0D\u652F\u6301\u7684\u6D4B\u8BD5\u5E73\u53F0: ${channel}`);
    if (!source) return errorRes(400, "no_source", "\u5F53\u524D\u672A\u914D\u7F6E\u4EFB\u4F55\u53EF\u7528\u97F3\u6E90\u3002");
    const report = { channel, sourceName: source.name, query, requestedQuality: quality, steps: [], sampleTrack: null, stream: null };
    const t1 = Date.now();
    let sampleTrack = null;
    try {
      const searchRes = await provider.searchTracks(query, 1);
      sampleTrack = searchRes?.tracks?.[0] || null;
      report.sampleTrack = sampleTrack;
      report.steps.push({
        name: "\u641C\u7D22\u66F2\u76EE (L1)",
        ok: Boolean(sampleTrack),
        ms: Date.now() - t1,
        detail: sampleTrack ? `\u8FD4\u56DE ${searchRes.tracks.length} \u9996\uFF0C\u9996\u66F2\uFF1A${sampleTrack.title} - ${sampleTrack.artist}` : "\u672A\u641C\u7D22\u5230\u66F2\u76EE"
      });
    } catch (err) {
      report.steps.push({ name: "\u641C\u7D22\u66F2\u76EE (L1)", ok: false, ms: Date.now() - t1, detail: err.message });
      return jsonRes(200, report);
    }
    if (!sampleTrack) return jsonRes(200, report);
    const t2 = Date.now();
    let stream = null;
    try {
      stream = await resolveStream(state, source, channel, sampleTrack.id, quality);
      report.stream = stream;
      report.steps.push({
        name: "\u89E3\u6790\u97F3\u9891\u76F4\u94FE (L1)",
        ok: true,
        ms: Date.now() - t2,
        detail: `\u97F3\u8D28=${stream.quality}\uFF0C\u683C\u5F0F=${stream.fileExtension} (${stream.mimeType})`
      });
    } catch (err) {
      report.steps.push({ name: "\u89E3\u6790\u97F3\u9891\u76F4\u94FE (L1)", ok: false, ms: Date.now() - t2, detail: err.message });
    }
    if (stream?.url) {
      const t3 = Date.now();
      try {
        const rangeRes = await fetch(stream.url, {
          headers: { Range: "bytes=0-1023" },
          signal: AbortSignal.timeout(12e3)
        });
        const buf = new Uint8Array(await rangeRes.arrayBuffer());
        const cr = rangeRes.headers.get("content-range");
        const ok = rangeRes.status === 206 && Boolean(cr) && buf.length > 0 && buf.length <= 1024;
        report.steps.push({
          name: "HTTP Range 206 \u62D6\u62FD\u6821\u9A8C",
          ok,
          ms: Date.now() - t3,
          detail: ok ? `HTTP 206\uFF0CContent-Range: ${cr} (${buf.length} bytes)` : `HTTP ${rangeRes.status}\uFF0CContent-Range: ${cr || "\u7F3A\u5931"}`
        });
      } catch (err) {
        report.steps.push({ name: "HTTP Range 206 \u62D6\u62FD\u6821\u9A8C", ok: false, ms: Date.now() - t3, detail: err.message });
      }
    }
    const t4 = Date.now();
    try {
      const lrc = await provider.getLyrics(sampleTrack.id);
      report.steps.push({
        name: "\u6B4C\u8BCD\u62C9\u53D6 (L2)",
        ok: true,
        ms: Date.now() - t4,
        detail: lrc?.text ? `\u83B7\u53D6\u6210\u529F\uFF08${lrc.text.length} \u5B57\u7B26\uFF09` : "\u8BE5\u66F2\u6682\u65E0\u6B4C\u8BCD (204)"
      });
    } catch (err) {
      report.steps.push({ name: "\u6B4C\u8BCD\u62C9\u53D6 (L2)", ok: false, ms: Date.now() - t4, detail: err.message });
    }
    return jsonRes(200, report);
  }
  return errorRes(404, "not_found", "Admin API endpoint not found.");
}
async function handleEdgeRequest(request, { runtime, kv, envVars = {}, serveStatic = null }) {
  const urlObj = new URL(request.url);
  const pathname = urlObj.pathname.replace(/\/+$/, "") || "/";
  try {
    if (request.method === "GET" && pathname === "/health") {
      const state = await loadState(kv, envVars, urlObj.origin, runtime);
      const active = getActiveSource(state);
      return jsonRes(200, {
        status: "ok",
        runtime,
        service: state.service.id,
        activeSource: active ? { id: active.id, name: active.name, kind: active.kind } : null,
        channels: buildChannelsForSource(active).map((c) => c.id)
      });
    }
    if (pathname.startsWith("/v1/")) {
      const state = await loadState(kv, envVars, urlObj.origin, runtime);
      return await handleMireoV1(request, urlObj, pathname, state);
    }
    if (pathname.startsWith("/admin/api/")) {
      const state = await loadState(kv, envVars, urlObj.origin, runtime);
      return await handleAdminApi(request, urlObj, pathname, kv, state, runtime);
    }
    if (request.method === "GET" && (pathname === "/" || pathname === "/index.html" || pathname === "/admin")) {
      if (typeof serveStatic === "function") {
        return await serveStatic(request, urlObj);
      }
      return errorRes(404, "not_found", "Static UI handler is not configured.");
    }
    return errorRes(404, "not_found", "Route not found.");
  } catch (err) {
    const status = Number.isInteger(err?.httpStatus) ? err.httpStatus : 502;
    const code = err?.errorCode || (status === 404 ? "not_found" : "upstream_error");
    console.error(
      JSON.stringify({
        level: "error",
        runtime,
        method: request.method,
        pathname,
        status,
        code,
        message: err?.message || String(err)
      })
    );
    return errorRes(status, code, err?.message || "Internal server error.");
  }
}

// esa/index.js
var DEFAULT_ESA_NAMESPACE = "mireo_kv";
function createEsaKv(env) {
  if (typeof EdgeKV === "undefined") {
    return null;
  }
  const namespace = env?.ESA_KV_NAMESPACE || DEFAULT_ESA_NAMESPACE;
  const store = new EdgeKV({ namespace });
  return {
    async get(key) {
      const val = await store.get(key, { type: "text" });
      return val === void 0 ? null : val;
    },
    async put(key, value) {
      await store.put(key, String(value));
    }
  };
}
var index_default = {
  async fetch(request, env) {
    return handleEdgeRequest(request, {
      runtime: "aliyun-esa",
      kv: createEsaKv(env),
      envVars: env || {}
    });
  }
};
export {
  index_default as default
};
