const MODAL_MS = 300;

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function openDialogAnimated(dialog) {
  if (!(dialog instanceof HTMLDialogElement)) return;
  if (dialog.open) {
    dialog.classList.add("motion-dialog--visible");
    return;
  }
  dialog.classList.remove("motion-dialog--visible", "is-closing");
  dialog.showModal();
  if (prefersReducedMotion()) {
    dialog.classList.add("motion-dialog--visible");
    return;
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      dialog.classList.add("motion-dialog--visible");
    });
  });
}

export function closeDialogAnimated(dialog) {
  if (!(dialog instanceof HTMLDialogElement) || !dialog.open) return;
  if (prefersReducedMotion()) {
    dialog.classList.remove("motion-dialog--visible", "is-closing");
    dialog.close();
    return;
  }
  if (dialog.classList.contains("is-closing")) return;
  dialog.classList.add("is-closing");
  dialog.classList.remove("motion-dialog--visible");
  let finished = false;
  const panel = dialog.querySelector(".pallet-dialog-panel");
  const done = () => {
    if (finished) return;
    finished = true;
    dialog.classList.remove("is-closing", "motion-dialog--visible");
    if (dialog.open) dialog.close();
  };
  if (panel) {
    const onEnd = (event) => {
      if (event.target !== panel) return;
      if (event.propertyName !== "opacity" && event.propertyName !== "transform") return;
      panel.removeEventListener("transitionend", onEnd);
      done();
    };
    panel.addEventListener("transitionend", onEnd);
  }
  window.setTimeout(done, MODAL_MS + 60);
}