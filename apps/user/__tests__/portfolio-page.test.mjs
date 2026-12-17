import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const contentPath = new URL("../app/_content/portfolio.ts", import.meta.url);
const galleryPath = new URL(
  "../app/(site)/portfolio/PortfolioGallery.tsx",
  import.meta.url,
);
const listPagePath = new URL(
  "../app/(site)/portfolio/page.tsx",
  import.meta.url,
);
const homePagePath = new URL("../app/(site)/page.tsx", import.meta.url);
const landingPortfolioPath = new URL(
  "../app/_components/PortfolioSection.tsx",
  import.meta.url,
);
const landingStylesPath = new URL("../app/page.module.css", import.meta.url);
const detailPagePath = new URL(
  "../app/(site)/portfolio/[category]/[slug]/page.tsx",
  import.meta.url,
);
const detailStylesPath = new URL(
  "../app/(site)/portfolio/[category]/[slug]/page.module.css",
  import.meta.url,
);
const iconPath = new URL("../components/Icon.tsx", import.meta.url);
const nextConfigPath = new URL("../next.config.js", import.meta.url);
const stylesPath = new URL(
  "../app/(site)/portfolio/page.module.css",
  import.meta.url,
);

test("portfolio category hover excludes the active tab", async () => {
  const styles = await readFile(stylesPath, "utf8");

  assert.match(styles, /\.categoryButton:not\(\.categoryButtonActive\):hover/);
  assert.doesNotMatch(styles, /\.categoryButton:hover/);
});

