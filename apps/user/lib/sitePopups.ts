export const sitePopupExcludedPaths = ["/payment/result", "/linkpay"] as const;

export type SitePopup = {
  id: string;
  imageUrl: string;
  href: string | null;
  external: boolean;
};
