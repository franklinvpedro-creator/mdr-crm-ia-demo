import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
const css = readFileSync("src/tema.css", "utf8");
const lum = (hex: string) => {
  hex = hex.replace("#", "");
  if (hex.length === 3)
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  const rgb = [0, 2, 4]
    .map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
};
const ratio = (a: string, b: string) => {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
for (const [theme, block] of css
  .split("}")
  .filter((b) => b.includes("--text:"))
  .map((b, i) => [i ? "dark" : "light", b])) {
  const tokens = Object.fromEntries(
    [...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  it(`${theme}: texto normal e badges atingem contraste AA`, () => {
    for (const fg of ["text", "muted"])
      for (const bg of ["bg", "surface", "surface-2", "incoming", "outgoing"])
        expect(
          ratio(tokens[fg], tokens[bg]),
          `${theme} ${fg}/${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
    for (const color of ["primary", "gold", "danger", "amber"])
      expect(
        ratio(tokens[color], tokens[color + "-soft"]),
        `${theme} ${color}`,
      ).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokens["primary-ink"], tokens.primary)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(ratio(tokens["feature-ink"], tokens.feature)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokens["feature-muted"], tokens.feature)).toBeGreaterThanOrEqual(4.5);
  });
}
