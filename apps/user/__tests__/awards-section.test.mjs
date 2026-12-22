import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("home shows the awards section between metrics and portfolio", () => {
  assert.match(
    read("../app/(site)/page.tsx"),
    /<Metrics \/>\s*<AwardsSection \/>\s*<PortfolioSection/,
  );
});

test("award cards use the approved links and emblem files", () => {
  const source = read("../app/_components/AwardsSection.tsx");

  for (const [slug, image] of [
    [
      "2026-korea-trusted-innovation-award",
      "cbrain-award-trusted-innovation-2026.webp",
    ],
    [
      "2026-consumer-selection-brand-award",
      "cbrain-award-consumer-brand-2026.webp",
    ],
  ]) {
    assert.ok(source.includes(`"/blog/${slug}"`));
    assert.ok(source.includes(`"/images/${image}"`));
    assert.ok(
      existsSync(new URL(`../public/images/${image}`, import.meta.url)),
    );
  }
});
