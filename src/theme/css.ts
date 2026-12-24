import { DEFAULT_PRESET, PRESETS } from "./presets";
import { THEME_TOKENS, type Palette, type ThemePalettes } from "./tokens";

function declarations(palette: Palette) {
  return THEME_TOKENS.map((token) => `--${token}:${palette[token]}`).join(";");
}

export function themeCss(id: string, { light, dark }: ThemePalettes) {
  const selector = `[data-theme="${id}"]`;
  return `${selector}{${declarations(light)}}${selector}.dark{${declarations(dark)}}`;
}

/** Rules for every preset. The default also covers pages with no theme set. */
export function presetsCss() {
  const { light, dark } = DEFAULT_PRESET.palettes;
  return (
    `:root{${declarations(light)}}:root.dark{${declarations(dark)}}` +
    PRESETS.map((p) => themeCss(p.id, p.palettes)).join("")
  );
}