test("portfolio active category underline stays visible while overlapping the rail", async () => {
  const styles = await readFile(stylesPath, "utf8");
  const categoryNavStyle = styles.match(/\.categoryNav\s*\{[\s\S]*?\}/)?.[0];

  assert.match(
    categoryNavStyle ?? "",
    /background:\s*linear-gradient\(var\(--landing-gray-100\), var\(--landing-gray-100\)\)[\s\S]*center bottom\s*\/\s*calc\(100% - 40px\) 1px no-repeat;/,
  );
  assert.doesNotMatch(categoryNavStyle ?? "", /border-bottom:/);

  assert.match(
    styles,
    /\.categoryButtonActive::after\s*\{[\s\S]*?bottom:\s*0;/,
  );
});

test("portfolio work content keeps a 32px gap up to its 1080px max width", async () => {
  const styles = await readFile(stylesPath, "utf8");
  const workInnerStyle = styles.match(/\.workInner\s*\{[\s\S]*?\}/)?.[0];

  assert.match(workInnerStyle ?? "", /gap:\s*32px;/);
});

test("portfolio work title follows the active category", async () => {
  const [gallery, listPage] = await Promise.all([
    readFile(galleryPath, "utf8"),
    readFile(listPagePath, "utf8"),
  ]);

  assert.doesNotMatch(listPage, /브로슈어 · 카탈로그 제작물/);
  assert.match(
    gallery,
    /const activeCategory = categories\.find\([\s\S]*?category\.id === activeCategoryId/,
  );
  assert.match(gallery, /<h2 id="portfolio-work-title">/);
  assert.match(
    gallery,
    /\{`\$\{activeCategory\?\.label \?\? "포트폴리오"\} 제작물`\}/,
  );
});

test("portfolio grid keeps three columns from the 960px breakpoint", async () => {
  const [gallery, styles] = await Promise.all([
    readFile(galleryPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);
  const threeColumnStart = styles.indexOf("@media (min-width: 960px)");
  const nextBreakpointStart = styles.indexOf(
    "@media (min-width: 980px)",
    threeColumnStart,
  );
  const threeColumnStyles = styles.slice(threeColumnStart, nextBreakpointStart);

  assert.notEqual(threeColumnStart, -1);
  assert.notEqual(nextBreakpointStart, -1);
  assert.match(
    threeColumnStyles,
    /\.portfolioGrid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/,
  );
  assert.match(gallery, /"\(min-width: 960px\) 442px, 420px"/);
  assert.match(gallery, /quality=\{90\}/);
  assert.match(gallery, /sizes=\{portfolioThumbnailSizes\}/);
  assert.match(gallery, /maxSourceWidth=\{THUMBNAIL_MAX_SOURCE_WIDTH\}/);
});

test("portfolio hero keeps frame padding without a fixed hero height", async () => {
  const styles = await readFile(stylesPath, "utf8");
  const baseHero = styles.match(/\.hero\s*\{[\s\S]*?\}/)?.[0] ?? "";
  const baseHeroContent =
    styles.match(/\.heroContent\s*\{[\s\S]*?\}/)?.[0] ?? "";
  const foldStart = styles.indexOf("@media (min-width: 640px)");
  const desktopStart = styles.indexOf("@media (min-width: 1080px)");
  const pcStart = styles.indexOf("@media (min-width: 1440px)", desktopStart);

  assert.notEqual(foldStart, -1);
  assert.notEqual(desktopStart, -1);
  assert.notEqual(pcStart, -1);

  const foldStyles = styles.slice(foldStart, desktopStart);
  const desktopStyles = styles.slice(desktopStart, pcStart);
  const pcStyles = styles.slice(pcStart);

  assert.doesNotMatch(baseHero, /min-height:/);
  assert.match(
    baseHeroContent,
    /padding:\s*var\(--site-page-top-offset, 124px\) 0 72px;/,
  );
  assert.doesNotMatch(foldStyles, /\.hero\s*\{[\s\S]*?min-height:/);
  assert.match(
    desktopStyles,
    /\.heroContent\s*\{[\s\S]*?width:\s*min\(100%, 1080px\);[\s\S]*?padding:\s*var\(--site-page-top-offset, 124px\) 80px 72px;/,
  );
  assert.match(
    pcStyles,
    /\.heroContent\s*\{[\s\S]*?width:\s*1360px;[\s\S]*?padding:\s*var\(--site-page-top-offset, 124px\) 0 104px;/,
  );
});

test("portfolio landing tabs filter cards on click", async () => {
  const landingPortfolio = await readFile(landingPortfolioPath, "utf8");

  assert.match(landingPortfolio, /"use client";/);
  assert.match(landingPortfolio, /useState<PortfolioCategoryId>/);
  assert.match(landingPortfolio, /handleCategoryClick/);
  assert.match(landingPortfolio, /setActiveCategoryId\(categoryId\)/);
  assert.match(landingPortfolio, /aria-pressed=\{isActive\}/);
  assert.match(landingPortfolio, /activePortfolioItems\.map/);
});

test("landing portfolio requests enough source pixels for its cover crop", async () => {
  const landingPortfolio = await readFile(landingPortfolioPath, "utf8");

  assert.match(landingPortfolio, /quality=\{90\}/);
  assert.match(landingPortfolio, /\(min-width: 1440px\) 684px/);
  assert.match(landingPortfolio, /\(min-width: 1080px\) 876px/);
  assert.match(landingPortfolio, /\(min-width: 640px\) 606px, 450px/);
  assert.match(landingPortfolio, /sizes=\{portfolioCoverImageSizes\}/);
  assert.match(
    landingPortfolio,
    /maxSourceWidth=\{THUMBNAIL_MAX_SOURCE_WIDTH\}/,
  );
});

test("landing portfolio hover shows plain content with responsive line limits", async () => {
  const [landingPortfolio, landingStyles] = await Promise.all([
    readFile(landingPortfolioPath, "utf8"),
    readFile(landingStylesPath, "utf8"),
  ]);
  const overlayMarkup =
    landingPortfolio.match(
      /<div className=\{styles\.portfolioOverlay\}>[\s\S]*?<\/div>/,
    )?.[0] ?? "";
  const descriptionStyle =
    landingStyles.match(/\.portfolioOverlay p\s*\{[\s\S]*?\}/)?.[0] ?? "";
  const tabletStart = landingStyles.indexOf("@media (min-width: 640px)");
  const desktopStart = landingStyles.indexOf("@media (min-width: 1080px)");
  const pcStart = landingStyles.indexOf(
    "@media (min-width: 1440px)",
    desktopStart,
  );
  const tabletStyles = landingStyles.slice(tabletStart, desktopStart);
  const desktopStyles = landingStyles.slice(desktopStart, pcStart);

  assert.match(overlayMarkup, /<h3>\{item\.client\}<\/h3>/);
  assert.match(overlayMarkup, /<p>\{item\.description\}<\/p>/);
  assert.doesNotMatch(overlayMarkup, /<p>\{item\.title\}<\/p>/);
  assert.match(descriptionStyle, /display:\s*-webkit-box;/);
  assert.match(descriptionStyle, /overflow:\s*hidden;/);
  assert.match(descriptionStyle, /-webkit-box-orient:\s*vertical;/);
  assert.match(descriptionStyle, /-webkit-line-clamp:\s*6;/);
  assert.match(
    tabletStyles,
    /\.portfolioOverlay p\s*\{[\s\S]*?-webkit-line-clamp:\s*8;/,
  );
  assert.match(
    desktopStyles,
    /\.portfolioOverlay p\s*\{[\s\S]*?-webkit-line-clamp:\s*10;/,
  );
});

test("portfolio detail returns to the landing section when opened from the landing page", async () => {
  const [content, detailPage, homePage, landingPortfolio] = await Promise.all([
    readFile(contentPath, "utf8"),
    readFile(detailPagePath, "utf8"),
    readFile(homePagePath, "utf8"),
    readFile(landingPortfolioPath, "utf8"),
  ]);

  assert.match(
    content,
    /export const landingPortfolioCategorySearchParam = "portfolioCategory";/,
  );
  assert.match(content, /type PortfolioDetailSource = "landing"/);
  assert.match(
    content,
    /return `\/\?\$\{landingPortfolioCategorySearchParam\}=\$\{categoryId\}#portfolio`;/,
  );
  assert.match(
    landingPortfolio,
    /getPortfolioDetailHref\(item, "landing"\)/,
  );
  assert.match(homePage, /getPortfolioCategoryIdFromValue/);
  assert.match(homePage, /landingPortfolioCategorySearchParam/);
  assert.match(
    homePage,
    /<PortfolioSection[\s\S]*initialCategoryId=\{initialPortfolioCategoryId\}[\s\S]*items=\{publishedPortfolioItems\}[\s\S]*\/>/,
  );
  assert.match(landingPortfolio, /initialCategoryId\?: PortfolioCategoryId/);
  assert.match(landingPortfolio, /landingPortfolioScrollStorageKey/);
  assert.match(landingPortfolio, /window\.sessionStorage\.setItem/);
  assert.match(
    landingPortfolio,
    /try \{[\s\S]*?window\.sessionStorage\.setItem/,
  );
  assert.match(
    landingPortfolio,
    /try \{[\s\S]*?window\.sessionStorage\.getItem/,
  );
  assert.match(
    landingPortfolio,
    /try \{[\s\S]*?window\.sessionStorage\.removeItem/,
  );
  assert.match(landingPortfolio, /catch \{/);
  assert.match(landingPortfolio, /window\.scrollTo/);
  assert.match(landingPortfolio, /onClick=\{saveLandingPortfolioScroll\}/);
  assert.match(detailPage, /from\?: string \| string\[\]/);
  assert.match(
    detailPage,
    /getPortfolioDetailSourceFromValue\(\s*resolvedSearchParams\?\.from,\s*\)/,
  );
  assert.match(
    detailPage,
    /getPortfolioListHref\(item\.categoryId, detailSource\)/,
  );
});

test("portfolio detail route validates the category segment", async () => {
  const [content, detailPage, gallery] = await Promise.all([
    readFile(contentPath, "utf8"),
    readFile(detailPagePath, "utf8"),
    readFile(galleryPath, "utf8"),
  ]);

  assert.match(content, /export const portfolioCategorySlugs = \{/);
  assert.match(content, /export function getPortfolioCategoryIdFromSlug/);
  assert.match(content, /export function getPortfolioDetailPath/);
  assert.match(detailPage, /category: string/);
  assert.match(detailPage, /getPortfolioCategoryIdFromSlug\(category\)/);
  assert.match(detailPage, /detail\.item\.categoryId !== categoryId/);
  assert.match(gallery, /getPortfolioDetailHref\(item\)/);
});

test("portfolio cards expose semantic project markup and descriptive alt text", async () => {
  const content = await readFile(contentPath, "utf8");
  const gallery = await readFile(galleryPath, "utf8");
  const landingPortfolio = await readFile(landingPortfolioPath, "utf8");

  assert.match(content, /imageAlt: string/);
  assert.doesNotMatch(content, /export function getPortfolioImageAlt/);
  assert.doesNotMatch(content, /function createDetailImages/);
  assert.doesNotMatch(content, /detailImageSources/);
  assert.match(gallery, /<ul className=\{styles\.portfolioGrid\}>/);
  assert.match(gallery, /<li[^>]*>/);
  assert.match(gallery, /<article>/);
  assert.match(gallery, /<figure[^>]*>/);
  assert.match(gallery, /<figcaption[^>]*>/);
  assert.match(gallery, /alt=\{item\.imageAlt\}/);
  assert.match(landingPortfolio, /alt=\{item\.imageAlt\}/);
});

test("portfolio filtered list keeps a clear empty state", async () => {
  const [gallery, listStyles] = await Promise.all([
    readFile(galleryPath, "utf8"),
    readFile(stylesPath, "utf8"),
  ]);

  assert.match(gallery, /activeItems\.length > 0/);
  assert.match(gallery, /등록된 포트폴리오가 없습니다\./);
  assert.match(listStyles, /\.emptyState/);
});

test("portfolio landing, list, and detail use DB content through the server loader", async () => {
  const [listPage, detailPage, homePage, landingPortfolio, content] = await Promise.all([
    readFile(listPagePath, "utf8"),
    readFile(detailPagePath, "utf8"),
    readFile(homePagePath, "utf8"),
    readFile(landingPortfolioPath, "utf8"),
    readFile(contentPath, "utf8"),
  ]);

  for (const source of [listPage, detailPage, homePage, landingPortfolio]) {
    assert.doesNotMatch(source, /@repo\/supabase/);
    assert.doesNotMatch(source, /createUserSupabaseClient/);
    assert.doesNotMatch(source, /listPublishedPortfolioItems/);
    assert.doesNotMatch(source, /mapPortfolioRows/);
  }

  assert.doesNotMatch(content, /export const portfolioItems/);
  assert.doesNotMatch(content, /export const featuredPortfolioItems/);
  assert.match(listPage, /getPublishedPortfolioItems/);
  assert.match(listPage, /items=\{items\}/);
  assert.match(homePage, /getPublishedPortfolioItems/);
  assert.match(homePage, /items=\{publishedPortfolioItems\}/);
  assert.match(landingPortfolio, /items: readonly PortfolioItem\[\]/);
  assert.match(landingPortfolio, /item\.showOnLanding/);
  assert.match(landingPortfolio, /activePortfolioItems\.map/);
  assert.match(detailPage, /getPublishedPortfolioItems/);
  assert.match(detailPage, /getPublishedPortfolioItem\(slug\)/);
  assert.doesNotMatch(detailPage, /generateStaticParams/);
  assert.match(detailPage, /export const revalidate = 0/);
});

test("portfolio detail metadata and related cards reuse representative image semantics", async () => {
  const [detailPage, content] = await Promise.all([
    readFile(detailPagePath, "utf8"),
    readFile(contentPath, "utf8"),
  ]);

  assert.match(detailPage, /process\.env\.NEXT_PUBLIC_SITE_URL/);
  assert.match(
    content,
    /title: `\$\{item\.title\} \| 씨브레인 포트폴리오`/,
  );
  assert.match(detailPage, /title: \{ absolute: seo\.title \}/);
  assert.match(
    detailPage,
    /new URL\(getPortfolioDetailPath\(item\), siteUrl\)/,
  );
  assert.match(detailPage, /alternates:/);
  assert.match(detailPage, /canonical: canonicalUrl/);
  assert.match(detailPage, /new URL\(item\.image, siteUrl\)/);
  assert.match(detailPage, /alt: item\.imageAlt/);
  assert.equal(
    detailPage.match(/images: socialImage \? \[socialImage\] : undefined/g)
      ?.length,
    2,
  );
  assert.match(detailPage, /<ul className=\{styles\.relatedList\}>/);
  assert.match(detailPage, /<li[^>]*>/);
  assert.match(detailPage, /<article>/);
  assert.match(detailPage, /<figure[^>]*>/);
  assert.match(detailPage, /<figcaption[^>]*>/);
  assert.match(detailPage, /alt=\{relatedItem\.imageAlt\}/);
});

test("portfolio detail renders legacy HTML inside the shared sandboxed document", async () => {
  const detailPage = await readFile(detailPagePath, "utf8");

  assert.match(detailPage, /getPublishedPortfolioItemSource/);
  assert.match(detailPage, /source\?\.contentMode === "html"/);
  assert.match(detailPage, /source\.contentAuthoringMode === "raw_html"/);
  assert.match(
    detailPage,
    /<RawHtmlDocumentFrame html=\{rawHtmlSource\} title=\{item\.title\} \/>/,
  );
  assert.doesNotMatch(detailPage, /dangerouslySetInnerHTML/);
});

test("portfolio detail body is associated with its heading and images", async () => {
  const detailPage = await readFile(detailPagePath, "utf8");
  const detailStyles = await readFile(detailStylesPath, "utf8");
  const icons = await readFile(iconPath, "utf8");

  assert.match(detailPage, /<article className=\{styles\.detailPage\}>/);
  assert.match(detailPage, /<header className=\{styles\.detailHeader\}>/);
  assert.match(detailPage, /<h1 id="portfolio-detail-title">/);
  assert.match(
    detailPage,
    /<section[\s\S]*aria-labelledby="portfolio-detail-title"[\s\S]*className=\{styles\.detailContent\}/,
  );
  assert.match(
    detailPage,
    /<figure className=\{styles\.detailImageFrame\} key=\{image\.src\}>/,
  );
  assert.match(detailPage, /alt=\{image\.alt\}/);
  assert.match(detailPage, /src="\/figma-assets\/cbrain-author\.svg"/);
  assert.match(detailPage, /className=\{styles\.authorIdentity\}/);
  assert.doesNotMatch(detailPage, /name="cbrain-author"/);
  assert.doesNotMatch(icons, /cbrain-author/);

  assert.match(detailStyles, /\.authorLine\s*\{[\s\S]*gap: 8px;/);
  assert.match(detailStyles, /\.authorIdentity\s*\{[\s\S]*gap: 4px;/);

  const authorIconRule = detailStyles.match(/\.authorIcon\s*\{([^}]*)\}/)?.[1];
  assert.ok(authorIconRule);
  assert.doesNotMatch(authorIconRule, /\b(?:width|height)\s*:/);
});

test("portfolio detail requests a 1440px desktop source across common DPRs", async () => {
  const [detailPage, nextConfig] = await Promise.all([
    readFile(detailPagePath, "utf8"),
    readFile(nextConfigPath, "utf8"),
  ]);

  assert.match(detailPage, /quality=\{90\}/);
  assert.match(detailPage, /max-resolution: 1dppx\) 1440px/);
  assert.match(detailPage, /max-resolution: 1\.25dppx\) 1152px/);
  assert.match(detailPage, /max-resolution: 1\.5dppx\) 960px/);
  assert.match(
    detailPage,
    /"\(min-width: 680px\) 720px, calc\(112\.5vw - 45px\)"/,
  );
  assert.match(detailPage, /sizes=\{portfolioDetailImageSizes\}/);
  assert.match(
    nextConfig,
    /deviceSizes:\s*\[640,\s*750,\s*828,\s*1080,\s*1440,\s*1920\]/,
  );
  assert.doesNotMatch(nextConfig, /unoptimized:\s*true/);
  assert.match(nextConfig, /loader:\s*"custom"/);
  assert.match(
    nextConfig,
    /loaderFile:\s*"\.\/components\/supabaseImageLoader\.ts"/,
  );
  assert.match(nextConfig, /minimumCacheTTL:\s*2678400/);
  assert.match(nextConfig, /qualities:\s*\[75,\s*90\]/);
  assert.match(
    nextConfig,
    /hostname:\s*"rtbbtyfjtjeihgovhdvz\.supabase\.co"/,
  );
  assert.match(
    nextConfig,
    /pathname:\s*"\/storage\/v1\/object\/public\/public-assets\/\*\*"/,
  );
  assert.doesNotMatch(nextConfig, /hostname:\s*"\*\*\.supabase\.co"/);
});

test("portfolio detail spacing is expressed with responsive parent gaps", async () => {
  const [detailPage, detailStyles] = await Promise.all([
    readFile(detailPagePath, "utf8"),
    readFile(detailStylesPath, "utf8"),
  ]);

  assert.match(detailPage, /<div className=\{styles\.detailBody\}>/);
  assert.match(
    detailStyles,
    /\.detailPage\s*\{[^}]*padding-top:\s*var\(--site-header-height, 52px\);/s,
  );
  assert.match(
    detailStyles,
    /\.detailInner\s*\{[\s\S]*?padding:\s*32px 0 52px;[\s\S]*?gap:\s*32px;/,
  );
  assert.match(
    detailStyles,
    /@media \(min-width:\s*1080px\)[\s\S]*?\.detailInner\s*\{[^}]*padding-top:\s*52px;/,
  );
  assert.doesNotMatch(detailStyles, /var\(--site-page-top-offset\)/);
  assert.match(detailStyles, /\.detailBody\s*\{[\s\S]*?gap:\s*20px;/);
  assert.match(detailStyles, /\.detailHeader\s*\{[\s\S]*?gap:\s*20px;/);
  assert.match(detailStyles, /\.relatedSection\s*\{[\s\S]*?gap:\s*20px;/);
  assert.match(
    detailStyles,
    /\.relatedList\s*\{[\s\S]*?margin:\s*0;[\s\S]*?gap:\s*20px;/,
  );
  assert.match(
    detailStyles,
    /@media \(min-width:\s*1081px\)[\s\S]*?\.detailInner\s*\{[\s\S]*?gap:\s*52px;/,
  );
  assert.match(
    detailStyles,
    /\.backLink\s*\{[^}]*min-height:\s*52px;[^}]*border-radius:\s*16px;[^}]*padding:\s*8px 20px;[^}]*font-weight:\s*700;[^}]*line-height:\s*20px;[^}]*letter-spacing:\s*-0\.21px;/s,
  );

  for (const selector of ["detailContent", "backLink", "relatedSection"]) {
    const rule = detailStyles.match(
      new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`),
    )?.[1];

    assert.ok(rule);
    assert.doesNotMatch(rule, /margin-top:/);
  }
});
