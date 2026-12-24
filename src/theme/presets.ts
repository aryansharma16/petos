import { generatePalettes } from "./generate";
import type { Seeds, ThemePalettes } from "./tokens";

export type ThemePreset = { id: string; name: string; seeds: Seeds; palettes: ThemePalettes };

/** The default theme: exact values from docs/design/UI_petos.html, not generated. */
const petos: ThemePreset = {
  id: "petos",
  name: "PetOS Green",
  seeds: { primary: "#0f5238", secondary: "#4c6357", tertiary: "#713638" },
  palettes: {
    light: {
      background: "#f8faf6",
      foreground: "#191c1a",
      card: "#ffffff",
      "card-foreground": "#191c1a",
      sidebar: "#f2f4f0",
      muted: "#eceeea",
      "muted-foreground": "#404943",
      accent: "#e7e9e5",
      "accent-foreground": "#191c1a",
      border: "#dce1dc",
      outline: "#707973",
      primary: "#0f5238",
      "primary-foreground": "#ffffff",
      "primary-hover": "#2d6a4f",
      "primary-tint": "#eaf4ee",
      "primary-tint-foreground": "#0f5238",
      secondary: "#4c6357",
      "secondary-foreground": "#ffffff",
      "secondary-container": "#cfe9d8",
      "secondary-container-foreground": "#1f352a",
      tertiary: "#713638",
      "tertiary-foreground": "#ffffff",
      "tertiary-container": "#ffdad9",
      "tertiary-container-foreground": "#541f22",
    },
    dark: {
      background: "#111412",
      foreground: "#e1e3df",
      // The mockup's lowest surface is darker than the page, so cards use the raised one.
      card: "#1d201e",
      "card-foreground": "#e1e3df",
      sidebar: "#191c1a",
      muted: "#272b28",
      "muted-foreground": "#bfc9c1",
      accent: "#323633",
      "accent-foreground": "#e1e3df",
      border: "#404943",
      outline: "#8a938c",
      primary: "#95d4b3",
      "primary-foreground": "#003824",
      "primary-hover": "#a8e7c5",
      "primary-tint": "#193528",
      "primary-tint-foreground": "#95d4b3",
      secondary: "#b3ccbd",
      "secondary-foreground": "#1f352a",
      "secondary-container": "#354c3f",
      "secondary-container-foreground": "#cfe9d8",
      tertiary: "#ffb3b3",
      "tertiary-foreground": "#541f22",
      "tertiary-container": "#733334",
      "tertiary-container-foreground": "#ffdad9",
    },
  },
};

function preset(id: string, name: string, seeds: Seeds): ThemePreset {
  return { id, name, seeds, palettes: generatePalettes(seeds) };
}

/** To add a theme, add one line here. */
export const PRESETS: ThemePreset[] = [
  petos,
  preset("ocean", "Ocean", { primary: "#0b4f71", secondary: "#4b6273", tertiary: "#5e4b8b" }),
  preset("terracotta", "Terracotta", { primary: "#8c3b1f", secondary: "#6f5b4e", tertiary: "#5c6130" }),
  preset("plum", "Plum", { primary: "#6a2c70", secondary: "#665a6f", tertiary: "#8a3b4a" }),
  preset("graphite", "Graphite", { primary: "#30363d", secondary: "#5b5f66", tertiary: "#3b5b7a" }),
];

export const DEFAULT_PRESET = petos;
