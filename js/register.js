import { registerUser } from "./auth-demo.js";
import { initPasswordToggles } from "./password-toggle.js";
import { paintHeaderCart } from "./header-cart.js";
import { browserStorage } from "./local-store.js";
import { finishPreorderAfterAuth, initPreorderRegisterHint } from "./preorder.js";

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

export async function initRegisterPage() {
  const storage = browserStorage();
  if (!storage) return;
  paintHeaderCart(storage);

  initPasswordToggles();
  initPreorderRegisterHint();

  const form = document.getElementById("register-form");
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const fields = {
      company: String(data.get("company") || ""),
      inn: String(data.get("inn") || ""),
      person: String(data.get("person") || ""),
      phone: String(data.get("phone") || ""),
      email: String(data.get("email") || ""),
      segment: String(data.get("segment") || ""),
      volume: String(data.get("volume") || ""),
      comment: String(data.get("comment") || ""),
      password: String(data.get("password") || ""),
      passwordConfirm: String(data.get("passwordConfirm") || ""),
    };
    if (fields.password !== fields.passwordConfirm) {
      setInvalid(new Set(["passwordConfirm"]));
      showAlert("form-alert", ["Пароли не совпадают."]);
      return;
    }
    const result = await registerUser(storage, fields);
    if (!result.ok) {
      setInvalid(new Set(result.errors.map(([name]) => name)));
      showAlert("form-alert", result.errors.map(([, message]) => message));
      return;
    }
    window.location.href = await finishPreorderAfterAuth(storage);
  });
}

initRegisterPage();