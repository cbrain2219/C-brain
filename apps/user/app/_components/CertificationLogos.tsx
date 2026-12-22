import Image from "next/image";

import styles from "./CertificationLogos.module.css";

const certifications = [
  {
    alt: "한국디자인진흥원 디자인전문회사 인증",
    height: 29,
    src: "/images/cbrain-cert-design-company.webp",
    width: 150,
  },
  {
    alt: "경기지방중소벤처기업청 여성기업 인증",
    height: 25,
    src: "/images/cbrain-cert-women-business.webp",
    width: 152,
  },
  {
    alt: "중소벤처기업부 중소기업 인증",
    height: 27,
    src: "/images/cbrain-cert-small-business.webp",
    width: 118,
  },
] as const;

export function CertificationLogos({ className }: { className?: string }) {
  return (
    <div className={[styles.logos, className].filter(Boolean).join(" ")}>
      {certifications.map((certification) => (
        <Image
          alt={certification.alt}
          className={styles.logo}
          height={certification.height}
          key={certification.src}
          src={certification.src}
          width={certification.width}
        />
      ))}
    </div>
  );
}
