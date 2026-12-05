import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WinterThemeProvider, WinterToggle, WinterSnowfield } from "../src/components/WinterEffects";

test("Winter toggle is a real accessible button; initial HTML is hydration safe", () => {
  const markup = renderToStaticMarkup(
    React.createElement(WinterThemeProvider, null,
      React.createElement(WinterToggle),
      React.createElement(WinterSnowfield),
    ),
  );
  assert.match(markup, /aria-label="Turn off snowfall and frost"/);
  assert.match(markup, /aria-pressed="true"/);
  assert.match(markup, /data-testid="vault-winter-toggle"/);
  assert.doesNotMatch(markup, /data-testid="winter-snow-field"/,
    "snow only mounts after client preference has been read");
});

test("Snow overlay cannot block taps; CSS respects reduced motion and mobile density", () => {
  const css = readFileSync("src/app/winter.css", "utf8");
  assert.match(css, /\.vault-snow-field\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.vault-snow-field\s*\{\s*display:\s*none !important;/);
  assert.match(css, /\.vault-snowflake:nth-child\(n \+ 20\)/);
  assert.match(css, /html\[data-vault-winter="on"\]/);
});

test("Winter UI stays client-only and offers persistent OFF setting", () => {
  const component = readFileSync("src/components/WinterEffects.tsx", "utf8");
  assert.ok(component.startsWith('"use client";'));
  assert.match(component, /localStorage\.getItem\(PREFERENCE_KEY\)/);
  assert.match(component, /localStorage\.setItem\(PREFERENCE_KEY/);
  assert.match(component, /visibilitychange/);
  assert.match(component, /aria-hidden="true"/);
});
