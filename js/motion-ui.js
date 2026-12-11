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

function initCardReveal() {
  if (prefersReducedMotion()) return;
  const cards = document.querySelectorAll(".product--stock");
  if (!cards.length) return;
  const show = (el) => el.classList.add("motion-card--shown");
  if (!("IntersectionObserver" in window)) {
    cards.forEach(show);
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        show(entry.target);
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -4% 0px", threshold: 0.08 },
  );
  cards.forEach((card) => {
    card.classList.add("motion-card--pending");
    observer.observe(card);
  });
}

export function initMotionUi() {
  initDialogMotion();
  initInteractiveMotion();
  initCardReveal();
}

export { openDialogAnimated };