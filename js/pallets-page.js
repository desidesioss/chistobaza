import { closeDialogAnimated, openDialogAnimated } from "./dialog-motion.js";

const compositionById = new Map();
const mediaById = new Map();

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function loadPalletData() {
  const compositionNode = document.getElementById("pallets-composition-data");
  if (compositionNode?.textContent) {
    try {
      const list = JSON.parse(compositionNode.textContent);
      if (Array.isArray(list)) {
        list.forEach((entry) => {
          if (entry?.id && Array.isArray(entry.composition)) {
            compositionById.set(entry.id, { title: entry.title, composition: entry.composition });
          }
        });
      }
    } catch {
      /* ignore */
    }
  }
  const mediaNode = document.getElementById("pallets-media-data");
  if (mediaNode?.textContent) {
    try {
      const list = JSON.parse(mediaNode.textContent);
      if (Array.isArray(list)) {
        list.forEach((entry) => {
          if (entry?.id && Array.isArray(entry.items) && entry.items.length) {
            mediaById.set(entry.id, { title: entry.title, items: entry.items });
          }
        });
      }
    } catch {
      /* ignore */
    }
  }
}

function renderDialogList(dialog, query) {
  const list = dialog.querySelector("#pallet-dialog-list");
  if (!list) return;
  const palletId = dialog.dataset.palletId;
  const data = palletId ? compositionById.get(palletId) : null;
  list.replaceChildren();
  if (!data) return;
  const q = normalizeSearch(query);
  const items = data.composition.filter((line) => !q || normalizeSearch(line).includes(q));
  if (!items.length) {
    const empty = document.createElement("li");
    empty.className = "pallet-dialog-empty";
    empty.textContent = "Ничего не найдено";
    list.append(empty);
    return;
  }
  items.forEach((line) => {
    const li = document.createElement("li");
    li.textContent = line;
    list.append(li);
  });
}

