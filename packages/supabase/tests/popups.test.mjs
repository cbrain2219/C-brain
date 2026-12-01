import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { URL } from "node:url";

import {
  fromPopupKstInput,
  getNextPopupKstMidnight,
  getPopupHref,
  getPopupImageExtension,
  getPopupStatus,
  matchesPopupPlacement,
  toPopupKstInput,
} from "../src/popupRules.ts";
import {
  createPopup,
  endPopup,
  listActivePopups,
  reopenPopup,
  updatePopup,
} from "../src/popups.ts";

const start = "2026-12-01T00:00:00.000Z";
const end = "2026-12-02T00:00:00.000Z";
const interval = { start_at: start, end_at: end, ended_at: null };
const productId = "e17e3104-7c00-4266-bb0b-af0c61441fd3";
const imagePath = "popups/01b3774b-e632-4eed-a4be-2e22fe143542.avif";
const noLink = {
  link_type: null,
  internal_path: null,
  product_id: null,
  external_url: null,
};
const input = {
  ...noLink,
  name: "팝업 예시",
  image_path: imagePath,
  image_name: "행사 원본.avif",
  placement_all: false,
  placement_keys: ["home"],
  start_at: start,
  end_at: end,
};

test("status uses an inclusive start, exclusive end, and manual termination", () => {
  assert.equal(getPopupStatus(interval, Date.parse(start) - 1), "scheduled");
  assert.equal(getPopupStatus(interval, Date.parse(start)), "active");
  assert.equal(getPopupStatus(interval, Date.parse(end) - 1), "active");
  assert.equal(getPopupStatus(interval, Date.parse(end)), "ended");
  assert.equal(
    getPopupStatus({ ...interval, ended_at: start }, Date.parse(start) - 1),
    "ended",
  );
});

test("Korean time round trips and rolls the dismissal over at Korean midnight", () => {
  assert.equal(fromPopupKstInput("2026-12-01T09:00"), start);
  assert.equal(toPopupKstInput(start), "2026-12-01T09:00");
  assert.equal(fromPopupKstInput("2026-02-30T12:34"), null);
  assert.equal(fromPopupKstInput("2026-12-01T24:00"), null);
  assert.equal(toPopupKstInput("invalid"), null);
  assert.equal(
    getNextPopupKstMidnight(Date.parse("2026-12-31T14:59:59.999Z")),
    Date.parse("2026-12-31T15:00:00.000Z"),
  );
  assert.equal(
    getNextPopupKstMidnight(Date.parse("2026-12-31T15:00:00.000Z")),
    Date.parse("2027-01-01T15:00:00.000Z"),
  );
});

test("home is exact and selected sections include only their own descendants", () => {
  const placement = { placement_all: false, placement_keys: ["home", "blog"] };
  for (const path of ["/", "/blog", "/blog/a"]) {
    assert.equal(matchesPopupPlacement(placement, path), true, path);
  }
  for (const path of ["/about", "/blogger", "/notice/1"]) {
    assert.equal(matchesPopupPlacement(placement, path), false, path);
  }
  assert.equal(
    matchesPopupPlacement({ ...placement, placement_all: true }, "/about"),
    true,
  );
});

test("href resolves safe links and treats unavailable products as no link", () => {
  assert.equal(
    getPopupHref({
      ...noLink,
      link_type: "page",
      internal_path: "/blog?a=1#item",
    }),
    "/blog?a=1#item",
  );
  for (const path of [
    "//example.org",
    "/a/..//example.org",
    "/\\example.org",
    "javascript:alert(1)",
  ]) {
    assert.equal(
      getPopupHref({ ...noLink, link_type: "page", internal_path: path }),
      null,
    );
  }
  assert.equal(
    getPopupHref({
      ...noLink,
      link_type: "external",
      external_url: "https://example.org/a",
    }),
    "https://example.org/a",
  );
  assert.equal(
    getPopupHref({
      ...noLink,
      link_type: "external",
      external_url: "javascript:alert(1)",
    }),
    null,
  );
  assert.equal(
    getPopupHref({
      ...noLink,
      link_type: "external",
      external_url: "https:example.org",
    }),
    null,
  );
  assert.equal(getPopupHref({ ...noLink, link_type: "product" }), null);
  assert.equal(
    getPopupHref({ ...noLink, link_type: "product", product_id: productId }),
    null,
  );
  assert.equal(
    getPopupHref(
      { ...noLink, link_type: "product", product_id: productId },
      (id) => {
        assert.equal(id, productId);
        return "/order/logo";
      },
    ),
    "/order/logo",
  );
});

