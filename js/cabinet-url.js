/**
 * Build URLs under /kabinet/ regardless of login, register, or index page.
 */
export function kabinetRootUrl(relativePath = "index.html", baseHref = window.location.href) {
  const url = new URL(baseHref);
  const match = url.pathname.match(/^(.*\/kabinet)(?:\/|$)/i);
  const base = match ? `${match[1]}/` : url.pathname.replace(/[^/]*$/, "");
  const file = String(relativePath || "index.html").replace(/^\/+/, "");
  url.pathname = `${base}${file}`.replace(/\/{2,}/g, "/");
  return url;
}