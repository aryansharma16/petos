/** Every color a preset or custom theme must provide, for each mode. */
export const THEME_TOKENS = [
  "background", "foreground",
  "card", "card-foreground",
  "sidebar",
  "muted", "muted-foreground",
  "accent", "accent-foreground",
  "border", "outline",
  "primary", "primary-foreground", "primary-hover",
  "primary-tint", "primary-tint-foreground",
  "secondary", "secondary-foreground",
  "secondary-container", "secondary-container-foreground",
  "tertiary", "tertiary-foreground",
  "tertiary-container", "tertiary-container-foreground",
] as const;

export type ThemeToken = (typeof THEME_TOKENS)[number];
export type Palette = Record<ThemeToken, string>;
export type ThemePalettes = { light: Palette; dark: Palette };
export type Seeds = { primary: string; secondary: string; tertiary: string };

/** Text/background pairs that must stay readable (WCAG AA, 4.5:1). */
export const READABLE_PAIRS: [text: ThemeToken, background: ThemeToken][] = [
  ["foreground", "background"],
  ["foreground", "sidebar"],
  ["card-foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "sidebar"],
  ["muted-foreground", "muted"],
  ["accent-foreground", "accent"],
  ["primary", "background"],
  ["primary", "card"],
  ["primary", "sidebar"],
  ["primary-foreground", "primary"],
  ["primary-foreground", "primary-hover"],
  ["primary-tint-foreground", "primary-tint"],
  ["secondary-foreground", "secondary"],
  ["secondary-container-foreground", "secondary-container"],
  ["tertiary-foreground", "tertiary"],
  ["tertiary-container-foreground", "tertiary-container"],
];