test("popup images accept the four planned MIME types up to 10 MiB", () => {
  for (const [type, extension] of [
    ["jpeg", "jpg"],
    ["png", "png"],
    ["webp", "webp"],
    ["avif", "avif"],
  ]) {
    assert.equal(
      getPopupImageExtension({
        type: "image/" + type,
        name: "example",
        size: 10 * 1024 * 1024,
      }),
      extension,
    );
  }
  assert.equal(
    getPopupImageExtension({ type: "", name: "example.AVIF", size: 100 }),
    "avif",
  );
  assert.equal(
    getPopupImageExtension({
      type: "image/svg+xml",
      name: "example.png",
      size: 100,
    }),
    null,
  );
  assert.equal(
    getPopupImageExtension({
      type: "image/png",
      name: "example.png",
      size: 10 * 1024 * 1024 + 1,
    }),
    null,
  );
  assert.equal(
    getPopupImageExtension({ type: "image/png", name: "empty.png", size: 0 }),
    null,
  );
});

const migrations = new URL("../../../supabase/migrations/", import.meta.url);

test("anonymous popup query excludes the name and pages by creation time and ID", async () => {
  const file = (await readdir(migrations)).find((name) =>
    name.endsWith("_create_popups.sql"),
  );
  assert.ok(file);
  const sql = await readFile(new URL(file, migrations), "utf8");
  const grant = sql.match(
    /grant select \(([^)]+)\) on public\.popups to anon/i,
  )?.[1];
  assert.ok(grant);
  const allowed = new Set(grant.split(",").map((column) => column.trim()));
  assert.equal(allowed.has("name"), false);
  assert.equal(allowed.has("image_name"), false);
  assert.equal(allowed.has("updated_at"), false);
  const timestamp = "2026-12-01T00:00:00.123456+00:00";
  const a = { id: "a", created_at: timestamp };
  const b = { id: "b", created_at: timestamp };
  const older = { id: "0", created_at: start };
  for (const { pages, expected, cursors } of [
    { pages: [[[a], 1]], expected: [a], cursors: [] },
    {
      pages: [
        [[a], 3],
        [[b], 2],
        [[older], 1],
      ],
      expected: [a, b, older],
      cursors: ["a", "b"],
    },
    {
      pages: [
        [[a], null],
        [[], null],
      ],
      expected: [a],
      cursors: ["a"],
    },
  ]) {
    const calls = [];
    let requestCount = 0;
    let ordering = [];
    const query = {
      select(columns, options) {
        assert.deepEqual(options, { count: "exact" });
        assert.deepEqual(
          new Set(columns.split(",").map((value) => value.trim())),
          allowed,
        );
        ordering = [];
        return this;
      },
      order(column, options) {
        assert.ok(allowed.has(column));
        ordering.push([column, options?.ascending ?? true]);
        return this;
      },
      or(filter) {
        const cursor = pages[requestCount - 1][0].at(-1);
        assert.equal(
          filter,
          `created_at.lt."${cursor.created_at}",and(created_at.eq."${cursor.created_at}",id.gt.${cursor.id})`,
        );
        calls.push(cursor.id);
        return this;
      },
      then(resolve) {
        assert.deepEqual(ordering, [
          ["created_at", false],
          ["id", true],
        ]);
        const [data, count] = pages[requestCount++];
        return Promise.resolve({ data, count, error: null }).then(resolve);
      },
    };
    const client = {
      from(name) {
        assert.equal(name, "popups");
        return query;
      },
    };
    assert.deepEqual(await listActivePopups(client), expected);
    assert.deepEqual(calls, cursors);
    assert.equal(requestCount, pages.length);
  }
  assert.match(
    sql,
    /to anon\s+using \(ended_at is null and start_at <= now\(\) and now\(\) < end_at\)/i,
  );
  assert.match(
    sql,
    /product_id uuid references public\.products\(id\) on delete set null/i,
  );
  assert.match(
    sql,
    /when 'product' then internal_path is null and external_url is null/i,
  );
  assert.match(
    sql,
    /set ended_at = now\(\)[\s\S]*?and ended_at is null and now\(\) < end_at[\s\S]*?returning/i,
  );
  assert.match(
    sql,
    /set ended_at = null[\s\S]*?and ended_at is not null and now\(\) < end_at[\s\S]*?returning/i,
  );
  assert.match(sql, /where id = 'public-assets'[\s\S]*?'image\/avif'/i);
  assert.match(
    sql,
    /image_name text not null\s+check \(btrim\(image_name\) <> '' and char_length\(image_name\) <= 255\)/i,
  );
});

