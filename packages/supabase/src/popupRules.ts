import type { TableRow } from "./types.ts";

type PopupRow = TableRow<"popups">;
type PopupLink = Pick<
  PopupRow,
  "link_type" | "internal_path" | "product_id" | "external_url"
>;
type PopupPlacement = Pick<PopupRow, "placement_all" | "placement_keys">;

const kstOffset = 9 * 60 * 60 * 1000;
const day = 24 * 60 * 60 * 1000;
const internalOrigin = "https://popup.invalid";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const popupPlacementPaths = {
  home: "/",
  about: "/about",
  portfolio: "/portfolio",
  "customer-review": "/customer-review",
  order: "/order",
  "faq-guide": "/faq-guide",
  blog: "/blog",
  report: "/report",
  notice: "/notice",
} as const;

export function getPopupStatus(
  {
    start_at,
    end_at,
    ended_at,
  }: Pick<PopupRow, "start_at" | "end_at" | "ended_at">,
  now = Date.now(),
): "scheduled" | "active" | "ended" {
  const start = Date.parse(start_at);
  const end = Date.parse(end_at);
  if (
    ended_at !== null ||
    !(start < end) ||
    !Number.isFinite(now) ||
    now >= end
  ) {
    return "ended";
  }
  return now < start ? "scheduled" : "active";
}

export function toPopupKstInput(value: string): string | null {
  const kst = new Date(Date.parse(value) + kstOffset);
  return Number.isFinite(kst.getTime()) ? kst.toISOString().slice(0, 16) : null;
}

export function fromPopupKstInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+09:00`);
  if (!Number.isFinite(date.getTime())) return null;
  const timestamp = date.toISOString();
  return toPopupKstInput(timestamp) === value ? timestamp : null;
}

export function getNextPopupKstMidnight(now: number): number {
  return (Math.floor((now + kstOffset) / day) + 1) * day - kstOffset;
}

export function isPopupPlacementKey(
  key: string,
): key is keyof typeof popupPlacementPaths {
  return Object.hasOwn(popupPlacementPaths, key);
}

export function matchesPopupPath(pathname: string, base: string): boolean {
  return pathname === base || (base !== "/" && pathname.startsWith(`${base}/`));
}

export function matchesPopupPlacement(
  placement: PopupPlacement,
  pathname: string,
): boolean {
  return (
    placement.placement_all ||
    placement.placement_keys.some(
      (key) =>
        isPopupPlacementKey(key) &&
        matchesPopupPath(pathname, popupPlacementPaths[key]),
    )
  );
}

function getInternalPopupHref(value: string | null): string | null {
  if (
    !value?.startsWith("/") ||
    value.startsWith("//") ||
    /[\s\\]/.test(value)
  ) {
    return null;
  }
  try {
    const url = new URL(value, internalOrigin);
    if (url.origin !== internalOrigin || url.pathname.startsWith("//"))
      return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

function getExternalPopupHref(value: string | null): string | null {
  const candidate = value?.trim();
  if (!candidate || !/^https?:\/\//i.test(candidate)) return null;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function getPopupHref(
  link: PopupLink,
  findProductHref?: (id: string) => string | null,
): string | null {
  switch (link.link_type) {
    case "page":
      return getInternalPopupHref(link.internal_path);
    case "external":
      return getExternalPopupHref(link.external_url);
    case "product":
      return getInternalPopupHref(
        link.product_id ? (findProductHref?.(link.product_id) ?? null) : null,
      );
    default:
      return null;
  }
}

export function isPopupProductId(id: string | null): id is string {
  return id !== null && uuid.test(id);
}

export function isPopupImagePath(path: string): boolean {
  const match = /^popups\/([0-9a-f-]+)\.(jpg|jpeg|png|webp|avif)$/.exec(path);
  return match !== null && uuid.test(match[1]!);
}

const popupImageExtensions = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);

export function getPopupImageExtension(file: {
  type: string;
  name: string;
  size: number;
}) {
  if (
    !Number.isFinite(file.size) ||
    file.size <= 0 ||
    file.size > 10 * 1024 * 1024
  ) {
    return null;
  }
  if (file.type) {
    return popupImageExtensions.get(file.type) ?? null;
  }
  const extension = /\.(jpe?g|png|webp|avif)$/i
    .exec(file.name)?.[1]
    ?.toLowerCase();
  return extension === "jpeg" ? "jpg" : (extension ?? null);
}
