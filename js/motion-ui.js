import { openDialogAnimated, prefersReducedMotion } from "./dialog-motion.js";

function initDialogMotion() {
  document.querySelectorAll("dialog.pallet-dialog").forEach((dialog) => {
    if (!(dialog instanceof HTMLDialogElement)) return;
    if (dialog.dataset.motionBound === "1") return;
    dialog.dataset.motionBound = "1";
    dialog.addEventListener("close", () => {
      dialog.classList.remove("motion-dialog--visible", "is-closing");
    });
  });
}

function initInteractiveMotion() {
  if (prefersReducedMotion()) return;
  document.querySelectorAll("details.product-detail:not(.product-detail--seo)").forEach((details) => {
    details.addEventListener("toggle", () => {
      if (!details.open) return;
      details.classList.remove("product-detail--reveal");
      void details.offsetWidth;
      details.classList.add("product-detail--reveal");
    });
  });
}

function initFaqAccordion() {
  document.querySelectorAll(".faq-accordion").forEach((group) => {
    group.querySelectorAll(".faq-accordion-item").forEach((item) => {
      if (!(item instanceof HTMLDetailsElement)) return;
      if (item.dataset.motionBound === "1") return;
      item.dataset.motionBound = "1";
      item.addEventListener("toggle", () => {
        if (!item.open) return;
        group.querySelectorAll(".faq-accordion-item").forEach((other) => {
          if (other !== item && other.open) other.open = false;
        });
      });
    });
  });
}

const CARD_IN_GRID = ":scope > .product--stock, :scope > .pallet-card";
const CARD_GRID = ".product-grid--stock, .pallet-grid";
const STAGGER_MS = 24;
const STAGGER_CAP = 10;
const FAILSAFE_MS = 900;

function prepareCard(card, index) {
  card.classList.add("motion-card--pending");
  card.style.setProperty("--motion-stagger", `${Math.min(index, STAGGER_CAP) * STAGGER_MS}ms`);
}

function revealCard(card) {
  card.classList.add("motion-card--shown");
}

function revealBatch(cards) {
  requestAnimationFrame(() => {
    cards.forEach(revealCard);
  });
}

function gridInViewport(grid) {
  const rect = grid.getBoundingClientRect();
  return rect.top < window.innerHeight * 0.92 && rect.bottom > 0;
}

function initCardReveal() {
  if (prefersReducedMotion()) return;

  const pendingAll = [];

  document.querySelectorAll(CARD_GRID).forEach((grid) => {
    const cards = [...grid.querySelectorAll(CARD_IN_GRID)];
    if (!cards.length) return;
    cards.forEach((card, index) => {
      prepareCard(card, index);
      pendingAll.push(card);
    });

    const runReveal = () => revealBatch(cards);

    if (gridInViewport(grid)) {
      runReveal();
      return;
    }

    if (!("IntersectionObserver" in window)) {
      runReveal();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        runReveal();
        observer.disconnect();
      },
      { threshold: 0.02, rootMargin: "48px 0px 48px 0px" },
    );
    observer.observe(grid);
  });

  window.setTimeout(() => {
    pendingAll
      .filter((card) => card.classList.contains("motion-card--pending") && !card.classList.contains("motion-card--shown"))
      .forEach(revealCard);
  }, FAILSAFE_MS);
}

export function initMotionUi() {
  initDialogMotion();
  initInteractiveMotion();
  initFaqAccordion();
  initCardReveal();
}

export { openDialogAnimated };