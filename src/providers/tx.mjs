import {
  clampStr,
  fetchJson,
  makeAlbum,
  makeArtist,
  makePlaylist,
  makeTrack,
  nextCursorFromPage,
  parseCursorPage,
  sliceTracksByCursor,
  toHttpsUrl,
} from "./utils.mjs";

const TX_HEADERS = {
  Referer: "https://y.qq.com/",
  Origin: "https://y.qq.com",
};

const PAGE_SIZE = 20;

const DISCOVER_TOP_IDS = {
  hotSongs: 26,      // 热歌榜
  soaringSongs: 62,  // 飙升榜
  newSongs: 27,      // 新歌榜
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
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      comm: { ct: "19", cv: "1859", uin: "0" },
      ...reqBody,
    }),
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
    albumId: albumMid ? String(albumMid) : null,
  });
}

function mapTxGroupKind(groupName) {
  const n = String(groupName || "");
  if (n.includes("巅峰") || n.includes("官方")) return "official";
  if (n.includes("地区")) return "regional";
  if (n.includes("特色")) return "specialty";
  if (n.includes("全球")) return "global";
  return "custom";
}

export const txProvider = {
  async searchTracks(query, page = 1) {
    const data = await txRpc({
      req: {
        module: "music.search.SearchCgiService",
        method: "DoSearchForQQMusicDesktop",
        param: {
          grp: 1,
          num_per_page: PAGE_SIZE,
          page_num: page,
          query,
          search_type: 0,
        },
      },
    });
    const list = data?.req?.data?.body?.song?.list || [];
    const total = Number(data?.req?.data?.meta?.sum || 0);
    const tracks = list.map(mapTxSong).filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && tracks.length > 0;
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
      romanization: null,
    };
  },

  async searchAlbums(query, page = 1) {
    const data = await txRpc({
      req: {
        module: "music.search.SearchCgiService",
        method: "DoSearchForQQMusicDesktop",
        param: {
          grp: 1,
          num_per_page: PAGE_SIZE,
          page_num: page,
          query,
          search_type: 2,
        },
      },
    });
    const list = data?.req?.data?.body?.album?.list || [];
    const total = Number(data?.req?.data?.meta?.sum || 0);
    const albums = list
      .map((a) =>
        makeAlbum({
          id: a.albumMID || a.albumMid || a.albumID,
          title: a.albumName,
          artist: a.singerName || (a.singer_list || []).map((s) => s.name).join(" / "),
          artworkUrl: toHttpsUrl(a.albumPic) || txAlbumCover(a.albumMID || a.albumMid),
          notes: a.publicTime ? `发行日期：${a.publicTime}` : null,
        })
      )
      .filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && albums.length > 0;
    return { albums, nextPage: hasMore ? page + 1 : null };
  },

  async getAlbumTracks(albumId, page = 1) {
    const begin = (page - 1) * 50;
    const data = await txRpc({
      req: {
        module: "music.musichallAlbum.AlbumSongList",
        method: "GetAlbumSongList",
        param: { albumMid: String(albumId), begin, num: 50, order: 2 },
      },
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
          num_per_page: PAGE_SIZE,
          page_num: page,
          query,
          search_type: 1,
        },
      },
    });
    const list = data?.req?.data?.body?.singer?.list || [];
    const total = Number(data?.req?.data?.meta?.sum || 0);
    const artists = list
      .map((a) =>
        makeArtist({
          id: a.singerMID || a.singerMid || a.singerID,
          name: a.singerName,
          artworkUrl: toHttpsUrl(a.singerPic) || txSingerCover(a.singerMID || a.singerMid),
        })
      )
      .filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && artists.length > 0;
    return { artists, nextPage: hasMore ? page + 1 : null };
  },

  async getArtistProfile(artistId) {
    const data = await txRpc({
      songs: {
        module: "musichall.song_list_server",
        method: "GetSingerSongList",
        param: { singerMid: String(artistId), begin: 0, num: 1, order: 1 },
      },
      albums: {
        module: "music.musichallAlbum.AlbumListServer",
        method: "GetAlbumList",
        param: { singerMid: String(artistId), begin: 0, num: 20, order: 0 },
      },
    });
    const singerName =
      data?.songs?.data?.songList?.[0]?.songInfo?.singer?.find((s) => s.mid === artistId)?.name ||
      data?.albums?.data?.albumList?.[0]?.singerName ||
      "";
    if (!singerName) return null;
    const albums = (data?.albums?.data?.albumList || [])
      .map((al) =>
        makeAlbum({
          id: al.albumMid,
          title: al.albumName,
          artist: singerName,
          artworkUrl: txAlbumCover(al.albumMid),
        })
      )
      .filter(Boolean);
    return {
      id: String(artistId),
      name: clampStr(singerName, 200),
      artworkUrl: txSingerCover(artistId),
      biography: null,
      albums,
    };
  },

  async getArtistTracks(artistId, page = 1) {
    const begin = (page - 1) * 30;
    const data = await txRpc({
      req: {
        module: "musichall.song_list_server",
        method: "GetSingerSongList",
        param: { singerMid: String(artistId), begin, num: 30, order: 1 },
      },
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
          num_per_page: PAGE_SIZE,
          page_num: page,
          query,
          search_type: 3,
        },
      },
    });
    const list = data?.req?.data?.body?.songlist?.list || [];
    const total = Number(data?.req?.data?.meta?.sum || 0);
    const playlists = list
      .map((p) =>
        makePlaylist({
          id: p.dissid,
          title: p.dissname,
          curator: p.creator?.name || "",
          description: p.introduction || null,
          trackCount: typeof p.song_count === "number" ? p.song_count : null,
          artworkUrl: toHttpsUrl(p.imgurl),
        })
      )
      .filter(Boolean);
    const hasMore = page * PAGE_SIZE < total && playlists.length > 0;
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
        param: {},
      },
    });
    const rawGroups = data?.req?.data?.group || [];
    const groups = [];
    for (const g of rawGroups) {
      const kind = mapTxGroupKind(g.groupName);
      const charts = (g.toplist || [])
        .filter((t) => t.topId && t.title)
        .map((t) => ({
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
            artist: clampStr(s.singerName || "", 200),
          })),
        }));
      if (charts.length) {
        groups.push({
          id: `tx-group-${g.groupId ?? groups.length}`,
          kind,
          customTitle: kind === "custom" ? clampStr(g.groupName || "其他榜单", 100) : null,
          isFeatured: kind === "official",
          charts,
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
          period: "",
        },
      },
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
  },
};
