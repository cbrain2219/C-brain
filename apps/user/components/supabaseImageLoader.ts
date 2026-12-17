// Image loader for next/image (wired in next.config.js as loaderFile).
//
// Vercel's image optimization is not used: its quota ran out and requests
// started failing with 402. Images uploaded to Supabase Storage are resized
// by Supabase's own image transformation endpoint instead, which the
// Supabase plan already covers. Everything else (local /figma-assets files,
// YouTube thumbnails, bundled imports) is served as is.
const SUPABASE_OBJECT_PREFIX =
  "https://rtbbtyfjtjeihgovhdvz.supabase.co/storage/v1/object/public/";
const SUPABASE_RENDER_PREFIX =
  "https://rtbbtyfjtjeihgovhdvz.supabase.co/storage/v1/render/image/public/";

// Supabase accepts widths 1-3000 and quality 20-100.
const MAX_WIDTH = 3000;
const DEFAULT_QUALITY = 75;

export type SupabaseImageLoaderProps = {
  quality?: number;
  src: string;
  width: number;
};

export function isSupabaseObjectUrl(src: string) {
  return src.startsWith(SUPABASE_OBJECT_PREFIX);
}

export default function supabaseImageLoader({
  quality,
  src,
  width,
}: SupabaseImageLoaderProps) {
  if (!isSupabaseObjectUrl(src)) return src;

  const [path, query] = src.slice(SUPABASE_OBJECT_PREFIX.length).split("?");
  const params = new URLSearchParams(query);
  params.set("width", String(Math.min(Math.max(1, width), MAX_WIDTH)));
  params.set(
    "quality",
    String(Math.min(Math.max(20, quality ?? DEFAULT_QUALITY), 100)),
  );

  return `${SUPABASE_RENDER_PREFIX}${path}?${params.toString()}`;
}
