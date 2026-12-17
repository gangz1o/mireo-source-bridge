import {
  DEFAULT_UA,
  clampStr,
  decodeHtml,
  makeAlbum,
  makeArtist,
  makePlaylist,
  makeTrack,
  nextCursorFromPage,
  parseCursorPage,
  toHttpsUrl,
} from "./utils.mjs";

const PAGE_SIZE = 20;

const DISCOVER_BANG_IDS = {
  hotSongs: "16",     // 酷我热歌榜
  soaringSongs: "93", // 酷我飙升榜
  newSongs: "17",     // 酷我新歌榜
};

async function fetchKwJson(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": DEFAULT_UA,
      Referer: "https://www.kuwo.cn/",
    },
    signal: AbortSignal.timeout(12000),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    // Some Kuwo endpoints return single-quoted JSON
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
  const rawId =
    item.DC_TARGETID ||
    item.id ||
    item.rid ||
    (typeof item.musicrid === "string" || typeof item.musicrid === "number"
      ? String(item.musicrid).replace(/^MUSIC_/, "")
      : "") ||
    (typeof item.MUSICRID === "string" ? item.MUSICRID.replace(/^MUSIC_/, "") : "");
  const id = String(rawId || "").trim();
  if (!id) return null;

  const title = item.SONGNAME || item.name || item.songname;
  const artistRaw = item.ARTIST || item.artist || "";
  const artistNames = decodeHtml(artistRaw)
    .split(/[&、,/]/)
    .map((s) => s.trim())
    .filter(Boolean);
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
    albumId: item.ALBUMID || item.albumid ? String(item.ALBUMID || item.albumid) : null,
  });
}

