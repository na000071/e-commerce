import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const palette = new Map(
  [...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6});/g)].map(([, name, hex]) => [name, hex]),
);

function luminance(name: string): number {
  const hex = palette.get(name);
  if (!hex) throw new Error(`Unknown colour: ${name}`);
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

test.each([
  ["brown", "ivory"],
  ["brown", "sand"],
  ["brown-soft", "ivory"],
  ["brown-soft", "sand"],
  ["olive", "ivory"],
  ["ivory", "olive-dark"],
  ["terracotta-dark", "ivory"],
  ["error", "ivory"],
  ["sand", "brown"],
])("%s text on %s meets WCAG AA (4.5:1)", (text, background) => {
  expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
});

test.each([
  ["control", "ivory"],
  ["terracotta", "ivory"],
])("%s on %s meets the 3:1 minimum for controls and large text", (colour, background) => {
  expect(contrast(colour, background)).toBeGreaterThanOrEqual(3);
});
