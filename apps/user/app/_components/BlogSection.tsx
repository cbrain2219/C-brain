import { ImageWithSkeleton as Image } from "../../components/ImageWithSkeleton";
import { THUMBNAIL_MAX_SOURCE_WIDTH } from "../../components/thumbnailImage";
import Link from "next/link";

import { HorizontalDragScroll } from "../../components/HorizontalDragScroll";
import { Icon } from "../../components/Icon";
import { SectionLayout } from "../../components/SectionLayout";
import type { BlogPost } from "../(site)/blog/_types/blog";
import styles from "../page.module.css";
import { createGradientBorderButtonStyle } from "./buttonStyles";

const buttonStyle = createGradientBorderButtonStyle();
// Width the 3:2 cover image is actually drawn at in the card.
const blogCoverImageSizes =
  "(min-width: 1440px) 448px, " +
  "(min-width: 768px) 400px, 360px";

type BlogSectionProps = {
  posts: readonly BlogPost[];
};

export function BlogSection({ posts }: BlogSectionProps) {
  const landingPosts = posts
    .filter((post) => post.landingRank !== undefined)
    .sort(
      (firstPost, secondPost) =>
        (firstPost.landingRank ?? Infinity) -
        (secondPost.landingRank ?? Infinity),
    )
    .slice(0, 3);

  return (
    <SectionLayout
      badge="블로그"
      badgeClassName={styles.blogKicker}
      className={styles.blogSection}
      description="26년 경력 전문가 씨브레인이 직접 작성하는 브로슈어 · 카탈로그 · 인쇄물 제작 실전 정보"
      descriptionClassName={styles.blogDescription}
      id="blog"
      innerClassName={styles.blogInner}
      title={
        <>
          <span>26년 현장에서 검증된</span>
          <span>홍보물 제작 · 디자인 · 인쇄 가이드</span>
        </>
      }
      titleClassName={styles.blogTitle}
    >
      <HorizontalDragScroll
        ariaLabel="블로그 게시글 목록"
        className={styles.blogGrid}
      >
        {landingPosts.map((post) => (
          <Link
            className={styles.blogCard}
            href={`/blog/${post.slug}`}
            key={post.id}
          >
            <div className={styles.blogImage}>
              <Image
                alt={post.imageAlt}
                className={styles.coverImage}
                fill
                maxSourceWidth={THUMBNAIL_MAX_SOURCE_WIDTH}
                quality={90}
                sizes={blogCoverImageSizes}
                src={post.image}
              />
            </div>
            <div className={styles.blogCardBody}>
              <div className={styles.blogCopy}>
                <p className={styles.blogCategory}>{post.category}</p>
                <div className={styles.blogText}>
                  <h3>{post.title}</h3>
                  <p>{post.summary}</p>
                </div>
              </div>
              <time dateTime={post.publishedAtIso}>{post.publishedAt}</time>
            </div>
          </Link>
        ))}
      </HorizontalDragScroll>

      <div className={styles.centerAction}>
        <Link
          className={styles.blogMoreLink}
          href="/blog"
          style={buttonStyle}
        >
          <span>블로그 전체 보기</span>
          <Icon
            className={styles.moreButtonIcon}
            name="arrow-right"
            size={24}
          />
        </Link>
      </div>
    </SectionLayout>
  );
}