export const kwProvider = {
  async searchTracks(query, page = 1) {
    const pn = page - 1;
    const url =
      `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}` +
      `&pn=${pn}&rn=${PAGE_SIZE}&uid=794762570&ver=kwplayer_ar_9.2.2.1&vipver=1` +
      `&show_copyright_off=1&newver=1&ft=music&cluster=0&strategy=2012&encoding=utf8` +
      `&rformat=json&vermerge=1&mobi=1&issubtitle=1`;
    const data = await fetchKwJson(url);
    const tracks = (data?.abslist || []).map(mapKwSong).filter(Boolean);
    const total = Number(data?.TOTAL || 0);
    const hasMore = page * PAGE_SIZE < total && tracks.length > 0;
    return { tracks, nextPage: hasMore ? page + 1 : null };
  },

  async getLyrics(trackId) {
    const data = await fetchKwJson(
      `http://m.kuwo.cn/newh5/singles/songinfoandlrc?musicId=${encodeURIComponent(trackId)}`
    );
    const lrclist = data?.data?.lrclist;
    if (!Array.isArray(lrclist) || lrclist.length === 0) return null;
    const lines = lrclist
      .map((line) => `${formatLrcTime(line.time)}${decodeHtml(line.lineLyric || "")}`)
      .filter(Boolean);
    if (!lines.length) return null;
    return {
      text: lines.join("\n"),
      translation: null,
      romanization: null,
    };
  },

  async searchAlbums(query, page = 1) {
    const pn = page - 1;
    const url =
      `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}` +
      `&pn=${pn}&rn=${PAGE_SIZE}&ft=album&encoding=utf8&rformat=json&mobi=1&newver=1&vipver=1`;
    const data = await fetchKwJson(url);
    const albums = (data?.albumlist || [])
      .map((a) =>
        makeAlbum({
          id: a.albumid || a.DC_TARGETID || a.id,
          title: a.name,
          artist: a.artist || "",
          artworkUrl: kwPic(a.hts_img || a.img || a.pic, "album"),
          notes: a.info || null,
        })
      )
      .filter(Boolean);
    const total = Number(data?.total || 0);
    const hasMore = page * PAGE_SIZE < total && albums.length > 0;
    return { albums, nextPage: hasMore ? page + 1 : null };
  },

  async getAlbumTracks(albumId, page = 1) {
    const pn = page - 1;
    const url =
      `http://search.kuwo.cn/r.s?pn=${pn}&rn=50&stype=albuminfo&albumid=${encodeURIComponent(albumId)}` +
      `&show_copyright_off=0&alflac=1&pcmp4=1&encoding=utf8&plat=pc&vipver=MUSIC_9.1.0.0_BCS2&devid=38668888&newver=1&pcjson=1`;
    const data = await fetchKwJson(url);
    const list = data?.musiclist;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKwSong).filter(Boolean);
    const total = Number(data?.songnum || tracks.length);
    return { tracks, nextPage: page * 50 < total && tracks.length > 0 ? page + 1 : null };
  },

  async searchArtists(query, page = 1) {
    const pn = page - 1;
    const url =
      `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}` +
      `&pn=${pn}&rn=${PAGE_SIZE}&ft=artist&encoding=utf8&rformat=json&mobi=1&newver=1&vipver=1`;
    const data = await fetchKwJson(url);
    const artists = (data?.abslist || [])
      .map((a) =>
        makeArtist({
          id: a.ARTISTID || a.DC_TARGETID,
          name: a.ARTIST,
          artworkUrl: kwPic(a.hts_PICPATH || a.PICPATH, "artist"),
        })
      )
      .filter(Boolean);
    const total = Number(data?.TOTAL || 0);
    const hasMore = page * PAGE_SIZE < total && artists.length > 0;
    return { artists, nextPage: hasMore ? page + 1 : null };
  },

  async getArtistProfile(artistId) {
    const url =
      `http://search.kuwo.cn/r.s?stype=artistinfo&artistid=${encodeURIComponent(artistId)}` +
      `&encoding=utf8&pcjson=1`;
    const data = await fetchKwJson(url);
    if (!data?.name) return null;
    return {
      id: String(artistId),
      name: clampStr(data.name, 200),
      artworkUrl: kwPic(data.hts_pic || data.pic, "artist"),
      biography: data.info ? clampStr(data.info, 2000) : null,
      albums: [],
    };
  },

  async getArtistTracks(artistId, page = 1) {
    const pn = page - 1;
    const url =
      `http://search.kuwo.cn/r.s?stype=artist2music&sortby=0&alflac=1&pcmp4=1` +
      `&encoding=utf8&artistid=${encodeURIComponent(artistId)}&pn=${pn}&rn=30&pcjson=1`;
    const data = await fetchKwJson(url);
    const list = data?.musiclist;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKwSong).filter(Boolean);
    const total = Number(data?.total || tracks.length);
    return { tracks, nextPage: page * 30 < total && tracks.length > 0 ? page + 1 : null };
  },

  async searchPlaylists(query, page = 1) {
    const pn = page - 1;
    const url =
      `http://search.kuwo.cn/r.s?client=kt&all=${encodeURIComponent(query)}` +
      `&pn=${pn}&rn=${PAGE_SIZE}&ft=playlist&encoding=utf8&rformat=json&mobi=1&newver=1&vipver=1`;
    const data = await fetchKwJson(url);
    const playlists = (data?.abslist || [])
      .map((p) =>
        makePlaylist({
          id: p.playlistid || p.DC_TARGETID,
          title: p.name,
          curator: p.nickname || "",
          description: p.intro || null,
          trackCount: Number.isFinite(Number(p.songnum)) ? Number(p.songnum) : null,
          artworkUrl: toHttpsUrl(p.pic),
        })
      )
      .filter(Boolean);
    const total = Number(data?.TOTAL || 0);
    const hasMore = page * PAGE_SIZE < total && playlists.length > 0;
    return { playlists, nextPage: hasMore ? page + 1 : null };
  },

  async getPlaylistTracks(playlistId, cursor) {
    const page = parseCursorPage(cursor);
    const pn = page - 1;
    const url =
      `http://nplserver.kuwo.cn/pl.svc?op=getlistinfo&pid=${encodeURIComponent(playlistId)}` +
      `&pn=${pn}&rn=30&encode=utf8&keyset=pl2012&identity=kuwo&pcmp4=1&vipver=MUSIC_9.0.5.0_W1`;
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
        group: "酷我排行榜",
        updateFrequency: clampStr(item.info || "", 100),
        summary: clampStr(item.disname || "", 500),
        trackCount: null,
        artworkUrl: toHttpsUrl(item.pic5 || item.pic2 || item.pic),
        isFeatured: ["93", "16", "17", "145"].includes(id),
        previewTracks: [],
      });
    }
    const groups = [];
    if (charts.length) {
      groups.push({
        id: "kw-official",
        kind: "official",
        customTitle: null,
        isFeatured: true,
        charts,
      });
    }
    return { groups };
  },

  async getChartTracks(chartId, cursor) {
    const page = parseCursorPage(cursor);
    const pn = page - 1;
    const url =
      `http://kbangserver.kuwo.cn/ksong.s?from=pc&fmt=json&pn=${pn}&rn=30` +
      `&type=bang&data=content&id=${encodeURIComponent(chartId)}&show_copyright_off=0&pcmp4=1&isbang=1`;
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
  },
};
