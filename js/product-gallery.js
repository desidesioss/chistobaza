import { closeDialogAnimated, openDialogAnimated } from "./dialog-motion.js";

function galleryShots() {
  return [...document.querySelectorAll(".product-gallery__thumb")]
    .map((control) => {
      const src = control.getAttribute("data-gallery-src");
      const alt = control.getAttribute("data-gallery-alt") || "";
      if (!src) return null;
      return { src, alt };
    })
    .filter(Boolean);
}

function activeThumbIndex(thumbs) {
  const list = [...thumbs];
  const index = list.findIndex((item) => item.classList.contains("is-active"));
  return index >= 0 ? index : 0;
}

export function initProductGallery() {
  const main = document.querySelector(".product-gallery__main-img");
  const thumbs = document.querySelectorAll(".product-gallery__thumb");
  const openControl = document.querySelector(".product-gallery__open");
  const dialog = document.getElementById("product-photo-dialog");
  if (!(main instanceof HTMLImageElement) || !openControl) return;

  let dialogIndex = 0;

  const setMain = (src, alt) => {
    main.src = src;
    if (alt) main.alt = alt;
  };

  thumbs.forEach((control) => {
    control.addEventListener("click", () => {
      if (!(control instanceof HTMLButtonElement)) return;
      const src = control.getAttribute("data-gallery-src");
      const alt = control.getAttribute("data-gallery-alt");
      if (!src) return;
      setMain(src, alt || "");
      thumbs.forEach((item) => {
        item.classList.toggle("is-active", item === control);
      });
    });
  });

  if (!(dialog instanceof HTMLDialogElement)) return;

  const dialogImg = document.getElementById("product-photo-dialog-img");
  const nav = document.getElementById("product-photo-dialog-nav");
  const prev = document.getElementById("product-photo-dialog-prev");
  const next = document.getElementById("product-photo-dialog-next");
  const close = document.getElementById("product-photo-dialog-close");

  const renderDialog = (index) => {
    const shots = galleryShots();
    if (!shots.length || !(dialogImg instanceof HTMLImageElement)) return;
    dialogIndex = (index + shots.length) % shots.length;
    const shot = shots[dialogIndex];
    dialogImg.src = shot.src;
    dialogImg.alt = shot.alt;
    if (nav instanceof HTMLElement) nav.hidden = shots.length < 2;
    thumbs.forEach((item, thumbIndex) => {
      item.classList.toggle("is-active", thumbIndex === dialogIndex);
    });
    const activeShot = shots[dialogIndex];
    if (activeShot) setMain(activeShot.src, activeShot.alt);
  };

  const openLightbox = () => {
    const shots = galleryShots();
    if (!shots.length) return;
    renderDialog(activeThumbIndex(thumbs));
    openDialogAnimated(dialog);
  };

  const closeLightbox = () => closeDialogAnimated(dialog);

  openControl.addEventListener("click", () => openLightbox());

  if (close instanceof HTMLButtonElement) {
    close.addEventListener("click", () => closeLightbox());
  }

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeLightbox();
  });

  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeLightbox();
  });

  prev?.addEventListener("click", () => renderDialog(dialogIndex - 1));
  next?.addEventListener("click", () => renderDialog(dialogIndex + 1));

  dialog.addEventListener("keydown", (event) => {
    if (!dialog.open) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      renderDialog(dialogIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      renderDialog(dialogIndex + 1);
    }
  });
}