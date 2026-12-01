"use client";

import { getNextPopupKstMidnight } from "@repo/supabase/popups";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import type { SitePopup } from "../../lib/sitePopups";
import styles from "./SitePopups.module.css";

const popupWidth = 320;
const sessionDismissals = new Set<string>();

function subscribeToViewport(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

function getViewportWidth() {
  return document.documentElement.clientWidth;
}

function getServerViewportWidth() {
  return 0;
}

function getVisiblePopupCount(count: number, viewportWidth: number) {
  const totalWidth = count * popupWidth + (count - 1) * 20 + 40;
  return totalWidth <= viewportWidth ? count : 1;
}

function dismissalKey(id: string) {
  return `cbrain:home-popup:v1:${id}`;
}

function isHiddenForToday(id: string, now: number) {
  try {
    return Number(window.localStorage.getItem(dismissalKey(id))) > now;
  } catch {
    return false;
  }
}

function isClosedForSession(id: string) {
  if (sessionDismissals.has(id)) return true;
  try {
    return window.sessionStorage.getItem(dismissalKey(id)) === "closed";
  } catch {
    return false;
  }
}

function PopupsForPath({ pathname }: { pathname: string }) {
  const [popups, setPopups] = useState<(SitePopup & { eager: boolean })[]>([]);
  const viewportWidth = useSyncExternalStore(
    subscribeToViewport,
    getViewportWidth,
    getServerViewportWidth,
  );

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ pathname });

    async function loadPopups() {
      try {
        const response = await fetch(`/api/popups?${query}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const result: SitePopup[] = await response.json();
        if (controller.signal.aborted) return;

        const now = Date.now();
        const available = result.filter(
          ({ id }) => !isClosedForSession(id) && !isHiddenForToday(id, now),
        );
        const initiallyVisible = getVisiblePopupCount(
          available.length,
          getViewportWidth(),
        );
        setPopups(
          available.map((popup, index) => ({
            ...popup,
            eager: index < initiallyVisible,
          })),
        );
      } catch {
        // A failed popup request leaves the page usable.
      }
    }

    void loadPopups();
    return () => controller.abort();
  }, [pathname]);

  function dismiss(id: string, forToday: boolean) {
    if (forToday) {
      try {
        window.localStorage.setItem(
          dismissalKey(id),
          String(getNextPopupKstMidnight(Date.now())),
        );
      } catch {
        // The popup can still be dismissed on this screen when storage is unavailable.
      }
    } else {
      sessionDismissals.add(id);
      try {
        window.sessionStorage.setItem(dismissalKey(id), "closed");
      } catch {
        // In-memory dismissals survive in-tab navigation when storage is unavailable.
      }
    }
    setPopups((current) => current.filter((popup) => popup.id !== id));
  }

  if (popups.length === 0) return null;
  const visible = popups.slice(
    0,
    getVisiblePopupCount(popups.length, viewportWidth),
  );

  return (
    <div className={styles.layer}>
      <div className={styles.row}>
        {visible.map((popup) => {
          const image = (
            <Image
              alt="팝업"
              className={styles.image}
              fill
              loading={popup.eager ? "eager" : "lazy"}
              sizes={`${popupWidth}px`}
              src={popup.imageUrl}
            />
          );

          return (
            <article aria-label="팝업" className={styles.popup} key={popup.id}>
              {popup.href &&
                (popup.external ? (
                  <a
                    className={styles.imageFrame}
                    href={popup.href}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {image}
                  </a>
                ) : (
                  <Link className={styles.imageFrame} href={popup.href}>
                    {image}
                  </Link>
                ))}
              {!popup.href && <div className={styles.imageFrame}>{image}</div>}
              <div className={styles.actions}>
                <button
                  className="pretendard-bold-14"
                  onClick={() => dismiss(popup.id, true)}
                  type="button"
                >
                  오늘 하루 보지 않기
                </button>
                <button
                  className="pretendard-bold-14"
                  onClick={() => dismiss(popup.id, false)}
                  type="button"
                >
                  닫기
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function SitePopups() {
  const pathname = usePathname();
  return <PopupsForPath key={pathname} pathname={pathname} />;
}
