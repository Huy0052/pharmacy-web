/**
 * PureCare Clinical Pharmacy — Interactive Catalog Controller (index.html)
 */
(function (global) {
  "use strict";

  const state = {
    category: "all",
    search: "",
    rxMode: "all",
    sort: "featured",
    showAll: false
  };

  const INITIAL_VISIBLE = 12;

  function renderCategoryChips() {
    const wrap = document.getElementById("categoryFilterRow");  
    if (!wrap || !global.PHARMACY_CATALOG) return;

    wrap.innerHTML = global.PHARMACY_CATALOG.categories
      .map(
        (cat) => `
      <button type="button"
        class="filter-chip ${state.category === cat.id ? "active" : ""}"
        data-category-id="${cat.id}">
        ${global.PureCareApp.escapeHTML(cat.name)}
      </button>
    `
      )
      .join("");
  }

  function getFilteredProducts() {
    const products = global.PHARMACY_CATALOG ? global.PHARMACY_CATALOG.products.slice() : [];
    const query = state.search.trim().toLowerCase();

    const filtered = products.filter((item) => {
      if (state.category !== "all" && item.category !== state.category) return false;
      if (state.rxMode === "otc" && item.isPrescription) return false;
      if (state.rxMode === "rx" && !item.isPrescription) return false;
      if (query) {
        const hay = [item.name, item.code, item.activeSubstance, item.manufacturer, item.categoryLabel]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (state.sort === "price-asc") {
      filtered.sort((a, b) => a.price - b.price);
    } else if (state.sort === "price-desc") {
      filtered.sort((a, b) => b.price - a.price);
    } else if (state.sort === "name-asc") {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    }

    return filtered;
  }

  function renderProducts() {
    const grid = document.getElementById("productsGrid");
    const countLabel = document.getElementById("catalogCountLabel");
    const toggleWrap = document.getElementById("catalogShowAllWrap");
    const toggleBtn = document.getElementById("toggleShowAllBtn");
    if (!grid) return;

    const app = global.PureCareApp;
    const filtered = getFilteredProducts();
    const visible = state.showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);

    if (countLabel) {
      countLabel.textContent = `Showing ${visible.length} of ${filtered.length} verified products`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="glass-card" style="grid-column:1 / -1; padding:40px; text-align:center;">
          <h3 style="margin:0 0 8px;">No matching medications found</h3>
          <p style="color:var(--ink-muted); margin:0 0 18px;">
            Try clearing filters or searching by active substance (e.g. Paracetamol, Omega-3, Ceramides, Esomeprazole).
          </p>
          <button type="button" class="btn btn-primary btn-sm" id="resetFiltersBtn">Reset All Filters</button>
        </div>
      `;
      const resetBtn = document.getElementById("resetFiltersBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", resetFilters);
      }
      if (toggleWrap) toggleWrap.style.display = "none";
      return;
    }

    grid.innerHTML = visible
      .map((item) => {
        const rxBadge = item.isPrescription
          ? `<span class="badge badge-rx">Rx Only</span>`
          : `<span class="badge badge-otc">OTC</span>`;
        const tagBadge = item.badge ? `<span class="badge badge-tag">${app.escapeHTML(item.badge)}</span>` : "";
        const btnLabel = item.isPrescription ? "Reserve Rx" : "Add to Cart";
        const btnClass = item.isPrescription ? "btn btn-rx btn-sm" : "btn btn-primary btn-sm";

        return `
          <article class="glass-card product-card" tabindex="-1" data-product-code="${app.escapeHTML(item.code)}">
            <div class="product-badges">
              ${rxBadge}
              ${tagBadge}
            </div>
            <div class="product-thumb" data-quick-view="${app.escapeHTML(item.code)}">
              <img src="${app.escapeHTML(item.image)}" alt="${app.escapeHTML(item.name)}" loading="lazy">
            </div>
            <span class="product-category">${app.escapeHTML(item.categoryLabel)}</span>
            <h3 class="product-title" data-quick-view="${app.escapeHTML(item.code)}" title="${app.escapeHTML(item.name)}">
              ${app.escapeHTML(item.name)}
            </h3>
            <p class="product-substance">${app.escapeHTML(item.activeSubstance)}</p>
            <span class="product-unit">${app.escapeHTML(item.unit)}</span>
            <div class="product-footer">
              <div class="price-block">
                <strong>${app.formatVND(item.price)}</strong>
                <small>${app.formatUSD(item.price)} · SKU ${app.escapeHTML(item.code)}</small>
              </div>
              <button type="button" class="${btnClass}" data-add-cart="${app.escapeHTML(item.code)}">
                ${btnLabel}
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    if (toggleWrap && toggleBtn) {
      if (filtered.length > INITIAL_VISIBLE) {
        toggleWrap.style.display = "block";
        toggleBtn.textContent = state.showAll
          ? "Show Compact View (12 items)"
          : `View All ${filtered.length} Products in Catalog`;
      } else {
        toggleWrap.style.display = "none";
      }
    }
  }

  function resetFilters() {
    state.category = "all";
    state.search = "";
    state.rxMode = "all";
    state.sort = "featured";
    state.showAll = false;
    const catSearch = document.getElementById("catalogSearchInput");
    const heroSearch = document.getElementById("heroSearchInput");
    const rxSelect = document.getElementById("rxFilterSelect");
    const sortSelect = document.getElementById("sortSelect");
    if (catSearch) catSearch.value = "";
    if (heroSearch) heroSearch.value = "";
    if (rxSelect) rxSelect.value = "all";
    if (sortSelect) sortSelect.value = "featured";
    renderCategoryChips();
    renderProducts();
  }

  function focusFirstMatchedProduct() {
    const firstCard = document.querySelector("#productsGrid .product-card");
    if (!firstCard) return;
    document.querySelectorAll("#productsGrid .product-card.is-search-focus").forEach((el) => {
      el.classList.remove("is-search-focus");
    });
    firstCard.classList.add("is-search-focus");
    firstCard.scrollIntoView({ behavior: "smooth", block: "center" });
    firstCard.focus({ preventScroll: true });
    setTimeout(() => {
      firstCard.classList.remove("is-search-focus");
    }, 2400);
  }

  function bindEvents() {
    const categoryRow = document.getElementById("categoryFilterRow");
    if (categoryRow) {
      categoryRow.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-category-id]");
        if (!chip) return;
        state.category = chip.getAttribute("data-category-id");
        state.showAll = false;
        renderCategoryChips();
        renderProducts();
      });
    }

    const catSearch = document.getElementById("catalogSearchInput");
    if (catSearch) {
      catSearch.addEventListener("input", (e) => {
        state.search = e.target.value;
        state.showAll = true;
        renderProducts();
      });
      catSearch.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          state.category = "all";
          state.showAll = true;
          renderCategoryChips();
          renderProducts();
          focusFirstMatchedProduct();
        }
      });
    }

    const heroForm = document.getElementById("heroSearchForm");
    const heroInput = document.getElementById("heroSearchInput");
    if (heroForm && heroInput) {
      heroForm.addEventListener("submit", (e) => {
        e.preventDefault();
        state.category = "all";
        state.search = heroInput.value;
        state.showAll = true;
        if (catSearch) catSearch.value = heroInput.value;
        renderCategoryChips();
        renderProducts();
        focusFirstMatchedProduct();
      });
    }

    const rxSelect = document.getElementById("rxFilterSelect");
    if (rxSelect) {
      rxSelect.addEventListener("change", (e) => {
        state.rxMode = e.target.value;
        renderProducts();
      });
    }

    const sortSelect = document.getElementById("sortSelect");
    if (sortSelect) {
      sortSelect.addEventListener("change", (e) => {
        state.sort = e.target.value;
        renderProducts();
      });
    }

    const toggleBtn = document.getElementById("toggleShowAllBtn");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        state.showAll = !state.showAll;
        renderProducts();
      });
    }

    const grid = document.getElementById("productsGrid");
    if (grid) {
      grid.addEventListener("click", (e) => {
        const addBtn = e.target.closest("[data-add-cart]");
        if (addBtn) {
          const code = addBtn.getAttribute("data-add-cart");
          global.PureCareCart.addItem(code, 1);
          return;
        }
        const viewEl = e.target.closest("[data-quick-view]");
        if (viewEl) {
          global.PureCareApp.openProductModal(viewEl.getAttribute("data-quick-view"));
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!document.getElementById("productsGrid")) return;
    renderCategoryChips();
    renderProducts();
    bindEvents();
  });
})(window);
