// Shared defaults and URL helpers. Loaded by the popup, the service worker
// (via importScripts) and the content script (before content.js).
globalThis.WC = {
  DEFAULTS: {
    enabled: false,
    site: "",
    condition: "disappears",
    targetText: "",
    sessionText: "",
    interval: 30,
    jitter: 0,
    sound: true,
    volume: 150,
    notify: true,
    showBadge: true,
  },

  // Accepts "example.com", "https://example.com/path" or a full URL and
  // returns the origin. Throws if the value is not an http(s) URL.
  normalizeSite(value) {
    const raw = String(value || "").trim();
    if (!raw) throw new Error("Enter the site to watch.");
    const url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Only http and https sites are supported.");
    }
    return url.origin;
  },

  siteMatches(href, site) {
    if (!site) return false;
    return href === site || href.startsWith(`${site}/`);
  },

  hostPattern(site) {
    return `${site}/*`;
  },
};
