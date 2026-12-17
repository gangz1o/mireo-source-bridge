import React from "react";

import {
  CORE_PLATFORM_IDS,
  PLATFORM_CATEGORIES,
  getPlatformDataUri,
  getPlatformMeta,
  getPlatformSvgHtml,
  listRegisteredPlatforms,
  registerPlatformIcon,
  resolvePlatformIcon,
} from "../lib/platformIconRegistry";

export {
  CORE_PLATFORM_IDS as PLATFORM_IDS,
  PLATFORM_CATEGORIES,
  getPlatformDataUri,
  getPlatformMeta,
  getPlatformSvgHtml,
  listRegisteredPlatforms,
  registerPlatformIcon,
  resolvePlatformIcon,
};

export const PLATFORM_META = Object.fromEntries(
  listRegisteredPlatforms().map((p) => [p.id, p])
);

/**
 * Renders the bare official-style SVG icon for any music/media platform ID or alias.
 * Falls back to a minimalist bare music-note icon when unmatched.
 * Intentionally has NO background fill, border, or rounded container box.
 */
export function PlatformIcon({
  id,
  size = 18,
  allowSubstring = false,
  className = "",
  title,
}) {
  const meta = getPlatformMeta(id, { allowSubstring });
  const src = getPlatformDataUri(id, { allowSubstring });

  return (
    <img
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      title={title ?? meta.name}
      draggable={false}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 select-none object-contain ${className}`.trim()}
    />
  );
}
