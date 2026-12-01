import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";

import { JSDOM } from "jsdom";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import ts from "typescript";
import {
  getNextPopupKstMidnight,
  getPopupHref,
  matchesPopupPath,
  matchesPopupPlacement,
} from "@repo/supabase/popups";

import { sitePopupExcludedPaths } from "../lib/sitePopups.ts";

test("site popup response skips excluded route trees and omits private names and timestamps", async () => {
  const source = await readFile(
    new URL("../app/api/popups/route.ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  let queries = 0;
  const imports = {
    "@repo/supabase": { getPublicAssetUrl: (_, path) => path },
    "@repo/supabase/popups": {
      getPopupHref,
      matchesPopupPath,
      matchesPopupPlacement,
      listActivePopups: async () => {
        queries++;
        return [
          {
            id: "1",
            name: "관리용 팝업명",
            image_name: "원본 행사.png",
            created_at: "2026-12-01T00:00:00Z",
            image_path: "popups/banner.png",
            placement_all: true,
            placement_keys: [],
            link_type: "external",
            external_url: "https://example.net/",
          },
        ];
      },
    },
    "../../../lib/sitePopups": { sitePopupExcludedPaths },
    "../../../lib/supabase": { createPublicUserSupabaseClient: () => ({}) },
    "../../_content/order": {},
  };
  const exports = {};
  runInNewContext(outputText, {
    exports,
    URL,
    Response,
    console,
    require: (id) => imports[id],
  });
  const get = (pathname) =>
    exports.GET(
      new Request(
        "https://example.net/api/popups?" + new URLSearchParams({ pathname }),
      ),
    );
  for (const path of [
    "/payment/result",
    "/payment/result/abc",
    "/linkpay",
    "/linkpay/abc",
  ]) {
    const response = await get(path);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), []);
  }
  assert.equal(queries, 0);
  for (const path of ["/", "/linkpayments", "/payment/results"]) {
    assert.deepEqual(await (await get(path)).json(), [
      {
        id: "1",
        imageUrl: "popups/banner.png",
        href: "https://example.net/",
        external: true,
      },
    ]);
  }
  assert.equal(queries, 3);
});

test("regular dismissal resets on navigation and reload, while daily dismissal persists", async () => {
  const source = await readFile(
    new URL("../app/_components/SitePopups.tsx", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const require = createRequire(import.meta.url);
  const date = Date.now();
  for (const clientWidth of [1440, 375]) {
    const dom = new JSDOM('<div id="root"></div>', {
      url: "https://example.net/",
    });
    const prior = {
      window: globalThis.window,
      document: globalThis.document,
      IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
    };
    Object.assign(globalThis, {
      window: dom.window,
      document: dom.window.document,
      IS_REACT_ACT_ENVIRONMENT: true,
    });
    const { document } = dom.window;
    Object.defineProperty(document.documentElement, "clientWidth", {
      value: clientWidth,
    });
    let pathname = "/";
    const imports = {
      "@repo/supabase/popups": { getNextPopupKstMidnight },
      "next/image": {
        default: ({ fill, ...props }) =>
          React.createElement("img", { ...props, "data-fill": String(fill) }),
      },
      "next/link": { default: "a" },
      "next/navigation": { usePathname: () => pathname },
      "./SitePopups.module.css": { default: {} },
    };
    const popups = [
      { id: "1", imageUrl: "/first.png", href: "/about" },
      {
        id: "2",
        imageUrl: "/second.png",
        href: "https://example.net/path",
        external: true,
      },
    ];
    function loadSitePopups() {
      const exports = {};
      runInNewContext(outputText, {
        exports,
        AbortController,
        URLSearchParams,
        window: dom.window,
        document,
        fetch: async () => ({ ok: true, json: async () => popups }),
        require: (name) => imports[name] ?? require(name),
      });
      return exports.SitePopups;
    }
    let SitePopups = loadSitePopups();
    const root = createRoot(document.getElementById("root"));
    const render = () =>
      act(async () => root.render(React.createElement(SitePopups)));
    const imageSources = () =>
      Array.from(document.querySelectorAll("article img"), (img) =>
        img.getAttribute("src"),
      );
    try {
      await render();
      const [first, second] = document.querySelectorAll("article");
      assert.equal(first.getAttribute("aria-label"), "팝업");
      const firstImage = first.querySelector("img");
      assert.equal(firstImage.alt, "팝업");
      assert.equal(firstImage.dataset.fill, "true");
      assert.equal(firstImage.getAttribute("sizes"), "320px");
      assert.equal(firstImage.getAttribute("width"), null);
      assert.equal(firstImage.getAttribute("height"), null);
      assert.equal(firstImage.getAttribute("loading"), "eager");
      assert.equal(first.querySelector("a").hasAttribute("target"), false);
      if (clientWidth === 375) assert.equal(second, undefined);
      else
        assert.equal(
          second.querySelector("img").getAttribute("loading"),
          "eager",
        );
      await act(async () => first.querySelectorAll("button")[1].click());
      const remaining = document.querySelector("article");
      assert.equal(remaining.querySelector("a").target, "_blank");
      assert.equal(remaining.querySelector("a").rel, "noopener noreferrer");
      assert.equal(
        remaining.querySelector("img").getAttribute("loading"),
        clientWidth === 375 ? "lazy" : "eager",
      );
      await act(async () => remaining.querySelector("button").click());
      assert.deepEqual(imageSources(), []);
      assert.equal(
        Number(dom.window.localStorage.getItem("cbrain:home-popup:v1:2")),
        getNextPopupKstMidnight(date),
      );

      pathname = "/about";
      await render();
      assert.deepEqual(imageSources(), ["/first.png"]);
      assert.equal(
        document.querySelector("article img").getAttribute("loading"),
        "eager",
      );

      pathname = "/";
      await render();
      assert.deepEqual(imageSources(), ["/first.png"]);
      await act(async () =>
        document.querySelectorAll("article button")[1].click(),
      );
      assert.deepEqual(imageSources(), []);

      SitePopups = loadSitePopups();
      await render();
      assert.deepEqual(imageSources(), ["/first.png"]);
      const key = "cbrain:home-popup:v1:1";
      assert.equal(dom.window.sessionStorage.getItem(key), null);
      assert.equal(dom.window.localStorage.getItem(key), null);

      dom.window.sessionStorage.setItem(key, "closed");
      SitePopups = loadSitePopups();
      await render();
      assert.deepEqual(imageSources(), ["/first.png"]);
    } finally {
      await act(async () => root.unmount());
      Object.assign(globalThis, prior);
      dom.window.close();
    }
  }
});

test("a short viewport preserves the action row and compresses only the image", async () => {
  const css = await readFile(
    new URL("../app/_components/SitePopups.module.css", import.meta.url),
    "utf8",
  );
  assert.match(
    css,
    /\.popup\s*\{[^}]*grid-template-rows:\s*minmax\(0, 1fr\) 52px;[^}]*width:\s*320px;[^}]*max-height:\s*100dvh;/,
  );
  assert.match(css, /\.imageFrame\s*\{[^}]*position:\s*relative;/);
  assert.match(css, /\.image\s*\{[^}]*object-fit:\s*cover;/);
});