test("popup image names retain the original extension within 255 PostgreSQL characters", async () => {
  const inserted = [];
  const client = {
    auth: {
      async getUser() {
        return {
          data: { user: { app_metadata: { role: "admin" } } },
          error: null,
        };
      },
    },
    from() {
      return {
        insert(value) {
          inserted.push(value.image_name);
          return this;
        },
        select() {
          return this;
        },
        async single() {
          return { data: { id: productId }, error: null };
        },
      };
    },
  };
  const boundary = "가".repeat(251) + ".png";
  const longName = "😀".repeat(270);
  for (const image_name of [
    input.image_name,
    boundary,
    longName + ".AVIF",
    longName,
  ]) {
    await createPopup(client, { ...input, image_name });
  }
  await assert.rejects(
    createPopup(client, { ...input, image_name: "  \t" }),
    /image/i,
  );
  assert.deepEqual(inserted, [
    input.image_name,
    boundary,
    "😀".repeat(250) + ".AVIF",
    "😀".repeat(255),
  ]);
});

test("a stale edit cannot replace a newer edit with the same image", async () => {
  const client = {
    auth: {
      async getUser() {
        return {
          data: { user: { app_metadata: { role: "admin" } } },
          error: null,
        };
      },
    },
  };
  await assert.rejects(
    createPopup(client, { ...input, link_type: "product" }),
    /product/i,
  );

  const previous = "2026-12-01T00:00:00.123456+00:00";
  const next = "2026-12-01T00:00:00.123457+00:00";
  let saved = { ...input, id: productId, updated_at: previous };
  let changes;
  const conditions = new Map();
  client.from = () => ({
    update(value) {
      assert.equal(value.image_path, imagePath);
      assert.equal("ended_at" in value, false);
      assert.equal("updated_at" in value, false);
      changes = value;
      conditions.clear();
      return this;
    },
    eq(column, value) {
      conditions.set(column, value);
      return this;
    },
    select() {
      return this;
    },
    async maybeSingle() {
      if ([...conditions].some(([column, value]) => saved[column] !== value)) {
        return { data: null, error: null };
      }
      saved = { ...saved, ...changes, updated_at: next };
      return { data: saved, error: null };
    },
  });
  const first = await updatePopup(
    client,
    productId,
    { ...input, name: "먼저 저장" },
    previous,
  );
  assert.deepEqual(
    [...conditions],
    [
      ["id", productId],
      ["updated_at", previous],
    ],
  );
  assert.equal(first?.updated_at, next);
  assert.equal(
    await updatePopup(
      client,
      productId,
      { ...input, placement_keys: ["blog"] },
      previous,
    ),
    null,
  );
  assert.equal(saved.name, "먼저 저장");
  assert.deepEqual(saved.placement_keys, ["home"]);
});

test("exposure updates accept the edit revision and preserve unconditional list calls", async () => {
  const client = {
    auth: {
      async getUser() {
        return {
          data: { user: { app_metadata: { role: "admin" } } },
          error: null,
        };
      },
    },
  };

  const calls = [];
  client.rpc = (name, args) => {
    calls.push([name, args]);
    return {
      async maybeSingle() {
        return { data: null, error: null };
      },
    };
  };
  assert.equal(await endPopup(client, productId), null);
  assert.equal(await reopenPopup(client, productId, start), null);
  assert.deepEqual(calls, [
    ["end_popup", { p_popup_id: productId }],
    ["reopen_popup", { p_popup_id: productId, p_expected_updated_at: start }],
  ]);
});

test("the popup migration advances the revision on every update and guards edit exposure actions", async () => {
  const sql = await readFile(
    new URL("20261201042849_create_popups.sql", migrations),
    "utf8",
  );
  assert.match(
    sql,
    /updated_at timestamptz not null default clock_timestamp\(\)/i,
  );
  assert.match(
    sql,
    /new.updated_at := greatest\(clock_timestamp\(\), old.updated_at \+ interval '1 microsecond'\)/i,
  );
  assert.match(
    sql,
    /before update on public.popups\s+for each row\s+execute function public.set_popups_updated_at\(\)/i,
  );
  for (const procedure of ["end_popup", "reopen_popup"]) {
    const definition = sql
      .slice(sql.indexOf(`create function public.${procedure}`))
      .split("$$;", 1)[0];
    assert.match(definition, /p_expected_updated_at timestamptz default null/i);
    assert.match(
      definition,
      /and \(p_expected_updated_at is null or updated_at = p_expected_updated_at\)/i,
    );
  }
});
