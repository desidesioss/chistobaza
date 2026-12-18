import { loginUser } from "./auth-demo.js";
import { initPasswordToggles } from "./password-toggle.js";
import { paintHeaderCart } from "./header-cart.js";
import { browserStorage } from "./local-store.js";
import { finishPreorderAfterAuth, preorderProductFromUrl } from "./preorder.js";

function showAlert(id, messages) {
  const box = document.getElementById(id);
  if (!box) return;
  if (!messages.length) {
    box.hidden = true;
    box.replaceChildren();
    return;
  }
  box.hidden = false;
  box.tabIndex = -1;
  box.replaceChildren();
  messages.forEach((text) => {
    const p = document.createElement("p");
    p.textContent = text;
    box.append(p);
  });
  box.focus({ preventScroll: true });
}

function setInvalid(names) {
  document.querySelectorAll("[data-field]").forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    const name = node.dataset.field;
    if (!name) return;
    if (names.has(name)) node.setAttribute("data-invalid", "true");
    else node.removeAttribute("data-invalid");
  });
}

async function redirectCabinet(storage) {
  window.location.href = await finishPreorderAfterAuth(storage);
}

export async function initLoginPage() {
  const storage = browserStorage();
  if (!storage) return;
  paintHeaderCart(storage);
  const preorder = preorderProductFromUrl();
  if (preorder) {
    const hint = document.getElementById("preorder-hint");
    if (hint instanceof HTMLElement) {
      hint.hidden = false;
      hint.textContent = `После входа откроем заявку с предзаказом: «${preorder.name}».`;
    }
  }

  initPasswordToggles();

  const form = document.getElementById("login-form");
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const result = await loginUser(storage, String(data.get("email") || ""), String(data.get("password") || ""));
    if (!result.ok) {
      setInvalid(new Set(result.errors.map(([name]) => name)));
      showAlert("form-alert", result.errors.map(([, message]) => message));
      return;
    }
    showAlert("form-alert", []);
    setInvalid(new Set());
    await redirectCabinet(storage);
  });
}

initLoginPage();