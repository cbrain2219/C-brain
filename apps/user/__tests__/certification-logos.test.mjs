import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("certification logos keep the approved order, names, and alt text", () => {
  const source = read("../app/_components/CertificationLogos.tsx");
  let previousIndex = -1;

  for (const [file, alt] of [
    ["cbrain-cert-design-company.webp", "한국디자인진흥원 디자인전문회사 인증"],
    ["cbrain-cert-women-business.webp", "경기지방중소벤처기업청 여성기업 인증"],
    ["cbrain-cert-small-business.webp", "중소벤처기업부 중소기업 인증"],
  ]) {
    const index = source.indexOf(`"/images/${file}"`);

    assert.ok(index > previousIndex);
    previousIndex = index;
    assert.ok(source.includes(`alt: "${alt}"`));
    assert.ok(existsSync(new URL(`../public/images/${file}`, import.meta.url)));
  }
});

test("home awards and about intro both render the certification logos", () => {
  assert.match(
    read("../app/_components/AwardsSection.tsx"),
    /<CertificationLogos/,
  );
  assert.match(
    read("../app/(site)/about/page.tsx"),
    /전국 납품이 가능합니다\."\}\s*<\/p>\s*<\/div>\s*<CertificationLogos/,
  );
});
