// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

/**
 * The 16 colors an account can have: a pale tint with vivid text for light mode, and a deep tint with light, vivid text
 * for dark mode. Settings store the names, so the order and the values can change. Text has a contrast of at least
 * 4.5:1 in light mode and 6:1 in dark mode (test/unit/palette.test.js).
 */
export const PALETTE = {
  red: { light: { bg: "#f8e2e2", fg: "#c91d1d" }, dark: { bg: "#3b1c1c", fg: "#ed8484" } },
  orange: { light: { bg: "#f8ebe2", fg: "#a85113" }, dark: { bg: "#3b291c", fg: "#ed975a" } },
  amber: { light: { bg: "#f8f0e2", fg: "#92610c" }, dark: { bg: "#3b301c", fg: "#eda221" } },
  yellow: { light: { bg: "#f8f4e2", fg: "#806c07" }, dark: { bg: "#3b361c", fg: "#f2cc0d" } },
  lime: { light: { bg: "#f1f8e2", fg: "#587915" }, dark: { bg: "#313b1c", fg: "#9dd926" } },
  green: { light: { bg: "#e4f8e2", fg: "#277c1f" }, dark: { bg: "#1e3b1c", fg: "#49cf3d" } },
  teal: { light: { bg: "#e2f8f4", fg: "#1a7a67" }, dark: { bg: "#1c3b35", fg: "#2dd2b1" } },
  cyan: { light: { bg: "#e2f5f8", fg: "#137786" }, dark: { bg: "#1c373b", fg: "#20c6df" } },
  sky: { light: { bg: "#e2f0f8", fg: "#126fa5" }, dark: { bg: "#1c303b", fg: "#57b6ec" } },
  blue: { light: { bg: "#e2eaf8", fg: "#205fdd" }, dark: { bg: "#1c263b", fg: "#7ea3ed" } },
  indigo: { light: { bg: "#e2e3f8", fg: "#5054d3" }, dark: { bg: "#1c1d3b", fg: "#9598e4" } },
  violet: { light: { bg: "#e9e2f8", fg: "#7246d8" }, dark: { bg: "#251c3b", fg: "#aa90e7" } },
  purple: { light: { bg: "#f1e2f8", fg: "#9732ca" }, dark: { bg: "#311c3b", fg: "#c58be2" } },
  pink: { light: { bg: "#f8e2ef", fg: "#bd217c" }, dark: { bg: "#3b1c2e", fg: "#e983bf" } },
  brown: { light: { bg: "#f4ede6", fg: "#8b613c" }, dark: { bg: "#392a1d", fg: "#caa584" } },
  slate: { light: { bg: "#eaedf1", fg: "#596b85" }, dark: { bg: "#242a32", fg: "#9ca9bd" } },
};
