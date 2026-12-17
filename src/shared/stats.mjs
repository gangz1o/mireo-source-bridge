import { PLATFORM_ORDER } from "./platforms.mjs";

export const STATS_RETENTION_DAYS = 30;
export const MAX_RECENT_PLAYS = 30;
export const MAX_SCROBBLE_EVENT_IDS = 300;
export const MAX_RECENT_STREAM_KEYS = 80;
export const STREAM_TO_SCROBBLE_DEDUP_MS = 15 * 60 * 1000;
export const DEFAULT_STATS_TIMEZONE = "Asia/Shanghai";

function createZeroChannelCounts() {
  const counts = {};
  for (const ch of PLATFORM_ORDER) counts[ch] = 0;
  return counts;
}

function createEmptyDayBucket() {
  return {
    ...createZeroChannelCounts(),
    scrobbles: 0,
  };
}

function createEmptyStats() {
  return {
    daily: {},
    totals: {
      ...createZeroChannelCounts(),
      all: 0,
      scrobbles: 0,
    },
    recentPlays: [],
    scrobbleEventIds: [],
    recentStreamKeys: [],
  };
}

export function formatDateKey(date = new Date(), timeZone = DEFAULT_STATS_TIMEZONE) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const map = {};
    for (const p of parts) {
      if (p.type !== "literal") map[p.type] = p.value;
    }
    if (map.year && map.month && map.day) {
      return `${map.year}-${map.month}-${map.day}`;
    }
  } catch {
    // Fallback to UTC+8 if runtime lacks ICU timezone data
  }
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getRecentDateKeys(
  days = STATS_RETENTION_DAYS,
  timeZone = DEFAULT_STATS_TIMEZONE,
  now = new Date()
) {
  const count = Math.max(1, Math.min(STATS_RETENTION_DAYS, Number(days) || STATS_RETENTION_DAYS));
  const todayKey = formatDateKey(now, timeZone);
  const [y, m, d] = todayKey.split("-").map(Number);
  const noonUtcMs = Date.UTC(y, m - 1, d, 12, 0, 0);
  const keys = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(noonUtcMs - i * 86400_000);
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    keys.push(`${yy}-${mm}-${dd}`);
  }
  return keys;
}

function normalizeDayBucket(raw) {
  const bucket = createEmptyDayBucket();
  if (!raw || typeof raw !== "object") return bucket;
  for (const ch of PLATFORM_ORDER) {
    const n = Number(raw[ch]);
    bucket[ch] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  const scr = Number(raw.scrobbles);
  bucket.scrobbles = Number.isFinite(scr) && scr > 0 ? Math.floor(scr) : 0;
  return bucket;
}

export function ensureStats(state, timeZone = DEFAULT_STATS_TIMEZONE, now = new Date()) {
  if (!state.stats || typeof state.stats !== "object") {
    state.stats = createEmptyStats();
  }
  const stats = state.stats;

  if (!stats.daily || typeof stats.daily !== "object") stats.daily = {};
  const keepKeys = new Set(getRecentDateKeys(STATS_RETENTION_DAYS, timeZone, now));
  for (const dateKey of Object.keys(stats.daily)) {
    if (!keepKeys.has(dateKey)) {
      delete stats.daily[dateKey];
    } else {
      stats.daily[dateKey] = normalizeDayBucket(stats.daily[dateKey]);
    }
  }

  const prevTotals = stats.totals && typeof stats.totals === "object" ? stats.totals : {};
  const totals = {
    ...createZeroChannelCounts(),
    all: 0,
    scrobbles: 0,
  };
  let sumChannels = 0;
  for (const ch of PLATFORM_ORDER) {
    const n = Number(prevTotals[ch]);
    totals[ch] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    sumChannels += totals[ch];
  }
  const allN = Number(prevTotals.all);
  totals.all = Number.isFinite(allN) && allN >= sumChannels ? Math.floor(allN) : sumChannels;
  const scrN = Number(prevTotals.scrobbles);
  totals.scrobbles = Number.isFinite(scrN) && scrN > 0 ? Math.floor(scrN) : 0;
  stats.totals = totals;

  stats.recentPlays = Array.isArray(stats.recentPlays)
    ? stats.recentPlays.slice(0, MAX_RECENT_PLAYS)
    : [];
  stats.scrobbleEventIds = Array.isArray(stats.scrobbleEventIds)
    ? stats.scrobbleEventIds.slice(-MAX_SCROBBLE_EVENT_IDS)
    : [];

  const cutoffMs = now.getTime() - STREAM_TO_SCROBBLE_DEDUP_MS;
  stats.recentStreamKeys = Array.isArray(stats.recentStreamKeys)
    ? stats.recentStreamKeys
        .filter((e) => e && typeof e.key === "string" && Number(e.at) >= cutoffMs)
        .slice(-MAX_RECENT_STREAM_KEYS)
    : [];

  return stats;
}

function makePlayId(nowMs) {
  const rand = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, "0");
  return `play_${nowMs.toString(36)}_${rand}`;
}

