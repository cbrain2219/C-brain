import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const paths = {
  board: new URL(
    "../app/(site)/blog/_components/BlogBoard.tsx",
    import.meta.url,
  ),
  card: new URL("../app/(site)/blog/_components/BlogCard.tsx", import.meta.url),
  authorMeta: new URL(
    "../app/(site)/blog/_components/BlogAuthorMeta.tsx",
    import.meta.url,
  ),
  featuredCard: new URL(
    "../app/(site)/blog/_components/BlogFeaturedCard.tsx",
    import.meta.url,
  ),
  detailPage: new URL("../app/(site)/blog/[slug]/page.tsx", import.meta.url),
  detailStyles: new URL(
    "../app/(site)/blog/[slug]/page.module.css",
    import.meta.url,
  ),
  detailBackLink: new URL(
    "../app/(site)/blog/[slug]/BlogDetailBackLink.tsx",
    import.meta.url,
  ),
  detailHtmlFrame: new URL(
    "../components/RawHtmlDocumentFrame.tsx",
    import.meta.url,
  ),
  blogSection: new URL("../app/_components/BlogSection.tsx", import.meta.url),
  historyUtils: new URL(
    "../app/(site)/blog/_utils/blogListHistory.ts",
    import.meta.url,
  ),
  posts: new URL("../app/(site)/blog/_data/blogPosts.ts", import.meta.url),
  types: new URL("../app/(site)/blog/_types/blog.ts", import.meta.url),
  header: new URL("../app/_components/Header.tsx", import.meta.url),
  company: new URL("../app/_content/company.ts", import.meta.url),
  historyBoundary: new URL(
    "../app/(site)/blog/_components/BlogHistoryBoundary.tsx",
    import.meta.url,
  ),
  page: new URL("../app/(site)/blog/page.tsx", import.meta.url),
  homePage: new URL("../app/(site)/page.tsx", import.meta.url),
  styles: new URL("../app/(site)/blog/page.module.css", import.meta.url),
  landingStyles: new URL("../app/page.module.css", import.meta.url),
};

async function source(name) {
  return readFile(paths[name], "utf8");
}

function cssBlock(sourceText, selector) {
  const selectorIndex = sourceText.indexOf(selector);
  assert.notEqual(selectorIndex, -1);

  const openBraceIndex = sourceText.indexOf("{", selectorIndex);
  assert.notEqual(openBraceIndex, -1);

  let depth = 0;
  for (let index = openBraceIndex; index < sourceText.length; index += 1) {
    if (sourceText[index] === "{") {
      depth += 1;
    } else if (sourceText[index] === "}") {
      depth -= 1;

      if (depth === 0) {
        return sourceText.slice(openBraceIndex + 1, index);
      }
    }
  }

  assert.fail(`Missing closing brace for ${selector}`);
}

