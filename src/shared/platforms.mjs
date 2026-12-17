export const SUPPORTED_PLATFORMS = {
  wy: {
    id: "wy",
    displayName: "网易云音乐",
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
      scrobble: false,
    },
    discoverySections: ["hotSongs", "soaringSongs", "newSongs", "playlists", "newAlbums"],
  },
  tx: {
    id: "tx",
    displayName: "QQ 音乐",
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
      scrobble: false,
    },
    discoverySections: ["hotSongs", "soaringSongs", "newSongs"],
  },
  kw: {
    id: "kw",
    displayName: "酷我音乐",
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
      scrobble: false,
    },
    discoverySections: ["hotSongs", "soaringSongs", "newSongs"],
  },
  kg: {
    id: "kg",
    displayName: "酷狗音乐",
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
      scrobble: false,
    },
    discoverySections: ["hotSongs", "soaringSongs", "newSongs"],
  },
};

export const PLATFORM_ORDER = ["wy", "tx", "kw", "kg"];

const EXT_TO_MIME = {
  mp3: "audio/mpeg",
  flac: "audio/flac",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  opus: "audio/opus",
  wav: "audio/wav",
};

const QUALITY_ORDER = [
  "32k",
  "128k",
  "320k",
  "flac",
  "flac24bit",
  "hires",
  "atmos",
  "master",
  "original",
];

export function inferAudioFormat(streamUrl, quality) {
  let ext = null;
  try {
    const pathname = new URL(streamUrl).pathname.toLowerCase();
    const m = pathname.match(/\.([a-z0-9]{2,5})$/);
    if (m && EXT_TO_MIME[m[1]]) ext = m[1];
  } catch {
    // ignore URL parse errors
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
    mimeType: EXT_TO_MIME[ext] || "audio/mpeg",
  };
}

export function buildQualityCandidates(supportedQualities, requestedQuality, autoFallback) {
  const supported =
    Array.isArray(supportedQualities) && supportedQualities.length
      ? supportedQualities
      : [requestedQuality];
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

export function buildChannelsForSource(source) {
  if (!source) return [];
  const detected = source.detectedPlatforms || {};
  const enabled =
    Array.isArray(source.enabledPlatforms) && source.enabledPlatforms.length
      ? source.enabledPlatforms
      : Object.keys(detected);

  const channels = [];
  for (const pid of PLATFORM_ORDER) {
    if (!enabled.includes(pid)) continue;
    const base = SUPPORTED_PLATFORMS[pid];
    if (!base) continue;
    const rawQualities = detected[pid]?.qualities;
    const qualities =
      Array.isArray(rawQualities) && rawQualities.length
        ? rawQualities
            .map((q) => String(q).trim())
            .filter((q) => /^[A-Za-z0-9._-]{1,32}$/.test(q))
            .slice(0, 16)
        : base.defaultQualities;

    channels.push({
      id: base.id,
      displayName: base.displayName,
      qualities: qualities.length ? qualities : ["128k", "320k"],
      capabilities: base.capabilities,
      discoverySections: base.discoverySections,
    });
  }
  return channels;
}
