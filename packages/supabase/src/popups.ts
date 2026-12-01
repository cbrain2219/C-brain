import { requireAdmin } from "./auth.ts";
import {
  getPopupHref,
  isPopupImagePath,
  isPopupPlacementKey,
  isPopupProductId,
} from "./popupRules.ts";
import { assertSupabaseSuccess, unwrapSupabaseData } from "./result.ts";
import type { CBrainSupabaseClient } from "./server.ts";
import type { TableRow } from "./types.ts";

export * from "./popupRules.ts";

type PopupRow = TableRow<"popups">;
export type PopupMutation = Omit<
  PopupRow,
  "id" | "ended_at" | "created_at" | "updated_at"
>;
export type PublicPopup = Pick<
  PopupRow,
  | "id"
  | "created_at"
  | "image_path"
  | "link_type"
  | "internal_path"
  | "product_id"
  | "external_url"
  | "placement_all"
  | "placement_keys"
>;

const publicPopupColumns =
  "id, created_at, image_path, link_type, internal_path, product_id, external_url, placement_all, placement_keys";

type PopupCursor = Pick<PopupRow, "created_at" | "id">;

async function readPopupPages<T extends PopupCursor>(
  load: (after?: PopupCursor) => PromiseLike<{
    data: T[] | null;
    count: number | null;
    error: { message: string } | null;
  }>,
): Promise<T[]> {
  const popups: T[] = [];
  let after: PopupCursor | undefined;
  for (;;) {
    const { data, count, error } = await load(after);
    const page = unwrapSupabaseData(data, error);
    const last = page.at(-1);
    if (!last) return popups;
    popups.push(...page);
    if (page.length === count) return popups;
    after = last;
  }
}

function popupCursorFilter({ created_at, id }: PopupCursor) {
  return `created_at.lt."${created_at}",and(created_at.eq."${created_at}",id.gt.${id})`;
}

export function listActivePopups(client: CBrainSupabaseClient) {
  return readPopupPages<PublicPopup>((after) => {
    const query = client
      .from("popups")
      .select(publicPopupColumns, { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id");
    return after ? query.or(popupCursorFilter(after)) : query;
  });
}

export async function listAdminPopups(client: CBrainSupabaseClient) {
  await requireAdmin(client);
  return readPopupPages<PopupRow>((after) => {
    const query = client
      .from("popups")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id");
    return after ? query.or(popupCursorFilter(after)) : query;
  });
}

export async function getAdminPopup(client: CBrainSupabaseClient, id: string) {
  await requireAdmin(client);
  const { data, error } = await client
    .from("popups")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  assertSupabaseSuccess(error);
  return data;
}

export async function getAdminPopupByImagePath(
  client: CBrainSupabaseClient,
  imagePath: string,
) {
  await requireAdmin(client);
  const { data, error } = await client
    .from("popups")
    .select("*")
    .eq("image_path", imagePath)
    .maybeSingle();
  assertSupabaseSuccess(error);
  return data;
}

export class PopupWriteRejectedError extends Error {}

function assertPopupWrite(error: { code: string; message: string } | null) {
  if (error && /^(?:22\w{3}|23\w{3}|42501)$/.test(error.code)) {
    throw new PopupWriteRejectedError(error.message);
  }
  assertSupabaseSuccess(error);
}

function normalizePopupImageName(value: string): string {
  const name = value.trim();
  const characters = Array.from(name);
  const maxLength = 255;
  if (characters.length <= maxLength) return name;

  const dot = characters.lastIndexOf(".");
  if (dot < 1) return characters.slice(0, maxLength).join("");

  const extension = characters.slice(dot, dot + maxLength);
  return characters
    .slice(0, maxLength - extension.length)
    .concat(extension)
    .join("");
}

function normalizePopupMutation(input: PopupMutation): PopupMutation {
  const name = input.name.trim();
  const imageName = normalizePopupImageName(input.image_name);
  if (!name || !imageName || !isPopupImagePath(input.image_path))
    throw new Error("Invalid popup name or image.");
  if (
    input.placement_keys.some((key) => !isPopupPlacementKey(key)) ||
    (!input.placement_all && input.placement_keys.length === 0)
  ) {
    throw new Error("Invalid popup placement.");
  }
  const hasTimeZone = /T.+(?:Z|[+-]\d{2}:\d{2})$/i;
  if (
    !hasTimeZone.test(input.start_at) ||
    !hasTimeZone.test(input.end_at) ||
    !(Date.parse(input.start_at) < Date.parse(input.end_at))
  ) {
    throw new Error("Invalid popup period.");
  }

  const normalized: PopupMutation = {
    name,
    image_path: input.image_path,
    image_name: imageName,
    link_type: input.link_type,
    internal_path: null,
    product_id: null,
    external_url: null,
    placement_all: input.placement_all,
    placement_keys: input.placement_keys,
    start_at: input.start_at,
    end_at: input.end_at,
  };
  if (input.link_type === "product") {
    if (!isPopupProductId(input.product_id))
      throw new Error("Invalid popup product ID.");
    normalized.product_id = input.product_id;
  } else if (input.link_type !== null) {
    const href = getPopupHref(input);
    if (!href) throw new Error("Invalid popup link.");
    if (input.link_type === "page") normalized.internal_path = href;
    else normalized.external_url = href;
  }
  return normalized;
}

export async function createPopup(
  client: CBrainSupabaseClient,
  input: PopupMutation,
  id?: string,
) {
  await requireAdmin(client);
  const normalized = normalizePopupMutation(input);
  const { data, error } = await client
    .from("popups")
    .insert({ ...normalized, id })
    .select("*")
    .single();
  assertPopupWrite(error);
  return unwrapSupabaseData(data, null);
}

export async function updatePopup(
  client: CBrainSupabaseClient,
  id: string,
  input: PopupMutation,
  expectedUpdatedAt: string,
) {
  await requireAdmin(client);
  const normalized = normalizePopupMutation(input);
  const { data, error } = await client
    .from("popups")
    .update(normalized)
    .eq("id", id)
    .eq("updated_at", expectedUpdatedAt)
    .select("*")
    .maybeSingle();
  assertPopupWrite(error);
  return data;
}

export async function deletePopup(client: CBrainSupabaseClient, id: string) {
  await requireAdmin(client);
  const { data, error } = await client
    .from("popups")
    .delete()
    .eq("id", id)
    .select("image_path")
    .maybeSingle();
  assertSupabaseSuccess(error);
  return data;
}

async function changePopupExposure(
  client: CBrainSupabaseClient,
  operation: "end_popup" | "reopen_popup",
  id: string,
  expectedUpdatedAt?: string,
) {
  await requireAdmin(client);
  const args =
    expectedUpdatedAt === undefined
      ? { p_popup_id: id }
      : { p_popup_id: id, p_expected_updated_at: expectedUpdatedAt };
  const { data, error } = await client.rpc(operation, args).maybeSingle();
  assertSupabaseSuccess(error);
  return data;
}

export function endPopup(
  client: CBrainSupabaseClient,
  id: string,
  expectedUpdatedAt?: string,
) {
  return changePopupExposure(client, "end_popup", id, expectedUpdatedAt);
}

export function reopenPopup(
  client: CBrainSupabaseClient,
  id: string,
  expectedUpdatedAt?: string,
) {
  return changePopupExposure(client, "reopen_popup", id, expectedUpdatedAt);
}