export function recordStreamPlay(
  state,
  { channel, trackId, quality = null, trackMeta = null, timeZone = DEFAULT_STATS_TIMEZONE, now = new Date() }
) {
  if (!PLATFORM_ORDER.includes(channel)) return;
  const stats = ensureStats(state, timeZone, now);
  const dateKey = formatDateKey(now, timeZone);

  if (!stats.daily[dateKey]) {
    stats.daily[dateKey] = createEmptyDayBucket();
  }
  stats.daily[dateKey][channel] += 1;
  stats.totals[channel] += 1;
  stats.totals.all += 1;

  const streamKey = `${channel}:${String(trackId)}`;
  stats.recentStreamKeys = stats.recentStreamKeys.filter((e) => e.key !== streamKey);
  stats.recentStreamKeys.push({ key: streamKey, at: now.getTime() });
  if (stats.recentStreamKeys.length > MAX_RECENT_STREAM_KEYS) {
    stats.recentStreamKeys = stats.recentStreamKeys.slice(-MAX_RECENT_STREAM_KEYS);
  }

  stats.recentPlays.unshift({
    id: makePlayId(now.getTime()),
    at: now.toISOString(),
    date: dateKey,
    channel,
    trackId: String(trackId).slice(0, 256),
    title: trackMeta?.title ? String(trackMeta.title).slice(0, 200) : null,
    artist: trackMeta?.artist ? String(trackMeta.artist).slice(0, 200) : null,
    artworkUrl: trackMeta?.artworkUrl ? String(trackMeta.artworkUrl).slice(0, 512) : null,
    quality: quality ? String(quality).slice(0, 32) : null,
    source: "stream",
    scrobbled: false,
  });
  if (stats.recentPlays.length > MAX_RECENT_PLAYS) {
    stats.recentPlays = stats.recentPlays.slice(0, MAX_RECENT_PLAYS);
  }
}

export function validatePlaybackEventPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object.";
  }
  const eventId = typeof body.eventId === "string" ? body.eventId.trim() : "";
  if (!eventId || eventId.length > 128) {
    return 'Field "eventId" must be a non-empty string (<= 128 chars).';
  }
  const trackId = typeof body.trackId === "string" ? body.trackId.trim() : "";
  if (!trackId || trackId.length > 256) {
    return 'Field "trackId" must be a non-empty string (<= 256 chars).';
  }
  if (body.eventType !== "nowPlaying" && body.eventType !== "scrobble") {
    return 'Field "eventType" must be "nowPlaying" or "scrobble".';
  }
  const startedAt = typeof body.startedAt === "string" ? body.startedAt.trim() : "";
  if (!startedAt || Number.isNaN(Date.parse(startedAt))) {
    return 'Field "startedAt" must be a valid ISO 8601 date-time string.';
  }
  if (
    body.playedSeconds !== undefined &&
    body.playedSeconds !== null &&
    (typeof body.playedSeconds !== "number" || !Number.isFinite(body.playedSeconds) || body.playedSeconds < 0)
  ) {
    return 'Field "playedSeconds" must be a non-negative number or null.';
  }
  if (
    body.duration !== undefined &&
    body.duration !== null &&
    (typeof body.duration !== "number" || !Number.isFinite(body.duration) || body.duration < 0)
  ) {
    return 'Field "duration" must be a non-negative number or null.';
  }
  if (
    body.quality !== undefined &&
    body.quality !== null &&
    (typeof body.quality !== "string" || body.quality.length > 32)
  ) {
    return 'Field "quality" must be a string (<= 32 chars) or null.';
  }
  return null;
}

