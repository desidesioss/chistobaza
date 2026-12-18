import { prefersReducedMotion } from "./dialog-motion.js";

const SESSION_KEY = "stoklot-site-splash-v2";
const VIEW = 144;
const RING_C = VIEW / 2;
const RING_R = 46;
const RING_LEN = 2 * Math.PI * RING_R;
const MIN_RUN_MS = 1900;
const FINISH_MS = 520;
const HOLD_AT_100_MS = 420;
const EXIT_MS = 1580;

const CHROME_SELECTOR = ".site-header, #content, .site-footer, .mobile-cart-bar";

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function lockBody(lock) {
  const html = document.documentElement;
  const body = document.body;
  if (lock) {
    const scrollY = window.scrollY;
    body.dataset.splashScroll = String(scrollY);
    body.style.position = "fixed";
    body.style.insetInline = "0";
    body.style.top = `-${scrollY}px`;
    html.classList.add("site-splash-open");
    return;
  }
  const scrollY = Number(body.dataset.splashScroll || 0);
  body.style.position = "";
  body.style.insetInline = "";
  body.style.top = "";
  delete body.dataset.splashScroll;
  html.classList.remove("site-splash-open", "site-splash-reveal");
  window.scrollTo(0, scrollY);
}

function markChrome() {
  document.querySelectorAll(CHROME_SELECTOR).forEach((node) => {
    node.classList.add("site-splash-chrome");
  });
}

function unmarkChrome() {
  document.querySelectorAll(".site-splash-chrome").forEach((node) => {
    node.classList.remove("site-splash-chrome");
  });
}

function brandLabel() {
  const logo = document.querySelector(".header-logo img");
  if (logo?.alt) return logo.alt.trim();
  const text = document.querySelector(".header-logo, .header-brand");
  if (text?.textContent) return text.textContent.trim();
  return "СТОКЛОТ";
}

function computeRatio(elapsed, pageLoaded) {
  if (elapsed < MIN_RUN_MS) {
    const eased = easeOutCubic(elapsed / MIN_RUN_MS);
    const cap = pageLoaded ? 0.92 : 0.86;
    return eased * cap;
  }
  if (!pageLoaded) return 0.92;
  const fin = easeOutCubic(Math.min(1, (elapsed - MIN_RUN_MS) / FINISH_MS));
  return 0.92 + fin * 0.08;
}

function hintForRatio(ratio) {
  if (ratio >= 0.995) return "Готово";
  if (ratio >= 0.68) return "Почти готово";
  if (ratio >= 0.34) return "Подгружаем каталог";
  return "Готовим витрину";
}

export function initSiteSplash() {
  if (typeof window === "undefined" || !document.body) return;
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return;
  } catch {
    return;
  }

  const uid = Math.random().toString(36).slice(2, 9);
  const gradId = `site-splash-grad-${uid}`;
  const glowId = `site-splash-glow-${uid}`;

  const root = document.createElement("div");
  root.className = "site-splash";
  root.innerHTML = `
    <p class="site-splash__sr" role="status" aria-live="polite" data-splash-status>Загрузка сайта</p>
    <div class="site-splash__inner">
      <p class="site-splash__brand" data-splash-brand></p>
      <div class="site-splash__ring" aria-hidden="true">
        <svg class="site-splash__svg" viewBox="0 0 ${VIEW} ${VIEW}" focusable="false" overflow="visible">
          <defs>
            <linearGradient id="${gradId}" gradientUnits="userSpaceOnUse" x1="${RING_C - RING_R}" y1="${RING_C}" x2="${RING_C + RING_R}" y2="${RING_C}">
              <stop offset="0%" stop-color="#e6b800" />
              <stop offset="45%" stop-color="#ffcc00" />
              <stop offset="100%" stop-color="#fff0a8" />
            </linearGradient>
            <filter id="${glowId}" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation="2.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <circle class="site-splash__aura" cx="${RING_C}" cy="${RING_C}" r="${RING_R + 14}" />
          <circle class="site-splash__track" cx="${RING_C}" cy="${RING_C}" r="${RING_R}" />
          <g class="site-splash__runner-wrap">
            <circle class="site-splash__runner" cx="${RING_C}" cy="${RING_C}" r="${RING_R}" />
          </g>
          <circle class="site-splash__progress" cx="${RING_C}" cy="${RING_C}" r="${RING_R}" stroke="url(#${gradId})" filter="url(#${glowId})" />
        </svg>
        <p class="site-splash__percent"><span data-splash-percent>0</span><span class="site-splash__pct-sign">%</span></p>
      </div>
      <p class="site-splash__hint" data-splash-hint>Готовим витрину</p>
    </div>
  `;

  const brandEl = root.querySelector("[data-splash-brand]");
  if (brandEl) brandEl.textContent = brandLabel();

  const progress = root.querySelector(".site-splash__progress");
  const percentNum = root.querySelector("[data-splash-percent]");
  const status = root.querySelector("[data-splash-status]");
  const hint = root.querySelector("[data-splash-hint]");

  if (progress instanceof SVGCircleElement) {
    progress.style.strokeDasharray = String(RING_LEN);
    progress.style.strokeDashoffset = String(RING_LEN);
  }

  markChrome();
  document.body.append(root);
  lockBody(true);

  let exited = false;
  let pageLoaded = document.readyState === "complete";
  let holdStart = 0;

  const markSeen = () => {
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const exit = () => {
    if (exited) return;
    exited = true;
    markSeen();
    root.classList.add("site-splash--done");
    const done = () => {
      root.remove();
      document.documentElement.classList.remove("site-splash-reveal");
      unmarkChrome();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => lockBody(false));
      });
    };
    if (prefersReducedMotion()) {
      document.documentElement.classList.add("site-splash-reveal");
      root.classList.add("site-splash--exit");
      done();
      return;
    }
    const html = document.documentElement;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        html.classList.add("site-splash-reveal");
        root.classList.add("site-splash--exit");
      });
    });
    window.setTimeout(done, EXIT_MS + 120);
  };

  if (!pageLoaded) {
    window.addEventListener(
      "load",
      () => {
        pageLoaded = true;
      },
      { once: true },
    );
  }

  const setProgress = (ratio) => {
    const pct = Math.round(ratio * 100);
    if (percentNum) percentNum.textContent = String(pct);
    if (status) status.textContent = `Загрузка ${pct} процентов`;
    if (hint) hint.textContent = hintForRatio(ratio);
    if (progress instanceof SVGCircleElement) {
      progress.style.strokeDashoffset = String(RING_LEN * (1 - ratio));
    }
  };

  const reduced = prefersReducedMotion();
  if (reduced) {
    setProgress(1);
    if (hint) hint.textContent = "Готово";
    requestAnimationFrame(() => exit());
    return;
  }

  const start = performance.now();

  const tick = (now) => {
    if (exited) return;
    const elapsed = now - start;
    const ratio = computeRatio(elapsed, pageLoaded);
    setProgress(ratio);

    if (ratio >= 0.995) {
      if (!holdStart) holdStart = now;
      if (now - holdStart >= HOLD_AT_100_MS) {
        exit();
        return;
      }
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}