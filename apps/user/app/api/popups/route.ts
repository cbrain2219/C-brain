import {
  createOrderProductCatalog,
  getPublicAssetUrl,
  listPublishedProducts,
} from "@repo/supabase";
import {
  getPopupHref,
  listActivePopups,
  matchesPopupPath,
  matchesPopupPlacement,
} from "@repo/supabase/popups";

import {
  sitePopupExcludedPaths,
  type SitePopup,
} from "../../../lib/sitePopups";
import { createPublicUserSupabaseClient } from "../../../lib/supabase";
import { getOrderCategoryHref } from "../../_content/order";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const pathname = new URL(request.url).searchParams.get("pathname");
  if (
    !pathname?.startsWith("/") ||
    pathname.startsWith("//") ||
    /[\\?#]/.test(pathname)
  ) {
    return Response.json([], { status: 400, headers });
  }
  if (sitePopupExcludedPaths.some((path) => matchesPopupPath(pathname, path))) {
    return Response.json([], { headers });
  }

  try {
    const client = createPublicUserSupabaseClient();
    if (!client) return Response.json([], { headers });

    const active = await listActivePopups(client);
    const placed = active.filter((popup) =>
      matchesPopupPlacement(popup, pathname),
    );
    const productHrefs = new Map<string, string>();
    if (
      placed.some((popup) => popup.link_type === "product" && popup.product_id)
    ) {
      const products = createOrderProductCatalog(
        await listPublishedProducts(client),
      );
      for (const product of products) {
        productHrefs.set(product.id, getOrderCategoryHref(product.categoryId));
      }
    }

    const popups: SitePopup[] = placed.map((popup) => ({
      id: popup.id,
      imageUrl: getPublicAssetUrl(client, popup.image_path),
      href: getPopupHref(popup, (id) => productHrefs.get(id) ?? null),
      external: popup.link_type === "external",
    }));
    return Response.json(popups, { headers });
  } catch (error) {
    console.error("Failed to load active popups.", error);
    return Response.json([], { status: 500, headers });
  }
}
