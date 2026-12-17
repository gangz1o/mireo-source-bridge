/**
 * Extensible Official Music & Media Platform Icon Registry
 *
 * Official SVG sources:
 * - Simple Icons (simple-icons) via Iconify: NetEase Cloud Music, Bilibili, Spotify, Tidal, Deezer, SoundCloud, Bandcamp
 * - VuePress Theme Hope official socialMediaIcons: QQ Music, Kuwo Music, Kugou Music, Ximalaya
 * - Arcticons via Iconify: Migu Music, Bodian Music
 * - Official ByteDance Qishui web brand asset: Qishui Music
 * - Official music.91q.com brand emblem: Qianqian Music
 * - Homarr Dashboard Icons / Selfh.st Icons: Apple Music, YouTube Music, Qobuz, Amazon Music, Navidrome, Jellyfin, Emby, Plex
 * - OpenSubsonic official repository: Subsonic / OpenSubsonic
 * - Material Design Icons via Iconify: WebDAV
 *
 * All icons are rendered bare with NO artificial outer background box.
 */

export const CORE_PLATFORM_IDS = ["wy", "tx", "kw", "kg"];

export const PLATFORM_CATEGORIES = [
  { id: "cn", label: "国内主流" },
  { id: "global", label: "海外主流" },
  { id: "selfhosted", label: "自建与聚合" },
];

export const FALLBACK_MUSIC_NOTE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M9 18V6.5L19 4.5V16" stroke="#64748B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" stroke="#64748B" stroke-width="2"/><circle cx="16.5" cy="16" r="2.5" stroke="#64748B" stroke-width="2"/></svg>`;

