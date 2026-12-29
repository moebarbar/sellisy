import { neonTheme } from "./neon-theme";
import { silkTheme } from "./silk-theme";
import { auroraTheme } from "./aurora-theme";
import { emberTheme } from "./ember-theme";
import { frostTheme } from "./frost-theme";
import { midnightTheme } from "./midnight-theme";
import { launchTheme } from "./launch-theme";
import { sublevelTheme } from "./sublevel-theme";
import { bioTheme } from "./bio-theme";
import { catalogTheme } from "./catalog-theme";
import { launchpadTheme } from "./launchpad-theme";
import { paperTheme } from "./paper-theme";
import { bentoTheme } from "./bento-theme";
import { academyTheme } from "./academy-theme";
import { atelierTheme } from "./atelier-theme";
import { zineTheme } from "./zine-theme";
import type { StorefrontTheme } from "../theme-types";

export const themes: Record<string, StorefrontTheme> = {
  neon: neonTheme,
  silk: silkTheme,
  aurora: auroraTheme,
  ember: emberTheme,
  frost: frostTheme,
  midnight: midnightTheme,
  launch: launchTheme,
  sublevel: sublevelTheme,
  bio: bioTheme,
  catalog: catalogTheme,
  launchpad: launchpadTheme,
  paper: paperTheme,
  bento: bentoTheme,
  academy: academyTheme,
  atelier: atelierTheme,
  zine: zineTheme,
};

export function getTheme(key: string): StorefrontTheme | undefined {
  return themes[key];
}

export {
  neonTheme,
  silkTheme,
  auroraTheme,
  emberTheme,
  frostTheme,
  midnightTheme,
  launchTheme,
  sublevelTheme,
  bioTheme,
  catalogTheme,
  launchpadTheme,
  paperTheme,
  bentoTheme,
  academyTheme,
  atelierTheme,
  zineTheme,
};