function normalizeSearch(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function openPalletDialog(palletId) {
  const dialog = document.getElementById("pallet-dialog");
  const data = compositionById.get(palletId);
  if (!(dialog instanceof HTMLDialogElement) || !data) return;
  const title = dialog.querySelector("#pallet-dialog-title");
  if (title) title.textContent = `Состав: паллет «${data.title}»`;
  dialog.dataset.palletId = palletId;
  const search = dialog.querySelector("#pallet-dialog-search");
  if (search instanceof HTMLInputElement) {
    search.value = "";
  }
  renderDialogList(dialog, "");
  openDialogAnimated(dialog);
  if (search instanceof HTMLInputElement) search.focus();
}

function closePalletDialog() {
  const dialog = document.getElementById("pallet-dialog");
  if (dialog instanceof HTMLDialogElement) closeDialogAnimated(dialog);
}

let mediaSlideIndex = 0;
let mediaDialogId = "";

function pauseMediaVideos(stage) {
  if (!stage) return;
  stage.querySelectorAll("video").forEach((video) => {
    video.pause();
  });
}

function createMediaSlideRoot(item) {
  const slide = document.createElement("div");
  slide.className = "pallet-media-slide";
  if (item.type === "video") {
    const wrap = document.createElement("div");
    wrap.className = "pallet-media-video-wrap";
    const video = document.createElement("video");
    video.className = "pallet-media-stage-video";
    video.controls = true;
    video.playsInline = true;
    video.preload = "auto";
    if (item.poster) video.poster = item.poster;
    video.setAttribute("aria-label", item.alt || "Видео паллета");
    const source = document.createElement("source");
    source.src = item.src;
    source.type = "video/mp4";
    video.append(source);
    wrap.append(video);
    slide.append(wrap);
  } else {
    const img = document.createElement("img");
    img.className = "pallet-media-stage-img";
    img.src = item.src;
    img.alt = item.alt || "";
    img.decoding = "async";
    slide.append(img);
  }
  return slide;
}

function slideUsesVideo(item) {
  return item?.type === "video";
}

function formatMediaCounter(data, item) {
  const photos = data.items.filter((entry) => entry.type === "image");
  const videos = data.items.filter((entry) => entry.type === "video");
  if (item.type === "video") {
    const videoIndex = videos.indexOf(item) + 1;
    return `Видео ${videoIndex} из ${videos.length}`;
  }
  const photoIndex = photos.indexOf(item) + 1;
  return `Фото ${photoIndex} из ${photos.length}`;
}

function renderMediaSlide(direction = 0) {
  const stage = document.getElementById("pallet-media-stage");
  const counter = document.getElementById("pallet-media-counter");
  const thumbs = document.getElementById("pallet-media-thumbs");
  const data = mediaDialogId ? mediaById.get(mediaDialogId) : null;
  if (!stage || !data?.items.length) return;

  const total = data.items.length;
  mediaSlideIndex = ((mediaSlideIndex % total) + total) % total;
  const item = data.items[mediaSlideIndex];
  const nextRoot = createMediaSlideRoot(item);
  const outgoing = stage.querySelector(".pallet-media-slide:not(.pallet-media-slide--outgoing)");
  const animate =
    direction !== 0 && outgoing && !prefersReducedMotion() && stage.contains(outgoing);

  stage.classList.toggle("pallet-media-stage--video", slideUsesVideo(item));
  stage.classList.toggle("pallet-media-stage--image", !slideUsesVideo(item));

  if (animate) {
    pauseMediaVideos(stage);
    const dirClass = direction > 0 ? "pallet-media-slide--from-next" : "pallet-media-slide--from-prev";
    outgoing.classList.add("pallet-media-slide--stacked", "pallet-media-slide--outgoing", dirClass);
    nextRoot.classList.add("pallet-media-slide--incoming", dirClass);
    stage.append(nextRoot);
    requestAnimationFrame(() => {
      outgoing.classList.add("is-active");
      nextRoot.classList.add("is-active");
    });
    const removeOutgoing = () => {
      if (outgoing.isConnected) outgoing.remove();
    };
    outgoing.addEventListener("transitionend", removeOutgoing, { once: true });
    window.setTimeout(removeOutgoing, 320);
  } else {
    pauseMediaVideos(stage);
    stage.replaceChildren(nextRoot);
  }

  if (counter) counter.textContent = formatMediaCounter(data, item);

  if (thumbs) {
    thumbs.querySelectorAll("[data-thumb-index]").forEach((button) => {
      const index = Number(button.getAttribute("data-thumb-index"));
      button.setAttribute("aria-current", index === mediaSlideIndex ? "true" : "false");
    });
  }

  const prev = document.getElementById("pallet-media-prev");
  const next = document.getElementById("pallet-media-next");
  if (prev instanceof HTMLButtonElement) prev.disabled = total <= 1;
  if (next instanceof HTMLButtonElement) next.disabled = total <= 1;
}

function buildMediaThumbs(palletId) {
  const thumbs = document.getElementById("pallet-media-thumbs");
  const data = mediaById.get(palletId);
  if (!thumbs || !data) return;
  thumbs.replaceChildren();
  data.items.forEach((item, index) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pallet-media-thumb";
    button.setAttribute("data-thumb-index", String(index));
    button.setAttribute("aria-label", item.alt || `Слайд ${index + 1}`);
    if (item.type === "video") {
      button.classList.add("pallet-media-thumb--video");
      const thumbImg = document.createElement("img");
      thumbImg.src = item.poster || item.src;
      thumbImg.alt = "";
      thumbImg.width = 88;
      thumbImg.height = 64;
      thumbImg.loading = "lazy";
      thumbImg.decoding = "async";
      if (!item.poster) thumbImg.classList.add("pallet-media-thumb-fallback");
      const play = document.createElement("span");
      play.className = "pallet-media-thumb-play";
      play.setAttribute("aria-hidden", "true");
      button.append(thumbImg, play);
    } else {
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = "";
      img.width = 80;
      img.height = 60;
      img.loading = "lazy";
      img.decoding = "async";
      button.append(img);
    }
    button.addEventListener("click", () => {
      const previous = mediaSlideIndex;
      mediaSlideIndex = index;
      const dir = index > previous ? 1 : index < previous ? -1 : 0;
      renderMediaSlide(dir);
    });
    li.append(button);
    thumbs.append(li);
  });
}

function openPalletMediaDialog(palletId, startIndex = 0) {
  const dialog = document.getElementById("pallet-media-dialog");
  const data = mediaById.get(palletId);
  if (!(dialog instanceof HTMLDialogElement) || !data) return;
  const title = dialog.querySelector("#pallet-media-dialog-title");
  if (title) title.textContent = `Фото и видео: «${data.title}»`;
  mediaDialogId = palletId;
  mediaSlideIndex = startIndex;
  buildMediaThumbs(palletId);
  renderMediaSlide();
  openDialogAnimated(dialog);
}

function closePalletMediaDialog() {
  const dialog = document.getElementById("pallet-media-dialog");
  const stage = document.getElementById("pallet-media-stage");
  pauseMediaVideos(stage);
  if (dialog instanceof HTMLDialogElement) closeDialogAnimated(dialog);
  mediaDialogId = "";
}

function renderInlineGallerySlide(gallery, index, direction = 0) {
  const palletId = gallery.getAttribute("data-pallet-gallery");
  const data = palletId ? mediaById.get(palletId) : null;
  const stage = gallery.querySelector("[data-pallet-stage]");
  const counter = gallery.querySelector("[data-pallet-counter]");
  if (!data?.items.length || !stage) return;

  const total = data.items.length;
  const safeIndex = ((index % total) + total) % total;
  const item = data.items[safeIndex];
  const nextRoot = createMediaSlideRoot(item);

  pauseMediaVideos(stage);
  stage.classList.toggle("pallet-gallery__stage--video", slideUsesVideo(item));
  stage.classList.toggle("pallet-gallery__stage--image", !slideUsesVideo(item));
  stage.replaceChildren(nextRoot);

  if (counter) counter.textContent = formatMediaCounter(data, item);

  gallery.querySelectorAll("[data-pallet-slide]").forEach((button) => {
    const thumbIndex = Number(button.getAttribute("data-pallet-slide"));
    button.classList.toggle("is-active", thumbIndex === safeIndex);
  });

  const prev = gallery.querySelector("[data-pallet-prev]");
  const next = gallery.querySelector("[data-pallet-next]");
  if (prev instanceof HTMLButtonElement) prev.disabled = total <= 1;
  if (next instanceof HTMLButtonElement) next.disabled = total <= 1;

  gallery.dataset.palletSlide = String(safeIndex);
  void direction;
}

