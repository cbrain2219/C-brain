import Link from "next/link";

import { ImageWithSkeleton as Image } from "../../components/ImageWithSkeleton";
import { SectionLayout } from "../../components/SectionLayout";
import pageStyles from "../page.module.css";
import styles from "./AwardsSection.module.css";

type Award = {
  category: string;
  href: string;
  imageAlt: string;
  imageSrc: string;
  name: string;
  organizer: string;
  prize?: string;
};

const awards: readonly Award[] = [
  {
    category: "브로슈어/홍보물 제작 품질 부문",
    href: "/blog/2026-korea-trusted-innovation-award",
    imageAlt:
      "씨브레인이 브로슈어/홍보물 제작 품질 부문에서 수상한 2026 대한민국 신뢰받는 품질 혁신 대상 엠블럼",
    imageSrc: "/images/cbrain-award-trusted-innovation-2026.webp",
    name: "2026 대한민국 신뢰받는 품질 혁신 대상",
    organizer: "주최 중앙일보 · 포브스코리아",
    prize: "품질혁신 대상",
  },
  {
    category: "브로슈어/홍보물 제작 부문",
    href: "/blog/2026-consumer-selection-brand-award",
    imageAlt:
      "씨브레인이 브로슈어/홍보물 제작 부문에서 수상한 2026 소비자선정 우수기업 브랜드대상 엠블럼",
    imageSrc: "/images/cbrain-award-consumer-brand-2026.webp",
    name: "2026 소비자선정 우수기업 브랜드대상",
    organizer: "후원 동아일보",
  },
];

export function AwardsSection() {
  return (
    <SectionLayout
      badge="브로슈어·홍보물 제작 부문 수상"
      badgeClassName={pageStyles.portfolioKicker}
      className={styles.section}
      innerClassName={styles.inner}
      title={
        <>
          씨브레인 26년의 노하우, <br />
          수상으로 증명합니다
        </>
      }
    >
      <div className={styles.grid}>
        {awards.map((award) => (
          <Link className={styles.card} href={award.href} key={award.href}>
            <Image
              alt={award.imageAlt}
              className={styles.emblem}
              height={88}
              src={award.imageSrc}
              width={88}
            />
            <div className={styles.content}>
              <div className={styles.copy}>
                <h3 className={styles.name}>{award.name}</h3>
                <p className={styles.category}>
                  {award.category}
                  {award.prize ? (
                    <>
                      <span className={styles.separator}> · </span>
                      <span className={styles.prize}>{award.prize}</span>
                    </>
                  ) : null}
                </p>
                <p className={styles.organizer}>{award.organizer}</p>
              </div>
              <span className={styles.more}>수상 소식 →</span>
            </div>
          </Link>
        ))}
      </div>
    </SectionLayout>
  );
}
