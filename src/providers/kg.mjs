import {
  clampStr,
  fetchJson,
  makeAlbum,
  makePlaylist,
  makeTrack,
  nextCursorFromPage,
  parseCursorPage,
  toHttpsUrl,
} from "./utils.mjs";

const PAGE_SIZE = 20;

const DISCOVER_RANK_IDS = {
  hotSongs: "8888",     // 酷狗TOP500
  soaringSongs: "6666", // 酷狗飙升榜
  newSongs: "31308",    // 华语新歌榜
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
      title: raw.slice(idx + 3).trim(),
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
  const artistNames = artist
    ? artist.split(/[、,&/]/).map((s) => s.trim()).filter(Boolean)
    : null;
  const duration =
    typeof item.duration === "number" && item.duration >= 0 ? item.duration : null;

  return makeTrack({
    id: String(hash).toLowerCase(),
    title,
    artist,
    album: item.album_name || "",
    artistNames: artistNames?.length ? artistNames : null,
    duration,
    artworkUrl: kgImg(item.trans_param?.union_cover || item.img || item.album_sizable_cover),
    albumId: item.album_id && String(item.album_id) !== "0" ? String(item.album_id) : null,
  });
}

export const kgProvider = {
  async searchTracks(query, page = 1) {
    const url =
      `http://mobilecdn.kugou.com/api/v3/search/song?format=json` +
      `&keyword=${encodeURIComponent(query)}&page=${page}&pagesize=${PAGE_SIZE}&showtype=1`;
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
      `http://lyrics.kugou.com/download?ver=1&client=pc&id=${encodeURIComponent(cand.id)}` +
        `&accesskey=${encodeURIComponent(cand.accesskey)}&fmt=lrc&charset=utf8`
    );
    if (!dl?.content) return null;
    const text = decodeBase64Utf8(dl.content).trim();
    if (!text) return null;
    return {
      text,
      translation: null,
      romanization: null,
    };
  },

  async searchAlbums(query, page = 1) {
    const url =
      `http://mobilecdn.kugou.com/api/v3/search/album?format=json` +
      `&keyword=${encodeURIComponent(query)}&page=${page}&pagesize=${PAGE_SIZE}`;
    const data = await fetchJson(url);
    const list = data?.data?.info || [];
    const total = Number(data?.data?.total || 0);
    const albums = list
      .map((a) =>
        makeAlbum({
          id: a.albumid,
          title: a.albumname,
          artist: a.singername || "",
          artworkUrl: kgImg(a.imgurl),
          notes: a.intro || null,
        })
      )
      .filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && albums.length > 0;
    return { albums, nextPage: hasMore ? page + 1 : null };
  },

  async getAlbumTracks(albumId, page = 1) {
    const url =
      `http://mobilecdn.kugou.com/api/v3/album/song?albumid=${encodeURIComponent(albumId)}` +
      `&page=${page}&pagesize=50&json=true`;
    const data = await fetchJson(url);
    const list = data?.data?.info;
    if (!Array.isArray(list)) return null;
    const tracks = list.map(mapKgSong).filter(Boolean);
    const total = Number(data?.data?.total || tracks.length);
    return { tracks, nextPage: page * 50 < total && tracks.length > 0 ? page + 1 : null };
  },

  async searchPlaylists(query, page = 1) {
    const url =
      `http://mobilecdn.kugou.com/api/v3/search/special?format=json` +
      `&keyword=${encodeURIComponent(query)}&page=${page}&pagesize=${PAGE_SIZE}`;
    const data = await fetchJson(url);
    const list = data?.data?.info || [];
    const total = Number(data?.data?.total || 0);
    const playlists = list
      .map((p) =>
        makePlaylist({
          id: p.specialid,
          title: p.specialname,
          curator: p.nickname || "",
          description: p.intro || null,
          trackCount: typeof p.songcount === "number" ? p.songcount : null,
          artworkUrl: kgImg(p.imgurl),
        })
      )
      .filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && playlists.length > 0;
    return { playlists, nextPage: hasMore ? page + 1 : null };
  },

  async getPlaylistTracks(playlistId, cursor) {
    const page = parseCursorPage(cursor);
    const url =
      `http://mobilecdn.kugou.com/api/v3/special/song?specialid=${encodeURIComponent(playlistId)}` +
      `&page=${page}&pagesize=30&json=true`;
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
        group: item.classify === 1 ? "热门榜单" : "特色榜单",
        updateFrequency: clampStr(item.update_frequency || "", 100),
        summary: clampStr(item.intro || "", 500),
        trackCount: null,
        artworkUrl: kgImg(item.imgurl || item.banner7url),
        isFeatured: item.classify === 1,
        previewTracks: (item.songinfo || []).slice(0, 5).map((s) => {
          const parsed = splitKgFilename(s.songname);
          return {
            title: clampStr(parsed.title || s.songname || "", 200),
            artist: clampStr(parsed.artist || "", 200),
          };
        }),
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
        charts: official,
      });
    }
    if (specialty.length) {
      groups.push({
        id: "kg-specialty",
        kind: "specialty",
        customTitle: null,
        isFeatured: false,
        charts: specialty,
      });
    }
    return { groups };
  },

  async getChartTracks(chartId, cursor) {
    const page = parseCursorPage(cursor);
    const url =
      `http://mobilecdn.kugou.com/api/v3/rank/song?rankid=${encodeURIComponent(chartId)}` +
      `&page=${page}&pagesize=30&json=true`;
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
  },
};