export function recordPlaybackEvent(
  state,
  { channel, payload, trackMeta = null, timeZone = DEFAULT_STATS_TIMEZONE, now = new Date() }
) {
  const stats = ensureStats(state, timeZone, now);
  const dedupKey = `${channel}:${String(payload.eventId).trim()}`;
  const alreadyProcessed = stats.scrobbleEventIds.some(
    (entry) => (typeof entry === "string" ? entry === dedupKey : entry?.key === dedupKey)
  );
  if (alreadyProcessed) {
    return { accepted: true, deduplicated: true, changed: false };
  }

  stats.scrobbleEventIds.push({ key: dedupKey, at: now.getTime() });
  if (stats.scrobbleEventIds.length > MAX_SCROBBLE_EVENT_IDS) {
    stats.scrobbleEventIds = stats.scrobbleEventIds.slice(-MAX_SCROBBLE_EVENT_IDS);
  }

  if (payload.eventType === "nowPlaying") {
    return { accepted: true, deduplicated: false, changed: true };
  }

  // eventType === "scrobble"
  const parsedStart = Date.parse(payload.startedAt);
  const eventDate = Number.isNaN(parsedStart) ? now : new Date(parsedStart);
  const keepSet = new Set(getRecentDateKeys(STATS_RETENTION_DAYS, timeZone, now));
  const candidateDateKey = formatDateKey(eventDate, timeZone);
  const dateKey = keepSet.has(candidateDateKey) ? candidateDateKey : formatDateKey(now, timeZone);

  if (!stats.daily[dateKey]) {
    stats.daily[dateKey] = createEmptyDayBucket();
  }
  stats.daily[dateKey].scrobbles += 1;
  stats.totals.scrobbles += 1;

  const trackId = String(payload.trackId).trim();
  const streamKey = `${channel}:${trackId}`;
  const cutoffMs = now.getTime() - STREAM_TO_SCROBBLE_DEDUP_MS;
  const recentStream = stats.recentStreamKeys.find((e) => e.key === streamKey && e.at >= cutoffMs);

  if (recentStream) {
    // Avoid double-counting a play that was already counted on /stream resolution
    const matchingPlay = stats.recentPlays.find(
      (p) => p.channel === channel && p.trackId === trackId && !p.scrobbled
    );
    if (matchingPlay) {
      matchingPlay.scrobbled = true;
      if (!matchingPlay.title && trackMeta?.title) matchingPlay.title = String(trackMeta.title).slice(0, 200);
      if (!matchingPlay.artist && trackMeta?.artist) matchingPlay.artist = String(trackMeta.artist).slice(0, 200);
    }
  } else if (PLATFORM_ORDER.includes(channel)) {
    stats.daily[dateKey][channel] += 1;
    stats.totals[channel] += 1;
    stats.totals.all += 1;

    stats.recentPlays.unshift({
      id: makePlayId(now.getTime()),
      at: now.toISOString(),
      date: dateKey,
      channel,
      trackId: trackId.slice(0, 256),
      title: trackMeta?.title ? String(trackMeta.title).slice(0, 200) : null,
      artist: trackMeta?.artist ? String(trackMeta.artist).slice(0, 200) : null,
      artworkUrl: trackMeta?.artworkUrl ? String(trackMeta.artworkUrl).slice(0, 512) : null,
      quality: payload.quality ? String(payload.quality).slice(0, 32) : null,
      source: "scrobble",
      scrobbled: true,
    });
    if (stats.recentPlays.length > MAX_RECENT_PLAYS) {
      stats.recentPlays = stats.recentPlays.slice(0, MAX_RECENT_PLAYS);
    }
  }

  return { accepted: true, deduplicated: false, changed: true };
}

