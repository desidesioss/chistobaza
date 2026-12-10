const TAB_IDS = ["order", "profile", "orders", "pallets", "bonuses"];

function tabFromHash() {
  const raw = window.location.hash.replace(/^#/, "").toLowerCase();
  if (TAB_IDS.includes(raw)) return raw;
  return "order";
}

export function setCabinetTab(tabId, { focusPanel = false, updateHash = true } = {}) {
  if (!TAB_IDS.includes(tabId)) tabId = "order";
  document.querySelectorAll("[data-cabinet-tab]").forEach((control) => {
    const active = control.getAttribute("data-cabinet-tab") === tabId;
    control.setAttribute("aria-selected", active ? "true" : "false");
    control.tabIndex = active ? 0 : -1;
  });
  document.querySelectorAll("[data-cabinet-panel]").forEach((panel) => {
    const show = panel.getAttribute("data-cabinet-panel") === tabId;
    panel.hidden = !show;
  });
  if (updateHash) {
    const next = `#${tabId}`;
    if (window.location.hash !== next) {
      history.replaceState(null, "", `${window.location.pathname}${window.location.search}${next}`);
    }
  }
  if (focusPanel) {
    const panel = document.getElementById(`cabinet-panel-${tabId}`);
    if (panel) panel.focus({ preventScroll: true });
  }
}

function focusRelativeTab(current, delta) {
  const index = TAB_IDS.indexOf(current);
  if (index < 0) return;
  const next = TAB_IDS[(index + delta + TAB_IDS.length) % TAB_IDS.length];
  const button = document.querySelector(`[data-cabinet-tab="${next}"]`);
  button?.focus();
  setCabinetTab(next, { focusPanel: true });
}

export function initCabinetTabs({ onLogout } = {}) {
  if (!document.getElementById("client-dashboard")) return;

  document.querySelectorAll("[data-cabinet-tab]").forEach((control) => {
    control.addEventListener("click", () => {
      const tabId = control.getAttribute("data-cabinet-tab");
      if (tabId) setCabinetTab(tabId, { focusPanel: true });
    });
    control.addEventListener("keydown", (event) => {
      const tabId = control.getAttribute("data-cabinet-tab");
      if (!tabId || !TAB_IDS.includes(tabId)) return;
      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        event.preventDefault();
        focusRelativeTab(tabId, 1);
      } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        event.preventDefault();
        focusRelativeTab(tabId, -1);
      } else if (event.key === "Home") {
        event.preventDefault();
        setCabinetTab(TAB_IDS[0], { focusPanel: true });
        document.querySelector(`[data-cabinet-tab="${TAB_IDS[0]}"]`)?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        const last = TAB_IDS[TAB_IDS.length - 1];
        setCabinetTab(last, { focusPanel: true });
        document.querySelector(`[data-cabinet-tab="${last}"]`)?.focus();
      }
    });
  });

  window.addEventListener("hashchange", () => setCabinetTab(tabFromHash(), { updateHash: false }));
  setCabinetTab(tabFromHash(), { updateHash: false });

  document.getElementById("cabinet-logout")?.addEventListener("click", () => {
    onLogout?.();
  });
}