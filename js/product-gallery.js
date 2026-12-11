export function initProductGallery() {
  const main = document.querySelector(".product-gallery__main-img");
  const thumbs = document.querySelectorAll(".product-gallery__thumb");
  if (!(main instanceof HTMLImageElement) || !thumbs.length) return;

  thumbs.forEach((control) => {
    control.addEventListener("click", () => {
      if (!(control instanceof HTMLButtonElement)) return;
      const src = control.getAttribute("data-gallery-src");
      const alt = control.getAttribute("data-gallery-alt");
      if (!src) return;
      main.src = src;
      if (alt) main.alt = alt;
      thumbs.forEach((item) => {
        item.classList.toggle("is-active", item === control);
      });
    });
  });
}