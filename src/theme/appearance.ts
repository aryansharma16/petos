import { z } from "zod";
import { themeCss } from "./css";
import { generatePalettes } from "./generate";
import { DEFAULT_PRESET, PRESETS } from "./presets";

export const STORAGE_KEY = "petos-appearance";
export const CUSTOM_STYLE_ID = "petos-custom-theme";
export const CUSTOM_THEME = "custom";

/** Themes an admin published are named like this, after their database id. */
export const publishedThemeId = (id: string) => `p-${id}`;

/** Built-in presets have CSS in the page. Any other theme (your own colors, or a published theme) is made from its seeds. */
export const isBuiltIn = (theme: string) => PRESETS.some((preset) => preset.id === theme);

export const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i, "Use a color like #0F5238");

export const appearanceSchema = z.object({
  mode: z.enum(["light", "dark", "system"]),
  theme: z.string().regex(/^[a-z0-9-]{1,40}$/),
  seeds: z.object({ primary: hexColor, secondary: hexColor, tertiary: hexColor }),
});

export type Appearance = z.infer<typeof appearanceSchema>;

export const DEFAULT_APPEARANCE: Appearance = {
  mode: "system",
  theme: DEFAULT_PRESET.id,
  seeds: DEFAULT_PRESET.seeds,
};

export function parseAppearance(raw: string | null): Appearance {
  if (!raw) return DEFAULT_APPEARANCE;
  try {
    const result = appearanceSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : DEFAULT_APPEARANCE;
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

/** The stored value also carries ready-made CSS, so the head script needs no color math. */
export function serializeAppearance(appearance: Appearance) {
  const css = isBuiltIn(appearance.theme)
    ? undefined
    : themeCss(appearance.theme, generatePalettes(appearance.seeds));
  return JSON.stringify({ ...appearance, css });
}

/** Runs in <head> before the first paint. Keep in step with applyAppearance(). */
export const APPEARANCE_SCRIPT = `(function(){try{
var a=JSON.parse(localStorage.getItem("${STORAGE_KEY}")||"{}"),d=document,h=d.documentElement;
var dark=a.mode==="dark"||(a.mode!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);
h.classList.toggle("dark",dark);
if(a.theme)h.setAttribute("data-theme",a.theme);
if(a.css){var s=d.createElement("style");s.id="${CUSTOM_STYLE_ID}";s.textContent=a.css;d.head.appendChild(s)}
}catch(e){}})()`;
