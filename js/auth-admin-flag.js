(() => {
  const THEME_KEY = "eurekaclean_theme";
  const PRELOAD_CLASS = "auth-preload";
  const authStore = window.EUREKA_AUTH || null;

  function normalizeTheme(theme) {
    return String(theme || "").trim().toLowerCase() === "dark" ? "dark" : "light";
  }

  function getTheme() {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored) return normalizeTheme(stored);
    } catch (error) {
      // ignore storage errors
    }
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyThemePreload(theme) {
    const normalized = normalizeTheme(theme);
    const isDark = normalized === "dark";
    document.documentElement.style.colorScheme = normalized;
    document.documentElement.setAttribute("data-theme", normalized);
    document.documentElement.classList.toggle("theme-dark", isDark);
    document.documentElement.classList.toggle("theme-light", !isDark);
    if (document.body) {
      document.body.classList.toggle("theme-dark", isDark);
      document.body.classList.toggle("theme-light", !isDark);
    }
  }

  document.documentElement.classList.add(PRELOAD_CLASS);
  if (document.body) document.body.classList.add(PRELOAD_CLASS);

  applyThemePreload(getTheme());

  document.addEventListener("DOMContentLoaded",()=>applyThemePreload(getTheme()),{once:true});
  function releasePreload() {
    document.documentElement.classList.remove("page-data-pending", PRELOAD_CLASS);
    if (document.body) document.body.classList.remove(PRELOAD_CLASS);
  }

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(releasePreload);
  });

  window.setTimeout(releasePreload, 1600);
})();