const BUILTIN_PLATFORMS = [
  {
    "id": "wy",
    "name": "网易云音乐",
    "shortName": "网易云",
    "category": "cn",
    "color": "#E60026",
    "aliases": [
      "wy",
      "netease",
      "neteasecloudmusic",
      "cloudmusic",
      "ncm",
      "music163",
      "163",
      "网易云",
      "网易云音乐",
      "网易"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#E60026\" d=\"M13.046 9.388a4 4 0 0 0-.66.19c-.809.312-1.447.991-1.666 1.775a2.3 2.3 0 0 0-.074.81a1.85 1.85 0 0 0 .764 1.35a1.483 1.483 0 0 0 2.01-.286c.406-.531.355-1.183.24-1.636c-.098-.387-.22-.816-.345-1.249a65 65 0 0 1-.269-.954m-.82 10.07c-3.984 0-7.224-3.24-7.224-7.223c0-.98.226-3.02 1.884-4.822A7.2 7.2 0 0 1 9.502 5.6a.792.792 0 1 1 .587 1.472a5.62 5.62 0 0 0-2.795 2.462a5.54 5.54 0 0 0-.707 2.7a5.645 5.645 0 0 0 5.638 5.638c1.844 0 3.627-.953 4.542-2.428c1.042-1.68.772-3.931-.627-5.238a3.3 3.3 0 0 0-1.437-.777c.172.589.334 1.18.494 1.772c.284 1.12.1 2.181-.519 2.989c-.39.51-.956.888-1.592 1.064a3.04 3.04 0 0 1-2.58-.44a3.45 3.45 0 0 1-1.44-2.514c-.04-.467.002-.93.128-1.376c.35-1.256 1.356-2.339 2.622-2.826a5.5 5.5 0 0 1 .823-.246l-.134-.505c-.37-1.371.25-2.579 1.547-3.007a2.4 2.4 0 0 1 1.025-.105c.792.09 1.476.592 1.709 1.023c.258.507-.096 1.153-.706 1.153a.8.8 0 0 1-.54-.213c-.088-.08-.163-.174-.259-.247a.83.83 0 0 0-.632-.166a.81.81 0 0 0-.634.551c-.056.191-.031.406.02.595c.07.256.159.597.217.82c1.11.098 2.162.54 2.97 1.296c1.974 1.844 2.35 4.886.892 7.233c-1.197 1.93-3.509 3.177-5.889 3.177zM0 12c0 6.627 5.373 12 12 12s12-5.373 12-12S18.627 0 12 0S0 5.373 0 12\"/></svg>"
  },
  {
    "id": "tx",
    "name": "QQ 音乐",
    "shortName": "QQ 音乐",
    "category": "cn",
    "color": "#12B76A",
    "aliases": [
      "tx",
      "tencent",
      "qq",
      "qqmusic",
      "yqq",
      "qq音乐",
      "腾讯音乐",
      "腾讯"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1024 1024\"><circle cx=\"512\" cy=\"512\" r=\"512\" fill=\"#FFDC00\"/><circle cx=\"512\" cy=\"528\" r=\"300\" fill=\"#FFF\"/><path fill=\"#26CEAA\" d=\"M512 828c-165.686-.235-299.811-134.738-299.574-300.425.234-165.685 134.739-299.809 300.424-299.574A300.008 300.008 0 0 1 630 252c-16 13-68 47-192 40 0 0-28 1-14 26l135 237-30-3c-71 0-128 49-128 109s57 109 128 109c70 0 128-49 128-109 0-27-12-51-30-70L523 411s-6-8 5-14c9-4 85-32 134-129l12-71s9 55 10 85c136.425 93.042 171.595 279.063 78.553 415.49C706.148 780.192 612.098 829.183 512 828\"/><path fill=\"#FFF\" d=\"M604 269s58-30 70-72c0 0 4 53-24 91\"/></svg>"
  },
  {
    "id": "kw",
    "name": "酷我音乐",
    "shortName": "酷我音乐",
    "category": "cn",
    "color": "#F59E0B",
    "aliases": [
      "kw",
      "kuwo",
      "kuwomusic",
      "酷我",
      "酷我音乐"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1024 1024\"><circle cx=\"512\" cy=\"512\" r=\"512\" fill=\"#FFE942\"/><path fill=\"#FF6000\" d=\"M417 247a20 20 0 0 0-13 26v1c2 7 6 8 14 7a385 385 0 0 1 181-2c67 15 117 52 141 119a402 402 0 0 1 6 217c-18 62-56 106-118 128a389 389 0 0 1-226 2c-39-13-72-35-95-70-28-40-37-86-39-134-3-48-1-96 16-142 4-11-2-20-14-24-10-2-14 6-16 13-6 29-15 57-17 85-5 57-2 113 17 167 17 49 47 88 92 114a400 400 0 0 0 308 13c51-22 88-59 110-110a389 389 0 0 0 2-280c-21-53-58-91-110-113-40-19-83-26-128-26-32 0-65 3-98 7z\"/><path fill=\"#FF6000\" d=\"m626 513 9-6c18-13 32-29 38-52 6-22 2-43-16-59-16-14-36-16-56-8-12 5-23 11-34 18-37 25-68 56-95 92-10 14-10 18-1 33 19 30 43 55 69 78 17 15 35 28 56 36 37 13 76-15 74-53 0-14-6-29-13-41-8-14-20-25-31-38\"/><path fill=\"#FF6000\" d=\"M382 485c-1 15 0 30 1 45l7 70c2 14 8 26 16 37 13 17 33 22 53 17 24-5 37-22 43-45 3-9 1-16-6-23-11-9-21-18-30-28-27-28-27-62 0-90l29-26c6-5 8-12 6-21-7-34-44-54-76-43-23 9-34 28-37 50-3 18-4 37-6 57\"/><path fill=\"#00C9FF\" d=\"m354 311-50-56c-9-10-12-22-6-35s17-19 31-20c11-1 22-5 33-8 11 24 1 40-37 55 19 24 36 49 56 72 26 28 10 71-25 84-17 6-32 5-44-7a38 38 0 0 1-10-42c8-21 22-36 44-41z\"/></svg>"
  },
  {
    "id": "kg",
    "name": "酷狗音乐",
    "shortName": "酷狗音乐",
    "category": "cn",
    "color": "#00A9FF",
    "aliases": [
      "kg",
      "kugou",
      "kugoumusic",
      "酷狗",
      "酷狗音乐"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1024 1024\"><circle cx=\"512\" cy=\"512\" r=\"512\" fill=\"#00A9FF\"/><path fill=\"#FFF\" d=\"M512 812a300 300 0 1 1 1-601 300 300 0 0 1-1 601\"/><path fill=\"#00A9FF\" d=\"M512 242a270 270 0 1 0 1 541 270 270 0 0 0-1-541m42 288 101 129h-92l-77-111a77 77 0 0 1-16-45l-14 156h-69l27-291h69l-12 131c1-13 10-19 10-19l111-112h85L558 488c-21 21-4 42-4 42\"/></svg>"
  },
  {
    "id": "mg",
    "name": "咪咕音乐",
    "shortName": "咪咕音乐",
    "category": "cn",
    "color": "#E11D48",
    "aliases": [
      "mg",
      "migu",
      "migumusic",
      "咪咕",
      "咪咕音乐"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"7 10 34 28\"><path fill=\"none\" stroke=\"#E11D48\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m11.572 28.149l-.654-8.965l5.142 8.647l3.833-9.288l.654 8.96m8.916-6.627l.49 6.73a2.25 2.25 0 0 1-2.079 2.408a2.24 2.24 0 0 1-1.634-.542\"/><rect width=\"4.499\" height=\"5.961\" x=\"25.186\" y=\"21.032\" fill=\"none\" stroke=\"#E11D48\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" rx=\"2.249\" ry=\"2.249\" transform=\"rotate(175.825 27.436 24.012)\"/><path fill=\"none\" stroke=\"#E11D48\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m31.997 20.69l.27 3.703a2.25 2.25 0 1 0 4.487-.328l-.27-3.702m.27 3.702l.164 2.243\"/><circle cx=\"22.344\" cy=\"18.632\" r=\".75\" fill=\"#E11D48\"/><path fill=\"none\" stroke=\"#E11D48\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m22.544 21.381l.434 5.945\"/></svg>"
  },
  {
    "id": "qs",
    "name": "汽水音乐",
    "shortName": "汽水音乐",
    "category": "cn",
    "color": "#10B981",
    "aliases": [
      "qs",
      "qishui",
      "qishuimusic",
      "sodamusic",
      "soda",
      "luna",
      "汽水",
      "汽水音乐"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 58 59\"><defs><linearGradient id=\"qs-grad\" x1=\"48.2\" y1=\"2\" x2=\"20.5\" y2=\"55.2\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#FCFB47\"/><stop offset=\"0.29\" stop-color=\"#89FC44\"/><stop offset=\"0.63\" stop-color=\"#27FD41\"/><stop offset=\"0.86\" stop-color=\"#25FDA7\"/><stop offset=\"1\" stop-color=\"#24FDCF\"/></linearGradient></defs><path d=\"M57.4495 38.0618H46.4532C46.3514 37.2641 46.1982 36.4738 45.9945 35.6959L40.4963 14.5835H53.9473L50.3335 0.562393H22.4398L28.0185 21.9294C26.534 21.9595 25.0586 22.1679 23.6237 22.5504C20.5394 23.3533 17.7171 24.9471 15.4346 27.1748C13.1521 29.4025 11.4882 32.1873 10.6066 35.2551H21.8199L0.124786 40.9244H9.87519C9.92022 42.3019 10.1177 43.6701 10.4641 45.004C11.5172 49.049 13.914 52.6141 17.2598 55.1123C20.6055 57.6105 24.7008 58.8929 28.8712 58.7483C33.0416 58.6037 37.0386 57.0408 40.2039 54.3168C43.3693 51.5929 45.5143 47.8703 46.2858 43.7621H35.7482L57.4495 38.0618Z\" fill=\"url(#qs-grad)\"/></svg>"
  },
  {
    "id": "bd",
    "name": "波点音乐",
    "shortName": "波点音乐",
    "category": "cn",
    "color": "#7C3AED",
    "aliases": [
      "bd",
      "bodian",
      "bodianmusic",
      "波点",
      "波点音乐"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"2 2 44 44\"><path fill=\"none\" stroke=\"#7C3AED\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M15.09 7.988a5.253 5.253 0 0 0-5.254 5.252v18.898c0 3.377 2.363 6.42 5.244 7.059l9.888 2.19c2.27.503 4.718-.526 6.174-1.793c1.455-1.268 2.493-3.029 2.493-4.565v-6.96c0-2.863-2.413-6.207-5.207-6.826l-8.105-1.796l.02-6.207c.009-2.9-2.352-5.253-5.253-5.253\"/><path fill=\"none\" stroke=\"#7C3AED\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M17.327 32.216c0 .963.933 1.473 1.624 1.287l5.904-1.588c1.007-.27 1.047-1.523.233-2.145l-5.624-4.3c-.968-.74-2.137-.006-2.137.838z\"/><path fill=\"none\" stroke=\"#7C3AED\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7.01 13.06c0-4.479 3.656-6.946 8.087-8.56c6.01-2.189 12.873-.054 12.873 5.59v4.36l4.867 1.346c4.671 1.294 8.154 5.307 8.154 10.3v3.84c0 6.183-2.48 7.365-5.14 9.958c-2.096 2.048-6.71 5.282-11.5 4.254l-9.852-2.117c-4.093-.877-7.49-5.36-7.49-9.355z\"/></svg>"
  },
  {
    "id": "bili",
    "name": "哔哩哔哩",
    "shortName": "B 站",
    "category": "cn",
    "color": "#FB7299",
    "aliases": [
      "bili",
      "bilibili",
      "b站",
      "哔哩哔哩",
      "哔哩",
      "bilibili音乐"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#FB7299\" d=\"M17.813 4.653h.854q2.266.08 3.773 1.574Q23.946 7.72 24 9.987v7.36q-.054 2.266-1.56 3.773c-1.506 1.507-2.262 1.524-3.773 1.56H5.333q-2.266-.054-3.773-1.56C.053 19.614.036 18.858 0 17.347v-7.36q.054-2.267 1.56-3.76t3.773-1.574h.774l-1.174-1.12a1.23 1.23 0 0 1-.373-.906q0-.534.373-.907l.027-.027q.4-.373.92-.373t.92.373L9.653 4.44q.107.106.187.213h4.267a.8.8 0 0 1 .16-.213l2.853-2.747q.4-.373.92-.373c.347 0 .662.151.929.4s.391.551.391.907q0 .532-.373.906zM5.333 7.24q-1.12.027-1.88.773q-.76.748-.786 1.894v7.52q.026 1.146.786 1.893t1.88.773h13.334q1.12-.026 1.88-.773t.786-1.893v-7.52q-.026-1.147-.786-1.894t-1.88-.773zM8 11.107q.56 0 .933.373q.375.374.4.96v1.173q-.025.586-.4.96q-.373.375-.933.374c-.56-.001-.684-.125-.933-.374q-.375-.373-.4-.96V12.44q0-.56.386-.947q.387-.386.947-.386m8 0q.56 0 .933.373q.375.374.4.96v1.173q-.025.586-.4.96q-.373.375-.933.374c-.56-.001-.684-.125-.933-.374q-.375-.373-.4-.96V12.44q.025-.586.4-.96q.373-.373.933-.373\"/></svg>"
  },
  {
    "id": "xmly",
    "name": "喜马拉雅",
    "shortName": "喜马拉雅",
    "category": "cn",
    "color": "#ED2400",
    "aliases": [
      "xmly",
      "ximalaya",
      "喜马拉雅",
      "喜马"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1024 1024\"><circle cx=\"512\" cy=\"512\" r=\"512\" fill=\"#ED2400\"/><path fill=\"#FFF\" d=\"M452 739c0 24-20 44-44 44h-43s40-12 40-49V351c0-13-10-23-22-23h-77c-12 0-22 10-22 23v361c0 13 10 22 22 22h26v1c13 0 23 11 23 24s-11 24-23 24h-51c-24 0-44-20-44-44V326c0-25 20-45 44-45h127c24 0 44 20 44 45zm298-243v262c0 50-48 52-48 52V497H550v261c0 50-47 52-47 52V328c0-47 45-48 45-48h239c0 51-51 48-51 48H576c-28 0-26 25-26 25v96h237c0 34-23 44-37 47\"/></svg>"
  },
  {
    "id": "qianqian",
    "name": "千千音乐",
    "shortName": "千千音乐",
    "category": "cn",
    "color": "#C8161D",
    "aliases": [
      "qianqian",
      "qqm",
      "taihe",
      "baidu",
      "baidumusic",
      "千千",
      "千千音乐",
      "千千静听",
      "百度音乐"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 84 84\"><path fill=\"#C8161D\" d=\"M41.5 5C20.8 5 4 21.8 4 42.5c0 14.3 8 26.7 19.8 33 4-6.3 9.7-11.5 16.4-14.8-11.1-1.3-19.7-10.7-19.7-22.2 0-12.4 10-22.4 22.4-22.4 12.4 0 22.4 10 22.4 22.4 0 8.5-4.7 15.9-11.7 19.7-7.7 4.2-16 9.5-22.4 18.8 5.2-1.8 11.4-2.1 17.8-.2 7.5 2.2 14.2 3.1 19.1 1.5 4.2-1.4 8.2-6.8 11.8-12.5-4.8 1.6-9.8 2.3-14.8 2.1 8.5-6.8 13.9-17.2 13.9-28.9C79 21.8 62.2 5 41.5 5Z\"/></svg>"
  },
  {
    "id": "apple_music",
    "name": "Apple Music",
    "shortName": "Apple Music",
    "category": "global",
    "color": "#FA243C",
    "aliases": [
      "applemusic",
      "apple",
      "am",
      "itunes",
      "苹果音乐"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"62 62 388 388\"><defs><linearGradient id=\"am-grad\" x1=\"256\" x2=\"256\" y1=\"62\" y2=\"450\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#FB5C74\"/><stop offset=\"1\" stop-color=\"#FA233B\"/></linearGradient></defs><path d=\"M362 78.2c-1.2.1-12.2 2.1-13.6 2.3l-152.2 30.7h-.1c-4 .8-7.1 2.2-9.5 4.3-2.9 2.4-4.5 5.9-5.1 9.9-.1.9-.3 2.6-.3 5.1V321c0 4.5-.4 8.8-3.4 12.5s-6.7 4.8-11.1 5.7c-3.3.7-6.6 1.3-9.9 2-12.6 2.5-20.8 4.3-28.2 7.1-7.1 2.7-12.4 6.2-16.6 10.7-8.4 8.8-11.8 20.7-10.6 31.8 1 9.5 5.3 18.6 12.6 25.3 5 4.6 11.2 8 18.5 9.5 7.6 1.5 15.7 1 27.5-1.4 6.3-1.3 12.2-3.2 17.8-6.6 5.5-3.3 10.3-7.6 14-13 3.7-5.3 6.1-11.3 7.5-17.6 1.4-6.5 1.7-12.4 1.7-18.9v-165c0-8.8 2.5-11.2 9.6-12.9 0 0 126.5-25.5 132.4-26.7 8.2-1.6 12.1.8 12.1 9.4v112.8c0 4.5 0 9-3.1 12.7-3 3.7-6.7 4.8-11.1 5.7-3.3.7-6.6 1.3-9.9 2-12.6 2.5-20.8 4.3-28.2 7.1-7.1 2.7-12.4 6.2-16.6 10.7-8.4 8.8-12.1 20.7-10.9 31.8 1 9.5 5.6 18.6 12.9 25.3 5 4.6 11.2 7.9 18.5 9.4 7.6 1.5 15.7 1 27.5-1.4 6.3-1.3 12.2-3.2 17.8-6.5 5.5-3.3 10.3-7.6 14-13 3.7-5.3 6.1-11.3 7.5-17.6 1.4-6.5 1.4-12.4 1.4-18.9V91.7c-.1-8.8-4.7-14.2-12.9-13.5\" fill=\"url(#am-grad)\" fill-rule=\"evenodd\" clip-rule=\"evenodd\"/></svg>"
  },
  {
    "id": "spotify",
    "name": "Spotify",
    "shortName": "Spotify",
    "category": "global",
    "color": "#1DB954",
    "aliases": [
      "spotify",
      "sp",
      "声破天"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#1DB954\" d=\"M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12s12-5.4 12-12S18.66 0 12 0m5.521 17.34c-.24.359-.66.48-1.021.24c-2.82-1.74-6.36-2.101-10.561-1.141c-.418.122-.779-.179-.899-.539c-.12-.421.18-.78.54-.9c4.56-1.021 8.52-.6 11.64 1.32c.42.18.479.659.301 1.02m1.44-3.3c-.301.42-.841.6-1.262.3c-3.239-1.98-8.159-2.58-11.939-1.38c-.479.12-1.02-.12-1.14-.6s.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2m.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721c-.18-.601.18-1.2.72-1.381c4.26-1.26 11.28-1.02 15.721 1.621c.539.3.719 1.02.419 1.56c-.299.421-1.02.599-1.559.3\"/></svg>"
  },
  {
    "id": "youtube_music",
    "name": "YouTube Music",
    "shortName": "YT Music",
    "category": "global",
    "color": "#FF0000",
    "aliases": [
      "youtubemusic",
      "youtube",
      "ytm",
      "ytmusic",
      "yt"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 176 176\"><circle cx=\"88\" cy=\"88\" r=\"88\" fill=\"red\"/><path fill=\"#FFF\" d=\"M88 46c23.1 0 42 18.8 42 42s-18.8 42-42 42-42-18.8-42-42 18.9-42 42-42m0-4c-25.4 0-46 20.6-46 46s20.6 46 46 46 46-20.6 46-46-20.6-46-46-46\"/><path fill=\"#FFF\" d=\"m72 111 39-24-39-22z\"/></svg>"
  },
  {
    "id": "tidal",
    "name": "Tidal",
    "shortName": "Tidal",
    "category": "global",
    "color": "#06B6D4",
    "aliases": [
      "tidal",
      "td"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#06B6D4\" d=\"M12.012 3.992L8.008 7.996L4.004 3.992L0 7.996L4.004 12l4.004-4.004L12.012 12l-4.004 4.004l4.004 4.004l4.004-4.004L12.012 12l4.004-4.004zm4.03 4.004l3.979-3.979L24 7.996l-3.979 3.979z\"/></svg>"
  },
  {
    "id": "qobuz",
    "name": "Qobuz",
    "shortName": "Qobuz",
    "category": "global",
    "color": "#2563EB",
    "aliases": [
      "qobuz",
      "qb"
    ],
    "svg": "<svg viewBox=\"0 0 192 192\" xmlns=\"http://www.w3.org/2000/svg\" fill=\"none\"><path stroke=\"#2563EB\" stroke-linecap=\"round\" stroke-width=\"8\" d=\"M140.672 157.486a76.004 76.004 0 0 1-102.464-12.128 76.001 76.001 0 0 1 107.15-107.15 76.004 76.004 0 0 1 12.128 102.464\"/><path stroke=\"#2563EB\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-miterlimit=\"15\" stroke-width=\"8\" d=\"M124.807 142.105a54.364 54.364 0 1 1 17.296-17.296\"/><path stroke=\"#2563EB\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-miterlimit=\"15\" stroke-width=\"8\" d=\"M95.997 117.193c11.705 0 21.193-9.488 21.193-21.193 0-11.704-9.488-21.193-21.193-21.193-11.704 0-21.193 9.489-21.193 21.193 0 11.705 9.489 21.193 21.193 21.193Z\"/><path fill=\"#2563EB\" stroke=\"#2563EB\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-miterlimit=\"15\" stroke-width=\"3.799\" d=\"M95.997 98.103a2.103 2.103 0 1 0 0-4.205 2.103 2.103 0 0 0 0 4.205Z\"/><path fill=\"#2563EB\" d=\"m121.193 121.196 41.871 41.625Z\"/><path stroke=\"#2563EB\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-miterlimit=\"15\" stroke-width=\"12\" d=\"m121.193 121.196 41.871 41.625\"/></svg>"
  },
  {
    "id": "deezer",
    "name": "Deezer",
    "shortName": "Deezer",
    "category": "global",
    "color": "#A238FF",
    "aliases": [
      "deezer",
      "dz"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#A238FF\" d=\"M.693 10.024c.381 0 .693-1.256.693-2.807S1.074 4.41.693 4.41S0 5.666 0 7.217s.312 2.808.693 2.808ZM21.038 1.56c-.364 0-.684.805-.91 2.096C19.765 1.446 19.184 0 18.526 0c-.78 0-1.464 2.036-1.784 5c-.312-2.158-.788-3.536-1.325-3.536c-.745 0-1.386 2.704-1.62 6.472c-.442-1.932-1.083-3.145-1.793-3.145s-1.35 1.213-1.793 3.145c-.242-3.76-.874-6.463-1.628-6.463c-.537 0-1.013 1.378-1.325 3.535C6.938 2.036 6.262 0 5.474 0c-.658 0-1.247 1.447-1.602 3.665c-.217-1.291-.546-2.105-.91-2.105c-.675 0-1.221 2.807-1.221 6.272s.546 6.273 1.221 6.273c.277 0 .537-.476.736-1.273c.32 2.928.996 4.938 1.776 4.938c.606 0 1.143-1.204 1.507-3.11c.251 3.622.875 6.195 1.602 6.195c.46 0 .875-1.023 1.187-2.677C10.142 21.6 11 24 12.004 24s1.863-2.4 2.235-5.822c.312 1.654.727 2.677 1.186 2.677c.728 0 1.352-2.573 1.603-6.195c.364 1.906.9 3.11 1.507 3.11c.78 0 1.455-2.01 1.775-4.938c.208.797.46 1.273.737 1.273c.675 0 1.22-2.807 1.22-6.273c-.008-3.457-.553-6.272-1.23-6.272Zm2.269 8.464c.381 0 .693-1.256.693-2.807s-.312-2.807-.693-2.807s-.693 1.256-.693 2.807s.312 2.808.693 2.808Z\"/></svg>"
  },
  {
    "id": "soundcloud",
    "name": "SoundCloud",
    "shortName": "SoundCloud",
    "category": "global",
    "color": "#FF5500",
    "aliases": [
      "soundcloud",
      "sc"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#FF5500\" d=\"M23.999 14.165c-.052 1.796-1.612 3.169-3.4 3.169h-8.18a.68.68 0 0 1-.675-.683V7.862a.75.75 0 0 1 .452-.724s.75-.513 2.333-.513a5.36 5.36 0 0 1 2.763.755a5.43 5.43 0 0 1 2.57 3.54c.282-.08.574-.121.868-.12c.884 0 1.73.358 2.347.992s.948 1.49.922 2.373M10.721 8.421c.247 2.98.427 5.697 0 8.672a.264.264 0 0 1-.53 0c-.395-2.946-.22-5.718 0-8.672a.264.264 0 0 1 .53 0M9.072 9.448c.285 2.659.37 4.986-.006 7.655a.277.277 0 0 1-.55 0c-.331-2.63-.256-5.02 0-7.655a.277.277 0 0 1 .556 0m-1.663-.257c.27 2.726.39 5.171 0 7.904a.266.266 0 0 1-.532 0c-.38-2.69-.257-5.21 0-7.904a.266.266 0 0 1 .532 0m-1.647.77a26 26 0 0 1-.008 7.147a.272.272 0 0 1-.542 0a28 28 0 0 1 0-7.147a.275.275 0 0 1 .55 0m-1.67 1.769c.421 1.865.228 3.5-.029 5.388a.257.257 0 0 1-.514 0c-.21-1.858-.398-3.549 0-5.389a.272.272 0 0 1 .543 0Zm-1.655-.273c.388 1.897.26 3.508-.01 5.412c-.026.28-.514.283-.54 0c-.244-1.878-.347-3.54-.01-5.412a.283.283 0 0 1 .56 0m-1.668.911c.4 1.268.257 2.292-.026 3.572a.257.257 0 0 1-.514 0c-.241-1.262-.354-2.312-.023-3.572a.283.283 0 0 1 .563 0\"/></svg>"
  },
  {
    "id": "amazon_music",
    "name": "Amazon Music",
    "shortName": "Amazon Music",
    "category": "global",
    "color": "#25D1DA",
    "aliases": [
      "amazonmusic",
      "amazon",
      "amzn"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><path d=\"M56.9 148.6c13.7 0 23.8 7.7 29.1 20.8h1.1c8.2-14 18.1-20.8 30.8-20.8 20.8 0 33.4 17.5 33.4 45.6v68.5c0 2.1-1.5 3.6-3.6 3.6h-22.2c-2.1 0-3.6-1.5-3.6-3.6v-66.3c0-13.4-5.3-20.9-15.1-20.9-10.8 0-16.5 8.7-16.5 24.8v62.4c0 2.1-1.5 3.6-3.6 3.6H64.5c-2.1 0-3.6-1.5-3.6-3.6v-66.3c0-13.4-5.3-20.9-15.1-20.9-10.8 0-16.5 8.7-16.5 24.8v62.4c0 2.1-1.5 3.6-3.6 3.6H3.6c-2.1 0-3.6-1.5-3.6-3.6v-108c0-2.1 1.5-3.6 3.6-3.6h18.3c2.1 0 3.4 1.4 3.9 3.6l2.8 13.6h1.1c4.9-12.7 14.5-19.7 27.2-19.7m202 6.1v108c0 2.1-1.5 3.6-3.6 3.6H237c-2.2 0-3.4-1.4-3.9-3.6l-2.8-13.6h-1.1c-5 12.9-14.7 19.7-27.7 19.7-20.8 0-33.5-17-33.5-44.9v-69.2c0-2.1 1.5-3.6 3.6-3.6h22.2c2.1 0 3.6 1.5 3.6 3.6v67c0 13.2 5.3 20.4 15.2 20.4 11.1 0 16.9-8.3 16.9-24.2v-63.1c0-2.1 1.5-3.6 3.6-3.6h22.2c2-.2 3.6 1.4 3.6 3.5m72.3 29c-1.4-7.6-7.2-12.1-15.1-12.1s-13.2 4.2-13.2 10.3c0 5.7 4.2 9.3 12.7 11.5l16.2 4c20.1 5 28.7 16.5 28.7 33.7 0 21.7-18.6 37.7-43.4 37.7-22.6 0-41.4-11.8-44.7-36.8-.3-2.2.8-3.7 3-4.2l19.1-3.6c2.5-.5 3.9.6 4.4 3.6 1.9 12.1 8.6 17.9 18.1 17.9 8.7 0 14.8-4.6 14.8-12 0-7.2-4.3-11.1-13.3-13.3l-12.1-2.9c-24.4-5.9-32.3-17.7-32.3-33.8 0-22.5 18.6-35.1 41.7-35.1 24 0 37.8 12.3 42 30.1.6 2.5-.3 4-2.8 4.4l-19.9 3.3c-2 .4-3.7-.5-3.9-2.7m57.6-76.1c9.4 0 17.2 6.4 17.2 17.2 0 10.5-7.8 17.2-17.2 17.2s-17.2-6.6-17.2-17.2c0-10.8 7.8-17.2 17.2-17.2m-14.7 155v-108c0-2.1 1.5-3.6 3.6-3.6h22.2c2.1 0 3.6 1.5 3.6 3.6v108c0 2.1-1.5 3.6-3.6 3.6h-22.2c-2.1 0-3.6-1.5-3.6-3.6m137.8-32.5c-5 24.9-23.3 38.6-44.6 38.6-28.5 0-49.9-25.9-49.9-60.1 0-34.1 21.3-60 49.9-60 21.3 0 39.6 13.7 44.6 38.6.4 2.4-.7 3.9-2.9 4.3l-20.1 3.6c-2.2.4-3.6-.6-4.2-2.9-3-14-9.1-20.2-17.5-20.2-12.7 0-19.4 13-19.4 36.6 0 23.7 6.6 36.7 19.4 36.7 8.3 0 14.4-6.2 17.5-20.2.6-2.4 1.9-3.3 4.2-2.9l20.1 3.6c2.2.4 3.3 1.9 2.9 4.3m-137.2 94c1.4 3.2 5.4 3.2 11.6 1.9 16.6-3.6 37.7-3.9 41.3 1.1 3.5 5.1-4.2 24.8-13.2 39.2-3.3 5.5-4.7 9-1.9 11.6.7.8 1.7 1.1 2.8 1.2 3.3 0 7.6-3.3 11.6-7.1 8.7-7.6 15.5-17.3 19.2-28.2 3.7-10.5 5.5-25.3 1.7-31-3.7-5.4-18.3-9-29.5-8.9-11.8 0-23.1 2.9-33.4 8.3-6.3 3.6-12.1 7.5-10.2 11.9m-307.3-5.8c1 2.9 3.2 6.5 6.5 10.7 42.5 52.4 110.9 75.4 177 75.4 57.8 0 113.6-17.4 149-48.2 6.1-5.4 9.3-9.7 9.3-13 0-1.4-.6-2.5-1.5-3.6-3-3.2-7.6-.8-13.2 2.1-33 17.3-83.6 29.2-137.5 29.2-60.8 0-125.9-15.1-175.2-54.8-4.7-3.7-9.8-7.5-13.3-4.7-1.2 1-2.4 3-1.1 6.9\" style=\"fill:#25d1da\"/></svg>"
  },
  {
    "id": "bandcamp",
    "name": "Bandcamp",
    "shortName": "Bandcamp",
    "category": "global",
    "color": "#1DA0C3",
    "aliases": [
      "bandcamp",
      "bc"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#1DA0C3\" d=\"m0 18.75l7.437-13.5H24l-7.438 13.5z\"/></svg>"
  },
  {
    "id": "navidrome",
    "name": "Navidrome",
    "shortName": "Navidrome",
    "category": "selfhosted",
    "color": "#0084FF",
    "aliases": [
      "navidrome",
      "nd"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\"><circle cx=\"128\" cy=\"128\" r=\"122.8\" fill=\"#0084ff\" stroke=\"#fff\" stroke-width=\"10.4\"/><circle cx=\"128\" cy=\"128\" r=\"43.7\" fill=\"#0084ff\" stroke=\"#fff\" stroke-width=\"10\"/><path fill=\"none\" stroke=\"#fff\" stroke-width=\"10\" stroke-linecap=\"round\" d=\"M201.8 128c0 40.7-33 73.8-73.8 73.8M54.2 128c0-40.7 33-73.8 73.8-73.8M224.9 128c0 1.2 0 2.5-.1 3.7m-2.2 17.6c-9.7 43.3-48.4 75.6-94.6 75.6M31.1 128c0-1.1 0-2.2.1-3.3m1.8-16c9-44.2 48.1-77.6 95-77.6\"/><circle cx=\"128\" cy=\"128\" r=\"9\" fill=\"#fff\"/></svg>"
  },
  {
    "id": "subsonic",
    "name": "Subsonic",
    "shortName": "Subsonic",
    "category": "selfhosted",
    "color": "#F59E0B",
    "aliases": [
      "subsonic",
      "opensubsonic",
      "airsonic",
      "gonic"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 300 300\"><g fill=\"#F59E0B\" stroke=\"none\"><path d=\"M830 2529 c-13 -6 -28 -15 -32 -22 -4 -7 -5 -123 -1 -258 l6 -246 -27 -24 c-28 -24 -28 -24 -24 -139 l3 -115 -90 -44 -90 -43 -45 18 c-25 9 -68 19 -96 22 l-51 4 -1 -84 c0 -69 -6 -101 -37 -188 -20 -58 -40 -120 -45 -139 -11 -42 -14 -45 -77 -65 -56 -19 -82 -41 -66 -57 5 -5 34 -22 63 -37 49 -26 55 -32 66 -76 17 -65 39 -108 74 -146 16 -18 30 -34 30 -37 0 -2 -20 -29 -45 -59 -82 -102 -84 -173 -4 -194 65 -18 169 6 251 57 46 28 44 28 131 -1 301 -100 636 -168 931 -188 348 -24 635 25 844 144 170 97 316 295 338 457 l7 54 -89 -5 c-56 -3 -129 -17 -199 -36 -228 -65 -330 -83 -520 -91 -185 -8 -373 1 -403 19 -12 6 31 10 138 10 278 1 487 34 720 115 121 42 209 57 288 50 l73 -7 -6 29 c-30 132 -58 183 -159 291 -63 66 -163 142 -253 192 -25 13 -43 32 -45 44 -4 30 -64 26 -388 -25 -128 -21 -179 -23 -440 -23 -424 0 -451 13 -74 35 311 18 442 36 557 79 l58 22 -3 66 -3 66 -50 12 c-245 59 -240 58 -335 40 -130 -26 -230 -33 -344 -26 -88 6 -157 23 -144 36 3 2 94 8 204 14 109 5 221 16 247 23 l48 12 -23 21 c-63 58 -422 78 -581 33 -21 -5 -51 -25 -67 -42 -16 -18 -31 -29 -35 -26 -3 4 -12 80 -20 170 -28 317 -24 297 -58 309 -36 12 -74 12 -107 -1z m-307 -1313 c23 -59 18 -198 -8 -232 -13 -18 -15 -18 -37 4 -21 20 -23 32 -23 116 0 77 3 98 18 114 20 21 42 20 50 -2z m329 -13 c30 -35 39 -65 39 -128 0 -100 -43 -171 -89 -146 -30 16 -41 35 -52 89 -23 124 46 249 102 185z m455 -3 c114 -69 98 -343 -22 -366 -48 -9 -81 15 -111 79 -51 111 -12 268 76 300 23 8 23 8 57 -13z\" transform=\"translate(0.000000,300.000000) scale(0.100000,-0.100000)\"/></g></svg>"
  },
  {
    "id": "jellyfin",
    "name": "Jellyfin",
    "shortName": "Jellyfin",
    "category": "selfhosted",
    "color": "#8B5CF6",
    "aliases": [
      "jellyfin",
      "jf"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><linearGradient id=\"jf-a\" x1=\"97.508\" x2=\"522.069\" y1=\"308.135\" y2=\"63.019\" gradientTransform=\"matrix(1 0 0 -1 0 514)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" style=\"stop-color:#aa5cc3\"/><stop offset=\"1\" style=\"stop-color:#00a4dc\"/></linearGradient><path d=\"M256 196.2c-22.4 0-94.8 131.3-83.8 153.4s156.8 21.9 167.7 0-61.3-153.4-83.9-153.4\" style=\"fill:url(#jf-a)\"/><linearGradient id=\"jf-b\" x1=\"94.193\" x2=\"518.754\" y1=\"302.394\" y2=\"57.278\" gradientTransform=\"matrix(1 0 0 -1 0 514)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" style=\"stop-color:#aa5cc3\"/><stop offset=\"1\" style=\"stop-color:#00a4dc\"/></linearGradient><path d=\"M256 0C188.3 0-29.8 395.4 3.4 462.2s472.3 66 505.2 0S323.8 0 256 0m165.6 404.3c-21.6 43.2-309.3 43.8-331.1 0S211.7 101.4 256 101.4 443.2 361 421.6 404.3\" style=\"fill:url(#jf-b)\"/></svg>"
  },
  {
    "id": "emby",
    "name": "Emby",
    "shortName": "Emby",
    "category": "selfhosted",
    "color": "#52B54B",
    "aliases": [
      "emby"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\"><path d=\"m97.1 229.4 26.5 26.5L0 379.5l132.4 132.4 26.5-26.5L282.5 609l141.2-141.2-26.5-26.5L512 326.5 379.6 194.1l-26.5 26.5L229.5 97z\" style=\"fill:#52b54b\" transform=\"translate(0 -97)\"/><path d=\"M196.8 351.2v-193L366 254.7 281.4 303z\" style=\"fill:#fff\"/></svg>"
  },
  {
    "id": "plex",
    "name": "Plex",
    "shortName": "Plex",
    "category": "selfhosted",
    "color": "#E5A00D",
    "aliases": [
      "plex",
      "plexamp"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"70 70 372 372\"><path fill=\"#e5a00d\" d=\"M256 70H148l108 186-108 186h108l108-186z\"/></svg>"
  },
  {
    "id": "webdav",
    "name": "WebDAV",
    "shortName": "WebDAV",
    "category": "selfhosted",
    "color": "#0D9488",
    "aliases": [
      "webdav",
      "dav",
      "alist",
      "openlist"
    ],
    "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#0D9488\" d=\"M13.03 18c.05.7.21 1.38.47 2h-7c-1.5 0-2.81-.5-3.89-1.57C1.54 17.38 1 16.09 1 14.58q0-1.95 1.17-3.48C3.34 9.57 4 9.43 5.25 9.15c.42-1.53 1.25-2.77 2.5-3.72S10.42 4 12 4c1.95 0 3.6.68 4.96 2.04S19 9.05 19 11h.1c-.74.07-1.45.23-2.1.5V11c0-1.38-.5-2.56-1.46-3.54C14.56 6.5 13.38 6 12 6s-2.56.5-3.54 1.46C7.5 8.44 7 9.62 7 11h-.5c-.97 0-1.79.34-2.47 1.03c-.69.68-1.03 1.5-1.03 2.47s.34 1.79 1.03 2.5c.68.66 1.5 1 2.47 1zM19 13.5V12l-2.25 2.25L19 16.5V15a2.5 2.5 0 0 1 2.5 2.5c0 .4-.09.78-.26 1.12l1.09 1.09c.42-.63.67-1.39.67-2.21c0-2.21-1.79-4-4-4m0 6.5a2.5 2.5 0 0 1-2.5-2.5c0-.4.09-.78.26-1.12l-1.09-1.09c-.42.63-.67 1.39-.67 2.21c0 2.21 1.79 4 4 4V23l2.25-2.25L19 18.5z\"/></svg>"
  }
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
