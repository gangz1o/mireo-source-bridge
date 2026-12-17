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

const WY_HEADERS = {
  Referer: "https://music.163.com/",
  Origin: "https://music.163.com",
};

const PAGE_SIZE = 20;

const DISCOVER_PLAYLIST_IDS = {
  hotSongs: "3778678",
  soaringSongs: "19723756",
  newSongs: "3779629",
};

function mapWySong(song) {
  if (!song || !song.id) return null;
  const artists = Array.isArray(song.ar)
    ? song.ar
    : Array.isArray(song.artists)
      ? song.artists
      : [];
  const artistNames = artists.map((a) => a?.name).filter(Boolean);
  const albumObj = song.al || song.album || {};
  const durationMs = typeof song.dt === "number" ? song.dt : typeof song.duration === "number" ? song.duration : null;

  return makeTrack({
    id: String(song.id),
    title: song.name,
    artist: artistNames.join(" / "),
    album: albumObj.name || "",
    artistNames,
    duration: durationMs !== null ? durationMs / 1000 : null,
    artworkUrl: toHttpsUrl(albumObj.picUrl),
    artistId: artists[0]?.id ? String(artists[0].id) : null,
    albumId: albumObj.id ? String(albumObj.id) : null,
  });
}

async function wySearch(query, type, page = 1, limit = PAGE_SIZE) {
  const offset = (page - 1) * limit;
  return fetchJson("https://music.163.com/api/cloudsearch/pc", {
    method: "POST",
    headers: {
      ...WY_HEADERS,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      s: query,
      type: String(type),
      limit: String(limit),
      offset: String(offset),
    }),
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

  // Fallback: resolve first 50 trackIds via /api/song/detail
  const ids = (playlist.trackIds || []).slice(0, 50).map((x) => x.id).filter(Boolean);
  if (!ids.length) return [];
  const detail = await fetchJson(
    `https://music.163.com/api/song/detail/?ids=${encodeURIComponent(JSON.stringify(ids))}`,
    { headers: WY_HEADERS }
  );
  return (detail?.songs || []).map(mapWySong).filter(Boolean);
}

export const wyProvider = {
  async searchTracks(query, page = 1) {
    const data = await wySearch(query, 1, page, PAGE_SIZE);
    const result = data?.result || {};
    const tracks = (result.songs || []).map(mapWySong).filter(Boolean);
    const total = Number(result.songCount || 0);
    const hasMore = page * PAGE_SIZE < total && tracks.length > 0;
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
      romanization: data?.romalrc?.lyric?.trim() || null,
    };
  },

  async searchAlbums(query, page = 1) {
    const data = await wySearch(query, 10, page, PAGE_SIZE);
    const result = data?.result || {};
    const albums = (result.albums || [])
      .map((a) =>
        makeAlbum({
          id: a.id,
          title: a.name,
          artist: a.artist?.name || (a.artists || []).map((x) => x.name).join(" / "),
          artworkUrl: toHttpsUrl(a.picUrl),
          notes: a.company || null,
        })
      )
      .filter(Boolean);
    const total = Number(result.albumCount || 0);
    const hasMore = page * PAGE_SIZE < total && albums.length > 0;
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
    const data = await wySearch(query, 100, page, PAGE_SIZE);
    const result = data?.result || {};
    const artists = (result.artists || [])
      .map((a) =>
        makeArtist({
          id: a.id,
          name: a.name,
          artworkUrl: toHttpsUrl(a.img1v1Url || a.picUrl),
        })
      )
      .filter(Boolean);
    const total = Number(result.artistCount || 0);
    const hasMore = page * PAGE_SIZE < total && artists.length > 0;
    return { artists, nextPage: hasMore ? page + 1 : null };
  },

  async getArtistProfile(artistId) {
    const [artistData, albumsData] = await Promise.all([
      fetchJson(`https://music.163.com/api/v1/artist/${encodeURIComponent(artistId)}`, {
        headers: WY_HEADERS,
      }),
      fetchJson(
        `https://music.163.com/api/artist/albums/${encodeURIComponent(artistId)}?limit=20&offset=0`,
        { headers: WY_HEADERS }
      ).catch(() => null),
    ]);
    const a = artistData?.artist;
    if (!a) return null;
    const albums = (albumsData?.hotAlbums || [])
      .map((al) =>
        makeAlbum({
          id: al.id,
          title: al.name,
          artist: a.name || al.artist?.name || "",
          artworkUrl: toHttpsUrl(al.picUrl),
        })
      )
      .filter(Boolean);
    return {
      id: String(a.id),
      name: clampStr(a.name, 200),
      artworkUrl: toHttpsUrl(a.img1v1Url || a.picUrl),
      biography: a.briefDesc ? clampStr(a.briefDesc, 2000) : null,
      albums,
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
    const data = await wySearch(query, 1000, page, PAGE_SIZE);
    const result = data?.result || {};
    const playlists = (result.playlists || [])
      .map((p) =>
        makePlaylist({
          id: p.id,
          title: p.name,
          curator: p.creator?.nickname || "",
          description: p.description || null,
          trackCount: typeof p.trackCount === "number" ? p.trackCount : null,
          artworkUrl: toHttpsUrl(p.coverImgUrl),
        })
      )
      .filter(Boolean);
    const total = Number(result.playlistCount || 0);
    const hasMore = page * PAGE_SIZE < total && playlists.length > 0;
    return { playlists, nextPage: hasMore ? page + 1 : null };
  },

  async getPlaylistTracks(playlistId, cursor) {
    const allTracks = await getPlaylistTracksAll(playlistId);
    if (allTracks === null) return null;
    return sliceTracksByCursor(allTracks, cursor, 30);
  },

  async listChartGroups() {
    const data = await fetchJson("https://music.163.com/api/toplist/detail", {
      headers: WY_HEADERS,
    });
    const list = data?.list || [];
    const official = [];
    const globalCharts = [];

    for (const item of list) {
      const chart = {
        id: String(item.id),
        title: clampStr(item.name, 200),
        group: item.ToplistType ? "官方榜" : "全球榜",
        updateFrequency: clampStr(item.updateFrequency || "", 100),
        summary: clampStr(item.description || "", 500),
        trackCount: typeof item.trackCount === "number" ? item.trackCount : null,
        artworkUrl: toHttpsUrl(item.coverImgUrl),
        isFeatured: Boolean(item.ToplistType),
        previewTracks: (item.tracks || []).slice(0, 5).map((t) => ({
          title: clampStr(t.first || "", 200),
          artist: clampStr(t.second || "", 200),
        })),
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
        charts: official,
      });
    }
    if (globalCharts.length) {
      groups.push({
        id: "wy-global",
        kind: "global",
        customTitle: null,
        isFeatured: false,
        charts: globalCharts.slice(0, 30),
      });
    }
    return { groups };
  },

  async getChartTracks(chartId, cursor) {
    return this.getPlaylistTracks(chartId, cursor);
  },

  async discover(section, cursor) {
    if (DISCOVER_PLAYLIST_IDS[section]) {
      const allTracks = (await getPlaylistTracksAll(DISCOVER_PLAYLIST_IDS[section])) || [];
      const page = sliceTracksByCursor(allTracks, cursor, 20);
      return { tracks: page.tracks, nextCursor: page.nextCursor };
    }

    const page = parseCursorPage(cursor);
    const offset = (page - 1) * PAGE_SIZE;

    if (section === "playlists") {
      const data = await fetchJson(
        `https://music.163.com/api/playlist/list?cat=%E5%85%A8%E9%83%A8&order=hot&limit=${PAGE_SIZE}&offset=${offset}`,
        { headers: WY_HEADERS }
      );
      const playlists = (data?.playlists || [])
        .map((p) =>
          makePlaylist({
            id: p.id,
            title: p.name,
            curator: p.creator?.nickname || "",
            description: p.description || null,
            trackCount: typeof p.trackCount === "number" ? p.trackCount : null,
            artworkUrl: toHttpsUrl(p.coverImgUrl),
          })
        )
        .filter(Boolean);
      const hasMore = Boolean(data?.more) && playlists.length > 0;
      return { playlists, nextCursor: nextCursorFromPage(page, hasMore) };
    }

    if (section === "newAlbums") {
      const data = await fetchJson(
        `https://music.163.com/api/album/new?area=ALL&limit=${PAGE_SIZE}&offset=${offset}`,
        { headers: WY_HEADERS }
      );
      const albums = (data?.albums || [])
        .map((a) =>
          makeAlbum({
            id: a.id,
            title: a.name,
            artist: a.artist?.name || (a.artists || []).map((x) => x.name).join(" / "),
            artworkUrl: toHttpsUrl(a.picUrl),
          })
        )
        .filter(Boolean);
      const total = Number(data?.total || 0);
      const hasMore = offset + PAGE_SIZE < total && albums.length > 0;
      return { albums, nextCursor: nextCursorFromPage(page, hasMore) };
    }

    return null;
  },
};
