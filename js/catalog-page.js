(() => {
  window.EUREKA_CATALOG_PAGE_BUILD = "20261216variantes";
  const SESSION_SYNC_KEY = window.EUREKA_CONFIG && window.EUREKA_CONFIG.sessionSyncKey
    ? String(window.EUREKA_CONFIG.sessionSyncKey)
    : "eurekaclean_session_sync";
  const authStore = window.EUREKA_AUTH || null;
  const PROFORMA_KEY_PREFIX = "eurekaclean_proforma_";
  const CATALOG_VIEW_KEY = "eurekaclean_catalog_view";
  const DRAWER_TIP_KEY_PREFIX = "eurekaclean_catalog_tip_seen_";
  const ALL_PRODUCTS_CATEGORY = "all-products";
  const MERGED_CATEGORY_PREFIX = "merged-category::";
  const ADMIN_EMAIL = String(window.EUREKA_ADMIN_EMAIL || "").trim().toLowerCase();
  const MARKET_PRIORITY_SOURCE = window.EUREKA_MARKET_PRIORITY && typeof window.EUREKA_MARKET_PRIORITY === "object"
    ? window.EUREKA_MARKET_PRIORITY
    : {};
  const previewStore = window.EUREKA_PREVIEW || null;
  const catalogUrlParams = new URLSearchParams(window.location.search || "");
  const brands = window.EUREKA_BRANDS;
  const brandFilter = document.getElementById("brandFilter");
  const initialBrand = brands.normalize(catalogUrlParams.get("marca"));
  const parentBrand = brands.productLines.get(initialBrand);
  let currentBrand = parentBrand || (brands.labels.has(initialBrand) ? initialBrand : "");
  let brandOptionsKey = "";
  const requestedParentCategory = String(catalogUrlParams.get("categoria") || "").trim();
  const requestedSubcategory = String(catalogUrlParams.get("subcategoria") || "").trim();
  const requestedPage = Math.max(1, Number.parseInt(String(catalogUrlParams.get("page") || "1"), 10) || 1);

  const byId = id => document.getElementById(id);
  const sizeSelect = byId("pageSize");
  const sortSelect = byId("orderProducts");
  const drawer = byId("catalogSidebarDrawer");
  const quickFilters = byId("quickFilters");
  const offers = byId("offers");
  const expand = byId("expand");
  let offersOnly = catalogUrlParams.get("ofertas") === "1";
  let pageCount = 1;
  let snapshot = null;
  let cachedGroups = null;
  const preferredSize = catalogUrlParams.get("cantidad") || localStorage.getItem("ecPageSize");
  sizeSelect.value = ["12","24","36","48"].includes(preferredSize) ? preferredSize : "24";
  if (Array.from(sortSelect.options).some(o => o.value === catalogUrlParams.get("orden"))) sortSelect.value = catalogUrlParams.get("orden");
  const featuredCodes = new Map(["UNI01333","UNI00151","UNI01061","UNI00860","UNI01615","UNI00106",
    "UNI00954","UNI00222","UNI02113","UNI00834","UNI01252","UNI01532","UNI00911","UNI00055"].map((code,i) => [code,i]));
  const catalogApi = window.EUREKA_CATALOG;
  if (!catalogApi) return;

  let catalogData = {};
  let defaultPromoMap = {};

  function getInitialSearchQuery() {
    try {
      return String(new URLSearchParams(window.location.search || "").get("q") || "").trim();
    } catch (error) {
      return "";
    }
  }

  let currentCategory = ALL_PRODUCTS_CATEGORY;
  let currentPage = requestedPage;
  // Conserva la selección de los enlaces antiguos a líneas y modelos.
  const legacySearch = parentBrand || ["rino", "relima"].includes(initialBrand)
    ? initialBrand[0].toUpperCase() + initialBrand.slice(1) : "";
  let selectedProduct = null;
  let currentSearch = getInitialSearchQuery() || legacySearch;
  let currentCategoryFilter = "";
  let searchRenderTimer = null;
  let viewResizeTimer = null;
  let drawerTipTimer = null;
  let bottomNoticeTimer = null;
  let lockedBodyScrollY = 0;
  let isRedirectingToLogin = false;
  let catalogReady = false;
  let lastCatalogLayoutSignature = "";
  let lastProformaUiSignature = "";
  let returnFocus = null;
  let lastProformaDrawerSignature = "";
  let lastSidebarSignature = "";
  let catalogGridReleaseTimer = null;
  const catalogImageLoadCache = new Set();
  const catalogImagePreloadCache = new Map();
  const catalogProductNodeCache = new Map();
  let requestedParentCategoryApplied = false;
  let requestedSubcategoryApplied = false;
  let requestedPageApplied = false;

  const titleEl = document.getElementById("catalogTitle");
  const subtitleEl = document.getElementById("catalogSubtitle");
  const gridEl = document.getElementById("catalogGrid");
  const paginationEl = document.getElementById("catalogPagination");
  const paginationTopEl = document.getElementById("catalogPaginationTop");
  const catalogSidebarGroupsEl = document.getElementById("catalogSidebarGroups");
  const catalogSidebarEl = document.querySelector(".shop-filters");
  const allProductsButton = document.getElementById("catalogAllProductsBtn");
  const storeHeroStatsEl = document.getElementById("storeHeroStats");
  const catalogSearchHintEl = document.getElementById("catalogSearchHint");
  const catalogSearchStatsEl = document.getElementById("catalogSearchStats");
  const catalogCategoryFilterInput = document.getElementById("catalogCategoryFilterInput");
  const bottomNoticeEl = document.getElementById("bottomNotice");
  const proformaLinkBtn = document.getElementById("proformaLinkBtn");
  const proformaCountBadge = document.getElementById("proformaCountBadge");
  const catalogSearchInput = document.getElementById("catalogSearchInput");
  const defaultSearchHint = catalogSearchInput.placeholder;
  const brandLogo = byId("catalogBrandLogo");
  brandLogo.onerror = () => { brandLogo.hidden = true; };
  const catalogSearchClearBtn = document.getElementById("catalogSearchClearBtn");
  const catalogLayoutEl = document.querySelector(".catalog-layout");
  const catalogSidebarColEl = document.querySelector(".catalog-sidebar-col");
  const catalogMobileToggleBtn = document.getElementById("catalogMobileToggleBtn");
  const catalogMobileFilterChipBtn = document.getElementById("catalogMobileFilterChipBtn");
  const catalogMobileCloseBtn = document.getElementById("catalogMobileCloseBtn");
  const catalogMobileBackdrop = document.getElementById("catalogMobileBackdrop");
  const catalogMobileActiveLabel = document.getElementById("catalogMobileActiveLabel");
  const catalogMobileRangeLabel = document.getElementById("catalogMobileRangeLabel");
  const catalogViewGridBtn = document.getElementById("catalogViewGridBtn");
  const catalogViewListBtn = document.getElementById("catalogViewListBtn");
  const promoCountBadge = document.getElementById("promoCountBadge");
  const promoInner = document.getElementById("promoInner");
  const promoCarouselEl = document.getElementById("promoCarousel");
  const productPreviewModalEl = document.getElementById("productPreviewModal");
  const productPreviewImageEl = document.getElementById("productPreviewImage");
  const productPreviewCategoryEl = document.getElementById("productPreviewCategory");
  const productPreviewNameEl = document.getElementById("productPreviewName");
  const productPreviewCodeEl = document.getElementById("productPreviewCode");
  const productPreviewDescriptionEl = document.getElementById("productPreviewDescription");
  const productPreviewPriceEl = document.getElementById("productPreviewPrice");
  const productPreviewOldPriceEl = document.getElementById("productPreviewOldPrice");
  const productPreviewAddBtn = document.getElementById("productPreviewAddBtn");
  const productPreviewQtyValueEl = document.getElementById("productPreviewQtyValue");
  const mobileProformaBar = document.getElementById("mobileProformaBar");
  const mobileProformaBarCount = document.getElementById("mobileProformaBarCount");
  const mobileProformaSummary = document.getElementById("mobileProformaSummary");
  const proformaDrawer = document.getElementById("proformaDrawer");
  const proformaDrawerBackdrop = document.getElementById("proformaDrawerBackdrop");
  const proformaDrawerCloseBtn = document.getElementById("proformaDrawerCloseBtn");
  const proformaDrawerKeepShoppingBtn = document.getElementById("proformaDrawerKeepShoppingBtn");
  const proformaDrawerItems = document.getElementById("proformaDrawerItems");
  const proformaDrawerSubtotal = document.getElementById("proformaDrawerSubtotal");
  const navCartLinks = Array.from(document.querySelectorAll(".nav-cart-link"));
  const storeHeroEl = document.querySelector(".store-hero");
  let currentView = localStorage.getItem(CATALOG_VIEW_KEY) === "list" ? "list" : "grid";
  let productPreviewModalInstance = null;
  const CATALOG_FALLBACK_IMAGE = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0%" stop-color="#eef5f0"/><stop offset="100%" stop-color="#dceadf"/></linearGradient></defs><rect width="600" height="400" fill="url(#g)"/><rect x="40" y="40" width="520" height="320" rx="22" fill="#f7fbf8" stroke="#bdd8c7" stroke-width="3"/><circle cx="210" cy="170" r="42" fill="#cfe5d7"/><path d="M108 292l110-98 78 70 68-60 128 88H108z" fill="#b6d7c3"/><text x="300" y="340" text-anchor="middle" font-size="24" font-family="Arial, sans-serif" fill="#4f7060">Imagen no disponible</text></svg>'
  )}`;
  const marketPriorityIndexMap = buildMarketPriorityIndexMap(MARKET_PRIORITY_SOURCE);

  function isCompactCatalogViewport() {
    return window.matchMedia("(max-width: 767.98px)").matches;
  }

  function isNarrowCatalogViewport() {
    return window.matchMedia("(max-width: 420px)").matches;
  }

  function getCatalogLayoutSignature() {
    return [
      isCompactCatalogViewport() ? "compact" : "wide",
      isNarrowCatalogViewport() ? "narrow" : "regular",
      getResolvedCatalogView()
    ].join("|");
  }

  function getResolvedCatalogView() {
    return isCompactCatalogViewport() ? "grid" : currentView;
  }

  function lockCatalogBodyScroll() {
    if (document.body.classList.contains("catalog-body-locked")) return;
    lockedBodyScrollY = window.scrollY || window.pageYOffset || 0;
    document.body.style.top = `-${lockedBodyScrollY}px`;
    document.body.style.width = "100%";
    document.body.classList.add("catalog-body-locked");
  }

  function unlockCatalogBodyScroll() {
    if (!document.body.classList.contains("catalog-body-locked")) return;
    const restoreY = lockedBodyScrollY;
    const root = document.documentElement;
    const previousRootScrollBehavior = root.style.scrollBehavior;
    const previousBodyScrollBehavior = document.body.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    document.body.style.scrollBehavior = "auto";
    document.body.classList.remove("catalog-body-locked");
    document.body.style.top = "";
    document.body.style.width = "";
    window.scrollTo(0, restoreY);
    root.style.scrollBehavior = previousRootScrollBehavior;
    document.body.style.scrollBehavior = previousBodyScrollBehavior;
  }

  function closeMobileCatalogDrawer() {
    if (drawer.open) drawer.close();
  }

  function setProformaDrawer(open) {
    if (!proformaDrawer) return;
    const shouldOpen = Boolean(open);
    if (shouldOpen) { returnFocus = document.activeElement; closeMobileCatalogDrawer(); }
    else if (proformaDrawer.contains(document.activeElement)) document.activeElement.blur();
    document.body.classList.toggle("proforma-drawer-open", shouldOpen);
    proformaDrawer.classList.toggle("is-open", shouldOpen);
    proformaDrawer.inert = !shouldOpen;
    document.querySelectorAll(".shopbar,.shop-main,.store-foot,#mobileProformaBar").forEach(n => n.inert = shouldOpen);
    proformaDrawer.setAttribute("aria-hidden", shouldOpen ? "false" : "true");
    if (proformaDrawerBackdrop) {
      proformaDrawerBackdrop.setAttribute("aria-hidden", shouldOpen ? "false" : "true");
    }
    if (shouldOpen) {
      lockCatalogBodyScroll();
      renderProformaDrawer(true);
      window.setTimeout(() => {
        if (proformaDrawer.classList.contains("is-open")) proformaDrawerCloseBtn.focus({ preventScroll: true });
      }, 120);
      return;
    }
    unlockCatalogBodyScroll();
    returnFocus?.focus({preventScroll:true});
  }

  function openProformaDrawer() {
    const session = getSession();
    if (!session || !session.email) {
      showBottomNotice("Puedes revisar tu carrito sin iniciar sesión.");
      return;
    }
    if (!isCustomerSession(session)) {
      showBottomNotice("La proforma esta disponible solo para clientes.");
      return;
    }
    setProformaDrawer(true);
  }

  function closeProformaDrawer() {
    setProformaDrawer(false);
  }

  function toggleMobileCatalogDrawer() {
    if (drawer.open) return drawer.close();
    drawer.showModal();
    catalogMobileFilterChipBtn.setAttribute("aria-expanded", "true");
    document.documentElement.classList.add("filtering");
  }
  drawer.addEventListener("close", () => {
    document.documentElement.classList.remove("filtering");
    catalogMobileFilterChipBtn.setAttribute("aria-expanded", "false");
  });
  drawer.addEventListener("click", e => {
    if (e.target === drawer && e.clientX < drawer.getBoundingClientRect().left) drawer.close();
  });
  byId("applyFilters").onclick = closeMobileCatalogDrawer;

  function refreshCatalogSnapshot() {
    snapshot = null;
    cachedGroups = null;
    catalogData = catalogApi.getCatalogData();
    defaultPromoMap = catalogApi.buildDefaultPromoMap(catalogData);
  }

  function applyCatalogView() {
    if (!gridEl) return;
    const resolvedView = getResolvedCatalogView();
    const mobileView = isCompactCatalogViewport();

    gridEl.classList.toggle("catalog-grid-list", resolvedView === "list");
    catalogViewGridBtn.setAttribute("aria-pressed", String(resolvedView === "grid"));
    catalogViewListBtn.setAttribute("aria-pressed", String(resolvedView === "list"));
    if (catalogViewGridBtn) {
      catalogViewGridBtn.classList.toggle("active", resolvedView === "grid");
      catalogViewGridBtn.classList.toggle("w-100", mobileView);
    }
    if (catalogViewListBtn) {
      catalogViewListBtn.classList.toggle("active", resolvedView === "list");
      catalogViewListBtn.classList.toggle("d-none", mobileView);
    }
  }

  function setCatalogView(nextView) {
    if (isCompactCatalogViewport()) {
      currentView = "grid";
      applyCatalogView();
      renderCatalog();
      return;
    }

    const safeView = nextView === "list" ? "list" : "grid";
    if (currentView === safeView) return;
    currentView = safeView;
    localStorage.setItem(CATALOG_VIEW_KEY, currentView);
    applyCatalogView();
    renderCatalog();
  }

  function normalizeSearchText(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeCatalogCode(value) {
    return String(value || "").trim().toUpperCase();
  }

  function buildMarketPriorityIndexMap(source) {
    const entries = source && typeof source === "object" ? Object.entries(source) : [];
    return entries.reduce((acc, [categoryKey, codes]) => {
      if (!Array.isArray(codes) || !codes.length) return acc;
      const bucket = {};
      codes.forEach((code, index) => {
        const safeCode = normalizeCatalogCode(code);
        if (!safeCode || Object.prototype.hasOwnProperty.call(bucket, safeCode)) return;
        bucket[safeCode] = index;
      });
      if (Object.keys(bucket).length) acc[String(categoryKey || "").trim()] = bucket;
      return acc;
    }, {});
  }

  function dedupeCatalogItems(items) {
    const seenCodes = new Set();
    return (Array.isArray(items) ? items : []).filter((item) => {
      const safeCode = normalizeCatalogCode(item && item.code);
      if (!safeCode || seenCodes.has(safeCode)) return false;
      seenCodes.add(safeCode);
      return true;
    });
  }

  function getItemMarketPriorityIndex(item) {
    const categoryKey = String(item && item.categoryKey ? item.categoryKey : "").trim();
    const safeCode = normalizeCatalogCode(item && item.code);
    const categoryMap = categoryKey ? marketPriorityIndexMap[categoryKey] : null;
    if (!categoryMap || !safeCode || !Object.prototype.hasOwnProperty.call(categoryMap, safeCode)) {
      return Number.POSITIVE_INFINITY;
    }
    return categoryMap[safeCode];
  }

  function sortCatalogItemsByMarketPriority(items) {
    return dedupeCatalogItems(items)
      .map((item, index) => ({
        item,
        index,
        priorityIndex: getItemMarketPriorityIndex(item)
      }))
      .sort((a, b) => {
        if (a.priorityIndex !== b.priorityIndex) return a.priorityIndex - b.priorityIndex;
        return a.index - b.index;
      })
      .map((entry) => entry.item);
  }

  function slugifyCatalogLabel(value, fallback = "catalogo-general") {
    const normalized = normalizeSearchText(value)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    return normalized || fallback;
  }

  function buildMergedCategorySelectionKey(parentKey, childLabel) {
    return `${MERGED_CATEGORY_PREFIX}${parentKey}::${slugifyCatalogLabel(childLabel, "grupo")}`;
  }

  function buildParentCategorySelectionKey(parentKey) {
    return `parent-category::${parentKey}`;
  }

  function getCategoryButtons() {
    return Array.from(document.querySelectorAll(".catalog-btn"));
  }

  function getCatalogGroupToggles() {
    return Array.from(document.querySelectorAll("[data-group-toggle]"));
  }

  function parseCatalogSourceMeta(item, categoryLabel) {
    const description = String(item && item.description ? item.description : "").trim();
    const fallbackLabel = String(categoryLabel || "").trim();
    const metadata = {
      unit: "",
      sourceCategory: "",
      sourceSubcategory: "",
      extraParts: []
    };

    description
      .split("|")
      .map((part) => String(part || "").replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .forEach((part) => {
        const match = part.match(/^([^:]+):\s*(.+)$/);
        if (!match) {
          metadata.extraParts.push(part);
          return;
        }

        const rawKey = normalizeSearchText(match[1]);
        const rawValue = String(match[2] || "").replace(/\s+/g, " ").trim();
        if (!rawValue) return;

        if (rawKey === "um") {
          metadata.unit = rawValue;
          return;
        }
        if (rawKey === "categoria origen" || rawKey === "categoria") {
          metadata.sourceCategory = rawValue;
          return;
        }
        if (rawKey === "subcategoria origen" || rawKey === "subcategoria") {
          metadata.sourceSubcategory = rawValue;
          return;
        }

        metadata.extraParts.push(`${String(match[1]).trim()}: ${rawValue}`);
      });

    return {
      parentLabel: metadata.sourceCategory || fallbackLabel || "Catalogo",
      childLabel: metadata.sourceSubcategory || fallbackLabel || metadata.sourceCategory || "Catalogo",
      unit: metadata.unit,
      extraParts: metadata.extraParts
    };
  }

  function buildCatalogDisplayCategoryLabel(sourceMeta, fallbackLabel = "") {
    const parentLabel = String(sourceMeta && sourceMeta.parentLabel ? sourceMeta.parentLabel : "").trim();
    const childLabel = String(sourceMeta && sourceMeta.childLabel ? sourceMeta.childLabel : "").trim();
    const baseLabel = String(fallbackLabel || "").trim();

    if (parentLabel && childLabel && normalizeSearchText(parentLabel) !== normalizeSearchText(childLabel)) {
      return `${parentLabel} / ${childLabel}`;
    }

    return childLabel || parentLabel || baseLabel || "Catalogo";
  }

  function getCatalogSummary() {
    const activeItems = getGlobalCatalogItems();
    const sidebarGroups = buildCatalogSidebarGroups({ applyFilter: false });

    return {
      totalItems: activeItems.length,
      totalGroups: sidebarGroups.length,
      totalSubcategories: sidebarGroups.reduce((acc, group) => acc + group.children.length, 0)
    };
  }

  function renderCatalogHeroStats() {
    if (!storeHeroStatsEl) return;
    const summary = getCatalogSummary();
    storeHeroStatsEl.innerHTML = `
      <span class="store-hero-stat-pill">${summary.totalItems} productos activos</span>
      <span class="store-hero-stat-pill">${summary.totalGroups} categorias base</span>
      <span class="store-hero-stat-pill">${summary.totalSubcategories} subcategorias visibles</span>
    `;
  }

  function buildCatalogSidebarGroups(options = {}) {
    const groups = new Map();
    const applyFilter = options && Object.prototype.hasOwnProperty.call(options, "applyFilter")
      ? Boolean(options.applyFilter)
      : true;
    const normalizedFilter = normalizeSearchText(currentCategoryFilter);
    const unfiltered = !applyFilter || !normalizedFilter;
    if (unfiltered && cachedGroups) return cachedGroups;

    getGlobalCatalogItems().forEach((item) => {
      const sourceMeta = parseCatalogSourceMeta(item, item.categoryLabel);
      const parentLabel = sourceMeta.parentLabel || item.categoryLabel || "Catalogo";
      const childLabel = sourceMeta.childLabel || item.categoryLabel || parentLabel;
      const parentKey = slugifyCatalogLabel(parentLabel, item.categoryKey || "catalogo");
      const normalizedChildLabel = normalizeSearchText(childLabel);

      let group = groups.get(parentKey);
      if (!group) {
        group = {
          key: parentKey,
          selectionKey: buildParentCategorySelectionKey(parentKey),
          label: parentLabel,
          itemCodes: [],
          categoryKeys: [],
          children: [],
          childMap: new Map()
        };
        groups.set(parentKey, group);
      }

      let child = group.childMap.get(normalizedChildLabel);
      if (!child) {
        child = {
          selectionKey: buildMergedCategorySelectionKey(parentKey, childLabel),
          label: childLabel,
          count: 0,
          itemCodes: [],
          categoryKeys: []
        };
        group.childMap.set(normalizedChildLabel, child);
        group.children.push(child);
      }

      child.count += 1;
      if (item.code && !child.itemCodes.includes(item.code)) {
        child.itemCodes.push(item.code);
      }
      if (item.categoryKey && !child.categoryKeys.includes(item.categoryKey)) {
        child.categoryKeys.push(item.categoryKey);
      }
      if (item.code && !group.itemCodes.includes(item.code)) {
        group.itemCodes.push(item.code);
      }
      if (item.categoryKey && !group.categoryKeys.includes(item.categoryKey)) {
        group.categoryKeys.push(item.categoryKey);
      }
    });

    const result = Array.from(groups.values())
      .map((group) => ({
        key: group.key,
        selectionKey: group.selectionKey,
        label: group.label,
        itemCodes: group.itemCodes.slice(),
        categoryKeys: group.categoryKeys.slice(),
        children: group.children
          .sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }))
          .filter((child) => {
            if (!applyFilter) return true;
            if (!normalizedFilter) return true;
            const searchable = normalizeSearchText(`${group.label} ${child.label}`);
            return searchable.includes(normalizedFilter);
          })
      }))
      .filter((group) => {
        if (!applyFilter) return true;
        if (!normalizedFilter) return true;
        if (group.children.length) return true;
        return normalizeSearchText(group.label).includes(normalizedFilter);
      })
      .sort((a, b) => a.label.localeCompare(b.label, "es", { sensitivity: "base" }));
    if (unfiltered) cachedGroups = result;
    return result;
  }

  function getCatalogSelection(groups, selectionKey) {
    const sourceGroups = Array.isArray(groups) ? groups : buildCatalogSidebarGroups({ applyFilter: false });
    for (let index = 0; index < sourceGroups.length; index += 1) {
      const group = sourceGroups[index];
      if (group.selectionKey === selectionKey) {
        return {
          key: group.selectionKey,
          label: group.label,
          parentLabel: group.label,
          itemCodes: Array.isArray(group.itemCodes) ? group.itemCodes.slice() : [],
          categoryKeys: Array.isArray(group.categoryKeys) ? group.categoryKeys.slice() : []
        };
      }
      const child = Array.isArray(group.children)
        ? group.children.find((entry) => entry.selectionKey === selectionKey)
        : null;
      if (child) {
        return {
          key: child.selectionKey,
          label: child.label,
          parentLabel: group.label,
          itemCodes: Array.isArray(child.itemCodes) ? child.itemCodes.slice() : [],
          categoryKeys: Array.isArray(child.categoryKeys) ? child.categoryKeys.slice() : []
        };
      }
    }
    return null;
  }

  function getConfiguredItemsForSelection(selection) {
    if (!selection) return [];
    const itemCodes = Array.isArray(selection.itemCodes) ? selection.itemCodes.filter(Boolean) : [];
    if (!itemCodes.length) return [];
    const codeSet = new Set(itemCodes);
    return sortCatalogItemsByMarketPriority(
      getGlobalCatalogItems().filter((item) => codeSet.has(item.code))
    );
  }

  function getConfiguredItemsForCategoryKeys(categoryKeys, configMap) {
    const keys = Array.isArray(categoryKeys) ? categoryKeys : [];
    const map = configMap || getConfigMap();
    return sortCatalogItemsByMarketPriority(
      keys.flatMap((categoryKey) => getConfiguredCategoryItems(categoryKey, map))
    );
  }

  function renderCatalogSidebar(prebuiltGroups = null) {
    if (allProductsButton) {
      allProductsButton.textContent = `Todos los productos (${getGlobalCatalogItems().length})`;
      allProductsButton.classList.toggle("active", currentCategory === ALL_PRODUCTS_CATEGORY);
    }
    if (!catalogSidebarGroupsEl) return;

    const groups = Array.isArray(prebuiltGroups) ? prebuiltGroups : buildCatalogSidebarGroups();
    const sidebarSignature = JSON.stringify(groups.map((group) => [
      group.key,
      group.label,
      group.children.map((child) => [child.selectionKey, child.label, child.count])
    ]));
    if (lastSidebarSignature === sidebarSignature && catalogSidebarGroupsEl.children.length) {
      syncCatalogSidebarState(groups);
      return;
    }

    catalogSidebarGroupsEl.innerHTML = groups
      .map((group) => {
        const hasActiveChild = group.children.some((child) => child.selectionKey === currentCategory);
        const shouldOpen = currentCategory === group.selectionKey || hasActiveChild;
        return `
          <section class="catalog-group ${shouldOpen ? "is-open" : ""}" data-group="${escapeHtml(group.key)}">
            <button type="button" class="catalog-group-toggle${currentCategory === group.selectionKey ? " active" : ""}" data-group-toggle data-category="${escapeHtml(group.selectionKey)}" aria-expanded="${shouldOpen ? "true" : "false"}">
              <span class="catalog-parent">${escapeHtml(group.label)}</span>
              <span class="catalog-group-caret" aria-hidden="true"></span>
            </button>
            <div class="catalog-group-content">
              ${group.children
                .map((child) => {
                  const isActive = currentCategory === child.selectionKey;
                  const childClass = normalizeSearchText(child.label) !== normalizeSearchText(group.label) ? " child-btn" : "";
                  return `
                    <button class="btn btn-outline-secondary w-100 catalog-btn${childClass}${isActive ? " active" : ""}" data-category="${escapeHtml(child.selectionKey)}">
                      ${escapeHtml(child.label)} (${child.count})
                    </button>
                  `;
                })
                .join("")}
            </div>
          </section>
        `;
      })
      .join("");

    if (!groups.length) {
      catalogSidebarGroupsEl.innerHTML = `
        <div class="catalog-sidebar-empty">
          <strong>Sin coincidencias</strong>
          <span>Prueba con otro nombre de categoria o subcategoria.</span>
        </div>
      `;
      lastSidebarSignature = sidebarSignature;
      return;
    }

    lastSidebarSignature = sidebarSignature;
    syncCatalogSidebarState(groups);
  }

  function syncCatalogSidebarState(prebuiltGroups = null) {
    if (allProductsButton) {
      allProductsButton.textContent = `Todos los productos (${getGlobalCatalogItems().length})`;
      allProductsButton.classList.toggle("active", currentCategory === ALL_PRODUCTS_CATEGORY);
    }
    if (!catalogSidebarGroupsEl) return;
    const groups = Array.isArray(prebuiltGroups) ? prebuiltGroups : buildCatalogSidebarGroups({ applyFilter: false });
    const groupMap = new Map(groups.map((group) => [group.key, group]));
    catalogSidebarGroupsEl.querySelectorAll(".catalog-group").forEach((groupEl) => {
      const group = groupMap.get(String(groupEl.dataset.group || ""));
      if (!group) return;
      const hasActiveChild = group.children.some((child) => child.selectionKey === currentCategory);
      const shouldOpen = currentCategory === group.selectionKey || hasActiveChild;
      groupEl.classList.toggle("is-open", shouldOpen);
      const toggle = groupEl.querySelector("[data-group-toggle]");
      if (toggle) {
        toggle.classList.toggle("active", currentCategory === group.selectionKey);
        toggle.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
      }
      groupEl.querySelectorAll(".catalog-btn").forEach((button) => {
        button.classList.toggle("active", String(button.dataset.category || "") === currentCategory);
      });
    });
  }

  function beginCatalogGridUpdate() {
    if (!gridEl) return;
    const currentHeight = gridEl.offsetHeight;
    if (currentHeight > 80) {
      gridEl.style.minHeight = `${currentHeight}px`;
    }
    gridEl.classList.add("catalog-grid-updating");
    if (catalogGridReleaseTimer) {
      clearTimeout(catalogGridReleaseTimer);
      catalogGridReleaseTimer = null;
    }
  }

  function endCatalogGridUpdate() {
    if (!gridEl) return;
    window.requestAnimationFrame(() => {
      gridEl.classList.remove("catalog-grid-updating");
      catalogGridReleaseTimer = window.setTimeout(() => {
        gridEl.style.minHeight = "";
        catalogGridReleaseTimer = null;
      }, 220);
    });
  }

  function formatPriceValue(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) return "0.00";
    return num.toFixed(2);
  }

  function buildProductDescription(item, fallbackCategoryLabel) {
    const categoryLabel = String(item && item.categoryLabel ? item.categoryLabel : fallbackCategoryLabel || "").trim();
    const sourceMeta = parseCatalogSourceMeta(item, categoryLabel);
    const extraDescription = Array.isArray(sourceMeta.extraParts) ? sourceMeta.extraParts.join(" ") : "";
    if (extraDescription) return extraDescription;

    return window.EUREKA_DETAIL.describe(item, sourceMeta.parentLabel);
  }

  function renderCatalogImage(image, name) {
    const src = String(image || "").trim();
    const altText = escapeHtml(name || "Producto");
    const resolvedSrc = src || CATALOG_FALLBACK_IMAGE;
    const isKnownLoaded = catalogImageLoadCache.has(resolvedSrc);
    const loadedClass = isKnownLoaded ? " class=\"is-loaded\"" : "";
    const loadHandler = "this.classList.add('is-loaded');if(window.EUREKA_CATALOG_IMAGE_CACHE){window.EUREKA_CATALOG_IMAGE_CACHE.add(this.getAttribute('src')||'');window.EUREKA_CATALOG_IMAGE_CACHE.add(this.currentSrc||this.src)}";
    if (!src) {
      return `<img${loadedClass} src="${CATALOG_FALLBACK_IMAGE}" alt="${altText}" loading="lazy" decoding="async" width="320" height="320" onload="${loadHandler}">`;
    }
    return `<img${loadedClass} src="${escapeHtml(src)}" alt="${altText}" loading="lazy" decoding="async" width="320" height="320" referrerpolicy="no-referrer" onload="${loadHandler}" onerror="this.onerror=null;this.src='${CATALOG_FALLBACK_IMAGE}'">`;
  }

  window.EUREKA_CATALOG_IMAGE_CACHE = catalogImageLoadCache;

  function warmCatalogImages(items) {
    if (!Array.isArray(items) || typeof Image === "undefined") return;
    items.slice(0, 24).forEach((item) => {
      const src = String(item && item.image ? item.image : "").trim();
      if (!src || src.startsWith("data:image/") || catalogImagePreloadCache.has(src)) return;
      const img = new Image();
      img.decoding = "async";
      img.loading = "lazy";
      img.onload = () => catalogImageLoadCache.add(src);
      img.onerror = () => catalogImagePreloadCache.delete(src);
      catalogImagePreloadCache.set(src, img);
      img.src = src;
    });
  }

  function createCatalogNodeFromHtml(html) {
    const template = document.createElement("template");
    template.innerHTML = String(html || "").trim();
    return template.content.firstElementChild;
  }

  function setCatalogGridEntries(entries) {
    if (!gridEl) return;
    const fragment = document.createDocumentFragment();
    (Array.isArray(entries) ? entries : []).forEach((entry) => {
      const key = String(entry && entry.key ? entry.key : "");
      const html = String(entry && entry.html ? entry.html : "");
      if (!key || !html) return;
      let cached = catalogProductNodeCache.get(key);
      if (!cached || cached.html !== html || !cached.node) {
        cached = { html, node: createCatalogNodeFromHtml(html) };
        catalogProductNodeCache.set(key, cached);
        if (catalogProductNodeCache.size > 144) catalogProductNodeCache.delete(catalogProductNodeCache.keys().next().value);
      }
      if (cached.node) fragment.appendChild(cached.node);
    });
    gridEl.replaceChildren(fragment);
  }

  function buildPreviewDataAttrs(item, fallbackCategoryLabel) {
    const priceValue = formatPriceValue(item && item.price);
    const originalPriceValue = formatPriceValue(item && item.originalPrice ? item.originalPrice : item && item.price);
    const discountValue = Math.max(0, Number(item && item.discountPct ? item.discountPct : 0) || 0);
    const isPromotion = Boolean(item && item.isPromotion)
      || discountValue > 0
      || Number(originalPriceValue) > Number(priceValue);
    const fallbackLabel = String(item && item.categoryLabel ? item.categoryLabel : fallbackCategoryLabel || "").trim();
    const sourceMeta = parseCatalogSourceMeta(item, fallbackLabel);
    const categoryLabel = buildCatalogDisplayCategoryLabel(sourceMeta, fallbackLabel);
    const description = buildProductDescription(item, fallbackLabel);

    return [
      `data-preview-name="${escapeHtml(item && item.name ? item.name : "")}"`,
      `data-preview-code="${escapeHtml(item && item.code ? item.code : "")}"`,
      `data-preview-image="${escapeHtml(item && item.image ? item.image : "")}"`,
      `data-preview-price="${escapeHtml(priceValue)}"`,
      `data-preview-original-price="${escapeHtml(originalPriceValue)}"`,
      `data-preview-discount-pct="${escapeHtml(discountValue)}"`,
      `data-preview-promo="${isPromotion ? "1" : "0"}"`,
      `data-preview-category="${escapeHtml(categoryLabel)}"`,
      `data-preview-unit="${escapeHtml(sourceMeta.unit)}"`,
      `data-preview-description="${escapeHtml(description)}"`
    ].join(" ");
  }

  function getProductPreviewModal() {
    if (!productPreviewModalEl || !window.bootstrap || !window.bootstrap.Modal) return null;
    if (!productPreviewModalInstance) {
      productPreviewModalInstance = new window.bootstrap.Modal(productPreviewModalEl);
    }
    return productPreviewModalInstance;
  }

  let previewOrigin = null;

  function updatePreviewAccess() {
    const code = productPreviewAddBtn.dataset.code;
    const admin = isAdminSession(getSession()) && Boolean(code);
    productPreviewCodeEl.hidden = !admin;
    productPreviewCodeEl.textContent = admin ? "Código · " + code : "";
    const edit = byId("detailEdit");
    edit.hidden = !admin;
    if (admin) edit.href = "editor.html?sku=" + encodeURIComponent(code);
    else edit.removeAttribute("href");
  }

  function updateDetailTotal(quantity) {
    const total = Number(productPreviewAddBtn.dataset.price) * quantity;
    byId("detailTotal").textContent = "S/ " + total.toFixed(2);
  }

  function openProductPreviewFromTrigger(triggerEl, changedField) {
    if (!triggerEl || !productPreviewModalEl || !productPreviewAddBtn) return;

    const name = String(triggerEl.dataset.previewName || "").trim();
    const code = String(triggerEl.dataset.previewCode || "").trim();
    const image = String(triggerEl.dataset.previewImage || "").trim();
    const category = String(triggerEl.dataset.previewCategory || "").trim();
    const description = String(triggerEl.dataset.previewDescription || "").trim();
    const price = formatPriceValue(triggerEl.dataset.previewPrice || 0);
    const originalPrice = formatPriceValue(triggerEl.dataset.previewOriginalPrice || price);
    const discountPct = Math.max(0, Number(triggerEl.dataset.previewDiscountPct || 0) || 0);
    const isPromotion = String(triggerEl.dataset.previewPromo || "") === "1"
      || discountPct > 0
      || Number(originalPrice) > Number(price);

    if (productPreviewImageEl) {
      productPreviewImageEl.src = image || CATALOG_FALLBACK_IMAGE;
      productPreviewImageEl.alt = name || "Producto";
      productPreviewImageEl.onerror = () => {
        productPreviewImageEl.onerror = null;
        productPreviewImageEl.src = CATALOG_FALLBACK_IMAGE;
      };
    }

    if (productPreviewCategoryEl) {
      productPreviewCategoryEl.textContent = category || "Catalogo";
    }
    if (productPreviewNameEl) {
      productPreviewNameEl.textContent = name.replace(/\s+(UND|GLN)$/i, "").replace(/\s+-\s+/g, " ") || "Producto";
    }
    if (!changedField) previewOrigin = triggerEl.querySelector(".photo-open") || triggerEl;
    const group = window.EUREKA_VARIANTS.variants(getGlobalCatalogItems(),code);
    window.EUREKA_DETAIL.render({ name, unit: triggerEl.dataset.previewUnit, discount: discountPct, group });
    window.EUREKA_VARIANTS.render(group, (item, field) => {
      // Utilizar la misma ficha y precios configurados que las tarjetas del catálogo.
      const trigger = createCatalogNodeFromHtml(`<article ${buildPreviewDataAttrs(item,item.categoryLabel)}></article>`);
      openProductPreviewFromTrigger(trigger,field);
      if (selectedProduct && currentSearch === selectedProduct.name) {
        selectedProduct = item;
        catalogSearchInput.value = currentSearch = item.name;
        renderCatalog();
        previewOrigin = gridEl.querySelector(".photo-open") || trigger;
      }
    }, changedField);
    if (productPreviewDescriptionEl) {
      productPreviewDescriptionEl.textContent = description || "Selecciona una cantidad para tu proforma.";
    }
    if (productPreviewPriceEl) {
      productPreviewPriceEl.textContent = `S/ ${price}`;
    }
    if (productPreviewOldPriceEl) {
      if (isPromotion && Number(originalPrice) > Number(price)) {
        productPreviewOldPriceEl.textContent = `Antes S/ ${originalPrice}`;
        productPreviewOldPriceEl.classList.remove("d-none");
      } else {
        productPreviewOldPriceEl.textContent = "";
        productPreviewOldPriceEl.classList.add("d-none");
      }
    }

    if (productPreviewQtyValueEl && !changedField) {
      productPreviewQtyValueEl.textContent = "1";
    }

    productPreviewAddBtn.dataset.product = name || "producto";
    productPreviewAddBtn.dataset.code = code || name || "producto";
    productPreviewAddBtn.dataset.price = price;
    productPreviewAddBtn.dataset.image = image;
    productPreviewAddBtn.dataset.originalPrice = originalPrice;
    productPreviewAddBtn.dataset.discountPct = String(discountPct);
    productPreviewAddBtn.dataset.promo = isPromotion ? "1" : "0";
    updatePreviewAccess();
    updateDetailTotal(Number(productPreviewQtyValueEl.textContent) || 1);
    if (changedField) {
      syncCatalogPageUrl();
      getProductPreviewModal()?.handleUpdate();
      return;
    }

    const modal = getProductPreviewModal();
    if (modal) modal.show();
  }

  function getActivePageSize() { return Number(sizeSelect.value); }

  function getSelectionUrlParts() {
    const groups = buildCatalogSidebarGroups({ applyFilter: false });
    for (let index = 0; index < groups.length; index += 1) {
      const group = groups[index];
      if (group.selectionKey === currentCategory) {
        return { categoria: group.key, subcategoria: "" };
      }
      const child = Array.isArray(group.children)
        ? group.children.find((entry) => entry.selectionKey === currentCategory)
        : null;
      if (child) {
        const childSlug = String(child.selectionKey || "").split("::").pop() || "";
        return { categoria: group.key, subcategoria: childSlug };
      }
    }
    return { categoria: "", subcategoria: "" };
  }

  function syncCatalogPageUrl() {
    try {
      const url = new URL(window.location.href);
      // La dirección que se comparte con la ficha abierta debe volver a abrirla.
      if (previewOrigin) {
        const key = brands.productKey({name: productPreviewAddBtn.dataset.product, code: productPreviewAddBtn.dataset.code});
        window.history.replaceState(null, "", url.pathname + "?producto=" + key);
        return;
      }
      url.searchParams.delete("producto");
      for (const [key,val] of Object.entries({q:currentSearch, ofertas:offersOnly?"1":"", cantidad:sizeSelect.value === "24" ? "" : sizeSelect.value, orden:sortSelect.value==="featured"?"":sortSelect.value})) {
        if (val) url.searchParams.set(key,val);
        else url.searchParams.delete(key);
      }
      if (currentBrand) url.searchParams.set("marca", currentBrand);
      else url.searchParams.delete("marca");
      const selection = getSelectionUrlParts();
      if (selection.categoria) {
        url.searchParams.set("categoria", selection.categoria);
      } else {
        url.searchParams.delete("categoria");
      }
      if (selection.subcategoria) {
        url.searchParams.set("subcategoria", selection.subcategoria);
      } else {
        url.searchParams.delete("subcategoria");
      }
      if (currentPage > 1) {
        url.searchParams.set("page", String(currentPage));
      } else {
        url.searchParams.delete("page");
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch (error) {
      // URL sync is an enhancement only.
    }
  }

  function scrollCatalogToTop() {
    const anchorEl = document.querySelector(".catalog-products-col");
    if (!anchorEl) return;

    const navbarEl = document.querySelector(".shopbar");
    const navbarHeight = navbarEl ? navbarEl.offsetHeight : 56;
    const y = window.pageYOffset + anchorEl.getBoundingClientRect().top - navbarHeight - 10;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    window.scrollTo({
      top: Math.max(0, y),
      behavior: prefersReducedMotion ? "auto" : "smooth"
    });
  }

  function setCatalogGroupOpen(groupEl, open) {
    if (!groupEl) return;
    const shouldOpen = Boolean(open);
    groupEl.classList.toggle("is-open", shouldOpen);
    const toggle = groupEl.querySelector("[data-group-toggle]");
    if (toggle) toggle.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
  }

  function refreshResults() {
    currentPage = 1;
    requestedPageApplied = true;
    renderCatalog();
    if (!drawer.open && scrollY > 90) window.scrollTo(0, 0);
  }

  function resetResults() {
    currentBrand = currentSearch = currentCategoryFilter = "";
    catalogSearchInput.value = brandFilter.value = catalogCategoryFilterInput.value = "";
    offersOnly = false;
    currentCategory = ALL_PRODUCTS_CATEGORY;
    requestedParentCategoryApplied = requestedSubcategoryApplied = true;
    refreshResults();
    renderPromoCarousel();
  }

  function syncTools(total, selection) {
    const selected = [];
    if (selection) selected.push([selection.label, () => { currentCategory = ALL_PRODUCTS_CATEGORY; }]);
    if (currentBrand) selected.push([brands.labels.get(currentBrand), () => { currentBrand = ""; }]);
    if (offersOnly) selected.push(["Ofertas", () => { offersOnly = false; }]);
    if (currentSearch) selected.push([currentSearch, () => { catalogSearchInput.value = currentSearch = ""; }]);
    const tags = byId("chosenFilters");
    tags.replaceChildren();
    for (const [label,clear] of selected) {
      const button = document.createElement("button");
      button.textContent = label + " ×";
      button.setAttribute("aria-label","Quitar filtro " + label);
      button.onclick = () => { clear(); refreshResults(); renderPromoCarousel(); };
      tags.append(button);
    }
    if (selected.length > 1) {
      const reset = document.createElement("button");
      reset.textContent = "Limpiar todo";
      reset.onclick = resetResults;
      tags.append(reset);
    }
    byId("filterCount").hidden = !selected.length;
    byId("filterCount").textContent = selected.length;
    byId("applyFilters").textContent = `Ver ${total} producto${total===1?"":"s"}`;
    catalogSearchClearBtn.hidden = !currentSearch;
    brandFilter.value = currentBrand;
    offers.setAttribute("aria-pressed",String(offersOnly));
    quickFilters.querySelectorAll("[data-group-key]").forEach(b => {
      const key = b.dataset.groupKey;
      b.setAttribute("aria-pressed",String(key === "all" ? !selected.length : currentCategory === buildParentCategorySelectionKey(key)));
    });
    if (getGlobalCatalogItems().length) syncCatalogPageUrl();
  }
  byId("resetFilters").onclick = resetResults;
  quickFilters.addEventListener("click", event => {
    const chip = event.target.closest("button");
    if (!chip) return;
    if (chip === offers) offersOnly = !offersOnly;
    else if (chip.dataset.groupKey === "all") return resetResults();
    else {
      const key = buildParentCategorySelectionKey(chip.dataset.groupKey);
      currentCategory = currentCategory === key ? ALL_PRODUCTS_CATEGORY : key;
    }
    refreshResults();
  });
  sizeSelect.onchange = () => {
    try { localStorage.setItem("ecPageSize",sizeSelect.value); } catch {}
    refreshResults();
  };
  sortSelect.onchange = refreshResults;
  function expandCatalog(active) {
    document.body.classList.toggle("expanded-store",active);
    expand.setAttribute("aria-pressed",String(active));
    expand.title = active ? "Restaurar catálogo" : "Expandir catálogo";
    expand.setAttribute("aria-label",expand.title);
  }
  expand.onclick = () => expandCatalog(!document.body.classList.contains("expanded-store"));
  catalogSearchInput.form.onsubmit = e => {
    e.preventDefault();
    clearTimeout(searchRenderTimer);
    currentSearch = catalogSearchInput.value.trim();
    refreshResults();
    catalogSearchInput.blur();
  };

  function getSession() {
    const session = authStore && typeof authStore.getSession === "function"
      ? authStore.getSession()
      : null;
    if (session) return session;
    if (previewStore && previewStore.enabled && typeof previewStore.getSession === "function") {
      const demoSession = previewStore.getSession();
      if (demoSession) return demoSession;
    }
    return window.EUREKA_DEMO_ENABLED ? window.EUREKA_DEMO_GUEST_SESSION : null;
  }

  function isAdminSession(session) {
    const isPreviewAdmin = Boolean(
      previewStore
      && typeof previewStore.isPreviewSession === "function"
      && previewStore.isPreviewSession(session)
      && String(session && session.role ? session.role : "").trim().toLowerCase() === "admin"
    );
    if (isPreviewAdmin) return true;
    const email = session && session.email ? String(session.email).trim().toLowerCase() : "";
    const role = session && session.role ? String(session.role).trim().toLowerCase() : "";
    return role === "admin" || (!!ADMIN_EMAIL && email === ADMIN_EMAIL);
  }

  function isCustomerSession(session) {
    return !!(session && session.email) && !isAdminSession(session);
  }

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function getProformaKey(email) {
    return `${PROFORMA_KEY_PREFIX}${normalizeEmail(email)}`;
  }

  function getProformaItems(session) {
    if (!isCustomerSession(session)) return [];

    try {
      const raw = JSON.parse(localStorage.getItem(getProformaKey(session.email)));
      if (!Array.isArray(raw)) return [];

      return raw
        .map((item) => ({
          id: String(item.id || item.code || item.name || "").trim(),
          code: String(item.code || "").trim(),
          name: String(item.name || "").trim(),
          price: Number(item.price || 0),
          qty: Math.max(1, Number(item.qty || 1)),
          image: String(item.image || ""),
          originalPrice: Number(item.originalPrice || 0),
          discountPct: Math.max(0, Number(item.discountPct || 0)),
          isPromotion:
            Boolean(item.isPromotion)
            || Number(item.discountPct || 0) > 0
            || Number(item.originalPrice || 0) > Number(item.price || 0)
        }))
        .filter((item) => item.id && item.name);
    } catch (error) {
      return [];
    }
  }

  function saveProformaItems(session, items) {
    if (!isCustomerSession(session)) return;
    localStorage.setItem(getProformaKey(session.email), JSON.stringify(Array.isArray(items) ? items : []));
    window.dispatchEvent(new CustomEvent("proforma:changed"));
  }

  function formatMoneyLabel(value) {
    return `S/ ${formatPriceValue(value)}`;
  }

  function getProformaSubtotal(items) {
    return (Array.isArray(items) ? items : []).reduce((acc, item) => {
      return acc + (Number(item.price || 0) * Math.max(1, Number(item.qty || 1) || 1));
    }, 0);
  }

  function renderProformaDrawer(force = false) {
    if (!proformaDrawerItems || !proformaDrawerSubtotal) return;
    const session = getSession();
    const isCustomer = isCustomerSession(session);
    const items = isCustomer ? getProformaItems(session) : [];
    const subtotal = getProformaSubtotal(items);
    const drawerSignature = JSON.stringify([
      isCustomer,
      items.map((item) => [
        item.id,
        item.code,
        item.name,
        item.price,
        item.qty,
        item.image,
        item.isPromotion,
        item.originalPrice,
        item.discountPct
      ]),
      subtotal
    ]);

    if (!force && drawerSignature === lastProformaDrawerSignature) return;
    lastProformaDrawerSignature = drawerSignature;
    const quantity = items.reduce((count, item) => count + item.qty, 0);
    const savings = items.reduce((sum, item) =>
      sum + Math.max(0, item.originalPrice - item.price) * item.qty, 0);
    byId("cartSummary").textContent = items.length
      ? formatItemLabel(items.length) + " · " + quantity + (quantity === 1 ? " unidad" : " unidades")
      : "Sin productos";
    byId("cartSavings").hidden = savings < 0.005;
    byId("cartSavingAmount").textContent = formatMoneyLabel(savings);
    proformaDrawerSubtotal.textContent = formatMoneyLabel(subtotal);
    proformaDrawer.querySelector(".cart-totals").hidden = !items.length;
    byId("proformaDrawerContinueBtn").hidden = !items.length;
    proformaDrawerKeepShoppingBtn.textContent = items.length ? "Seguir comprando" : "Explorar catálogo";

    if (!items.length) {
      proformaDrawerItems.innerHTML = `
        <div class="cart-empty">
          <svg class="ico" aria-hidden="true"><use href="#i-box"/></svg>
          <strong>Tu carrito está vacío</strong>
          <p>Agrega productos del catálogo para armar tu proforma.</p>
        </div>
      `;
      return;
    }

    proformaDrawerItems.innerHTML = items.map(item => {
      const itemId = escapeHtml(item.id);
      const name = escapeHtml(item.name);
      const imageSrc = item.image.trim() ? escapeHtml(item.image) : CATALOG_FALLBACK_IMAGE;
      const discount = item.originalPrice > item.price
        ? Math.round(100 * (item.originalPrice - item.price) / item.originalPrice) : 0;
      return `
        <article class="proforma-drawer-item">
          <a class="cart-photo" href="${brands.productUrl(item)}" tabindex="-1" aria-label="Ver ficha de ${name}">
            <img src="${imageSrc}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${CATALOG_FALLBACK_IMAGE}'">
          </a>
          <div class="cart-description">
            <h3><a href="${brands.productUrl(item)}">${name}</a></h3>
            <div class="cart-price">
              <span>${formatMoneyLabel(item.price)} c/u</span>
              ${discount ? `<del>${formatMoneyLabel(item.originalPrice)}</del><b>−${discount}%</b>` : ""}
            </div>
          </div>
          <button type="button" class="cart-remove" data-drawer-action="remove" data-id="${itemId}" aria-label="Eliminar ${name}" title="Eliminar producto">
            <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>
          </button>
          <div class="cart-row">
            <div class="cart-stepper" role="group" aria-label="Cantidad de ${name}">
              <button type="button" data-drawer-action="decrease" data-id="${itemId}" aria-label="Disminuir cantidad">
                <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>
              </button>
              <span>${item.qty}</span>
              <button type="button" data-drawer-action="increase" data-id="${itemId}" aria-label="Aumentar cantidad" ${item.qty >= 99 ? "disabled" : ""}>
                <svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg>
              </button>
            </div>
            <strong class="cart-line-total"><span class="visually-hidden">Total del producto </span>${formatMoneyLabel(item.price * item.qty)}</strong>
          </div>
        </article>
      `;
    }).join("");
  }


  function updateProformaDrawerItem(itemId, action) {
    const session = getSession();
    if (!isCustomerSession(session)) return;
    const safeId = String(itemId || "").trim();
    if (!safeId) return;
    const items = getProformaItems(session);
    const index = items.findIndex(item => item.id === safeId);
    if (index < 0 || (action === "increase" && items[index].qty >= 99)) return;
    const nextItems = items
      .map((item) => {
        if (String(item.id || "") !== safeId) return item;
        if (action === "remove") return null;
        const qty = Math.max(1, Number(item.qty || 1) || 1);
        const nextQty = action === "increase" ? Math.min(99, qty + 1) : Math.max(0, qty - 1);
        return nextQty > 0 ? { ...item, qty: nextQty } : null;
      })
      .filter(Boolean);
    saveProformaItems(session, nextItems);
    lastProformaUiSignature = "";
    updateProformaButton();

    // El render reemplaza los botones. Mantén el foco en la misma fila.
    const row = proformaDrawerItems.children[Math.min(index, nextItems.length - 1)];
    const control = row?.querySelector('[data-drawer-action="' + action + '"]:not(:disabled)')
      || row?.querySelector('[data-drawer-action="decrease"]')
      || proformaDrawerKeepShoppingBtn;
    control.focus({ preventScroll: true });
  }

  function updateProformaButton() {
    const session = getSession();
    const isCustomer = isCustomerSession(session);
    const proformaItems = isCustomer ? getProformaItems(session) : [];
    const itemCount = proformaItems.reduce((acc, item) => acc + Number(item.qty || 0), 0);
    const shouldShowMobileBar = isCustomer && isCompactCatalogViewport() && itemCount > 0;
    const uiSignature = JSON.stringify([isCustomer, itemCount, shouldShowMobileBar]);
    renderProformaDrawer();
    if (uiSignature === lastProformaUiSignature) return;
    lastProformaUiSignature = uiSignature;

    if (proformaLinkBtn) proformaLinkBtn.classList.toggle("d-none", !isCustomer);

    if (!isCustomer) {
      if (proformaCountBadge) proformaCountBadge.textContent = "0";
      if (mobileProformaBarCount) mobileProformaBarCount.textContent = "0";
      if (mobileProformaSummary) mobileProformaSummary.textContent = "0 productos agregados";
      if (mobileProformaBar) mobileProformaBar.classList.add("d-none");
      document.body.classList.remove("catalog-has-mobile-proforma");
      return;
    }

    if (proformaCountBadge) proformaCountBadge.textContent = String(itemCount);
    if (mobileProformaBarCount) mobileProformaBarCount.textContent = String(itemCount);
    if (mobileProformaSummary) {
      mobileProformaSummary.textContent = itemCount > 0
        ? (itemCount === 1 ? "1 unidad" : itemCount + " unidades")
        : "Agrega productos para cotizar rapido";
    }

    if (mobileProformaBar) mobileProformaBar.classList.toggle("d-none", !shouldShowMobileBar);
    document.body.classList.toggle("catalog-has-mobile-proforma", shouldShowMobileBar);
  }

  function replayAnimationClass(element, className) {
    if (!element || !className) return;
    element.classList.remove(className);
    // Force reflow so repeated clicks replay the animation.
    void element.offsetWidth;
    element.classList.add(className);
  }

  function animateAddButton(button) {
    replayAnimationClass(button, "is-adding");
  }

  function animateProformaBadge() {
    if (!proformaCountBadge) return;
    if (proformaLinkBtn && proformaLinkBtn.classList.contains("d-none")) return;
    replayAnimationClass(proformaCountBadge, "is-bump");
  }

  function showBottomNotice(message) {
    if (!bottomNoticeEl) return;
    if (bottomNoticeTimer) clearTimeout(bottomNoticeTimer);
    bottomNoticeEl.textContent = message;
    bottomNoticeEl.classList.add("show");
    bottomNoticeTimer = setTimeout(() => {
      bottomNoticeEl.classList.remove("show");
      bottomNoticeTimer = null;
    }, 1400);
  }

  function formatItemLabel(count) {
    const safeCount = Math.max(0, Number(count || 0) || 0);
    return `${safeCount} ${safeCount === 1 ? "producto" : "productos"}`;
  }

  function updateMobileCatalogSummary(activeLabel, summaryLabel) {
    if (catalogMobileActiveLabel) {
      catalogMobileActiveLabel.textContent = String(activeLabel || "Catalogo");
    }
    if (catalogMobileRangeLabel) {
      catalogMobileRangeLabel.textContent = String(summaryLabel || "0 productos");
    }
  }

  function getConfigMap() {
    return catalogApi.getCatalogConfigMap();
  }

  function getConfiguredCategoryItems(categoryKey, configMap) {
    const category = catalogData[categoryKey];
    if (!category) return [];
    const map = configMap || getConfigMap();
    return sortCatalogItemsByMarketPriority(
      category.items
        .map((item) => catalogApi.applyConfigToItem(item, map, defaultPromoMap))
        .filter((item) => item.active)
        .map((item) => ({
          ...item,
          categoryKey
        }))
    );
  }

  function getGlobalCatalogItems() {
    if (snapshot) return snapshot;
    const map = getConfigMap();
    const allItems = [];

    Object.entries(catalogData).forEach(([categoryKey, categoryData]) => {
      categoryData.items.forEach((item) => {
        const configured = catalogApi.applyConfigToItem(item, map, defaultPromoMap);
        if (!configured.active) return;
        const sourceMeta = parseCatalogSourceMeta(configured, categoryData.label);

        allItems.push({
          ...configured,
          categoryKey,
          categoryLabel: categoryData.label
        });
      });
    });

    snapshot = allItems;
    return snapshot;
  }

  function getFilteredItems(items, query) {
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) return items;
    const terms = normalizedQuery.split(/\s+/);
    const admin = isAdminSession(getSession());

    return items.filter((item) => {
      const sourceMeta = parseCatalogSourceMeta(item, item.categoryLabel);
      const searchable = normalizeSearchText([
        item.name,
        brands.labels.get(brands.identify(item)),
        admin ? item.code : "",
        item.categoryLabel,
        sourceMeta.parentLabel,
        sourceMeta.childLabel,
        item.description
      ].join(" "));
      // «Lorito» también aparece dentro de «hipoclorito».
      return terms.every(part => brands.productLines.has(part)
        ? searchable.split(/\W+/).includes(part)
        : searchable.includes(part));
    });
  }

  function buildPromoItems() {
    return getGlobalCatalogItems()
      .filter((item) => item.isPromotion && (!currentBrand || brands.identify(item) === currentBrand))
      .sort((a, b) => Number(b.discountPct || 0) - Number(a.discountPct || 0))
      .slice(0, 12);
  }

  function promotionName(item, brand) {
    let title = item.name.replace(/\s+UND$/i,"").trim();
    if (brand && brands.normalize(title).endsWith(" " + brands.normalize(brand))) {
      title = title.slice(0, -brand.length).trim();
    }
    title = title.toLocaleLowerCase("es")
      .replace(/\bpqt?\s*x\s*(\d+)\b/g,"· $1 unid.")
      .replace(/(\d)\s*(?:lts?|litros?)\b/g,"$1 L")
      .replace(/^bolsa (\d+ L) (negra|roja|azul|verde|amarilla|blanca)\b/,"bolsa $2 $1")
      .replace(/(\d)\s*(ml|oz|kg|cm|mm|gr)\b/g,"$1 $2")
      .replace(/\bgln$/,"galón")
      .replace(/(\d) (L|ml|oz|kg|cm|mm|gr|unid\.)($| )/g,"$1\u00a0$2$3");
    return title.charAt(0).toUpperCase()+title.slice(1);
  }

  function promotionCard(item, admin) {
    const name = escapeHtml(item.name);
    const brand = brands.labels.get(brands.identify(item));
    const national = !brand && /\sNACIONAL(?: UND)?$/i.test(item.name);
    const label = national ? "Producto nacional" : brands.productLabel(item);
    const saved = (Number(item.originalPrice) - Number(item.price)).toFixed(2);
    return `
      <div class="sale-slot">
        <article class="sale-card product-preview-trigger" ${buildPreviewDataAttrs(item,item.categoryLabel)}>
          <button type="button" class="sale-photo photo-open" aria-label="Ver detalles de ${name}">
            ${renderCatalogImage(item.image,item.name)}
            <span class="sale-off">−${item.discountPct}%</span>
            <span class="sale-eye"><svg class="ico" aria-hidden="true"><use href="#i-eye"/></svg></span>
          </button>
          <div class="sale-info">
            <span class="sale-maker">${escapeHtml(label)}${admin ? " · "+escapeHtml(item.code) : ""}</span>
            <h3 title="${name}">${escapeHtml(promotionName(item, national ? "Nacional" : brand))}</h3>
            <div class="sale-money"><strong>S/ ${item.price}</strong><del>S/ ${item.originalPrice}</del></div>
            <span class="sale-saving">Ahorras S/ ${saved}</span>
          </div>
          ${admin ? `<a class="sale-edit" href="editor.html?sku=${encodeURIComponent(item.code)}">Editar producto</a>` : `
          <div class="add-proforma-actions">
            <div class="add-qty-picker" role="group" aria-label="Cantidad de ${name}">
              <button type="button" class="add-qty-btn" data-action="dec-add-qty" aria-label="Disminuir cantidad">−</button>
              <span class="add-qty-value" aria-live="polite">1</span>
              <button type="button" class="add-qty-btn" data-action="inc-add-qty" aria-label="Aumentar cantidad">+</button>
            </div>
            <button type="button" class="add-proforma-btn" aria-label="Agregar ${name}" data-product="${name}" data-code="${escapeHtml(item.code)}"
              data-price="${item.price}" data-image="${escapeHtml(item.image || "")}" data-original-price="${item.originalPrice}"
              data-discount-pct="${item.discountPct}" data-promo="1">
              <svg class="ico" aria-hidden="true"><use href="#i-cart"/></svg>Agregar
            </button>
          </div>`}
        </article>
      </div>`;
  }

  // El ancho real determina cuántas ofertas caben, sin reconstruir las cantidades al girar el móvil.
  function promoPosition() {
    const first = promoInner.firstElementChild;
    if (!first || !promoInner.clientWidth) return null;
    const step = first.nextElementSibling ? first.nextElementSibling.offsetLeft - first.offsetLeft : first.offsetWidth;
    if (!step) return null;
    const total = promoInner.childElementCount;
    const visible = Math.min(total, Math.max(1,Math.round((promoInner.clientWidth + step - first.offsetWidth)/step)));
    const start = Math.min(total-visible,Math.max(0,Math.round(promoInner.scrollLeft/step)));
    return {step, total, visible, start};
  }

  function updatePromoControls() {
    const pos = promoPosition();
    if (!pos) return;
    const {start, visible, total} = pos;
    byId("saleControls").hidden = total <= visible;
    const range = visible === 1 ? String(start+1) : `${start+1}–${start+visible}`;
    const label = `${range} de ${total}`;
    if (promoCountBadge.textContent !== label) promoCountBadge.textContent = label;
  }

  function movePromotions(direction) {
    const pos = promoPosition();
    if (!pos) return;
    const {start, step, visible, total} = pos;
    const last = total-visible;
    const target = direction > 0 ? (start >= last ? 0 : Math.min(last,start+visible))
      : (start <= 0 ? last : Math.max(0,start-visible));
    promoInner.scrollTo({left:target*step});
  }

  function renderPromoCarousel() {
    const items = buildPromoItems();
    promoCarouselEl.hidden = !items.length;
    if (!items.length) {
      promoInner.replaceChildren();
      return;
    }
    const admin = isAdminSession(getSession());
    byId("saleAll").href = "tienda.html?ofertas=1" + (currentBrand ? "&marca="+encodeURIComponent(currentBrand) : "");
    promoInner.innerHTML = items.map(item=>promotionCard(item,admin)).join("");
    promoInner.scrollTo({left:0,behavior:"instant"});
    updatePromoControls();
  }

  byId("salePrev").onclick = () => movePromotions(-1);
  byId("saleNext").onclick = () => movePromotions(1);
  promoInner.addEventListener("keydown",event=>{
    if (event.target!==promoInner || !["ArrowLeft","ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    movePromotions(event.key==="ArrowRight" ? 1 : -1);
  });
  promoInner.addEventListener("scroll",updatePromoControls,{passive:true});
  if (window.ResizeObserver) new ResizeObserver(updatePromoControls).observe(promoInner);

  function renderPagination(totalPages) {
    if (!paginationEl && !paginationTopEl) return;

    if (totalPages <= 1) {
      if (paginationEl) paginationEl.innerHTML = "";
      if (paginationTopEl) paginationTopEl.innerHTML = "";
      return;
    }

    let html = `
      <li class="page-item ${currentPage === 1 ? "disabled" : ""}">
        <button class="page-link" data-page="${currentPage - 1}" aria-label="Anterior">&lt;</button>
      </li>
    `;

    const pages = [];
    if (totalPages <= 7) {
      for (let page = 1; page <= totalPages; page += 1) pages.push(page);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      const startPage = Math.max(2, currentPage - 1);
      const endPage = Math.min(totalPages - 1, currentPage + 1);
      for (let page = startPage; page <= endPage; page += 1) pages.push(page);
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }

    pages.forEach((page) => {
      if (page === "...") {
        html += `
          <li class="page-item disabled">
            <span class="page-link">...</span>
          </li>
        `;
        return;
      }
      html += `
        <li class="page-item ${currentPage === page ? "active" : ""}">
          <button class="page-link" data-page="${page}">${page}</button>
        </li>
      `;
    });

    html += `
      <li class="page-item ${currentPage === totalPages ? "disabled" : ""}">
        <button class="page-link" data-page="${currentPage + 1}" aria-label="Siguiente">&gt;</button>
      </li>
    `;

    if (paginationEl) paginationEl.innerHTML = html;
    if (paginationTopEl) paginationTopEl.innerHTML = html;
  }

  function renderCatalog() {
    if (!titleEl || !subtitleEl || !gridEl) return;
    renderCatalogHeroStats();
    const allSidebarGroups = buildCatalogSidebarGroups({ applyFilter: false });
    if (requestedParentCategory && !requestedSubcategory && !requestedParentCategoryApplied) {
      const requestedGroup = allSidebarGroups.find((group) => group.key === requestedParentCategory);
      if (requestedGroup && requestedGroup.selectionKey) {
        currentCategory = requestedGroup.selectionKey;
        requestedParentCategoryApplied = true;
      }
    }
    if (requestedSubcategory && !requestedSubcategoryApplied) {
      const requestedSelection = allSidebarGroups
        .filter(group => !requestedParentCategory || group.key === requestedParentCategory)
        .flatMap((group) => group.children)
        .find((child) => child.selectionKey.endsWith(`::${requestedSubcategory}`));
      if (requestedSelection) {
        currentCategory = requestedSelection.selectionKey;
        requestedSubcategoryApplied = true;
      }
    }
    const currentSelection = currentCategory === ALL_PRODUCTS_CATEGORY
      ? null
      : getCatalogSelection(allSidebarGroups, currentCategory);
    if (currentCategory !== ALL_PRODUCTS_CATEGORY && !currentSelection) {
      currentCategory = ALL_PRODUCTS_CATEGORY;
    }
    renderCatalogSidebar(buildCatalogSidebarGroups());

    const isAllProductsCategory = currentCategory === ALL_PRODUCTS_CATEGORY;
    const resolvedSelection = currentCategory === ALL_PRODUCTS_CATEGORY
      ? null
      : getCatalogSelection(allSidebarGroups, currentCategory);
    const resolvedSelectionLabel = resolvedSelection
      ? buildCatalogDisplayCategoryLabel({
        parentLabel: resolvedSelection.parentLabel,
        childLabel: resolvedSelection.label
      }, resolvedSelection.label)
      : "";
    const categoryData = resolvedSelection
      ? { label: resolvedSelectionLabel, items: [] }
      : (catalogData[currentCategory] || { label: "Catalogo", items: [] });
    const showCodes = isAdminSession(getSession());
    const normalizedSearch = normalizeSearchText(currentSearch);
    const isGlobalSearch = Boolean(normalizedSearch);
    const activePageSize = getActivePageSize(currentSearch);

    const categoryItems = isAllProductsCategory
      ? getGlobalCatalogItems()
      : getConfiguredItemsForSelection(resolvedSelection);
    const sourceItems = offersOnly ? categoryItems.filter(i => i.isPromotion) : categoryItems;
    const availableBrands = new Set(sourceItems.map(brands.identify).filter(Boolean));
    if (currentBrand) availableBrands.add(currentBrand);
    const keys = Array.from(availableBrands).sort((a, b) => a.localeCompare(b, "es"));
    if (brandFilter && keys.join("|") !== brandOptionsKey) {
      brandOptionsKey = keys.join("|");
      brandFilter.replaceChildren(new Option("Todas las marcas", ""),
        ...keys.map(key => new Option(brands.labels.get(key), key)));
      brandFilter.value = currentBrand;
    }
    const brandedItems = currentBrand ? sourceItems.filter(item => brands.identify(item) === currentBrand) : sourceItems;
    if (selectedProduct && currentSearch !== selectedProduct.name) selectedProduct = null;
    const filteredItems = selectedProduct
      ? brandedItems.filter(item => item.code === selectedProduct.code)
      : getFilteredItems(brandedItems, currentSearch).slice();
    const sorters = {
      price: (a,b) => Number(a.price)-Number(b.price),
      priceDesc: (a,b) => Number(b.price)-Number(a.price),
      name: (a,b) => a.name.localeCompare(b.name,"es",{numeric:true}),
      featured: (a,b) => (featuredCodes.get(a.code) ?? 100) - (featuredCodes.get(b.code) ?? 100)
        || Number(b.isPromotion) - Number(a.isPromotion) || Number(!a.image) - Number(!b.image)
    };
    filteredItems.sort(sorters[sortSelect.value]);
    const totalPages = Math.max(1, Math.ceil(filteredItems.length / activePageSize));
    pageCount = totalPages;
    if (!requestedPageApplied && filteredItems.length) {
      currentPage = Math.min(Math.max(1, requestedPage), totalPages);
      requestedPageApplied = true;
    }
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * activePageSize;
    const paginatedItems = filteredItems.slice(start, start + activePageSize);
    const warmStart = Math.max(0, start - activePageSize);
    const warmEnd = Math.min(filteredItems.length, start + activePageSize * 2);
    warmCatalogImages(filteredItems.slice(warmStart, warmEnd));
    const visibleStart = filteredItems.length ? start + 1 : 0;
    const visibleEnd = filteredItems.length ? Math.min(start + activePageSize, filteredItems.length) : 0;

    const brandName = brands.labels.get(currentBrand);
    titleEl.textContent = brandName || (isGlobalSearch ? "Resultados" : offersOnly ? "Ofertas" : "Catálogo");
    document.title = brandName ? `Catálogo de ${brandName} | EUREKACLEAN` : "Catálogo | EUREKACLEAN";
    catalogSearchInput.placeholder = brandName ? `Buscar en ${brandName}` : showCodes ? "Buscar productos, marcas o código" : defaultSearchHint;
    const logo = brands.logoUrl(currentBrand);
    if (logo !== (brandLogo.getAttribute("src") || "")) {
      brandLogo.hidden = !logo;
      if (logo) brandLogo.src = logo;
      else brandLogo.removeAttribute("src");
    }
    subtitleEl.textContent = filteredItems.length === 1 ? "1 producto"
      : `${visibleStart}–${visibleEnd} de ${filteredItems.length.toLocaleString("es-PE")} productos`;
    syncTools(filteredItems.length, resolvedSelection);
    gridEl.setAttribute("aria-busy","false");

    beginCatalogGridUpdate();

    if (!filteredItems.length) {
      subtitleEl.textContent = "0 productos";
      gridEl.innerHTML = `
        <div class="empty-row">
          <div class="catalog-empty">
            <strong>No encontramos coincidencias</strong>
            <span>Prueba otro nombre o quita algún filtro.</span>
          </div>
        </div>
      `;
      if (paginationEl) paginationEl.innerHTML = "";
      if (paginationTopEl) paginationTopEl.innerHTML = "";
      endCatalogGridUpdate();
      return;
    }

    const list = getResolvedCatalogView() === "list";
    setCatalogGridEntries(paginatedItems.map((item,index) => {
      const name = escapeHtml(item.name);
      const code = escapeHtml(item.code);
      const meta = escapeHtml(brands.productLabel(item));
      const html = `
        <article class="shop-item product-preview-trigger" style="--delay:${Math.min(index,8)*27}ms" ${buildPreviewDataAttrs(item, item.categoryLabel)}>
          <button class="photo-open" type="button" aria-label="Ver detalles de ${name}">
            ${renderCatalogImage(item.image, item.name)}
            ${item.isPromotion ? `<span class="discount-label">−${item.discountPct}%</span>` : ""}
            <span class="detail-icon"><svg class="ico" aria-hidden="true"><use href="#i-eye"/></svg></span>
          </button>
          <div class="item-copy">
            <small>${meta}${showCodes ? " · "+code : ""}</small>
            <h2 title="${name}">${name}</h2>
          </div>
          <div class="item-price"><strong>S/ ${item.price}</strong>${item.isPromotion ? `<del>S/ ${item.originalPrice}</del>` : ""}</div>
          ${showCodes ? `<a href="editor.html?sku=${encodeURIComponent(item.code)}" class="shop-primary edit-link">Editar producto</a>` : `
          <div class="add-proforma-actions">
            <div class="add-qty-picker" aria-label="Cantidad a agregar">
              <button type="button" class="add-qty-btn" data-action="dec-add-qty" aria-label="Disminuir cantidad">−</button>
              <span class="add-qty-value" aria-live="polite">1</span>
              <button type="button" class="add-qty-btn" data-action="inc-add-qty" aria-label="Aumentar cantidad">+</button>
            </div>
            <button type="button" class="add-proforma-btn" data-product="${name}" data-code="${code}" data-price="${item.price}"
              data-image="${escapeHtml(item.image || "")}" data-original-price="${item.originalPrice || item.price}"
              data-discount-pct="${item.discountPct || 0}" data-promo="${item.isPromotion ? "1":"0"}">
              <svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg>Agregar
            </button>
          </div>`}
        </article>`;
      return { key: [item.code,list,showCodes].join("|"), html };
    }));
    renderPagination(totalPages);
    endCatalogGridUpdate();
  }

  function addItemToProforma(button, options = {}) {
    const settings = options && typeof options === "object" ? options : {};
    const shouldOpenDrawer = settings.openDrawer !== false;
    const session = getSession();
    if (!session || !session.email) {
      if (isRedirectingToLogin) return false;
      isRedirectingToLogin = true;
      showBottomNotice("Puedes agregar productos sin iniciar sesión.");
      setTimeout(() => {
        window.location.href = "login.html";
      }, 1500);
      return false;
    }

    if (!isCustomerSession(session)) {
      showBottomNotice("La proforma esta disponible solo para clientes.");
      return false;
    }

    const productName = button.dataset.product || "producto";
    const productCode = button.dataset.code || productName;
    const productPrice = Number(button.dataset.price || 0);
    const productImage = button.dataset.image || "";
    const productOriginalPrice = Number(button.dataset.originalPrice || 0);
    const productDiscountPct = Math.max(0, Number(button.dataset.discountPct || 0));
    const qtyValueEl = button.closest(".add-proforma-actions")
      ? button.closest(".add-proforma-actions").querySelector(".add-qty-value")
      : null;
    const qtyToAdd = Math.max(1, Math.min(99, Number(qtyValueEl ? qtyValueEl.textContent : 1) || 1));
    const isPromotion = String(button.dataset.promo || "") === "1"
      || productDiscountPct > 0
      || (productOriginalPrice > 0 && productOriginalPrice > productPrice);

    const items = getProformaItems(session);
    const existingIndex = items.findIndex((item) => item.id === productCode);

    if (existingIndex >= 0) {
      items[existingIndex].qty += qtyToAdd;
      {
        items[existingIndex].price = productPrice;
        items[existingIndex].originalPrice = productOriginalPrice > 0 ? productOriginalPrice : productPrice;
        items[existingIndex].discountPct = productDiscountPct;
        items[existingIndex].isPromotion = isPromotion;
      }
    } else {
      items.push({
        id: productCode,
        code: productCode,
        name: productName,
        price: productPrice,
        qty: qtyToAdd,
        image: productImage,
        originalPrice: isPromotion ? (productOriginalPrice > 0 ? productOriginalPrice : productPrice) : 0,
        discountPct: isPromotion ? productDiscountPct : 0,
        isPromotion
      });
    }

    saveProformaItems(session, items);
    updateProformaButton();
    animateAddButton(button);
    animateProformaBadge();
    showBottomNotice(`${productName} x${qtyToAdd} agregado a la proforma.`);
    if (shouldOpenDrawer) {
      window.setTimeout(() => openProformaDrawer(), 90);
    }
    return true;
  }

  function adjustAddQty(qtyButton) {
    const picker = qtyButton.closest(".add-qty-picker");
    if (!picker) return;
    const valueEl = picker.querySelector(".add-qty-value");
    if (!valueEl) return;

    const currentQty = Math.max(1, Math.min(99, Number(valueEl.textContent || 1) || 1));
    const action = String(qtyButton.dataset.action || "");
    const nextQty = action === "inc-add-qty"
      ? Math.min(99, currentQty + 1)
      : Math.max(1, currentQty - 1);

    valueEl.textContent = String(nextQty);
    if (valueEl === productPreviewQtyValueEl) updateDetailTotal(nextQty);
  }

  if (catalogSidebarEl) {
    catalogSidebarEl.addEventListener("click", (event) => {
      const toggle = event.target.closest("[data-group-toggle]");
      if (toggle) {
        const groupEl = toggle.closest(".catalog-group");
        if (!groupEl) return;
        const isOpen = groupEl.classList.contains("is-open");
        currentCategory = String(toggle.dataset.category || ALL_PRODUCTS_CATEGORY).trim() || ALL_PRODUCTS_CATEGORY;
        currentPage = 1;
        requestedPageApplied = true;
        syncCatalogPageUrl();
        getCatalogGroupToggles().forEach((entry) => {
          setCatalogGroupOpen(entry.closest(".catalog-group"), false);
        });
        setCatalogGroupOpen(groupEl, !isOpen);
        renderCatalog();
        return;
      }

      const button = event.target.closest(".catalog-btn");
      if (!button) return;
      currentCategory = String(button.dataset.category || ALL_PRODUCTS_CATEGORY).trim() || ALL_PRODUCTS_CATEGORY;
      currentPage = 1;
      requestedPageApplied = true;
      syncCatalogPageUrl();
      getCatalogGroupToggles().forEach((entry) => {
        setCatalogGroupOpen(entry.closest(".catalog-group"), false);
      });
      setCatalogGroupOpen(button.closest(".catalog-group"), true);

      renderCatalog();
    });
  }

  function bindProformaDrawerTrigger(trigger) {
    if (!trigger) return;
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      openProformaDrawer();
    });
  }

  bindProformaDrawerTrigger(proformaLinkBtn);
  bindProformaDrawerTrigger(mobileProformaBar);
  navCartLinks.forEach((link) => bindProformaDrawerTrigger(link));

  if (proformaDrawerCloseBtn) {
    proformaDrawerCloseBtn.addEventListener("click", closeProformaDrawer);
  }

  if (proformaDrawerKeepShoppingBtn) {
    proformaDrawerKeepShoppingBtn.addEventListener("click", closeProformaDrawer);
  }

  if (proformaDrawerBackdrop) {
    proformaDrawerBackdrop.addEventListener("click", closeProformaDrawer);
  }

  if (proformaDrawerItems) {
    proformaDrawerItems.addEventListener("click", (event) => {
      const actionButton = event.target.closest("[data-drawer-action]");
      if (!actionButton) return;
      updateProformaDrawerItem(actionButton.dataset.id, actionButton.dataset.drawerAction);
    });
  }

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("proforma-drawer-open")) {
      closeProformaDrawer();
    }
  });

  brandFilter.addEventListener("change", () => {
    currentBrand = brandFilter.value;

    currentPage = 1;
    requestedPageApplied = true;
    syncCatalogPageUrl();
    renderPromoCarousel();
    renderCatalog();
  });

  if (catalogSearchInput) {
    catalogSearchInput.addEventListener("input", () => {
      currentSearch = catalogSearchInput.value.trim();
      currentPage = 1;
      if (searchRenderTimer) clearTimeout(searchRenderTimer);
      searchRenderTimer = setTimeout(() => {
        searchRenderTimer = null;
        refreshResults();
      }, 130);
    });
  }

  if (catalogSearchClearBtn) {
    catalogSearchClearBtn.addEventListener("click", () => {
      if (!catalogSearchInput || !catalogSearchInput.value) return;
      if (searchRenderTimer) {
        clearTimeout(searchRenderTimer);
        searchRenderTimer = null;
      }
      catalogSearchInput.value = "";
      currentSearch = "";
      refreshResults();
      catalogSearchInput.focus();
    });
  }

  if (catalogCategoryFilterInput) {
    catalogCategoryFilterInput.addEventListener("input", () => {
      currentCategoryFilter = catalogCategoryFilterInput.value.trim();
      renderCatalogSidebar();

    });
  }

  if (catalogViewGridBtn) {
    catalogViewGridBtn.addEventListener("click", () => setCatalogView("grid"));
  }

  if (catalogViewListBtn) {
    catalogViewListBtn.addEventListener("click", () => setCatalogView("list"));
  }

  catalogMobileFilterChipBtn.addEventListener("click", toggleMobileCatalogDrawer);
  catalogMobileCloseBtn.addEventListener("click", closeMobileCatalogDrawer);

  function bindPaginationClick(paginationNode, options) {
    if (!paginationNode) return;
    const shouldScrollTop = Boolean(options && options.scrollTopOnChange);
    paginationNode.addEventListener("click", (event) => {
      const target = event.target;
      if (!target.matches("button[data-page]")) return;

      const totalPages = pageCount;
      const nextPage = Number(target.dataset.page);

      if (nextPage < 1 || nextPage > totalPages) return;
      currentPage = nextPage;
      requestedPageApplied = true;
      syncCatalogPageUrl();
      renderCatalog();
      if (shouldScrollTop) scrollCatalogToTop();
    });
  }

  bindPaginationClick(paginationEl, { scrollTopOnChange: true });
  bindPaginationClick(paginationTopEl);

  if (gridEl) {
    gridEl.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      const qtyButton = event.target.closest(".add-qty-btn");
      if (qtyButton) {
        adjustAddQty(qtyButton);
        return;
      }
      const button = event.target.closest(".add-proforma-btn");
      if (button) {
        addItemToProforma(button);
        return;
      }
      if (event.target.closest(".add-proforma-actions")) return;
      const previewTrigger = event.target.closest(".product-preview-trigger");
      if (!previewTrigger) return;
      openProductPreviewFromTrigger(previewTrigger);
    });
  }

  if (promoInner) {
    promoInner.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      const qtyButton = event.target.closest(".add-qty-btn");
      if (qtyButton) {
        adjustAddQty(qtyButton);
        return;
      }
      const button = event.target.closest(".add-proforma-btn");
      if (button) {
        addItemToProforma(button);
        return;
      }
      if (event.target.closest(".add-proforma-actions")) return;
      const previewTrigger = event.target.closest(".product-preview-trigger");
      if (!previewTrigger) return;
      openProductPreviewFromTrigger(previewTrigger);
    });
  }

  if (productPreviewModalEl) {
    productPreviewModalEl.addEventListener("show.bs.modal", () => {
      syncCatalogPageUrl();
      productPreviewAddBtn.disabled = true;
      document.body.classList.add("catalog-preview-open");
      closeMobileCatalogDrawer();
    });

    productPreviewModalEl.addEventListener("shown.bs.modal", () => { productPreviewAddBtn.disabled = false; });

    productPreviewModalEl.addEventListener("hidden.bs.modal", () => {
      document.body.classList.remove("catalog-preview-open");
      if (previewOrigin?.isConnected) previewOrigin.focus({ preventScroll: true });
      previewOrigin = null;
      syncCatalogPageUrl();
    });

    productPreviewModalEl.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      const qtyButton = event.target.closest(".add-qty-btn");
      if (qtyButton) {
        adjustAddQty(qtyButton);
        return;
      }
      const addButton = event.target.closest("#productPreviewAddBtn");
      if (!addButton) return;
      const added = addItemToProforma(addButton, { openDrawer: false });
      if (!added) return;
      const modal = getProductPreviewModal();
      if (modal) {
        productPreviewModalEl.addEventListener("hidden.bs.modal", () => openProformaDrawer(), { once: true });
        modal.hide();
      } else {
        openProformaDrawer();
      }
    });
  }

  function refreshSessionView() {
    updateProformaButton();
    if (!catalogReady) return;
    renderPromoCarousel();
    renderCatalog();
    if (productPreviewModalEl.classList.contains("show")) updatePreviewAccess();
  }

  window.addEventListener("auth:logout", refreshSessionView);
  window.addEventListener("auth:session-changed", refreshSessionView);
  window.addEventListener("preview:mode-changed", refreshSessionView);
  window.addEventListener("storage", (event) => {
    if (event.key === SESSION_SYNC_KEY) {
      refreshSessionView();
      return;
    }
    if (event.key && event.key.startsWith(PROFORMA_KEY_PREFIX)) {
      lastProformaUiSignature = "";
      lastProformaDrawerSignature = "";
      updateProformaButton();
      return;
    }
    if (
      event.key !== catalogApi.CATALOG_EDITOR_KEY
      && event.key !== catalogApi.CATALOG_CUSTOM_PRODUCTS_KEY
      && event.key !== catalogApi.CATALOG_SYNC_KEY
    ) return;
    if (!catalogReady) return;
    refreshCatalogSnapshot();
    renderPromoCarousel();
    renderCatalog();
  });

  window.addEventListener("catalog:changed", () => {
    if (!catalogReady) return;
    refreshCatalogSnapshot();
    renderPromoCarousel();
    renderCatalog();
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.open && !document.querySelector(".modal.show") && !document.body.classList.contains("proforma-drawer-open")) expandCatalog(false);
  });

  window.addEventListener("resize", () => {
    if (viewResizeTimer) clearTimeout(viewResizeTimer);
    viewResizeTimer = setTimeout(() => {
      viewResizeTimer = null;
      if (!catalogReady) return;
      const nextLayoutSignature = getCatalogLayoutSignature();
      if (nextLayoutSignature === lastCatalogLayoutSignature) {
        updateProformaButton();
        return;
      }
      lastCatalogLayoutSignature = nextLayoutSignature;
      applyCatalogView();
      renderCatalog();
      updateProformaButton();
    }, 110);
  });

  window.addEventListener("load", updatePromoControls);

  function resolveSelectedProduct() {
    const key = catalogUrlParams.get("producto");
    if (key) return getGlobalCatalogItems().find(item => brands.productKey(item) === key);
    // Enlaces de ofertas anteriores que usaban el código de inventario.
    if (currentSearch && !isAdminSession(getSession())) {
      const query = currentSearch.toUpperCase();
      return getGlobalCatalogItems().find(item => item.code.toUpperCase() === query);
    }
  }

  function showSelection(item) {
    const card = Array.from(gridEl.querySelectorAll(".shop-item")).find(el => el.dataset.previewCode === item.code);
    const trigger = card || createCatalogNodeFromHtml(`<article ${buildPreviewDataAttrs(item, item.categoryLabel)}></article>`);
    openProductPreviewFromTrigger(trigger);
  }

  closeMobileCatalogDrawer();

  updateProformaButton();

  async function initializeCatalog() {
    await catalogApi.refreshBackendCatalog(true).catch(() => false);
    refreshCatalogSnapshot();
    const selected = resolveSelectedProduct();
    if (selected) {
      selectedProduct = selected;
      currentSearch = selected.name;
      currentPage = 1;
    }
    if (catalogSearchInput) catalogSearchInput.value = currentSearch;
    lastCatalogLayoutSignature = getCatalogLayoutSignature();
    applyCatalogView();
    renderPromoCarousel();
    renderCatalog();
    catalogReady = true;
    document.documentElement.classList.remove("page-data-pending", "auth-preload");
    document.body.classList.remove("auth-preload");
    if (selected) {
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => showSelection(selected), {once:true});
      } else showSelection(selected);
    } else if (location.hash === "#promoCarousel" && !promoCarouselEl.hidden) {
      requestAnimationFrame(() => promoCarouselEl.scrollIntoView({behavior:"instant", block:"center"}));
    } else if (catalogUrlParams.has("producto")) {
      showBottomNotice("Este producto ya no está disponible. Puedes buscar otra presentación.");
    }
  }

  proformaDrawer.inert = true;
  initializeCatalog().catch(error => {
    console.error(error);
    gridEl.innerHTML = '<p>No se pudo cargar el catálogo. <a href="tienda.html">Reintentar</a></p>';
    document.documentElement.classList.remove("page-data-pending","auth-preload");
  });
})();
