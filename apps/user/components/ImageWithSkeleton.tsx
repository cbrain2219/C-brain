"use client";

import Image, { type ImageLoader, type ImageProps } from "next/image";
import { useEffect, useState } from "react";

import styles from "./ImageWithSkeleton.module.css";

type ImageWithSkeletonProps = ImageProps & {
  /**
   * Largest optimized width to request. Must be one of the configured
   * image sizes. Browsers downscale much larger sources poorly (text in
   * print mockups turns jagged), and keep the larger source after a
   * zoom-in, so small thumbnails cap what they request.
   */
  maxSourceWidth?: number;
};

const cappedLoaders = new Map<number, ImageLoader>();

function getCappedLoader(maxSourceWidth: number): ImageLoader {
  let loader = cappedLoaders.get(maxSourceWidth);
  if (!loader) {
    loader = ({ quality, src, width }) =>
      `/_next/image?url=${encodeURIComponent(src)}&w=${Math.min(
        width,
        maxSourceWidth,
      )}&q=${quality ?? 75}`;
    cappedLoaders.set(maxSourceWidth, loader);
  }
  return loader;
}

function getImageKey(src: ImageProps["src"]) {
  if (typeof src === "string") return src;

  return "default" in src ? src.default.src : src.src;
}

function SkeletonImage({
  className,
  maxSourceWidth,
  onError,
  onLoad,
  ...props
}: ImageWithSkeletonProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [isPending, setIsPending] = useState(true);

  useEffect(() => {
    if (image?.complete) {
      setIsPending(false);
    }
  }, [image]);

  const handleLoad: ImageProps["onLoad"] = (event) => {
    setIsPending(false);
    onLoad?.(event);
  };

  const handleError: ImageProps["onError"] = (event) => {
    setIsPending(false);
    onError?.(event);
  };

  return (
    <Image
      {...props}
      {...(maxSourceWidth ? { loader: getCappedLoader(maxSourceWidth) } : {})}
      className={[className, isPending ? styles.pending : ""]
        .filter(Boolean)
        .join(" ")}
      onError={handleError}
      onLoad={handleLoad}
      ref={setImage}
    />
  );
}

export function ImageWithSkeleton({ src, ...props }: ImageWithSkeletonProps) {
  return <SkeletonImage {...props} key={getImageKey(src)} src={src} />;
}