export function buildStatsResponse(
  state,
  requestedDays = STATS_RETENTION_DAYS,
  timeZone = DEFAULT_STATS_TIMEZONE,
  now = new Date()
) {
  const stats = ensureStats(state, timeZone, now);
  const all30Keys = getRecentDateKeys(STATS_RETENTION_DAYS, timeZone, now);
  const todayKey = all30Keys[all30Keys.length - 1];
  const last7Keys = new Set(all30Keys.slice(-7));

  const windowCount = Math.max(1, Math.min(STATS_RETENTION_DAYS, Number(requestedDays) || STATS_RETENTION_DAYS));
  const windowKeys = all30Keys.slice(-windowCount);

  const byChannelToday = createZeroChannelCounts();
  const byChannel7 = createZeroChannelCounts();
  const byChannel30 = createZeroChannelCounts();
  let todayTotal = 0;
  let last7Total = 0;
  let last30Total = 0;
  let scrobbles30Days = 0;

  for (const key of all30Keys) {
    const bucket = normalizeDayBucket(stats.daily[key]);
    scrobbles30Days += bucket.scrobbles;
    for (const ch of PLATFORM_ORDER) {
      const c = bucket[ch];
      byChannel30[ch] += c;
      last30Total += c;
      if (last7Keys.has(key)) {
        byChannel7[ch] += c;
        last7Total += c;
      }
      if (key === todayKey) {
        byChannelToday[ch] += c;
        todayTotal += c;
      }
    }
  }

  const days = windowKeys.map((key) => {
    const bucket = normalizeDayBucket(stats.daily[key]);
    const total = PLATFORM_ORDER.reduce((acc, ch) => acc + bucket[ch], 0);
    return {
      date: key,
      ...PLATFORM_ORDER.reduce((acc, ch) => {
        acc[ch] = bucket[ch];
        return acc;
      }, {}),
      total,
      scrobbles: bucket.scrobbles,
    };
  });

  const byChannelAllTime = createZeroChannelCounts();
  for (const ch of PLATFORM_ORDER) {
    byChannelAllTime[ch] = stats.totals[ch] || 0;
  }

  return {
    timezone: timeZone,
    today: todayKey,
    retentionDays: STATS_RETENTION_DAYS,
    summary: {
      today: todayTotal,
      last7Days: last7Total,
      last30Days: last30Total,
      allTime: stats.totals.all || 0,
      scrobbles30Days,
      scrobblesAllTime: stats.totals.scrobbles || 0,
      byChannel: {
        today: byChannelToday,
        last7Days: byChannel7,
        last30Days: byChannel30,
        allTime: byChannelAllTime,
      },
    },
    days,
    recentPlays: stats.recentPlays,
  };
}

export function resetStats(state) {
  state.stats = createEmptyStats();
}

const MAX_TRACK_HINTS = 300;

export function cacheTrackHints(cacheMap, channel, items) {
  if (!cacheMap || !channel || !items) return;
  const list = Array.isArray(items) ? items : [items];
  for (const item of list) {
    if (!item || typeof item !== "object" || !item.id || !item.title) continue;
    const key = `${channel}:${String(item.id)}`;
    if (cacheMap.has(key)) cacheMap.delete(key);
    cacheMap.set(key, {
      title: String(item.title),
      artist: String(item.artist || ""),
      artworkUrl: item.artworkUrl || null,
    });
    if (cacheMap.size > MAX_TRACK_HINTS) {
      const oldest = cacheMap.keys().next().value;
      if (oldest !== undefined) cacheMap.delete(oldest);
    }
  }
}

export function getTrackHint(cacheMap, channel, trackId) {
  if (!cacheMap || !channel || !trackId) return null;
  return cacheMap.get(`${channel}:${String(trackId)}`) || null;
}
