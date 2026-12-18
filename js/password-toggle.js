/**
 * Toggle visibility on password fields that use .field-password markup.
 */
export function initPasswordToggles(root = document) {
  root.querySelectorAll("[data-password-toggle]").forEach((button) => {
    if (!(button instanceof HTMLButtonElement)) return;
    if (button.dataset.passwordToggleBound === "true") return;
    const wrap = button.closest(".field-password");
    const input = wrap?.querySelector('input.field-input--password, input[type="password"]');
    if (!(input instanceof HTMLInputElement)) return;

    button.dataset.passwordToggleBound = "true";

    const setVisible = (visible) => {
      input.type = visible ? "text" : "password";
      button.setAttribute("aria-pressed", visible ? "true" : "false");
      button.setAttribute("aria-label", visible ? "Скрыть пароль" : "Показать пароль");
      button.classList.toggle("field-password-toggle--on", visible);
    };

    button.addEventListener("click", () => {
      setVisible(input.type === "password");
    });
  });
}