
    const authStore = window.EUREKA_AUTH || null;
    const PROFORMA_KEY_PREFIX = "eurekaclean_proforma_";
    const PROFORMA_META_PREFIX = "eurekaclean_proforma_meta_";
    const PROFORMA_HISTORY_PREFIX = "eurekaclean_proforma_history_";
    const PROFORMA_LAST_KEY_PREFIX = "eurekaclean_proforma_last_";
    const COMPANY_INFO = {  name : "EUREKACLEAN S.A.C.",  ruc : "20614833140",  address : "Lima, Peru",  phone : "+51 981 292 376",  email : "eurekaverdeweb@gmail.com"
    };
    const WHATSAPP_NUMBER = "51981292376";
    const LOGO_PATH = "img/logo_proforma.png";

    const accessAlert = document.getElementById("accessAlert");
    const customerPanel = document.getElementById("customerPanel");
    const proformaItemsEl = document.getElementById("proformaItems");
    const proformaEmptyEl = document.getElementById("proformaEmpty");
    const rucInput = document.getElementById("rucInput");
    const customerNameInput = document.getElementById("customerNameInput");
    const customerDepartmentInput = document.getElementById("customerDepartmentInput");
    const customerDistrictInput = document.getElementById("customerDistrictInput");
    const customerAddressInput = document.getElementById("customerAddressInput");
    const customerPhoneInput = document.getElementById("customerPhoneInput");
    const customerEmailInput = document.getElementById("customerEmailInput");
    const saveRucBtn = document.getElementById("saveRucBtn");
    const summaryItems = document.getElementById("summaryItems");
    const summaryTotal = document.getElementById("summaryTotal");
    const previewProformaBtn = document.getElementById("previewProformaBtn");
    const downloadCurrentBtn = document.getElementById("downloadCurrentBtn");
    const clearProformaBtn = document.getElementById("clearProformaBtn");
    const proformaPreview = document.getElementById("proformaPreview");
    const proformaPreviewModalEl = document.getElementById("proformaPreviewModal");
    const modalDownloadBtn = document.getElementById("modalDownloadBtn");
    const proformaHistoryEmpty = document.getElementById("proformaHistoryEmpty");
    const proformaHistoryList = document.getElementById("proformaHistoryList");
    const historyCountBadge = document.getElementById("historyCountBadge");
    const proformaWhatsappPrompt = document.getElementById("proformaWhatsappPrompt");
    const proformaWhatsappMessage = document.getElementById("proformaWhatsappMessage");
    const proformaWhatsappPreview = document.getElementById("proformaWhatsappPreview");
    const proformaWhatsappCloseBtn = document.getElementById("proformaWhatsappCloseBtn");
    const proformaWhatsappCancelBtn = document.getElementById("proformaWhatsappCancelBtn");
    const proformaWhatsappDownloadBtn = document.getElementById("proformaWhatsappDownloadBtn");
    const proformaWhatsappSendBtn = document.getElementById("proformaWhatsappSendBtn");

    let currentPreviewRecord = null;
    let currentWhatsappRecord = null;
    let whatsappPromptVisible = false;
    let proformaPreviewModalInstance = null;
    let proformaFallbackBackdrop = null;

    function releaseProformaPreload() {
      document.documentElement.classList.remove("page-data-pending", "auth-preload");
      if (document.body) document.body.classList.remove("auth-preload");
    }

    function normalizeEmail(email) {
      return String(email || "").trim().toLowerCase();
    }

    function escapeHtml(text) {
      return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function usernameFromEmail(email) {
      return String(email || "").split("@")[0] || "cliente";
    }

    function formatMoney(value) {
      return `S/ ${Number(value || 0).toFixed(2)}`;
    }

    function sanitizeLabel(text) {
      return String(text || "").replace(/\s+/g, " ").trim();
    }

    function isSuspiciousLabel(text) {
      const value = sanitizeLabel(text).toLowerCase();
      if (!value) return true;
      if (value.length > 120) return true;
      if (value.includes("${") || value.includes("function ") || value.includes("<script")) return true;
      return false;
    }

    function formatDateLabel(isoDate) {
      const date = new Date(isoDate || Date.now());
      return date.toLocaleDateString("es-PE");
    }

    function formatDateTimeLabel(isoDate) {
      const date = new Date(isoDate || Date.now());  return `${date.toLocaleDateString("es-PE")} ${date.toLocaleTimeString("es-PE", { hour : "2-digit", minute: "2-digit" })}`;
    }

    function formatTimeLabel(isoDate) {
      const date = new Date(isoDate || Date.now());  return date.toLocaleTimeString("es-PE", { hour : "2-digit", minute: "2-digit", second: "2-digit" });
    }

    function getSession() {
      return authStore.cartSession();
    }


    function isCustomerSession(session) {
      return !!(session && session.id);
    }

    function getProformaKey(email) {
      return `${PROFORMA_KEY_PREFIX}${normalizeEmail(email)}`;
    }

    function getMetaKey(email) {
      return `${PROFORMA_META_PREFIX}${normalizeEmail(email)}`;
    }

    function getHistoryKey(email) {
      return `${PROFORMA_HISTORY_PREFIX}${normalizeEmail(email)}`;
    }

    function getLastProformaKey(email) {
      return `${PROFORMA_LAST_KEY_PREFIX}${normalizeEmail(email)}`;
    }

    function openGeneratedProformaPage(session, record) {
      const safeId = String(record && record.id ? record.id : "").trim();
      if (!safeId) {
        setAccessAlert("danger", "La proforma fue creada, pero no se pudo abrir la pagina de envio.");
        return;
      }
      try {
        localStorage.setItem(getLastProformaKey(session.id || session.email), safeId);
      } catch (error) {
        // no-op
      }
      window.location.href = `proforma-enviar.html?id=${encodeURIComponent(safeId)}`;
    }

    function getProformaItems(session) {
      if (!isCustomerSession(session)) return [];

      try {
        const raw = JSON.parse(localStorage.getItem(getProformaKey(session.id || session.email)));
        if (!Array.isArray(raw)) return [];

        const safeItems = raw.map((item) => ({ image: String(item.image || ""), id : String(item.id || item.code || item.name || "").trim(),  code : sanitizeLabel(item.code),  name : sanitizeLabel(item.name),  price : Number(item.price || 0),  qty : Math.max(1, Number(item.qty || 1)),  originalPrice : Number(item.originalPrice || 0),  discountPct : Math.max(0, Number(item.discountPct || 0)),  isPromotion : Boolean(item.isPromotion) || Number(item.discountPct || 0) > 0 || Number(item.originalPrice || 0) > Number(item.price || 0)
          }))
          .filter((item) => {
            if (!item.id || !item.name) return false;
            if (!Number.isFinite(item.price) || item.price < 0) return false;
            if (!Number.isFinite(item.qty) || item.qty <= 0) return false;
            if (!Number.isFinite(item.originalPrice) || item.originalPrice < 0) return false;
            if (!Number.isFinite(item.discountPct) || item.discountPct < 0) return false;
            if (isSuspiciousLabel(item.name)) return false;
            return true;
          });

        if (safeItems.length !== raw.length) {
          saveProformaItems(session, safeItems);
        }

        return safeItems;
      } catch (error) {
        return [];
      }
    }

    function saveProformaItems(session, items) {
      if (!isCustomerSession(session)) return;
      localStorage.setItem(getProformaKey(session.id || session.email), JSON.stringify(items));
      window.dispatchEvent(new CustomEvent("proforma:changed"));
    }

    function getProformaMeta(session) {
      if (!isCustomerSession(session)) return {};
      try {
        return JSON.parse(localStorage.getItem(getMetaKey(session.id || session.email))) || {};
      } catch (error) {
        return {};
      }
    }

    function saveProformaMeta(session, meta) {
      if (!isCustomerSession(session)) return;
      localStorage.setItem(getMetaKey(session.id || session.email), JSON.stringify(meta || {}));
    }

    let accountQuotes = [];
    let pendingQuote;
    function getProformaHistory(session) {
      if (session?.storeCustomer) return mergeHistoryRecords(accountQuotes, getLocalHistory(session));
      return getLocalHistory(session);
    }

    function getLocalHistory(session) {
      if (!isCustomerSession(session)) return [];
      try {
        const raw = JSON.parse(localStorage.getItem(getHistoryKey(session.id || session.email)));
        if (!Array.isArray(raw)) return [];
        const safeHistory = raw.map(sanitizeProformaRecord).filter(Boolean);

        if (safeHistory.length !== raw.length) {
          saveProformaHistory(session, safeHistory);
        }

        return sortHistoryRecords(safeHistory);
      } catch (error) {
        return [];
      }
    }

    function saveProformaHistory(session, history) {
      if (!isCustomerSession(session)) return;  const safeHistory = Array.isArray(history) ? sortHistoryRecords(history) : [];
      localStorage.setItem(getHistoryKey(session.id || session.email), JSON.stringify(safeHistory));
    }

    function sanitizeProformaRecord(record) {
      if (!record || typeof record !== "object") return null;

      const safeItems = Array.isArray(record.items)
        ? record.items
          .map((item) => ({
            name : sanitizeLabel(item.name),
            code : sanitizeLabel(item.code),
            qty : Math.max(1, Number(item.qty || 1)),
            price : Number(item.price || 0),
            originalPrice : Number(item.originalPrice || 0),
            discountPct : Math.max(0, Number(item.discountPct || 0)),
            isPromotion : Boolean(item.isPromotion) || Number(item.discountPct || 0) > 0 || Number(item.originalPrice || 0) > Number(item.price || 0)
          }))
          .filter((item) => {
            if (!item.name || isSuspiciousLabel(item.name)) return false;
            if (!Number.isFinite(item.qty) || item.qty <= 0) return false;
            if (!Number.isFinite(item.price) || item.price < 0) return false;
            if (!Number.isFinite(item.originalPrice) || item.originalPrice < 0) return false;
            if (!Number.isFinite(item.discountPct) || item.discountPct < 0) return false;
            return true;
          })
        : [];

      const safeRecord = {
        id : String(record.id || "").trim(),
        serial : String(record.serial || "").trim(),
        issuedAt : String(record.issuedAt || ""),
        customerName : sanitizeLabel(record.customerName),
        customerEmail : normalizeEmail(record.customerEmail),
        customerRuc : String(record.customerRuc || "").trim(),
        customerDepartment : sanitizeLabel(record.customerDepartment),
        customerDistrict : sanitizeLabel(record.customerDistrict),
        customerAddress : sanitizeLabel(record.customerAddress),
        customerPhone : sanitizePhone(record.customerPhone),
        totalItems : Number(record.totalItems || 0),
        totalAmount : Number(record.totalAmount || 0),
        items : safeItems,
        createdAt : String(record.createdAt || "").trim()
      };

      if (!safeRecord.id || !safeRecord.serial || !safeRecord.items.length) return null;
      if (!safeRecord.customerName || isSuspiciousLabel(safeRecord.customerName)) return null;
      if (!Number.isFinite(safeRecord.totalItems) || safeRecord.totalItems < 0) return null;
      if (!Number.isFinite(safeRecord.totalAmount) || safeRecord.totalAmount < 0) return null;
      return safeRecord;
    }

    function getRecordSortTime(record) {
      const issuedAt = Date.parse(String(record && record.issuedAt ? record.issuedAt : ""));
      if (Number.isFinite(issuedAt)) return issuedAt;
      const createdAt = Date.parse(String(record && record.createdAt ? record.createdAt : ""));
      if (Number.isFinite(createdAt)) return createdAt;
      return 0;
    }

    function sortHistoryRecords(history) {
      return (Array.isArray(history) ? history.slice() : []).sort((a, b) => getRecordSortTime(b) - getRecordSortTime(a));
    }

    function mergeHistoryRecords(primaryHistory, secondaryHistory) {
      const merged = new Map();

      (Array.isArray(primaryHistory) ? primaryHistory : []).forEach((record) => {
        const safeRecord = sanitizeProformaRecord(record);
        if (!safeRecord) return;
        merged.set(safeRecord.id, safeRecord);
      });

      (Array.isArray(secondaryHistory) ? secondaryHistory : []).forEach((record) => {
        const safeRecord = sanitizeProformaRecord(record);
        if (!safeRecord || merged.has(safeRecord.id)) return;
        merged.set(safeRecord.id, safeRecord);
      });

      return sortHistoryRecords(Array.from(merged.values()));
    }

    async function deleteProformaRecord(session, record) {
      const safeId = String(record && record.id ? record.id : "").trim();
      if (!safeId) return { ok: false, error: "No se pudo identificar la proforma." };

      if (session.storeCustomer && accountQuotes.some(q=>q.id===safeId)) {
        try {
          await authStore.account("removeQuote",{accountId:session.id,id:safeId});
          accountQuotes = accountQuotes.filter(q=>q.id!==safeId);
          return {ok:true};
        } catch (error) { return {ok:false,error:error.message}; }
      }
      const nextHistory = getLocalHistory(session).filter((item) => item.id !== safeId);
      saveProformaHistory(session, nextHistory);
      return {ok:true,localOnly:true};
    }

    function setAccessAlert(type, message) {
      accessAlert.className = `alert alert-${type}`;
      accessAlert.textContent = message;
      accessAlert.classList.remove("d-none");
      if (type !== "info" && accessAlert.scrollIntoView) {
        accessAlert.scrollIntoView({ block: "nearest" });
      }
    }

    function hideAccessAlert() {
      accessAlert.classList.add("d-none");
      accessAlert.textContent = "";
    }

    function buildWhatsappMessage(record) {
      return "Buenas, te envío la cotización solicitada. Por favor revisa el documento adjunto. Quedo atento a cualquier consulta. Gracias.";
    }

    function buildWhatsappUrl(record) {
      return `https://web.whatsapp.com/send?phone=${WHATSAPP_NUMBER}&text=${encodeURIComponent(buildWhatsappMessage(record))}`;
    }

    function hideWhatsappPrompt(options = {}) {
      const allowClose = Boolean(options && (options.user === true || options.force === true));
      if (whatsappPromptVisible && !allowClose) return;
      currentWhatsappRecord = null;
      whatsappPromptVisible = false;
      document.body.classList.remove("whatsapp-prompt-open");
      document.body.style.removeProperty("overflow");
      if (!proformaWhatsappPrompt) return;
      if (proformaWhatsappPreview) proformaWhatsappPreview.innerHTML = "";
      proformaWhatsappPrompt.classList.add("d-none");
      proformaWhatsappPrompt.setAttribute("aria-hidden", "true");
    }

    function showWhatsappPrompt(record) {
      if (!proformaWhatsappPrompt || !record) return;
      hidePreviewModal();
      currentWhatsappRecord = record;
      whatsappPromptVisible = true;
      document.body.classList.add("whatsapp-prompt-open");
      document.body.style.overflow = "hidden";
      if (proformaWhatsappMessage) {
        proformaWhatsappMessage.textContent = `La proforma ${record.serial} fue creada y guardada en tu historial. Primero descarga el PDF y luego abre WhatsApp Web para adjuntarlo manualmente.`;
      }
      if (proformaWhatsappPreview) {
        try {
          proformaWhatsappPreview.innerHTML = buildProformaDocumentMarkup(record, "whatsapp");
        } catch (error) {
          proformaWhatsappPreview.innerHTML = `<p class="mb-0">No se pudo mostrar la vista previa, pero la proforma fue creada correctamente.</p>`;
        }
      }
      proformaWhatsappPrompt.classList.remove("d-none");
      proformaWhatsappPrompt.setAttribute("aria-hidden", "false");
      window.setTimeout(() => {
        if (proformaWhatsappSendBtn) proformaWhatsappSendBtn.focus({ preventScroll: true });
      }, 60);
    }

    function sendCurrentProformaToWhatsapp() {
      if (!currentWhatsappRecord) {
        hideWhatsappPrompt({ force: true });
        return;
      }

      const popup = window.open(buildWhatsappUrl(currentWhatsappRecord), "_blank", "noopener,noreferrer");
      if (popup) popup.opener = null;
      if (!popup) {
        setAccessAlert("warning", "Tu navegador bloqueo la ventana de WhatsApp. Permite ventanas emergentes e intenta nuevamente.");
        return;
      }
      setAccessAlert("success", "WhatsApp Web se abrio en una nueva pestana. La vista previa queda abierta por si necesitas revisar o descargar la proforma.");
    }

    function getPreviewModalInstance() {
      if (!proformaPreviewModalEl) return null;
      const bootstrapApi = window.bootstrap;
      if (!bootstrapApi || !bootstrapApi.Modal) return null;
      if (!proformaPreviewModalInstance) {
        proformaPreviewModalInstance = new bootstrapApi.Modal(proformaPreviewModalEl);
      }
      return proformaPreviewModalInstance;
    }

    function showPreviewModal() {
      const modal = getPreviewModalInstance();
      if (modal) {
        modal.show();
        return;
      }
      if (!proformaPreviewModalEl) return;
      proformaPreviewModalEl.style.display = "block";
      proformaPreviewModalEl.classList.add("show");
      proformaPreviewModalEl.removeAttribute("aria-hidden");
      proformaPreviewModalEl.setAttribute("aria-modal", "true");
      document.body.classList.add("modal-open");
      document.body.style.overflow = "hidden";
      if (!proformaFallbackBackdrop) {
        proformaFallbackBackdrop = document.createElement("div");
        proformaFallbackBackdrop.className = "modal-backdrop fade show proforma-fallback-backdrop";
      }
      if (!document.body.contains(proformaFallbackBackdrop)) {
        document.body.appendChild(proformaFallbackBackdrop);
      }
    }

    function hidePreviewModal() {
      const modal = getPreviewModalInstance();
      if (modal) {
        modal.hide();
        return;
      }
      if (!proformaPreviewModalEl) return;
      proformaPreviewModalEl.classList.remove("show");
      proformaPreviewModalEl.style.display = "none";
      proformaPreviewModalEl.setAttribute("aria-hidden", "true");
      proformaPreviewModalEl.removeAttribute("aria-modal");
      document.body.classList.remove("modal-open");
      document.body.style.overflow = "";
      if (proformaFallbackBackdrop && proformaFallbackBackdrop.parentNode) {
        proformaFallbackBackdrop.parentNode.removeChild(proformaFallbackBackdrop);
      }
    }

    function validateRuc(ruc) {
      return /^(10|20)\d{9}$/.test(String(ruc || "").trim());
    }

    function sanitizePhone(value) {
      return String(value || "").replace(/[^\d+]/g, "").slice(0, 15);
    }

    function getCustomerDeliveryData() {
      return {
        customerDepartment: sanitizeLabel(customerDepartmentInput && customerDepartmentInput.value ? customerDepartmentInput.value : ""),
        customerDistrict: sanitizeLabel(customerDistrictInput && customerDistrictInput.value ? customerDistrictInput.value : ""),
        customerAddress: sanitizeLabel(customerAddressInput && customerAddressInput.value ? customerAddressInput.value : ""),
        customerPhone: sanitizePhone(customerPhoneInput && customerPhoneInput.value ? customerPhoneInput.value : ""),
        customerEmail: normalizeEmail(customerEmailInput && customerEmailInput.value ? customerEmailInput.value : "")
      };
    }

    const fieldNotice = document.getElementById("fieldNotice");
    let invalidField = null;

    function clearFieldWarning() {
      if (invalidField) {
        invalidField.removeAttribute("aria-invalid");
        invalidField.removeAttribute("aria-describedby");
        invalidField.removeEventListener("input", clearFieldWarning);
        invalidField = null;
      }
      fieldNotice.hidden = true;
      fieldNotice.textContent = "";
    }

    function showFieldWarning(field, message) {
      hideAccessAlert();
      clearFieldWarning();
      const details = field.closest("details");
      if (details) details.open = true;
      invalidField = field;
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", "fieldNotice");
      field.addEventListener("input", clearFieldWarning, { once: true });
      const group = field.closest(".q-ruc, .q-place") || field;
      group.after(fieldNotice);
      fieldNotice.hidden = false;
      fieldNotice.textContent = message;
      field.focus({preventScroll: true});
      field.scrollIntoView({ block: "center" });
    }

    function validateCustomerDeliveryData(data) {
      if (!/^\+?\d{7,15}$/.test(data.customerPhone)) return { field: customerPhoneInput, message: "Ingresa un número de teléfono válido para coordinar." };
      if (data.customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customerEmail)) return { field: customerEmailInput, message: "Ingresa un correo válido o deja ese campo vacío." };
      return "";
    }

    function calculateTotals(items) {
      return items.reduce((acc, item) => {
        const qty = Number(item.qty || 0);
        const price = Number(item.price || 0);
        acc.items += qty;
        acc.total += qty * price;
        return acc;  }, { items : 0, total: 0 });
    }

    function calculateTaxBreakdown(totalAmount) {
      const gross = Number(Number(totalAmount || 0).toFixed(2));
      const taxable = Number((gross / 1.18).toFixed(2));
      const igv = Number((gross - taxable).toFixed(2));
      return { taxable, igv, gross };
    }

    function buildProformaSerial(historyLength) {
      const sequence = String(Number(historyLength || 0) + 1).padStart(6, "0");
      return `PF01-${sequence}`;
    }

    function createProformaRecord(session, items, ruc, customerName, deliveryData = {}) {
      const now = new Date();
      const history = getProformaHistory(session);
      const totals = calculateTotals(items);
      const safeName = sanitizeLabel(customerName) || String(session.name || "").trim() || usernameFromEmail(session.email);

      return {  id : `prf_${now.getTime()}_${Math.floor(Math.random() * 1000)}`,  serial : buildProformaSerial(history.length),  issuedAt : now.toISOString(),  customerName : safeName,  customerEmail : normalizeEmail(deliveryData.customerEmail || (session.email || "")),  customerRuc : String(ruc || "").trim(), customerDepartment : sanitizeLabel(deliveryData.customerDepartment), customerDistrict : sanitizeLabel(deliveryData.customerDistrict), customerAddress : sanitizeLabel(deliveryData.customerAddress), customerPhone : sanitizePhone(deliveryData.customerPhone), totalItems : totals.items,  totalAmount : totals.total,  items : items.map((item) => ({  name : sanitizeLabel(item.name),  code : sanitizeLabel(item.code),  qty : Math.max(1, Number(item.qty || 1)),  price : Number(item.price || 0),  originalPrice : Number(item.originalPrice || 0),  discountPct : Math.max(0, Number(item.discountPct || 0)),  isPromotion : Boolean(item.isPromotion) || Number(item.discountPct || 0) > 0 || Number(item.originalPrice || 0) > Number(item.price || 0)
        }))
      };
    }

    function buildProformaDocumentMarkup(record, idSuffix = "view") {
      const breakdown = calculateTaxBreakdown(record.totalAmount);
      const safeId = String(idSuffix || "view").replace(/[^A-Za-z0-9_-]/g, "") || "view";
      const rows = record.items.map((item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>
            <strong>${escapeHtml(item.name)}</strong>
            ${item.isPromotion ? `<br><small class="doc-row-promo">Promocion -${Math.max(0, Number(item.discountPct || 0))}%</small>` : ""}
            ${item.isPromotion && Number(item.originalPrice || 0) > Number(item.price || 0) ? `<br><small class="doc-row-old-price">Antes : ${formatMoney(item.originalPrice)}</small>` : ""}
          </td>
          <td class="text-end">${item.qty}</td>
          <td class="text-end">${formatMoney(item.price)}</td>
          <td class="text-end">${formatMoney(item.qty * item.price)}</td>
        </tr>
      `).join("");

      return `
        <article class="doc-wrap" id="proformaDocView-${safeId}">
          <header class="doc-header">
            <div class="doc-brand">
              <img src="${escapeHtml(LOGO_PATH)}" alt="Logo proforma" class="doc-logo">
              <div class="doc-company">
                <h3 class="doc-company-name">${escapeHtml(COMPANY_INFO.name)}</h3>  <p>RUC : ${escapeHtml(COMPANY_INFO.ruc)}</p>
                <p>${escapeHtml(COMPANY_INFO.address)}</p>  <p>Tel : ${escapeHtml(COMPANY_INFO.phone)}</p>  <p>Email : ${escapeHtml(COMPANY_INFO.email)}</p>
              </div>
            </div>
            <div class="doc-meta doc-voucher">
              <p class="doc-voucher-title">PROFORMA</p>
              <p class="doc-voucher-number">${escapeHtml(record.serial)}</p>
              <p><span>Fecha:</span><strong>${escapeHtml(formatDateLabel(record.issuedAt))}</strong></p>
              <p><span>Hora:</span><strong>${escapeHtml(formatTimeLabel(record.issuedAt))}</strong></p>
              <p><span>Moneda:</span><strong>PEN</strong></p>
            </div>
          </header>

          <section class="doc-customer doc-customer-grid">
            <p><span>Cliente:</span> <strong>${escapeHtml(record.customerName)}</strong></p>
            <p><span>RUC:</span> <strong>${escapeHtml(record.customerRuc)}</strong></p>
            <p><span>Correo:</span> <strong>${escapeHtml(record.customerEmail)}</strong></p>
            <p><span>Telefono:</span> <strong>${escapeHtml(record.customerPhone || "-")}</strong></p>
            <p><span>Departamento:</span> <strong>${escapeHtml(record.customerDepartment || "-")}</strong></p>
            <p><span>Distrito:</span> <strong>${escapeHtml(record.customerDistrict || "-")}</strong></p>
            <p><span>Direccion:</span> <strong>${escapeHtml(record.customerAddress || "-")}</strong></p>
            <p><span>Condicion:</span> <strong>Contado</strong></p>
          </section>

          <div class="table-responsive">
            <table class="table table-sm doc-table align-middle mb-3">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Descripcion</th>
                  <th class="text-end">Cant.</th>
                  <th class="text-end">V. Unit.</th>
                  <th class="text-end">Importe</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>

          <section class="doc-total">
            <p><span>Op. gravada:</span><strong>${formatMoney(breakdown.taxable)}</strong></p>
            <p><span>IGV (18%):</span><strong>${formatMoney(breakdown.igv)}</strong></p>
            <p class="doc-total-final"><span>Importe total:</span><strong>${formatMoney(breakdown.gross)}</strong></p>
          </section>
          <p class="doc-note">Esta proforma es referencial y no constituye comprobante de pago.</p>
        </article>
      `;
    }

    function renderProformaDocument(record) {
      if (!record) {
        hidePreviewModal();
        proformaPreview.classList.add("d-none");
        proformaPreview.innerHTML = "";
        downloadCurrentBtn.disabled = true;
        if (modalDownloadBtn) modalDownloadBtn.disabled = true;
        currentPreviewRecord = null;
        return;
      }

      proformaPreview.innerHTML = buildProformaDocumentMarkup(record);
      proformaPreview.classList.remove("d-none");
      downloadCurrentBtn.disabled = false;
      if (modalDownloadBtn) modalDownloadBtn.disabled = false;
      currentPreviewRecord = record;
      showPreviewModal();
    }

    function paintHistory(history) {
      const safeHistory = Array.isArray(history) ? history : [];
      historyCountBadge.textContent = String(safeHistory.length);
      proformaHistoryEmpty.classList.toggle("d-none", safeHistory.length > 0);

      if (!safeHistory.length) {
        proformaHistoryList.innerHTML = "";
        return;
      }

      proformaHistoryList.innerHTML = safeHistory.map((record) => `
        <article class="q-record">
          <div class="q-record-main">
            <h3>${escapeHtml(record.serial)}</h3>
            <p>${escapeHtml(formatDateTimeLabel(record.issuedAt))}${record.customerRuc ? " · RUC " + escapeHtml(record.customerRuc) : ""}</p>
            <strong>${formatMoney(record.totalAmount)}</strong>
          </div>
          <div class="q-record-actions">
            <button type="button" data-history-action="view" data-history-id="${escapeHtml(record.id)}">Ver</button>
            <button type="button" data-history-action="download" data-history-id="${escapeHtml(record.id)}">Descargar</button>
            <button type="button" data-history-action="delete" data-history-id="${escapeHtml(record.id)}">Eliminar</button>
          </div>
        </article>
      `).join("");
    }


    function getPrintableHtml(record) {
      const breakdown = calculateTaxBreakdown(record.totalAmount);
      const logoAbsolute = new URL(LOGO_PATH, window.location.href).href;
      const issuedDate = formatDateLabel(record.issuedAt);
      const issuedTime = formatTimeLabel(record.issuedAt);
      const rows = record.items.map((item, index) => `
        <tr>
          <td class="center">${index + 1}</td>
          <td>
            ${escapeHtml(item.name)}
            ${item.isPromotion ? `<br><span class="promo-line">PROMOCION -${Math.max(0, Number(item.discountPct || 0))}%</span>` : ""}
            ${item.isPromotion && Number(item.originalPrice || 0) > Number(item.price || 0) ? `<br><span class="old-price-line">Antes : ${formatMoney(item.originalPrice)}</span>` : ""}
          </td>
          <td class="num">${item.qty}</td>
          <td class="num">${formatMoney(item.price)}</td>
          <td class="num">${formatMoney(item.qty * item.price)}</td>
        </tr>
      `).join("");

      return `
<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(record.serial)} - Proforma</title>
  <style>
    :root {  --ink : #111;  --muted : #5a5a5a;  --line : #d7d7d7;  --bg-soft : #f5f5f5;
    }  * { box-sizing : border-box; }
    body {  margin : 0;  background : #fff;  color : var(--ink);  font-family : Arial, sans-serif;  font-size : 12px;
    }
    .sheet {  width : 210mm;  min-height : 297mm;  margin : 0 auto;  padding : 12mm;
    }
    .head {  display : flex;  justify-content : space-between;  align-items : flex-start;  gap : 12px;  border-bottom : 2px solid var(--ink);  padding-bottom : 10px;  margin-bottom : 12px;
    }
    .brand {  display : flex;  gap : 10px;  align-items : flex-start;
    }
    .brand img {  width : 120px;  height : auto;  border : 1px solid var(--line);  border-radius : 6px;  padding : 4px;
    }
    .company h1 {  margin : 0 0 4px;  font-size : 20px;  line-height : 1.1;  letter-spacing : .2px;
    }
    .company p {  margin : 2px 0;  color : var(--muted);  font-size : 11.5px;
    }
    .voucher {  min-width : 250px;  border : 2px solid var(--ink);  border-radius : 8px;  padding : 8px 10px;
    }
    .voucher .title {  margin : 0 0 3px;  text-align : center;  font-size : 14px;  font-weight : 800;  letter-spacing : .4px;
    }
    .voucher .number {  margin : 0 0 8px;  text-align : center;  font-size : 14px;  font-weight : 700;
    }
    .voucher-row {  display : flex;  justify-content : space-between;  gap : 10px;  margin : 2px 0;  font-size : 11px;
    }  .voucher-row span { color : var(--muted); }
    .client {  border : 1px solid var(--line);  border-radius : 8px;  padding : 8px 10px;  margin-bottom : 10px;  display : grid;  grid-template-columns : 1fr 1fr;  gap : 6px 18px;  background : #fff;
    }
    .client p {  margin : 0;  font-size : 11.5px;
    }
    .client .label {  color : var(--muted);  font-weight : 700;
    }
    table {  width : 100%;  border-collapse : collapse;  margin-top : 0;  table-layout : fixed;
    }
    .items thead th {  border : 1px solid var(--line);  background : var(--bg-soft);  padding : 7px 6px;  font-size : 11px;  text-transform : uppercase;  letter-spacing : .3px;
    }
    .items td {  border : 1px solid var(--line);  padding : 7px 6px;  font-size : 11.5px;  vertical-align : top;
    }
    .promo-line {  display : inline-block;  margin-top : 2px;  color : #0f7a2d;  font-size : 10px;  font-weight : 700;  letter-spacing : .2px;  text-transform : uppercase;
    }
    .old-price-line {  display : inline-block;  margin-top : 1px;  color : #6a6a6a;  font-size : 10px;  text-decoration : line-through;
    }
    .items th:nth-child(1), .items td:nth-child(1) { width: 7%; }
    .items th:nth-child(2), .items td:nth-child(2) { width: 53%; }
    .items th:nth-child(3), .items td:nth-child(3) { width: 10%; }
    .items th:nth-child(4), .items td:nth-child(4),
    .items th:nth-child(5), .items td:nth-child(5) { width: 15%; }
    .center { text-align : center; }  .num { text-align : right; font-variant-numeric: tabular-nums; }
    .summary-wrap {  margin-top : 10px;  display : flex;  justify-content : flex-end;
    }
    .summary {  width : 340px;  border : 1px solid var(--line);  border-radius : 8px;  overflow : hidden;
    }  .summary table { width : 100%; }
    .summary td {  border-bottom : 1px solid var(--line);  padding : 7px 10px;  font-size : 12px;
    }
    .summary tr:last-child td { border-bottom: 0; }  .summary .label { color : var(--muted); }  .summary .value { text-align : right; font-variant-numeric: tabular-nums; }
    .summary .grand td {  background : var(--bg-soft);  font-size : 14px;  font-weight : 800;
    }
    .note {  margin-top : 10px;  font-size : 10.5px;  color : var(--muted);
    }  @page { size : A4; margin: 10mm; }
    @media print {  body { margin : 0; }
      .sheet {  width : auto;  min-height : auto;  margin : 0;  padding : 0;
      }  .items thead { display : table-header-group; }  .items tr { page-break-inside : avoid; }
    }
  </style>
</head>
<body>
  <main class="sheet">
    <header class="head">
      <div class="brand">
        <img src="${escapeHtml(logoAbsolute)}" alt="Eureka Clean">
        <div class="company">
          <h1>${escapeHtml(COMPANY_INFO.name)}</h1>  <p>RUC : ${escapeHtml(COMPANY_INFO.ruc)}</p>
          <p>${escapeHtml(COMPANY_INFO.address)}</p>  <p>Tel : ${escapeHtml(COMPANY_INFO.phone)}</p>  <p>Email : ${escapeHtml(COMPANY_INFO.email)}</p>
        </div>
      </div>
      <div class="voucher">
        <p class="title">PROFORMA</p>
        <p class="number">${escapeHtml(record.serial)}</p>
        <p class="voucher-row"><span>Fecha:</span><strong>${escapeHtml(issuedDate)}</strong></p>
        <p class="voucher-row"><span>Hora:</span><strong>${escapeHtml(issuedTime)}</strong></p>
        <p class="voucher-row"><span>Moneda:</span><strong>PEN</strong></p>
      </div>
    </header>

    <section class="client">
      <p><span class="label">Cliente:</span> ${escapeHtml(record.customerName)}</p>
      <p><span class="label">RUC:</span> ${escapeHtml(record.customerRuc)}</p>
      <p><span class="label">Correo:</span> ${escapeHtml(record.customerEmail)}</p>
      <p><span class="label">Telefono:</span> ${escapeHtml(record.customerPhone || "-")}</p>
      <p><span class="label">Departamento:</span> ${escapeHtml(record.customerDepartment || "-")}</p>
      <p><span class="label">Distrito:</span> ${escapeHtml(record.customerDistrict || "-")}</p>
      <p><span class="label">Direccion:</span> ${escapeHtml(record.customerAddress || "-")}</p>
      <p><span class="label">Condicion:</span> Contado</p>
    </section>

    <table class="items">
      <thead>
        <tr>
          <th class="center">N°</th>
          <th>Descripcion</th>
          <th class="num">Cant.</th>
          <th class="num">V. Unit.</th>
          <th class="num">Importe</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="summary-wrap">
      <div class="summary">
        <table>
          <tbody>
            <tr>
              <td class="label">Op. gravada</td>
              <td class="value">${formatMoney(breakdown.taxable)}</td>
            </tr>
            <tr>
              <td class="label">IGV (18%)</td>
              <td class="value">${formatMoney(breakdown.igv)}</td>
            </tr>
            <tr class="grand">
              <td>Importe total</td>
              <td class="value">${formatMoney(breakdown.gross)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <p class="note">Esta proforma es referencial y no constituye comprobante de pago.</p>

  </main>
</body>
</html>`;
    }

    function downloadRecord(record) {
      if (!record) {
        setAccessAlert("warning", "Primero genera o selecciona una proforma.");
        return false;
      }

      const printWindow = window.open("", "_blank", "width=980,height=760");
      if (!printWindow) {
        setAccessAlert("warning", "Tu navegador bloqueo la descarga del PDF. Permite ventanas emergentes e intenta nuevamente.");
        return false;
      }

      try {
        printWindow.document.open();
        printWindow.document.write(getPrintableHtml(record));
        printWindow.document.close();
        setTimeout(() => {
          try {
            printWindow.focus();
            printWindow.print();
          } catch (error) {
            setAccessAlert("warning", "No se pudo abrir el dialogo de descarga. Intenta nuevamente desde el boton Descargar PDF.");
          }
        }, 180);
        hideAccessAlert();
        return true;
      } catch (error) {
        try {
          printWindow.close();
        } catch (closeError) {
          // no-op
        }
        setAccessAlert("danger", "No se pudo generar el PDF. Revisa la proforma e intenta nuevamente.");
        return false;
      }
    }

    function resetPreview() {
      hidePreviewModal();
      proformaPreview.classList.add("d-none");
      proformaPreview.innerHTML = "";
      currentPreviewRecord = null;
      downloadCurrentBtn.disabled = true;
      if (modalDownloadBtn) modalDownloadBtn.disabled = true;
    }

    function renderProformaItems() {
      const session = getSession();
      if (!isCustomerSession(session)) return;

      const items = getProformaItems(session);
      const totals = calculateTotals(items);

      const saved = items.reduce((sum, item) =>
        sum + Math.max(0, item.originalPrice - item.price) * item.qty, 0);
      document.getElementById("productCount").textContent = String(items.length);
      document.getElementById("quoteSaving").textContent = formatMoney(saved);
      document.getElementById("fullAmount").textContent = formatMoney(totals.total + saved);
      for (const id of ["savingLine", "beforeDiscount"]) {
        document.getElementById(id).hidden = saved < 0.005;
      }
      for (const id of ["productColumns", "listActions", "addProducts"]) {
        document.getElementById(id).hidden = !items.length;
      }
      previewProformaBtn.disabled = !items.length;
      summaryItems.textContent = String(totals.items);
      summaryTotal.textContent = formatMoney(totals.total);
      document.getElementById("jumpToQuote").hidden = !items.length;
      document.getElementById("quickAmount").textContent = summaryTotal.textContent;
      proformaEmptyEl.hidden = items.length > 0;

      proformaItemsEl.innerHTML = items.map((item, index) => {
        const name = escapeHtml(item.name);
        const discount = item.originalPrice > item.price
          ? Math.round(100 * (item.originalPrice - item.price) / item.originalPrice) : 0;
        return `
          <article class="proforma-item">
            <a class="q-product" href="${window.EUREKA_BRANDS.productUrl(item)}">
              <div class="q-image">
                <svg class="ico" aria-hidden="true"><use href="#i-box"/></svg>
                ${item.image ? `<img src="${escapeHtml(item.image)}" alt="" loading="lazy" decoding="async" onerror="this.hidden=true">` : ""}
              </div>
              <div class="q-description">
                <h3>${name}</h3>
                <div class="q-meta">
                  <span>${escapeHtml(window.EUREKA_BRANDS.productLabel(item) || "")}</span>
                  ${discount ? `<b>−${discount}%</b>` : ""}
                </div>
              </div>
            </a>
            <div class="q-price">
              <span>${formatMoney(item.price)} <small>c/u</small></span>
              ${discount ? `<del>${formatMoney(item.originalPrice)}</del>` : ""}
            </div>
            <div class="q-controls">
              <div class="q-step" role="group" aria-label="Cantidad de ${name}">
                <button type="button" data-action="dec" data-index="${index}" aria-label="Disminuir cantidad">
                  <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>
                </button>
                <span>${item.qty}</span>
                <button type="button" data-action="inc" data-index="${index}" aria-label="Aumentar cantidad">
                  <svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg>
                </button>
              </div>
              <strong class="q-line-total">${formatMoney(item.qty * item.price)}</strong>
            </div>
            <button type="button" class="q-remove" data-action="remove" data-index="${index}" aria-label="Quitar ${name}" title="Quitar producto">
              <svg class="ico" aria-hidden="true"><use href="#q-trash"/></svg>
            </button>
          </article>
        `;
      }).join("");
    }


    function suggestDistricts(){
      const list={Lima:"limaDistricts",Callao:"callaoDistricts"}[customerDepartmentInput.value];
      if(list)customerDistrictInput.setAttribute("list",list);
      else customerDistrictInput.removeAttribute("list");
    }
    customerDepartmentInput.addEventListener("change",()=>{
      customerDistrictInput.value="";
      suggestDistricts();
    });
    async function renderAccess() {
      await authStore.ready;
      const session = getSession();
      if(authStore.unavailable){
        setAccessAlert("warning","No se pudo cargar tu cuenta. Recarga la página para continuar.");
        releaseProformaPreload();
        return;
      }
      resetPreview();

      hideAccessAlert();
      customerPanel.classList.remove("d-none");
      document.getElementById("toHistory").hidden = false;
        document.getElementById("quoteNote").textContent =
          "Tu borrador se guarda en este navegador. En el siguiente paso podrás enviar el pedido a Eureka Clean.";

      const meta = {...session.profile,...getProformaMeta(session)};
      rucInput.value = String(meta.ruc || "");
      customerNameInput.value = String(meta.customerName || "");
      if (customerDepartmentInput) customerDepartmentInput.value = String(meta.customerDepartment || "");
      suggestDistricts();
      if (customerDistrictInput) customerDistrictInput.value = String(meta.customerDistrict || "");
      if (customerAddressInput) customerAddressInput.value = String(meta.customerAddress || "");
      if (customerPhoneInput) customerPhoneInput.value = String(meta.customerPhone || "");
      if (customerEmailInput) customerEmailInput.value = String(meta.customerEmail || (session.email || ""));
      if (customerNameInput && meta.customerName == null && session.role !== "guest") {
        customerNameInput.value = String(session.name || "");
      }
      renderProformaItems();
      paintHistory(getProformaHistory(session));
      releaseProformaPreload();
      if (session.storeCustomer) {
        document.getElementById("quoteNote").textContent = "El borrador queda en este navegador. Al generar la proforma, la guardaremos en Mi cuenta.";
        document.getElementById("allQuotes").hidden = false;
        proformaHistoryEmpty.textContent = "Cargando proformas…";
        try {
          const {entries,next} = await authStore.account("myHistory",{kind:"quotes",accountId:session.id});
          accountQuotes = entries;
          proformaHistoryEmpty.textContent = "Aquí verás tus proformas una vez que las generes.";
          if (next) document.getElementById("allQuotes").textContent="Ver proformas anteriores en Mi cuenta →";
          paintHistory(getProformaHistory(session));
        } catch {
          proformaHistoryEmpty.textContent = "No se pudo consultar el historial de tu cuenta.";
          setAccessAlert("warning","No pudimos actualizar tus proformas. Recarga la página.");
        }
        return;
      }
    }

    proformaItemsEl.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;

      const session = getSession();
      if (!isCustomerSession(session)) return;

      const index = Number(button.dataset.index);
      const action = button.dataset.action;
      const items = getProformaItems(session);
      if (Number.isNaN(index) || index < 0 || index >= items.length) return;

      if (action === "inc") {
        items[index].qty += 1;
      } else if (action === "dec") {
        items[index].qty -= 1;
        if (items[index].qty <= 0) items.splice(index, 1);
      } else if (action === "remove") {
        items.splice(index, 1);
      }

      saveProformaItems(session, items);
      renderProformaItems();
      const row = proformaItemsEl.children[Math.min(index, items.length - 1)];
      const focusTarget = row?.querySelector('[data-action="' + action + '"]') || proformaEmptyEl.querySelector("a");
      focusTarget?.focus({ preventScroll: true });
    });

    rucInput.addEventListener("input", () => {
      const cleanRuc = String(rucInput.value || "").replace(/\D/g, "").slice(0, 11);
      rucInput.value = cleanRuc;
      const session = getSession();
      if (!isCustomerSession(session)) return;
      const currentMeta = getProformaMeta(session);
      const savedRuc = String(currentMeta.ruc || "").trim();
      if (savedRuc && savedRuc !== cleanRuc) {
        customerNameInput.value = "";
      }
    });

    if (customerPhoneInput) {
      customerPhoneInput.addEventListener("input", () => {
        customerPhoneInput.value = sanitizePhone(customerPhoneInput.value);
      });
    }


    saveRucBtn.addEventListener("click", () => {
      const session = getSession();
      if (!isCustomerSession(session)) return;

      const ruc = String(rucInput.value || "").trim();
      if (ruc && !validateRuc(ruc)) {
        showFieldWarning(rucInput, "Ingresa un RUC de 11 dígitos que empiece por 10 o 20.");
        return;
      }

      const customerName = sanitizeLabel(customerNameInput.value || "");
      if (!customerName) {
        showFieldWarning(customerNameInput, "Escribe tu nombre o razón social.");
        return;
      }

      const deliveryData = getCustomerDeliveryData();
      const deliveryError = validateCustomerDeliveryData(deliveryData);
      if (deliveryError) {
        showFieldWarning(deliveryError.field, deliveryError.message);
        return;
      }

      const currentMeta = getProformaMeta(session);
      saveProformaMeta(session, { ...currentMeta, ...deliveryData, ruc, customerName });
      clearFieldWarning();
      hideAccessAlert();
      setAccessAlert("success", "Datos de contacto guardados.");
    });

    clearProformaBtn.addEventListener("click", () => {
      const session = getSession();
      if (!isCustomerSession(session)) return;

      saveProformaItems(session, []);
      resetPreview();
      renderProformaItems();
    });

    downloadCurrentBtn.addEventListener("click", () => {
      const session = getSession();
      if (!isCustomerSession(session)) return;
      downloadRecord(currentPreviewRecord);
    });

    if (modalDownloadBtn) {
      modalDownloadBtn.addEventListener("click", () => {
        const session = getSession();
        if (!isCustomerSession(session)) return;
        downloadRecord(currentPreviewRecord);
      });
    }

    if (proformaPreviewModalEl) {
      proformaPreviewModalEl.addEventListener("click", (event) => {
        if (event.target === proformaPreviewModalEl) {
          hidePreviewModal();
        }
      });

      const dismissButtons = proformaPreviewModalEl.querySelectorAll("[data-bs-dismiss='modal']");
      dismissButtons.forEach((button) => {
        button.addEventListener("click", hidePreviewModal);
      });
    }

    if (proformaWhatsappSendBtn) {
      proformaWhatsappSendBtn.addEventListener("click", sendCurrentProformaToWhatsapp);
    }

    if (proformaWhatsappDownloadBtn) {
      proformaWhatsappDownloadBtn.addEventListener("click", () => {
        if (!currentWhatsappRecord) {
          setAccessAlert("warning", "Primero genera una proforma para descargar el PDF.");
          return;
        }
        downloadRecord(currentWhatsappRecord);
      });
    }

    [proformaWhatsappCancelBtn, proformaWhatsappCloseBtn].forEach((button) => {
      if (button) button.addEventListener("click", () => hideWhatsappPrompt({ user: true }));
    });

    if (proformaWhatsappPrompt) {
      proformaWhatsappPrompt.addEventListener("click", (event) => {
        const target = event.target && event.target.nodeType === 1 ? event.target : null;
        const actionButton = target
          ? target.closest("#proformaWhatsappCancelBtn, #proformaWhatsappCloseBtn, #proformaWhatsappDownloadBtn, #proformaWhatsappSendBtn")
          : null;
        if (!actionButton) {
          event.preventDefault();
          event.stopPropagation();
        }
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (proformaWhatsappPrompt && !proformaWhatsappPrompt.classList.contains("d-none")) {
          hideWhatsappPrompt({ user: true });
          return;
        }
        hidePreviewModal();
      }
    });

    previewProformaBtn.addEventListener("click", async () => {
      const session = getSession();
      if (!isCustomerSession(session)) return;

      const items = getProformaItems(session);
      if (!items.length) {
        setAccessAlert("warning", "Agrega al menos un producto para generar la proforma.");
        return;
      }

      const ruc = String(rucInput.value || "").trim();
      if (ruc && !validateRuc(ruc)) {
        showFieldWarning(rucInput, "Ingresa un RUC de 11 dígitos que empiece por 10 o 20.");
        return;
      }

      const customerName = sanitizeLabel(customerNameInput.value || "");
      if (!customerName) {
        showFieldWarning(customerNameInput, "Escribe tu nombre o razón social.");
        return;
      }

      const deliveryData = getCustomerDeliveryData();
      const deliveryError = validateCustomerDeliveryData(deliveryData);
      if (deliveryError) {
        showFieldWarning(deliveryError.field, deliveryError.message);
        return;
      }

      const currentMeta = getProformaMeta(session);
      saveProformaMeta(session, { ...currentMeta, ...deliveryData, ruc, customerName });

      const originalLabel = previewProformaBtn.querySelector("span").textContent;
      previewProformaBtn.disabled = true;
      previewProformaBtn.querySelector("span").textContent = "Generando...";

      try {
        const draftRecord = createProformaRecord(session, items, ruc, customerName, deliveryData);
        const savedRecord = sanitizeProformaRecord(draftRecord);
        if (!savedRecord) {
          setAccessAlert("danger", "La proforma generada es invalida y no se pudo guardar.");
          return;
        }

        if (session.storeCustomer) {
          // Si se perdió la respuesta, reintentar con los mismos datos no crea una segunda copia.
          const signature = JSON.stringify({...savedRecord,id:null,issuedAt:null,serial:null});
          if (pendingQuote?.signature !== signature) pendingQuote = {signature,id:savedRecord.id};
          const {record} = await authStore.account("saveQuote",{...savedRecord,id:pendingQuote.id,accountId:session.id});
          openGeneratedProformaPage(session,record);
          return;
        }
        await authStore.account("validateQuote",{
          items:savedRecord.items.map(({code,name,qty,price})=>({code,name,qty,price})),totalAmount:savedRecord.totalAmount
        });
        saveProformaHistory(session, mergeHistoryRecords([savedRecord], getProformaHistory(session)));
        currentPreviewRecord = savedRecord;
        proformaPreview.classList.add("d-none");
        proformaPreview.innerHTML = "";
        downloadCurrentBtn.disabled = false;
        if (modalDownloadBtn) modalDownloadBtn.disabled = false;
        paintHistory(getProformaHistory(session));
        setAccessAlert("success", `Proforma ${savedRecord.serial} creada y guardada en tu historial.`);

        openGeneratedProformaPage(session, savedRecord);
      } catch (error) {
        setAccessAlert("danger", error.name==="Error" ? error.message : "No pudimos confirmar el guardado. Reintenta sin cambiar los datos.");
      } finally {
        previewProformaBtn.disabled = false;
        previewProformaBtn.querySelector("span").textContent = originalLabel;
      }
    });

    proformaHistoryList.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-history-action]");
      if (!button) return;

      const session = getSession();
      if (!isCustomerSession(session)) return;

      const historyId = String(button.dataset.historyId || "").trim();
      const action = String(button.dataset.historyAction || "").trim();
      if (!historyId || !action) return;

      const history = getProformaHistory(session);
      const record = history.find((item) => item.id === historyId);
      if (!record) return;

      if (action === "view") {
        openGeneratedProformaPage(session, record);
        return;
      }

      if (action === "download") {
        downloadRecord(record);
        return;
      }

      if (action === "delete") {
        const confirmed = window.confirm(`Vas a eliminar la proforma ${record.serial || ""}. Esta accion no se puede deshacer. Continuar?`);
        if (!confirmed) return;

        button.disabled = true;
        const originalLabel = button.textContent;
        button.textContent = "Eliminando...";
        const deleteResult = await deleteProformaRecord(session, record);

        if (!deleteResult.ok) {
          button.disabled = false;
          button.textContent = originalLabel;
          setAccessAlert("danger", deleteResult.error || "No se pudo eliminar la proforma.");
          return;
        }

        if (currentPreviewRecord && currentPreviewRecord.id === record.id) {
          resetPreview();
        }
        if (currentWhatsappRecord && currentWhatsappRecord.id === record.id) {
          hideWhatsappPrompt({ force: true });
        }

        paintHistory(getProformaHistory(session));
        if (deleteResult.warning) {
          setAccessAlert("warning", deleteResult.warning);
        } else if (deleteResult.staleRemote) {
          setAccessAlert("success", `Proforma ${record.serial} eliminada del historial local.`);
        } else {
          setAccessAlert("success", `Proforma ${record.serial} eliminada correctamente.`);
        }
      }
    });

    window.addEventListener("auth:logout", () => {
      window.location.href = "index.html";
    });

    renderAccess()
      .catch(() => {
        if (customerPanel) customerPanel.classList.add("d-none");
        setAccessAlert("danger", "No se pudo cargar el creador de proforma. Recarga la pagina e intenta nuevamente.");
      })
      .finally(releaseProformaPreload);



