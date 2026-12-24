import {
  argbFromHex,
  Hct,
  hexFromArgb,
  TonalPalette,
} from "@material/material-color-utilities";
import type { Palette, Seeds, ThemePalettes } from "./tokens";

/** Darkest-enough tone for a brand color to be readable as text on light surfaces. */
const MAX_LIGHT_TONE = 42;

/** Builds full light and dark palettes from three picked colors. */
export function generatePalettes(seeds: Seeds): ThemePalettes {
  const primary = role(seeds.primary);
  const secondary = role(seeds.secondary);
  const tertiary = role(seeds.tertiary);
  const neutral = surface(seeds.primary, 4);
  const neutralVariant = surface(seeds.primary, 8);

  const light: Palette = {
    background: neutral(98),
    foreground: neutral(10),
    card: neutral(100),
    "card-foreground": neutral(10),
    sidebar: neutral(96),
    muted: neutral(94),
    "muted-foreground": neutralVariant(30),
    accent: neutral(92),
    "accent-foreground": neutral(10),
    border: neutralVariant(88),
    outline: neutralVariant(48),
    primary: primary.solid,
    "primary-foreground": "#ffffff",
    "primary-hover": primary.hover,
    "primary-tint": primary.tone(95),
    "primary-tint-foreground": primary.tone(30),
    secondary: secondary.solid,
    "secondary-foreground": "#ffffff",
    "secondary-container": secondary.tone(90),
    "secondary-container-foreground": secondary.tone(20),
    tertiary: tertiary.solid,
    "tertiary-foreground": "#ffffff",
    "tertiary-container": tertiary.tone(90),
    "tertiary-container-foreground": tertiary.tone(20),
  };

  const dark: Palette = {
    background: neutral(6),
    foreground: neutral(90),
    card: neutral(12),
    "card-foreground": neutral(90),
    sidebar: neutral(10),
    muted: neutral(17),
    "muted-foreground": neutralVariant(80),
    accent: neutral(22),
    "accent-foreground": neutral(90),
    border: neutralVariant(30),
    outline: neutralVariant(60),
    primary: primary.tone(80),
    "primary-foreground": primary.tone(20),
    "primary-hover": primary.tone(88),
    "primary-tint": primary.tone(20),
    "primary-tint-foreground": primary.tone(85),
    secondary: secondary.tone(80),
    "secondary-foreground": secondary.tone(20),
    "secondary-container": secondary.tone(30),
    "secondary-container-foreground": secondary.tone(90),
    tertiary: tertiary.tone(80),
    "tertiary-foreground": tertiary.tone(20),
    "tertiary-container": tertiary.tone(30),
    "tertiary-container-foreground": tertiary.tone(90),
  };

  return { light, dark };
}

function role(hex: string) {
  const hct = Hct.fromInt(argbFromHex(hex));
  const palette = TonalPalette.fromHct(hct);
  const tone = (t: number) => hexFromArgb(palette.tone(t));
  // Keep the exact picked color whenever it is dark enough to be readable.
  const usable = hct.tone <= MAX_LIGHT_TONE;
  const base = usable ? hct.tone : MAX_LIGHT_TONE;
  return {
    tone,
    solid: usable ? hex.toLowerCase() : tone(MAX_LIGHT_TONE),
    hover: tone(base > 30 ? base - 8 : base + 10),
  };
}

function surface(hex: string, maxChroma: number) {
  const hct = Hct.fromInt(argbFromHex(hex));
  const palette = TonalPalette.fromHueAndChroma(hct.hue, Math.min(hct.chroma, maxChroma));
  return (t: number) => hexFromArgb(palette.tone(t));
}
