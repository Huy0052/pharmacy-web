/**
 * PureCare Clinical Pharmacy — Shopping Cart Engine (cart.js)
 * Handles persistent localStorage cart state, promo codes, VAT, shipping,
 * Rx compliance checks, and order submission across all pharmacy pages.
 */
(function (global) {
  "use strict";

  const CART_KEY = "purecare_cart_v1";
  const ORDERS_KEY = "purecare_orders_v1";
  const FREE_SHIPPING_THRESHOLD = 500000;
  const STANDARD_DELIVERY_FEE = 30000;

  const PROMO_CODES = {
    HEALIX10: { rate: 0.1, label: "10% Leaf Health Wellness Discount" },
    PURECARE10: { rate: 0.1, label: "10% Wellness Discount" },
    FIRSTORDER: { rate: 0.05, label: "5% New Patient Welcome" }
  };

  let activePromoCode = "";

  function getCatalog() {
    return global.PHARMACY_CATALOG ? global.PHARMACY_CATALOG.products : [];
  }

  function findProduct(code) {
    return getCatalog().find((item) => item.code === code) || null;
  }

  function getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    syncCartBadges();
  }

  function getTotalCount() {
    return getCart().reduce((sum, entry) => sum + (Number(entry.qty) || 0), 0);
  }

  function syncCartBadges() {
    const count = getTotalCount();
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.textContent = String(count);
    });
  }

  function addItem(code, quantity) {
    const product = findProduct(code);
    if (!product) return false;
    const qtyToAdd = Math.max(1, Number(quantity) || 1);
    const cart = getCart();
    const existing = cart.find((entry) => entry.code === code);

    if (existing) {
      existing.qty = Math.min(product.stock, existing.qty + qtyToAdd);
    } else {
      cart.push({ code: product.code, qty: Math.min(product.stock, qtyToAdd) });
    }

    saveCart(cart);
    if (global.PureCareApp) {
      global.PureCareApp.showToast("Added " + product.name + " to My Cart.");
    }
    if (document.getElementById("cartItemsContainer")) {
      renderCartPage();
    }
    return true;
  }

  function updateQty(code, nextQty) {
    const product = findProduct(code);
    let cart = getCart();
    if (nextQty <= 0) {
      cart = cart.filter((entry) => entry.code !== code);
    } else {
      cart = cart.map((entry) => {
        if (entry.code !== code) return entry;
        const maxStock = product ? product.stock : 99;
        return { code: entry.code, qty: Math.min(maxStock, nextQty) };
      });
    }
    saveCart(cart);
    renderCartPage();
  }

  function removeItem(code) {
    const cart = getCart().filter((entry) => entry.code !== code);
    saveCart(cart);
    renderCartPage();
    if (global.PureCareApp) {
      global.PureCareApp.showToast("Item removed from cart.");
    }
  }

  function clearCart() {
    saveCart([]);
    activePromoCode = "";
    const promoInput = document.getElementById("promoCodeInput");
    if (promoInput) promoInput.value = "";
    renderCartPage();
  }

  function calculateTotals() {
    const cart = getCart();
    let subtotal = 0;
    let estimatedVat = 0;
    let hasPrescription = false;

    const detailedItems = cart
      .map((entry) => {
        const product = findProduct(entry.code);
        if (!product) return null;
        const lineTotal = product.price * entry.qty;
        subtotal += lineTotal;
        estimatedVat += Math.round(lineTotal * ((product.vat || 5) / 100));
        if (product.isPrescription) hasPrescription = true;
        return {
          product,
          qty: entry.qty,
          lineTotal
        };
      })
      .filter(Boolean);

    const promoObj = PROMO_CODES[activePromoCode] || null;
    const discount = promoObj ? Math.round(subtotal * promoObj.rate) : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const shipping =
      detailedItems.length === 0
        ? 0
        : afterDiscount >= FREE_SHIPPING_THRESHOLD
        ? 0
        : STANDARD_DELIVERY_FEE;
    const grandTotal = afterDiscount + shipping;

    return {
      items: detailedItems,
      subtotal,
      estimatedVat,
      discount,
      promoLabel: promoObj ? promoObj.label : "",
      shipping,
      grandTotal,
      hasPrescription
    };
  }

  function renderCartPage() {
    const container = document.getElementById("cartItemsContainer");
    if (!container) return;

    const app = global.PureCareApp;
    const totals = calculateTotals();

    const rxBanner = document.getElementById("cartRxAlert");
    if (rxBanner) {
      rxBanner.style.display = totals.hasPrescription ? "block" : "none";
    }

    if (totals.items.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding: 44px 16px;">
          <h3 style="margin:0 0 8px;">Your dispensary cart is empty</h3>
          <p style="color:var(--ink-muted); margin:0 0 20px;">
            Browse verified vitamins, dermatological skincare, or over-the-counter essentials to get started.
          </p>
          <a href="index.html#catalog" class="btn btn-primary">Explore Pharmacy Catalog</a>
        </div>
      `;
    } else {
      container.innerHTML = totals.items
        .map(({ product, qty, lineTotal }) => {
          const badge = product.isPrescription
            ? `<span class="badge badge-rx">Rx Verification Required</span>`
            : `<span class="badge badge-otc">OTC Verified</span>`;
          return `
            <div class="cart-item-row">
              <div class="cart-item-img">
                <img src="${app.escapeHTML(product.image)}" alt="${app.escapeHTML(product.name)}">
              </div>
              <div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:4px;">
                  ${badge}
                  <small style="color:var(--ink-muted);">SKU: ${app.escapeHTML(product.code)}</small>
                </div>
                <strong style="display:block; font-size:0.98rem;">${app.escapeHTML(product.name)}</strong>
                <small style="color:var(--ink-muted);">${app.escapeHTML(product.unit)} · ${app.formatVND(product.price)} each</small>
              </div>
              <div class="qty-stepper" aria-label="Quantity selector">
                <button type="button" data-qty-dec="${app.escapeHTML(product.code)}" aria-label="Decrease quantity">-</button>
                <span>${qty}</span>
                <button type="button" data-qty-inc="${app.escapeHTML(product.code)}" aria-label="Increase quantity">+</button>
              </div>
              <div style="text-align:right;">
                <strong style="display:block;">${app.formatVND(lineTotal)}</strong>
                <button type="button" data-remove-item="${app.escapeHTML(product.code)}"
                  style="background:none; border:none; color:#dc2626; font-size:0.8rem; cursor:pointer; padding:4px 0;">
                  Remove
                </button>
              </div>
            </div>
          `;
        })
        .join("");
    }

    const elSubtotal = document.getElementById("summarySubtotal");
    const elVat = document.getElementById("summaryVat");
    const elDiscount = document.getElementById("summaryDiscount");
    const elShipping = document.getElementById("summaryShipping");
    const elTotal = document.getElementById("summaryTotal");
    const elUsd = document.getElementById("summaryUsd");

    if (elSubtotal) elSubtotal.textContent = app.formatVND(totals.subtotal);
    if (elVat) elVat.textContent = app.formatVND(totals.estimatedVat) + " (incl.)";
    if (elDiscount) elDiscount.textContent = totals.discount > 0 ? "-" + app.formatVND(totals.discount) : "0 VND";
    if (elShipping) {
      elShipping.textContent =
        totals.items.length === 0
          ? "0 VND"
          : totals.shipping === 0
          ? "Free Express Delivery"
          : app.formatVND(totals.shipping);
    }
    if (elTotal) elTotal.textContent = app.formatVND(totals.grandTotal);
    if (elUsd) elUsd.textContent = "Approx. " + app.formatUSD(totals.grandTotal);
  }

  function bindCartPageEvents() {
    const container = document.getElementById("cartItemsContainer");
    if (!container) return;

    container.addEventListener("click", function (e) {
      const decBtn = e.target.closest("[data-qty-dec]");
      const incBtn = e.target.closest("[data-qty-inc]");
      const remBtn = e.target.closest("[data-remove-item]");
      const cart = getCart();

      if (decBtn) {
        const code = decBtn.getAttribute("data-qty-dec");
        const entry = cart.find((i) => i.code === code);
        if (entry) updateQty(code, entry.qty - 1);
      } else if (incBtn) {
        const code = incBtn.getAttribute("data-qty-inc");
        const entry = cart.find((i) => i.code === code);
        if (entry) updateQty(code, entry.qty + 1);
      } else if (remBtn) {
        removeItem(remBtn.getAttribute("data-remove-item"));
      }
    });

    const clearBtn = document.getElementById("clearCartBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", clearCart);
    }

    const promoBtn = document.getElementById("applyPromoBtn");
    const promoInput = document.getElementById("promoCodeInput");
    if (promoBtn && promoInput) {
      promoBtn.addEventListener("click", function () {
        const code = promoInput.value.trim().toUpperCase();
        if (PROMO_CODES[code]) {
          activePromoCode = code;
          renderCartPage();
          global.PureCareApp.showToast("Applied promo: " + PROMO_CODES[code].label);
        } else {
          global.PureCareApp.showToast("Invalid code. Try HEALIX10 or FIRSTORDER.");
        }
      });
    }

    const checkoutForm = document.getElementById("checkoutForm");
    if (checkoutForm) {
      const user = global.PureCareApp.getSessionUser();
      if (user) {
        const nameEl = document.getElementById("checkoutName");
        const phoneEl = document.getElementById("checkoutPhone");
        const addrEl = document.getElementById("checkoutAddress");
        if (nameEl && !nameEl.value) nameEl.value = user.fullName || "";
        if (phoneEl && !phoneEl.value) phoneEl.value = user.phone || "";
        if (addrEl && !addrEl.value) addrEl.value = user.address || "";
      }

      checkoutForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const totals = calculateTotals();
        const alertBox = document.getElementById("checkoutAlert");

        if (totals.items.length === 0) {
          alertBox.textContent = "Please add at least one product to your cart before placing an order.";
          alertBox.className = "form-alert error show";
          return;
        }

        const fullName = document.getElementById("checkoutName").value.trim();
        const phone = document.getElementById("checkoutPhone").value.trim();
        const address = document.getElementById("checkoutAddress").value.trim();
        const rxRef = document.getElementById("checkoutRxCode").value.trim();

        if (fullName.length < 2) {
          alertBox.textContent = "Please provide the recipient's full name.";
          alertBox.className = "form-alert error show";
          return;
        }
        if (!/^[0-9+\-\s]{8,15}$/.test(phone)) {
          alertBox.textContent = "Please enter a valid contact phone number (8-15 digits).";
          alertBox.className = "form-alert error show";
          return;
        }
        if (address.length < 8) {
          alertBox.textContent = "Please enter a complete delivery street address.";
          alertBox.className = "form-alert error show";
          return;
        }
        if (totals.hasPrescription && rxRef.length < 3) {
          alertBox.textContent = "Your cart includes Rx-only medication. Please enter your prescription reference ID or clinic doctor name.";
          alertBox.className = "form-alert error show";
          return;
        }

        const orders = global.PureCareApp.readJSON(ORDERS_KEY, []);
        const newOrder = {
          orderId: "PC-" + Date.now().toString().slice(-6),
          date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
          customerName: fullName,
          phone,
          address,
          rxRef: rxRef || null,
          itemCount: totals.items.reduce((s, x) => s + x.qty, 0),
          total: totals.grandTotal,
          status: totals.hasPrescription ? "Awaiting Pharmacist Rx Check" : "Confirmed · Preparing Dispatch",
          items: totals.items.map((x) => ({
            code: x.product.code,
            name: x.product.name,
            qty: x.qty,
            lineTotal: x.lineTotal
          }))
        };
        orders.unshift(newOrder);
        global.PureCareApp.writeJSON(ORDERS_KEY, orders);

        clearCart();
        checkoutForm.reset();
        alertBox.innerHTML = `<strong>Order ${newOrder.orderId} confirmed!</strong> Track delivery and pharmacist verification status inside your <a href="profile.html" style="text-decoration:underline;">Patient Profile</a>.`;
        alertBox.className = "form-alert success show";
        global.PureCareApp.showToast("Order " + newOrder.orderId + " placed successfully!");
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    syncCartBadges();
    renderCartPage();
    bindCartPageEvents();
  });

  global.PureCareCart = {
    getCart,
    addItem,
    updateQty,
    removeItem,
    clearCart,
    calculateTotals,
    getTotalCount,
    syncCartBadges,
    renderCartPage
  };
})(window);