test("blog page keeps the shared header, hero, category, and CTA contracts", async () => {
  const [header, page, board, blogSection] = await Promise.all([
    source("header"),
    source("page"),
    source("board"),
    source("blogSection"),
  ]);

  assert.match(header, /label: "블로그", href: "\/blog"/);
  assert.match(
    header,
    /if \(href === "\/blog"\) return pathname\.startsWith\("\/blog"\);/,
  );
  assert.match(page, /searchParams: Promise<\{ category\?: string \}>/);
  assert.match(page, /resolveBlogCategory\(category, categories\)/);
  assert.match(page, /activeCategory=\{activeCategory\}/);
  assert.match(page, /categories=\{categories\}/);
  assert.match(board, /const params = new URLSearchParams\(\{ category \}\)/);
  assert.match(board, /categories\.map\(\(category\) =>/);
  assert.match(board, /href=\{getCategoryHref\(category\)\}/);
  assert.match(board, /scroll=\{false\}/);
  assert.match(
    board,
    /\{activeCategory\} 게시글 <strong>\{visiblePosts\.length\}<\/strong>/,
  );
  assert.match(
    board,
    /aria-current=\{\s*activeCategory === category \? "page" : undefined\s*\}/,
  );
  assert.match(blogSection, /import Link from "next\/link"/);
  assert.match(blogSection, /ImageWithSkeleton as Image/);
  assert.match(blogSection, /type BlogSectionProps = \{/);
  assert.match(blogSection, /posts: readonly BlogPost\[\]/);
  assert.match(blogSection, /export function BlogSection\(\{ posts \}/);
  assert.match(blogSection, /post\.landingRank !== undefined/);
  assert.match(blogSection, /<HorizontalDragScroll/);
  assert.match(blogSection, /className=\{styles\.blogGrid\}/);
  assert.match(blogSection, /href=\{`\/blog\/\$\{post\.slug\}`\}/);
  assert.match(blogSection, /src=\{post\.image\}/);
  assert.match(blogSection, /alt=\{post\.imageAlt\}/);
  assert.match(blogSection, /\{post\.summary\}/);
  assert.match(blogSection, /dateTime=\{post\.publishedAtIso\}/);
  assert.match(blogSection, /<Link[\s\S]*href="\/blog"/);
  assert.match(
    blogSection,
    /<Icon[\s\S]*?className=\{styles\.moreButtonIcon\}[\s\S]*?name="arrow-right"[\s\S]*?size=\{24\}/,
  );
  assert.doesNotMatch(blogSection, /<Button/);
});

test("landing blog cards group titles and summaries with a 4px gap", async () => {
  const [blogSection, landingStyles] = await Promise.all([
    source("blogSection"),
    source("landingStyles"),
  ]);
  const blogCopy = cssBlock(landingStyles, ".blogCopy {");
  const blogText = cssBlock(landingStyles, ".blogText");

  assert.match(
    blogSection,
    /<div className=\{styles\.blogText\}>\s*<h3>\{post\.title\}<\/h3>\s*<p>\{post\.summary\}<\/p>\s*<\/div>/,
  );
  assert.match(blogCopy, /gap:\s*16px/);
  assert.match(blogText, /display:\s*flex/);
  assert.match(blogText, /flex-direction:\s*column/);
  assert.match(blogText, /gap:\s*4px/);
});

test("landing blog card summaries truncate after two lines", async () => {
  const landingStyles = await source("landingStyles");
  const summaryStyles = cssBlock(landingStyles, ".blogText > p");

  assert.match(summaryStyles, /display:\s*-webkit-box/);
  assert.match(summaryStyles, /overflow:\s*hidden/);
  assert.match(summaryStyles, /-webkit-box-orient:\s*vertical/);
  assert.match(summaryStyles, /-webkit-line-clamp:\s*2/);
});

test("landing blog cards request high-quality responsive thumbnails", async () => {
  const blogSection = await source("blogSection");

  assert.match(blogSection, /quality=\{90\}/);
  assert.match(blogSection, /\(min-width: 1440px\) 448px/);
  assert.match(blogSection, /\(min-width: 768px\) 400px, 360px/);
  assert.match(blogSection, /sizes=\{blogCoverImageSizes\}/);
  assert.match(
    blogSection,
    /maxSourceWidth=\{THUMBNAIL_MAX_SOURCE_WIDTH\}/,
  );
});

test("blog list cards request thumbnails sized to the rendered card", async () => {
  const [card, featuredCard] = await Promise.all([
    source("card"),
    source("featuredCard"),
  ]);

  assert.match(card, /quality=\{90\}/);
  assert.match(card, /\(min-width: 1280px\) 360px/);
  assert.match(card, /\(min-width: 1080px\) 508px, 360px/);
  assert.match(card, /sizes=\{blogCardThumbnailSizes\}/);
  assert.match(card, /maxSourceWidth=\{THUMBNAIL_MAX_SOURCE_WIDTH\}/);

  assert.match(featuredCard, /quality=\{90\}/);
  assert.match(featuredCard, /\(min-width: 1120px\) 1620px/);
  assert.match(featuredCard, /calc\(150vw - 60px\)/);
  assert.match(featuredCard, /sizes=\{blogFeaturedThumbnailSizes\}/);
});

test("blog list page exposes SEO metadata", async () => {
  const page = await source("page");

  assert.match(
    page,
    /import \{ createPageMetadata \} from "..\/..\/_content\/seo"/,
  );
  assert.match(page, /export const metadata = createPageMetadata\("blog"\)/);
  assert.doesNotMatch(page, /siteName: "C-Brain"/);
});

test("header keeps logo presentation details local instead of importing company profile", async () => {
  const [header, company] = await Promise.all([
    source("header"),
    source("company"),
  ]);

  assert.doesNotMatch(header, /companyProfile/);
  assert.match(header, /alt="씨브레인"/);
  assert.match(header, /src="\/figma-assets\/cbrain-logo-main\.svg"/);
  assert.match(header, /height=\{20\}/);
  assert.match(header, /width=\{77\}/);
  assert.match(header, /alt="크리에이티브 디자인 그룹"/);
  assert.match(header, /src="\/figma-assets\/cbrain-logo-tagline\.svg"/);
  assert.match(header, /height=\{4\}/);
  assert.match(header, /width=\{76\}/);
  assert.doesNotMatch(company, /headerHeight/);
});

test("blog featured carousel supports configurable autoplay and hover pause", async () => {
  const featuredCard = await source("featuredCard");

  assert.match(featuredCard, /BLOG_FEATURED_SLIDE_INTERVAL_MS = 5000/);
  assert.match(featuredCard, /window\.setInterval\(/);
  assert.match(featuredCard, /setIsPaused\(true\)/);
  assert.match(featuredCard, /setIsPaused\(false\)/);
  assert.match(featuredCard, /translateX\(-\$\{trackIndex \* 100\}%\)/);
  assert.match(featuredCard, /BLOG_FEATURED_SWIPE_THRESHOLD_PX/);
  assert.match(featuredCard, /ArrowLeft/);
  assert.match(featuredCard, /ArrowRight/);
});

test("blog featured carousel wraps infinitely through cloned edge slides", async () => {
  const [featuredCard, styles] = await Promise.all([
    source("featuredCard"),
    source("styles"),
  ]);

  assert.match(featuredCard, /BLOG_FEATURED_TRANSITION_MS = 420/);
  assert.match(featuredCard, /displayedPosts/);
  assert.match(featuredCard, /posts\[slideCount - 1\]/);
  assert.match(featuredCard, /posts\[0\]/);
  assert.match(featuredCard, /getLoopedTrackIndex/);
  assert.match(
    featuredCard,
    /\(\(\(currentIndex - 1\) % slideCount\) \+ slideCount\) % slideCount/,
  );
  assert.match(featuredCard, /window\.setTimeout\(/);
  assert.match(featuredCard, /BLOG_FEATURED_TRANSITION_MS/);
  assert.match(
    featuredCard,
    /trackIndex < 0 \|\| trackIndex > slideCount \+ 1/,
  );
  assert.match(featuredCard, /trackIndex === slideCount \+ 1/);
  assert.match(featuredCard, /onTransitionEnd=\{handleTrackTransitionEnd\}/);
  assert.match(featuredCard, /styles\.blogFeaturedTrackInstant/);
  assert.match(styles, /\.blogFeaturedTrackInstant/);
});

test("blog featured carousel ignores overlapping slide commands while moving", async () => {
  const featuredCard = await source("featuredCard");

  assert.match(featuredCard, /isSlideLockedRef/);
  assert.match(featuredCard, /slideUnlockTimerRef/);
  assert.match(featuredCard, /unlockSlide/);
  assert.match(featuredCard, /moveSlide/);
  assert.match(
    featuredCard,
    /if \(!hasMultipleSlides \|\| isSlideLockedRef\.current\) return;/,
  );
  assert.match(featuredCard, /window\.setTimeout\(/);
  assert.match(featuredCard, /BLOG_FEATURED_TRANSITION_MS/);
});

test("blog featured carousel tracks drag gestures outside the link without starting native drags", async () => {
  const featuredCard = await source("featuredCard");
  const sectionMarkup = featuredCard.match(
    /<section[\s\S]*?tabIndex=\{0\}[\s\S]*?>/,
  )?.[0];
  const linkMarkup = featuredCard.match(
    /<Link[\s\S]*?tabIndex=\{trackIndex === index \? undefined : -1\}[\s\S]*?>/,
  )?.[0];

  assert.match(featuredCard, /handleDragStart/);
  assert.match(featuredCard, /event\.preventDefault\(\)/);
  assert.match(featuredCard, /setPointerCapture\(event\.pointerId\)/);
  assert.match(featuredCard, /hasPointerCapture\(event\.pointerId\)/);
  assert.match(featuredCard, /releasePointerCapture\(event\.pointerId\)/);
  assert.match(featuredCard, /draggable=\{false\}/);
  assert.match(featuredCard, /onDragStart=\{handleDragStart\}/);
  assert.doesNotMatch(sectionMarkup ?? "", /onPointerDown/);
  assert.match(linkMarkup ?? "", /onPointerDown=\{handlePointerDown\}/);
  assert.match(linkMarkup ?? "", /onPointerUp=\{handlePointerUp\}/);
  assert.match(linkMarkup ?? "", /onPointerCancel=\{handlePointerCancel\}/);
  assert.match(featuredCard, /import \{ useRouter \} from "next\/navigation"/);
  assert.match(featuredCard, /const router = useRouter\(\)/);
  assert.match(featuredCard, /event\.currentTarget\.getAttribute\("href"\)/);
  assert.match(featuredCard, /router\.push\(href\)/);
});

test("blog list prepares notice-style history restore and popular heading separator", async () => {
  const [board, historyBoundary, styles] = await Promise.all([
    source("board"),
    source("historyBoundary"),
    source("styles"),
  ]);

  assert.match(board, /<BlogHistoryBoundary listHref=\{listHref\}>/);
  assert.match(historyBoundary, /consumeBlogListScrollRestore\(listHref\)/);
  assert.match(historyBoundary, /rememberBlogListHistory/);
  assert.match(historyBoundary, /\[data-blog-detail-href\]/);
  assert.doesNotMatch(styles, /\.blogPopularList::before/);
  assert.match(styles, /\.blogPopularHeading::after/);
  assert.match(
    styles,
    /rgba\(30, 41, 59, 0\) 0%[\s\S]*rgba\(30, 41, 59, 0\.2\) 50%[\s\S]*rgba\(30, 41, 59, 0\) 100%/,
  );
  assert.match(styles, /\.blogCategoryButton\[aria-current="page"\]/);
});

test("blog data mirrors admin landing, banner, and popular settings", async () => {
  const [types, posts, board, popularList] = await Promise.all([
    source("types"),
    source("posts"),
    source("board"),
    readFile(
      new URL(
        "../app/(site)/blog/_components/BlogPopularList.tsx",
        import.meta.url,
      ),
      "utf8",
    ),
  ]);

  assert.match(types, /landingRank\?: number/);
  assert.match(types, /bannerRank\?: number/);
  assert.match(types, /popularRank\?: number/);
  assert.doesNotMatch(types, /featured: boolean/);
  assert.match(posts, /row\.show_on_landing \? \+\+landingRank : undefined/);
  assert.match(posts, /row\.show_as_banner \? \+\+bannerRank : undefined/);
  assert.match(posts, /row\.featured \? \+\+popularRank : undefined/);
  assert.doesNotMatch(posts, /featured:/);
  assert.match(board, /getBannerSlides/);
  assert.match(board, /post\.bannerRank/);
  assert.doesNotMatch(board, /bannerRank!/);
  assert.match(popularList, /post\.popularRank/);
  assert.doesNotMatch(popularList, /popularRank!/);
  assert.doesNotMatch(board, /blogConsultCardSidebar/);
});

test("blog board keeps banner posts visible in the ordinary list", async () => {
  const board = await source("board");

  assert.match(board, /const ordinaryPosts = visiblePosts;/);
  assert.doesNotMatch(board, /post\.id !== featuredPost\?\.id/);
});

test("blog list uses semantic navigation and article lists without changing visual hooks", async () => {
  const [board, card, authorMeta, featuredCard, styles] = await Promise.all([
    source("board"),
    source("card"),
    source("authorMeta"),
    source("featuredCard"),
    source("styles"),
  ]);

  assert.match(board, /<nav[\s\S]*aria-label="블로그 카테고리"/);
  assert.match(board, /<ul className=\{styles\.blogCategoryList\}>/);
  assert.match(board, /<li key=\{category\}>/);
  assert.doesNotMatch(board, /role="group"/);
  assert.match(board, /<ul className=\{styles\.blogOrdinaryGrid\}>/);
  assert.match(card, /<li className=\{styles\.blogCard\}>/);
  assert.match(card, /<article>/);
  assert.match(authorMeta, /<footer className=\{styles\.blogAuthorMeta\}>/);
  assert.match(authorMeta, /import Image from "next\/image"/);
  assert.match(authorMeta, /src="\/figma-assets\/cbrain-author\.svg"/);
  assert.match(authorMeta, /className=\{styles\.blogAuthorIcon\}/);
  assert.doesNotMatch(authorMeta, /blogAuthorMark/);
  assert.match(authorMeta, /dateTime=\{publishedAtIso\}/);
  assert.match(
    featuredCard,
    /<header className=\{styles\.blogFeaturedContent\}>/,
  );
  assert.match(
    styles,
    /\.blogCategoryList\s*\{[\s\S]*margin: 0;[\s\S]*list-style: none;/,
  );
  assert.match(
    styles,
    /\.blogOrdinaryGrid\s*\{[\s\S]*margin: 0;[\s\S]*list-style: none;/,
  );
});

test("blog list vertical spacing is expressed with parent gaps", async () => {
  const [board, card, styles] = await Promise.all([
    source("board"),
    source("card"),
    source("styles"),
  ]);

  assert.match(board, /<div className=\{styles\.blogBoardControls\}>/);
  assert.match(card, /<div className=\{styles\.blogCardTextGroup\}>/);
  assert.match(styles, /\.blogBoardControls\s*\{[\s\S]*?gap:\s*32px;/);
  assert.match(styles, /\.blogCardBody\s*\{[\s\S]*?gap:\s*20px;/);
  assert.match(styles, /\.blogCardTextGroup\s*\{[\s\S]*?gap:\s*8px;/);
  assert.match(
    styles,
    /@media \(min-width:\s*1440px\)[\s\S]*?\.blogBoardControls\s*\{[\s\S]*?gap:\s*52px;/,
  );
  assert.doesNotMatch(styles, /\bmargin-(?:top|bottom)\s*:/);
});

test("blog category active tab uses a transparent-edge gradient underline", async () => {
  const styles = await source("styles");
  const categoryListStyle = styles.match(
    /\.blogCategoryList\s*\{[\s\S]*?\}/,
  )?.[0];
  const activeCategoryStyle = styles.match(
    /\.blogCategoryButton\[aria-current="page"\]\s*\{[\s\S]*?\}/,
  )?.[0];
  const categoryButtonStyle = styles.match(
    /\.blogCategoryButton\s*\{[\s\S]*?\}/,
  )?.[0];

  assert.match(categoryListStyle ?? "", /padding-inline:\s*20px;/);
  assert.match(
    categoryListStyle ?? "",
    /background:\s*linear-gradient\(var\(--landing-gray-100\), var\(--landing-gray-100\)\)[\s\S]*left bottom\s*\/\s*100% 1px no-repeat;/,
  );
  assert.doesNotMatch(categoryListStyle ?? "", /border-bottom:/);
  assert.doesNotMatch(styles, /\.blogCategoryList > li:first-child\s*\{/);
  assert.doesNotMatch(styles, /\.blogCategoryList > li:last-child\s*\{/);
  assert.match(categoryButtonStyle ?? "", /position: relative/);
  assert.doesNotMatch(categoryButtonStyle ?? "", /border-bottom:/);
  assert.doesNotMatch(activeCategoryStyle ?? "", /border-bottom-color/);
  assert.match(styles, /\.blogCategoryButton\[aria-current="page"\]::after/);
  assert.match(
    styles,
    /\.blogCategoryButton\[aria-current="page"\]::after\s*\{[\s\S]*?bottom:\s*0;/,
  );
  assert.match(
    styles,
    /rgba\(48, 186, 195, 0\) 0%[\s\S]*var\(--landing-brand-500\) 50%[\s\S]*rgba\(48, 186, 195, 0\) 100%/,
  );
});

test("blog hero applies the Figma white dim below the fold breakpoint", async () => {
  const [page, styles] = await Promise.all([source("page"), source("styles")]);

  assert.match(page, /overlayClassName=\{styles\.blogHeroOverlay\}/);
  assert.match(
    styles,
    /\.page \.blogHeroOverlay\s*\{[\s\S]*background: rgba\(255, 255, 255, 0\.8\)/,
  );
  assert.match(
    styles,
    /@media \(min-width: 641px\)[\s\S]*\.page \.blogHeroOverlay\s*\{[\s\S]*linear-gradient\(90deg, #ffffff 0%, rgba\(255, 255, 255, 0\) 100%\)/,
  );
});

test("blog hero uses Figma image placement for each responsive frame", async () => {
  const [page, styles] = await Promise.all([source("page"), source("styles")]);

  assert.match(page, /backgroundClassName=\{styles\.blogHeroBackground\}/);
  assert.doesNotMatch(page, /backgroundPosition="56% 24%"/);
  assert.match(styles, /--blog-hero-image-left: -109\.75%;/);
  assert.match(styles, /--blog-hero-image-top: 0;/);
  assert.match(styles, /--blog-hero-image-width: 262\.94%;/);
  assert.match(styles, /--blog-hero-image-height: 100%;/);
  assert.match(
    styles,
    /@media \(min-width: 400px\)[\s\S]*--blog-hero-image-left: -24\.45%;[\s\S]*--blog-hero-image-width: 148\.9%;/,
  );
  assert.match(
    styles,
    /@media \(min-width: 641px\)[\s\S]*--blog-hero-image-left: -16\.12%;[\s\S]*--blog-hero-image-top: -10\.64%;[\s\S]*--blog-hero-image-width: 132\.24%;[\s\S]*--blog-hero-image-height: 143\.63%;/,
  );
  assert.match(
    styles,
    /@media \(min-width: 1440px\)[\s\S]*--blog-hero-image-left: 0;[\s\S]*--blog-hero-image-top: -23\.22%;[\s\S]*--blog-hero-image-width: 100%;[\s\S]*--blog-hero-image-height: 166\.99%;/,
  );
});

test("blog hero title uses the shared mobile-only line break pattern", async () => {
  const [page, styles] = await Promise.all([source("page"), source("styles")]);

  assert.match(
    page,
    /홍보물 제작\s*<br className=\{styles\.heroMobileBreak\} \/> 디자인 · 인쇄 실무 꿀팁/,
  );
  assert.match(
    styles,
    /@media \(min-width: 640px\)[\s\S]*\.heroMobileBreak\s*\{[\s\S]*display: none;/,
  );
});

test("blog hero title is 28px on mobile only", async () => {
  const styles = await source("styles");
  const tabletStart = styles.indexOf("@media (min-width: 640px)");
  const desktopStart = styles.indexOf("@media (min-width: 1440px)");

  assert.notEqual(tabletStart, -1);
  assert.notEqual(desktopStart, -1);

  const mobileTitleStyles = cssBlock(styles, ".title {");
  const tabletTitleStyles = cssBlock(
    styles.slice(tabletStart, desktopStart),
    ".title {",
  );
  const desktopTitleStyles = cssBlock(styles.slice(desktopStart), ".title {");

  assert.match(mobileTitleStyles, /font-size:\s*28px;/);
  assert.match(mobileTitleStyles, /line-height:\s*36px;/);
  assert.match(tabletTitleStyles, /font-size:\s*32px;/);
  assert.match(tabletTitleStyles, /line-height:\s*40px;/);
  assert.match(desktopTitleStyles, /font-size:\s*36px;/);
  assert.match(desktopTitleStyles, /line-height:\s*48px;/);
});

test("blog hero relies on shared frame padding without a custom fixed height", async () => {
  const styles = await source("styles");

  assert.doesNotMatch(
    styles,
    /\.page > section:first-child\s*\{[^}]*min-height:/,
  );
  assert.doesNotMatch(
    styles,
    /\.page > section:first-child > div:last-child\s*\{[^}]*padding:\s*(?:128|136|152|184)px/,
  );
});

test("blog pages load DB content while keeping detail route conventions", async () => {
  const [detailPage, homePage, page, posts, blogSection, card, featuredCard] =
    await Promise.all([
      source("detailPage"),
      source("homePage"),
      source("page"),
      source("posts"),
      source("blogSection"),
      source("card"),
      source("featuredCard"),
    ]);

  assert.match(posts, /slug:/);
  assert.match(posts, /detail:/);
  assert.match(posts, /body:/);
  assert.doesNotMatch(posts, /export const blogPosts/);
  assert.match(homePage, /getPublishedBlogPosts/);
  assert.match(homePage, /<BlogSection posts=\{publishedBlogPosts\} \/>/);
  assert.match(page, /getPublishedBlogPosts/);
  assert.match(page, /posts=\{posts\}/);
  assert.match(blogSection, /posts: readonly BlogPost\[\]/);
  assert.match(card, /alt=\{post\.imageAlt\}/);
  assert.match(featuredCard, /alt=\{post\.imageAlt\}/);
  assert.match(detailPage, /import type \{ Metadata \} from "next"/);
  assert.match(detailPage, /import Image from "next\/image"/);
  assert.match(detailPage, /import Link from "next\/link"/);
  assert.match(detailPage, /import \{ notFound \} from "next\/navigation"/);
  assert.doesNotMatch(detailPage, /generateStaticParams/);
  assert.match(detailPage, /export const revalidate = 0/);
  assert.match(detailPage, /export async function generateMetadata/);
  assert.match(detailPage, /getPublishedBlogPosts/);
  assert.match(detailPage, /process\.env\.NEXT_PUBLIC_SITE_URL/);
  assert.match(
    detailPage,
    /alternates: canonicalUrl \? \{ canonical: canonicalUrl \} : undefined/,
  );
  assert.match(detailPage, /type: "article" as const/);
  assert.match(posts, /title: `\$\{post\.title\} \| 씨브레인 블로그`/);
  assert.match(detailPage, /title: \{ absolute: seo\.title \}/);
  assert.match(detailPage, /getPublishedBlogPostSource\(slug\)/);
  assert.match(detailPage, /source\.content/);
  assert.match(detailPage, /<BlogHtmlDocumentFrame/);
  assert.match(detailPage, /getPublishedBlogPost\(slug\)/);
  assert.match(detailPage, /getRelatedBlogPosts\(post\.slug, posts\)/);
  assert.match(detailPage, /alt=\{relatedPost\.imageAlt\}/);
  assert.match(detailPage, /notFound\(\)/);
});

test("blog detail page keeps semantic article markup and list restoration", async () => {
  const [
    detailPage,
    detailStyles,
    detailBackLink,
    detailHtmlFrame,
    historyUtils,
  ] = await Promise.all([
    source("detailPage"),
    source("detailStyles"),
    source("detailBackLink"),
    source("detailHtmlFrame"),
    source("historyUtils"),
  ]);

  assert.match(
    detailPage,
    /<article[\s\S]*className=\{styles\.blogDetailPage\}[\s\S]*itemScope[\s\S]*itemType="https:\/\/schema\.org\/Article"/,
  );
  assert.match(detailPage, /itemProp="articleSection"/);
  assert.match(
    detailPage,
    /<h1[\s\S]*id="blog-detail-title"[\s\S]*itemProp="headline"/,
  );
  assert.match(
    detailPage,
    /<address[\s\S]*className=\{styles\.blogDetailAuthorLine\}[\s\S]*itemProp="author"[\s\S]*itemScope[\s\S]*itemType="https:\/\/schema\.org\/Organization"/,
  );
  assert.match(detailPage, /className=\{styles\.blogDetailAuthorIdentity\}/);
  assert.match(detailPage, /src="\/figma-assets\/cbrain-author\.svg"/);
  assert.match(detailStyles, /\.blogDetailAuthorLine\s*\{[\s\S]*gap: 8px;/);
  assert.match(detailStyles, /\.blogDetailAuthorIdentity\s*\{[\s\S]*gap: 4px;/);
  assert.match(detailPage, /<time[\s\S]*dateTime=\{post\.publishedAtIso\}/);
  assert.match(
    detailPage,
    /<section[\s\S]*aria-labelledby="blog-detail-title"[\s\S]*itemProp="articleBody"/,
  );
  assert.match(
    detailPage,
    /<header className=\{styles\.blogDetailHeader\}>[\s\S]*<section[\s\S]*<BlogHtmlDocumentFrame html=\{rawHtmlSource\} title=\{post\.title\} \/>/,
  );
  assert.match(detailHtmlFrame, /srcDoc=\{framedHtml\}/);
  assert.match(
    detailHtmlFrame,
    /sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"/,
  );
  assert.doesNotMatch(detailHtmlFrame, /allow-same-origin/);
  assert.match(detailPage, /<BlogDetailBackLink href=\{listHref\} \/>/);
  assert.match(detailBackLink, /useEffect/);
  assert.match(detailBackLink, /useRef/);
  assert.match(detailBackLink, /activateBlogListHistory/);
  assert.match(
    detailBackLink,
    /rememberBlogListScrollRestore\(href, scrollY\)/,
  );
  assert.match(detailBackLink, /clearActiveBlogListHistory\(\)/);
  assert.match(detailBackLink, /router\.back\(\)/);
  assert.match(historyUtils, /BLOG_LIST_ACTIVE_HISTORY_KEY/);
  assert.match(historyUtils, /BLOG_DETAIL_HISTORY_TOKEN_KEY/);
  assert.match(historyUtils, /activateBlogListHistory/);
  assert.match(historyUtils, /window\.history\.replaceState/);
  assert.match(detailPage, /aria-labelledby="more-blog-title"/);
});

test("blog detail page marks related posts as complementary article links", async () => {
  const [detailPage, detailStyles] = await Promise.all([
    source("detailPage"),
    source("detailStyles"),
  ]);

  assert.match(
    detailPage,
    /<aside[\s\S]*aria-labelledby="more-blog-title"[\s\S]*className=\{styles\.moreBlogSection\}/,
  );
  assert.match(detailPage, /<ul className=\{styles\.moreBlogList\}>/);
  assert.match(
    detailPage,
    /<article[\s\S]*aria-labelledby=\{`more-blog-\$\{relatedPost\.id\}-title`\}/,
  );
  assert.match(
    detailPage,
    /<h3[\s\S]*id=\{`more-blog-\$\{relatedPost\.id\}-title`\}/,
  );
  assert.match(detailPage, /<footer className=\{styles\.moreBlogMeta\}>/);
  assert.match(detailPage, /className=\{styles\.moreBlogAuthorIcon\}/);
  assert.match(detailPage, /src="\/figma-assets\/cbrain-author\.svg"/);
  assert.doesNotMatch(detailPage, /<span aria-hidden="true">C<\/span>/);
  assert.match(detailPage, /className=\{styles\.moreBlogCopy\}/);
  assert.doesNotMatch(detailPage, /MORE_BLOG_TITLE_PREVIEW_LENGTH/);
  assert.doesNotMatch(detailPage, /formatMoreBlogPreviewText/);
  assert.match(
    detailPage,
    /title=\{relatedPost\.title\}[\s\S]*\{relatedPost\.title\}[\s\S]*<p title=\{relatedPost\.summary\}>[\s\S]*\{relatedPost\.summary\}/,
  );
  assert.doesNotMatch(detailPage, /MoreBlogPreviewText/);
  assert.match(detailStyles, /\.moreBlogCardBody\s*\{[\s\S]*gap: 20px;/);
  assert.match(detailStyles, /\.moreBlogCopy\s*\{[\s\S]*gap: 8px;/);
  assert.match(detailStyles, /\.moreBlogText\s*\{[\s\S]*gap: 4px;/);
  assert.match(detailStyles, /\.moreBlogAuthorIcon\s*\{/);
  assert.match(
    detailStyles,
    /\.moreBlogText h3,\s*\.moreBlogText p\s*\{[\s\S]*text-overflow: ellipsis;/,
  );
  assert.match(
    detailStyles,
    /@media \(max-width: 480px\)[\s\S]*\.moreBlogText p\s*\{[\s\S]*-webkit-line-clamp: 2;/,
  );
});

test("blog detail styles match the P/T/F/M responsive detail frame", async () => {
  const [detailPage, styles] = await Promise.all([
    source("detailPage"),
    source("detailStyles"),
  ]);

  assert.match(
    detailPage,
    /<div className=\{styles\.blogDetailArticleContent\}>[\s\S]*?<BlogDetailBackLink href=\{listHref\} \/>[\s\S]*?<\/div>[\s\S]*?<MoreBlogSection/,
  );
  assert.match(styles, /\.blogDetailInner/);
  assert.match(styles, /width: min\(calc\(100% - 40px\), 640px\)/);
  assert.match(styles, /\.blogDetailInner\s*\{[^}]*gap: 52px;/s);
  assert.match(styles, /\.blogDetailArticleContent\s*\{[^}]*gap: 20px;/s);
  assert.match(styles, /\.blogDetailInner\s*\{[^}]*padding:\s*32px 0 52px;/s);
  assert.match(
    styles,
    /@media \(min-width: 1080px\)[\s\S]*?\.blogDetailInner\s*\{[^}]*padding-top:\s*52px;/,
  );
  assert.match(
    styles,
    /@media \(max-width: 1080px\) \{[\s\S]*?\.blogDetailInner\s*\{[^}]*gap: 32px;/,
  );
  assert.match(styles, /\.blogDetailContent/);
  assert.match(styles, /font-size: 16px/);
  assert.match(styles, /line-height: 24px/);
  assert.match(styles, /\.moreBlogList/);
  assert.match(styles, /grid-template-columns: 200px minmax\(0, 1fr\)/);
  assert.match(styles, /height: 140px/);
  assert.match(styles, /@media \(max-width: 480px\)/);
  assert.match(styles, /height: 240px/);
});
