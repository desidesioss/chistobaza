import { prefersReducedMotion } from "./dialog-motion.js";

const NAV_FLAG = "stoknik:internal-nav";
const REVEAL_MS = 240;
const MAX_PREFETCH = 10;
const prefetched = new Set();

function prefetchAllowed() {
  const conn = navigator.connection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType && /2g|slow-2g/.test(conn.effectiveType)) return false;
  return true;
}

function supportsCrossDocumentViewTransitions() {
  return typeof PageRevealEvent !== "undefined";
}

function isModifiedClick(event) {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
}

function resolveInternalUrl(link) {
  if (!(link instanceof HTMLAnchorElement)) return null;
  if (link.hasAttribute("download") || link.target === "_blank") return null;
  if (link.dataset.noPageTransition === "true") return null;
  const href = link.getAttribute("href");
  if (!href || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) {
    return null;
  }
  let url;
  try {
    url = new URL(link.href, window.location.href);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  return url;
}

function isSamePageHash(url) {
  return (
    url.pathname === window.location.pathname
    && url.search === window.location.search
    && Boolean(url.hash)
  );
}

function normalizePathname(pathname) {
  let path = pathname.replace(/\\/g, "/");
  if (path.endsWith("/index.html")) {
    path = path.slice(0, -"index.html".length);
  }
  if (!path.endsWith("/")) path += "/";
  return path;
}

function isSameDocumentNav(url) {
  const current = new URL(window.location.href);
  return (
    normalizePathname(url.pathname) === normalizePathname(current.pathname)
    && url.search === current.search
    && !url.hash
  );
}

function shouldNavigateLink(link, event) {
  const url = resolveInternalUrl(link);
  if (!url) return false;
  if (event && isModifiedClick(event)) return false;
  if (isSamePageHash(url)) return false;
  return true;
}

function isHeavyListingUrl(url) {
  const path = url.pathname.replace(/\\/g, "/");
  return /\/pallety-opt\/?(index\.html)?$/i.test(path);
}

function prefetchDocument(url) {
  if (!prefetchAllowed()) return;
  if (isHeavyListingUrl(url)) return;
  const key = url.href;
  if (prefetched.has(key)) return;
  if (prefetched.size >= MAX_PREFETCH) return;
  prefetched.add(key);
  const el = document.createElement("link");
  el.rel = "prefetch";
  el.as = "document";
  el.href = key;
  document.head.append(el);
}

function prefetchFromLink(link) {
  const url = resolveInternalUrl(link);
  if (!url || isSamePageHash(url)) return;
  prefetchDocument(url);
}

function runSoftReveal() {
  if (sessionStorage.getItem(NAV_FLAG) !== "1") return;
  sessionStorage.removeItem(NAV_FLAG);
  if (prefersReducedMotion() || supportsCrossDocumentViewTransitions()) return;

  const main = document.getElementById("content");
  if (!main) return;
  main.classList.add("page-soft-reveal");
  requestAnimationFrame(() => {
    main.classList.add("page-soft-reveal-active");
  });
  window.setTimeout(() => {
    main.classList.remove("page-soft-reveal", "page-soft-reveal-active");
  }, REVEAL_MS + 40);
}

function prefetchNavOnIdle() {
  const run = () => {
    if (!prefetchAllowed()) return;
    const anchors = document.querySelectorAll(".header-nav a[href]");
    for (const anchor of anchors) {
      if (prefetched.size >= MAX_PREFETCH) break;
      prefetchFromLink(anchor);
    }
  };
  if ("requestIdleCallback" in window) {
    requestIdleCallback(run, { timeout: 2500 });
  } else {
    window.setTimeout(run, 800);
  }
}

export function initPageTransitions() {
  prefetchNavOnIdle();

  document.addEventListener(
    "mouseover",
    (event) => {
      const link = event.target.closest("a[href]");
      if (link) prefetchFromLink(link);
    },
    { passive: true },
  );

  document.addEventListener(
    "touchstart",
    (event) => {
      const link = event.target.closest("a[href]");
      if (link) prefetchFromLink(link);
    },
    { passive: true },
  );

  document.addEventListener(
    "focusin",
    (event) => {
      const link = event.target.closest("a[href]");
      if (link) prefetchFromLink(link);
    },
    { passive: true },
  );

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!shouldNavigateLink(link, event)) return;
    const url = resolveInternalUrl(link);
    if (!url) return;
    if (isSameDocumentNav(url)) {
      event.preventDefault();
      return;
    }
    sessionStorage.setItem(NAV_FLAG, "1");
  });

  if (prefersReducedMotion()) return;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runSoftReveal, { once: true });
  } else {
    runSoftReveal();
  }
}