import { Contrast, Hct, argbFromHex } from "@material/material-color-utilities";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CUSTOM_THEME,
  DEFAULT_APPEARANCE,
  parseAppearance,
  serializeAppearance,
} from "@/theme/appearance";
import { generatePalettes } from "@/theme/generate";
import { PRESETS } from "@/theme/presets";
import { READABLE_PAIRS, THEME_TOKENS, type ThemePalettes } from "@/theme/tokens";

const ratio = (a: string, b: string) =>
  Contrast.ratioOfTones(Hct.fromInt(argbFromHex(a)).tone, Hct.fromInt(argbFromHex(b)).tone);

function unreadable(palettes: ThemePalettes) {
  return (["light", "dark"] as const).flatMap((mode) =>
    READABLE_PAIRS.filter(([text, bg]) => ratio(palettes[mode][text], palettes[mode][bg]) < 4.5).map(
      ([text, bg]) => `${mode}: ${text} on ${bg}`,
    ),
  );
}

describe("theme palettes", () => {
  it.each(PRESETS)("$name is readable and complete", ({ palettes }) => {
    expect(unreadable(palettes)).toEqual([]);
    for (const mode of [palettes.light, palettes.dark]) {
      expect(Object.keys(mode).sort()).toEqual([...THEME_TOKENS].sort());
    }
  });

  it("stays readable for any picked colors", () => {
    // A fixed sequence, so a failure can be repeated.
    let state = 42;
    const color = () => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return `#${(state % 0x1000000).toString(16).padStart(6, "0")}`;
    };
    const edge = ["#000000", "#ffffff", "#ffff00", "#00ffff", "#ff0000", "#0000ff", "#808080"];
    const primaries = [...edge, ...Array.from({ length: 300 }, color)];
    for (const primary of primaries) {
      const seeds = { primary, secondary: color(), tertiary: color() };
      expect(unreadable(generatePalettes(seeds)), JSON.stringify(seeds)).toEqual([]);
    }
  });

  it("keeps a picked color exactly when it is dark enough", () => {
    const seeds = { primary: "#123456", secondary: "#4c6357", tertiary: "#713638" };
    expect(generatePalettes(seeds).light.primary).toBe("#123456");
  });
});

describe("status colors", () => {
  it("are readable in both modes", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const blocks = [css.match(/:root \{([^}]*)\}/)![1], css.match(/:root\.dark \{([^}]*)\}/)![1]];
    blocks.forEach((block, index) => {
      const vars = Object.fromEntries([...block.matchAll(/--([a-z-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
      const card = PRESETS[0].palettes[index ? "dark" : "light"].card;
      for (const name of ["success", "warning", "info", "beta", "destructive"]) {
        expect(ratio(vars[name], card), name).toBeGreaterThanOrEqual(4.5);
        expect(ratio(vars[`${name}-container-foreground`], vars[`${name}-container`]), name).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
});

describe("saved appearance", () => {
  it("survives saving and loading", () => {
    const custom = { ...DEFAULT_APPEARANCE, mode: "dark" as const, theme: CUSTOM_THEME };
    expect(parseAppearance(serializeAppearance(custom))).toEqual(custom);
  });

  it.each([null, "", "{", "[]", '{"mode":"neon"}', '{"mode":"dark","theme":"x\\"]{}","seeds":{}}'])(
    "falls back to the default for %s",
    (raw) => expect(parseAppearance(raw)).toEqual(DEFAULT_APPEARANCE),
  );
});
