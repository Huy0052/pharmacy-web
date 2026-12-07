/**
 * PureCare Clinical Pharmacy — Shared UI & State Utilities
 */
(function (global) {
  "use strict";

  const STORAGE_KEYS = {
    CART: "purecare_cart_v1",
    USERS: "purecare_users_v1",
    CURRENT_USER: "purecare_session_v1",
    ORDERS: "purecare_orders_v1",
    PRESCRIPTIONS: "purecare_rx_v1",
    INQUIRIES: "purecare_inquiries_v1"
  };

  function formatVND(amount) {
    const num = Math.round(Number(amount) || 0);
    return num.toLocaleString("en-US") + " VND";
  }

  function formatUSD(amount) {
    const usd = (Number(amount) || 0) / 25400;
    return "$" + usd.toFixed(2);
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function getSessionUser() {
    return readJSON(STORAGE_KEYS.CURRENT_USER, null);
  }

  function showToast(message) {
    let stack = document.getElementById("toastStack");
    if (!stack) {
      stack = document.createElement("div");
      stack.id = "toastStack";
      stack.className = "toast-stack";
      stack.setAttribute("aria-live", "polite");
      document.body.appendChild(stack);
    }
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.2s";
      setTimeout(() => toast.remove(), 220);
    }, 2800);
  }

  function updateHeaderSessionUI() {
    const user = getSessionUser();
    const authSlot = document.getElementById("navAuthSlot");
    if (!authSlot) return;

    if (user) {
      const firstName = (user.fullName || user.email || "Patient").split(" ")[0];
      authSlot.innerHTML = `
        <a href="profile.html" class="btn btn-glass btn-sm" title="View Patient Profile">
          ${escapeHTML(firstName)}
        </a>
      `;
    } else {
      authSlot.innerHTML = `
        <a href="login.html" class="btn btn-primary btn-sm">Sign In</a>
      `;
    }
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initMobileNav() {
    const toggle = document.getElementById("mobileMenuToggle");
    const links = document.getElementById("primaryNavLinks");
    if (!toggle || !links) return;
    toggle.addEventListener("click", () => {
      const expanded = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(expanded));
    });
  }

  function initModals() {
    document.addEventListener("click", (e) => {
      if (e.target.matches("[data-close-modal]") || e.target.classList.contains("modal-backdrop")) {
        document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
      }
    });
  }

  function openRxModal(productName) {
    const modal = document.getElementById("rxModal");
    if (!modal) {
      window.location.href = "contact.html#prescription-upload";
      return;
    }
    const noteInput = document.getElementById("rxMedicationNote");
    if (noteInput && productName) {
      noteInput.value = "Requesting prescription verification for: " + productName;
    }
    modal.classList.add("open");
  }

  function openProductModal(code) {
    const catalog = global.PHARMACY_CATALOG ? global.PHARMACY_CATALOG.products : [];
    const product = catalog.find((p) => p.code === code);
    const modal = document.getElementById("productModal");
    if (!product || !modal) return;

    document.getElementById("modalProductImg").src = product.image;
    document.getElementById("modalProductImg").alt = product.name;
    document.getElementById("modalProductCategory").textContent = product.categoryLabel;
    document.getElementById("modalProductCode").textContent = "SKU: " + product.code + " · " + product.manufacturer + " (" + product.country + ")";
    document.getElementById("modalProductName").textContent = product.name;
    document.getElementById("modalProductSummary").textContent = product.summary;
    document.getElementById("modalProductActive").textContent = product.activeSubstance;
    document.getElementById("modalProductDosage").textContent = product.dosageForm + " · " + product.unit;
    document.getElementById("modalProductStock").textContent = product.stock + " units available";
    document.getElementById("modalProductPrice").textContent = formatVND(product.price) + " (~" + formatUSD(product.price) + ")";

    const rxNotice = document.getElementById("modalRxNotice");
    const actionBtn = document.getElementById("modalActionBtn");
    if (product.isPrescription) {
      rxNotice.style.display = "block";
      actionBtn.textContent = "Reserve & Verify Prescription";
      actionBtn.className = "btn btn-rx";
    } else {
      rxNotice.style.display = "none";
      actionBtn.textContent = "Add to My Cart";
      actionBtn.className = "btn btn-primary";
    }

    actionBtn.onclick = function () {
      if (global.PureCareCart) {
        global.PureCareCart.addItem(product.code, 1);
      }
      modal.classList.remove("open");
      if (product.isPrescription) {
        showToast("Added " + product.name + " to cart (Rx verification required at checkout).");
      }
    };

    modal.classList.add("open");
  }

  function initRxForm() {
    const form = document.getElementById("rxModalForm");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = document.getElementById("rxPatientName").value.trim();
      const phone = document.getElementById("rxPatientPhone").value.trim();
      const ref = document.getElementById("rxCodeInput").value.trim();
      const note = document.getElementById("rxMedicationNote").value.trim();

      if (name.length < 2 || !/^[0-9+\-\s]{8,15}$/.test(phone)) {
        showToast("Please enter a valid patient name and phone number.");
        return;
      }

      const list = readJSON(STORAGE_KEYS.PRESCRIPTIONS, []);
      list.unshift({
        id: "RX-" + Date.now().toString().slice(-6),
        patientName: name,
        phone: phone,
        reference: ref || "Clinic Paper Rx Photo",
        note: note || "Pharmacist review requested",
        status: "Pending Pharmacist Verification",
        submittedAt: new Date().toLocaleString("en-US")
      });
      writeJSON(STORAGE_KEYS.PRESCRIPTIONS, list);
      form.reset();
      document.getElementById("rxModal").classList.remove("open");
      showToast("Prescription submitted. A licensed pharmacist will review within 15 minutes.");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initMobileNav();
    initModals();
    updateHeaderSessionUI();
    initRxForm();
  });

  global.PureCareApp = {
    STORAGE_KEYS,
    formatVND,
    formatUSD,
    readJSON,
    writeJSON,
    getSessionUser,
    showToast,
    escapeHTML,
    updateHeaderSessionUI,
    openProductModal,
    openRxModal
  };
})(window);