function initPalletInlineGalleries() {
  document.querySelectorAll("[data-pallet-gallery]").forEach((gallery) => {
    const palletId = gallery.getAttribute("data-pallet-gallery");
    if (!palletId || !mediaById.get(palletId)?.items.length) return;

    let index = Number(gallery.dataset.palletSlide);
    if (!Number.isFinite(index)) index = 0;

    gallery.querySelector("[data-pallet-prev]")?.addEventListener("click", () => {
      index = Number(gallery.dataset.palletSlide) || 0;
      index -= 1;
      renderInlineGallerySlide(gallery, index, -1);
    });
    gallery.querySelector("[data-pallet-next]")?.addEventListener("click", () => {
      index = Number(gallery.dataset.palletSlide) || 0;
      index += 1;
      renderInlineGallerySlide(gallery, index, 1);
    });
    gallery.querySelectorAll("[data-pallet-slide]").forEach((button) => {
      button.addEventListener("click", () => {
        const nextIndex = Number(button.getAttribute("data-pallet-slide"));
        const previous = Number(gallery.dataset.palletSlide) || 0;
        index = nextIndex;
        const dir = nextIndex > previous ? 1 : nextIndex < previous ? -1 : 0;
        renderInlineGallerySlide(gallery, index, dir);
      });
    });

    const counter = gallery.querySelector("[data-pallet-counter]");
    const stage = gallery.querySelector("[data-pallet-stage]");
    const counterReady = Boolean(counter?.textContent?.trim());
    const stageReady = Boolean(stage?.firstElementChild);
    gallery.dataset.palletSlide = String(index);
    if (!counterReady || !stageReady) {
      renderInlineGallerySlide(gallery, index);
    }
  });
}

function wirePalletMediaDialog() {
  document.querySelectorAll("[data-pallet-media]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-pallet-media");
      if (id) openPalletMediaDialog(id, 0);
    });
  });

  const mediaDialog = document.getElementById("pallet-media-dialog");
  if (!(mediaDialog instanceof HTMLDialogElement)) return;

  mediaDialog.addEventListener("click", (event) => {
    if (event.target === mediaDialog) closePalletMediaDialog();
  });
  mediaDialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closePalletMediaDialog();
  });
  const close = document.getElementById("pallet-media-dialog-close");
  if (close) close.addEventListener("click", closePalletMediaDialog);
  document.getElementById("pallet-media-prev")?.addEventListener("click", () => {
    mediaSlideIndex -= 1;
    renderMediaSlide(-1);
  });
  document.getElementById("pallet-media-next")?.addEventListener("click", () => {
    mediaSlideIndex += 1;
    renderMediaSlide(1);
  });
}

function initPalletGridSearch() {
  const input = document.getElementById("pallet-grid-search");
  const grid = document.getElementById("pallet-grid");
  const meta = document.getElementById("pallet-grid-meta");
  if (!(input instanceof HTMLInputElement) || !grid) return;
  const cards = [...grid.querySelectorAll(".pallet-card[data-pallet-search]")];
  if (!cards.length) return;

  const apply = () => {
    const q = normalizeSearch(input.value);
    let visible = 0;
    cards.forEach((card) => {
      const hay = normalizeSearch(card.getAttribute("data-pallet-search") || "");
      const show = !q || hay.includes(q);
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (meta) {
      meta.textContent =
        visible > 0 ? `Показано ${visible} из ${cards.length} паллет` : "По запросу паллеты не найдены";
    }
  };

  input.addEventListener("input", apply);
  apply();
}

export function initPalletsPage() {
  loadPalletData();
  initPalletInlineGalleries();
  wirePalletMediaDialog();

  if (!document.querySelector(".pallet-grid")) return;
  initPalletGridSearch();

  document.querySelectorAll("[data-pallet-open]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.getAttribute("data-pallet-open");
      if (id) openPalletDialog(id);
    });
  });

  const dialog = document.getElementById("pallet-dialog");
  if (dialog instanceof HTMLDialogElement) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closePalletDialog();
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closePalletDialog();
    });
    const close = dialog.querySelector("#pallet-dialog-close");
    if (close) close.addEventListener("click", closePalletDialog);
    const search = dialog.querySelector("#pallet-dialog-search");
    if (search instanceof HTMLInputElement) {
      search.addEventListener("input", () => renderDialogList(dialog, search.value));
    }
  }
}