"use client";

import Image, { type ImageLoader, type ImageProps } from "next/image";
import { useEffect, useState } from "react";

import styles from "./ImageWithSkeleton.module.css";
import supabaseImageLoader from "./supabaseImageLoader";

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
      supabaseImageLoader({
        quality,
        src,
        width: Math.min(width, maxSourceWidth),
      });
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
  // If the resized copy fails (e.g. the resizing service is over its
  // quota), fall back once to the original file so the image still shows.
  const [useOriginal, setUseOriginal] = useState(false);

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
    if (!useOriginal && !props.unoptimized) {
      setUseOriginal(true);
      return;
    }
    setIsPending(false);
    onError?.(event);
  };

  return (
    <Image
      {...props}
      {...(maxSourceWidth && !useOriginal
        ? { loader: getCappedLoader(maxSourceWidth) }
        : {})}
      {...(useOriginal ? { unoptimized: true } : {})}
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
