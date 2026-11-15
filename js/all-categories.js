import { SEED_PRODUCTS } from "./seed-catalog.js";

/**
 * Sri Mahavishnu Colour Graphicz - All Categories Catalogue Controller
 * Features:
 * - Single authoritative dataset for synchronized products list and product count
 * - 3-Slide Auto Hero Banner Slider with pause on hover & dot indicators
 * - Multi-criteria filter engine (Search, Category, Product Type, Classification, Media, GSM, Printing Side, Finishing, Price Range, Stock)
 * - Combinatorial multi-filtering (products must satisfy all active filters simultaneously)
 * - Empty state with "Clear All Filters" button
 * - Gallery View (1:1 Square) vs List View (2-Column Large Ratio)
 * - Quick-view Specs Modal
 * - Mobile Filter Bottom Sheet with bi-directional input sync
 * - Navbar Cart Badge sync
 */

document.addEventListener("DOMContentLoaded", () => {
  const catalogueContainer = document.getElementById("catalogueContainer");
  const filterButtons = document.querySelectorAll(".filter-tab-btn");
  const mobileCategorySelect = document.getElementById("mobileCategorySelect");
  const productCount = document.getElementById("productCount");
  const activeCategoryName = document.getElementById("activeCategoryName");
  const viewGalleryBtn = document.getElementById("viewGalleryBtn");
  const viewListBtn = document.getElementById("viewListBtn");

  // Sidebar Filter Elements (desktop)
  const filterSearchInput = document.getElementById("filterSearchInput");
  const filterProductType = document.getElementById("filterProductType");
  const filterClassification = document.getElementById("filterClassification");
  const filterMedia = document.getElementById("filterMedia");
  const filterGsm = document.getElementById("filterGsm");
  const filterSide = document.getElementById("filterSide");
  const filterFinishing = document.getElementById("filterFinishing");
  const filterPriceRange = document.getElementById("filterPriceRange");
  const filterStockStatus = document.getElementById("filterStockStatus");
  const btnResetFilters = document.getElementById("btnResetFilters") || document.getElementById("btnClearAllFilters");
  const btnClearAllFilters = document.getElementById("btnClearAllFilters") || document.getElementById("btnResetFilters");
  const toolbarClearFiltersBtn = document.getElementById("toolbarClearFiltersBtn");

  // Mobile Filter Sheet Elements
  const mobileFilterTrigger = document.getElementById("mobileFilterTriggerBtn");
  const mobileFilterOverlay = document.getElementById("mobileFilterOverlay");
  const mobileFilterCloseBtn = document.getElementById("mobileFilterCloseBtn");
  const mfsApplyBtn = document.getElementById("mfsApplyBtn");
  const mfsResetBtn = document.getElementById("mfsResetBtn");
  const mobileActiveFilterCount = document.getElementById("mobileActiveFilterCount");

  // Mobile Filter Sheet Inputs
  const mfsSearchInput = document.getElementById("mfsSearchInput");
  const mfsProductType = document.getElementById("mfsProductType");
  const mfsClassification = document.getElementById("mfsClassification");
  const mfsMedia = document.getElementById("mfsMedia");
  const mfsGsm = document.getElementById("mfsGsm");
  const mfsFinishing = document.getElementById("mfsFinishing");
  const mfsPriceRange = document.getElementById("mfsPriceRange");
  const mfsStockStatus = document.getElementById("mfsStockStatus");

  // Authoritative State
  let masterProducts = [];
  let currentCategory = "all";

  // Universal Google Drive & Image URL Normalizer
  const normalizeProductImage = (url) => {
    if (!url || typeof url !== 'string') return '/assets/images/products/custom-boxes.webp';
    let str = url.trim();
    const iframeMatch = str.match(/src=["']([^"']+)["']/i);
    if (iframeMatch) str = iframeMatch[1].trim();

    try {
      if (str.includes('%2F') || str.includes('%3A') || str.includes('%3D')) {
        str = decodeURIComponent(str);
      }
    } catch (_) {}

    if (str.includes('drive.google.com') || str.includes('docs.google.com') || str.includes('googleusercontent.com') || /^[a-zA-Z0-9_-]{25,60}$/.test(str)) {
      let fileId = '';
      const m1 = str.match(/(?:\/file(?:\/u\/\d+)?\/d\/|\/d\/)([a-zA-Z0-9_-]{15,65})/i);
      if (m1 && m1[1]) fileId = m1[1];
      else {
        const m2 = str.match(/[?&]id=([a-zA-Z0-9_-]{15,65})/i);
        if (m2 && m2[1]) fileId = m2[1];
        else {
          const m3 = str.match(/googleusercontent\.com\/(?:[a-zA-Z0-9_/-]*\/)?d\/([a-zA-Z0-9_-]{15,65})/i);
          if (m3 && m3[1]) fileId = m3[1];
          else if (!str.includes('/') && !str.includes('?') && !str.includes('.') && /^[a-zA-Z0-9_-]{20,60}$/.test(str)) {
            fileId = str;
          }
        }
      }
      if (fileId) {
        return `/api/drive-image?id=${fileId}`;
      }
    }
    return str;
  };

  const categoryLabels = {
    all: "All Categories",
    bestseller: "Bestsellers",
    packaging: "Packaging Boxes & Cartons",
    stickers: "Stickers & Labels",
    business: "Business Cards & Publishing",
    signage: "Signage & Displays",
    holographic: "Holographic & Metallic"
  };

  const escapeHtml = (str) => {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  // 1. Hero Banner Auto Slider
  const heroSlider = document.getElementById("heroBannerSlider");
  if (heroSlider) {
    const slides = heroSlider.querySelectorAll(".banner-slide");
    const dots = heroSlider.querySelectorAll(".slider-dot");
    const prevBtn = document.getElementById("sliderPrevBtn");
    const nextBtn = document.getElementById("sliderNextBtn");
    let currentSlide = 0;
    let slideTimer = null;

    const goToSlide = (index) => {
      slides[currentSlide]?.classList.remove("active");
      dots[currentSlide]?.classList.remove("active");
      currentSlide = (index + slides.length) % slides.length;
      slides[currentSlide]?.classList.add("active");
      dots[currentSlide]?.classList.add("active");
    };

    const startTimer = () => {
      stopTimer();
      slideTimer = setInterval(() => goToSlide(currentSlide + 1), 4500);
    };
    const stopTimer = () => {
      if (slideTimer) {
        clearInterval(slideTimer);
        slideTimer = null;
      }
    };

    if (prevBtn) prevBtn.addEventListener("click", () => { goToSlide(currentSlide - 1); startTimer(); });
    if (nextBtn) nextBtn.addEventListener("click", () => { goToSlide(currentSlide + 1); startTimer(); });
    dots.forEach((dot) => dot.addEventListener("click", () => { goToSlide(parseInt(dot.getAttribute("data-slide"), 10) || 0); startTimer(); }));
    heroSlider.addEventListener("mouseenter", stopTimer);
    heroSlider.addEventListener("mouseleave", startTimer);
    startTimer();
  }

  // 2. Normalize raw product records into unified filterable models
  const normalizeProduct = (p, idx) => {
    const prodId = p.product_id || p.id || `PROD-${idx + 1}`;
    const name = String(p.name || 'Custom Print Item').trim();
    const desc = String(p.description || name).trim();
    const catLower = (p.category_id || p.category || p.category_name || '').toLowerCase();
    const nameLower = name.toLowerCase();
    const descLower = desc.toLowerCase();

    // Category Tags
    const categoryTags = ['all'];
    if (p.featured || catLower.includes('rigid') || nameLower.includes('box') || catLower.includes('cat001') || idx < 4) {
      categoryTags.push('bestseller');
    }
    if (catLower.includes('box') || catLower.includes('carton') || catLower.includes('packaging') || catLower.includes('cat001') || nameLower.includes('box') || nameLower.includes('carton') || descLower.includes('carton') || descLower.includes('packaging')) {
      categoryTags.push('packaging');
    }
    if (catLower.includes('sticker') || catLower.includes('label') || catLower.includes('tag') || catLower.includes('cat002') || nameLower.includes('sticker') || nameLower.includes('label') || descLower.includes('sticker') || descLower.includes('label')) {
      categoryTags.push('stickers');
    }
    if (catLower.includes('stationery') || catLower.includes('card') || catLower.includes('cat003') || catLower.includes('brochure') || catLower.includes('cat004') || nameLower.includes('card') || nameLower.includes('letterhead') || nameLower.includes('envelope') || nameLower.includes('brochure') || nameLower.includes('catalog') || nameLower.includes('book')) {
      categoryTags.push('business');
    }
    if (catLower.includes('signage') || catLower.includes('banner') || catLower.includes('cat005') || catLower.includes('display') || nameLower.includes('standee') || nameLower.includes('led') || nameLower.includes('banner') || descLower.includes('standee') || descLower.includes('signage')) {
      categoryTags.push('signage');
    }
    if (nameLower.includes('bag') || catLower.includes('bag') || descLower.includes('bag')) {
      categoryTags.push('bags');
    }
    if (catLower.includes('cat008') || catLower.includes('holo') || catLower.includes('metallic') || nameLower.includes('hologram') || nameLower.includes('holographic') || descLower.includes('holographic') || descLower.includes('rainbow foil')) {
      categoryTags.push('holographic');
    }

    // Product Type
    let type = 'packaging';
    if (categoryTags.includes('holographic')) type = 'speciality';
    else if (categoryTags.includes('stickers')) type = 'stickers';
    else if (categoryTags.includes('business')) type = nameLower.includes('book') || descLower.includes('editorial') ? 'publishing' : 'business';
    else if (categoryTags.includes('signage')) type = 'signage';
    else if (categoryTags.includes('bags')) type = 'bags';
    else if (categoryTags.includes('packaging')) type = 'packaging';

    // Classification
    let classification = 'commercial';
    if (categoryTags.includes('bestseller')) classification = 'bestseller';
    if (descLower.includes('executive') || nameLower.includes('executive') || nameLower.includes('luxury') || descLower.includes('velvet')) classification = 'executive';
    if (descLower.includes('eco') || descLower.includes('kraft') || descLower.includes('recycled')) classification = 'eco';
    if (descLower.includes('luxury') || nameLower.includes('luxury') || descLower.includes('gold foil')) classification = 'luxury';
    if (descLower.includes('24h') || descLower.includes('fast') || p.turnaround?.includes('1') || p.turnaround?.includes('2')) classification = 'fast';

    // Media
    let media = 'cyber-x';
    if (descLower.includes('kraft') || nameLower.includes('kraft')) media = 'kraft';
    else if (descLower.includes('duplex')) media = 'cyber-x';
    else if (descLower.includes('cotton') || descLower.includes('velvet') || nameLower.includes('velvet')) media = 'cotton-velvet';
    else if (descLower.includes('acrylic') || descLower.includes('aluminium') || nameLower.includes('standee') || nameLower.includes('signage')) media = 'aluminium-acrylic';
    else if (descLower.includes('art paper') || nameLower.includes('brochure') || nameLower.includes('catalog')) media = 'art-paper';
    else if (descLower.includes('stone') || descLower.includes('slate')) media = 'stone-slate';
    else if (descLower.includes('greyboard') || descLower.includes('kappa') || nameLower.includes('rigid')) media = 'grey-board';
    else if (descLower.includes('vinyl') || descLower.includes('polyester') || nameLower.includes('sticker') || catLower.includes('sticker')) media = 'vinyl';

    // GSM / Weight
    let gsm = 'heavy';
    const gsmNum = parseInt(String(p.gsm || p.specifications?.gsm || p.builder_board || '350').replace(/\D/g, ''), 10) || 350;
    if (media === 'aluminium-acrylic' || media === 'stone-slate' || media === 'grey-board') gsm = 'rigid';
    else if (gsmNum >= 300) gsm = 'heavy';
    else if (gsmNum >= 150) gsm = 'medium';
    else gsm = 'light';

    // Printing Side
    let side = 'single';
    if (p.side === 'double' || descLower.includes('double') || descLower.includes('both sides') || descLower.includes('2 sides') || nameLower.includes('visiting card') || nameLower.includes('brochure')) {
      side = 'double';
    }

    // Finishing
    const finishingList = [];
    if (descLower.includes('foil') || nameLower.includes('foil') || p.builder_finishing?.toLowerCase().includes('foil')) finishingList.push('foil');
    if (descLower.includes('spot uv') || descLower.includes('uv') || p.builder_finishing?.toLowerCase().includes('uv')) finishingList.push('spot-uv');
    if (descLower.includes('lamination') || descLower.includes('matte') || descLower.includes('gloss') || p.builder_finishing?.toLowerCase().includes('lamination')) finishingList.push('lamination');
    if (descLower.includes('emboss') || p.builder_finishing?.toLowerCase().includes('emboss')) finishingList.push('embossed');
    if (descLower.includes('die-cut') || descLower.includes('laser') || nameLower.includes('sticker') || p.builder_finishing?.toLowerCase().includes('die-cut')) finishingList.push('die-cut');
    if (finishingList.length === 0) finishingList.push('lamination');

    const price = parseFloat(String(p.selling_price || p.price || 0).replace(/[^\d.]/g, '')) || 0;
    const unit = p.unit || 'pc';
    const moq = p.moq || (p.unit === 'BOX' ? '500 boxes' : (p.unit === 'SET' ? '50 sets' : '500 pcs'));
    const materialText = p.gsm || p.builder_board || p.specifications?.gsm || '350 GSM Cyber Board';
    const finishesText = p.builder_finishing || (p.specifications?.finishes?.join(', ')) || 'Spot UV, Foiling, Lamination';
    const imageSrc = normalizeProductImage(p.image || p.image_url);
    const badgeText = p.badge || p.category || p.category_name || 'Catalog Item';
    const stockVal = Number(p.stock ?? 500);
    const stockStatus = stockVal > 0 ? 'in-stock' : 'custom';

    return {
      id: prodId,
      product_id: prodId,
      name,
      description: desc,
      price,
      unit,
      moq,
      categoryTags,
      type,
      classification,
      media,
      gsm,
      gsmNum,
      side,
      finishing: finishingList,
      finishesText,
      materialText,
      imageSrc,
      badgeText,
      stock: stockVal,
      stockStatus,
      status: p.status || 'ACTIVE'
    };
  };

  // 3. Render Card HTML
  const renderCardHtml = (p) => {
    return `
      <article class="all-cat-card animate-in" 
               data-id="${escapeHtml(p.id)}"
               data-category="${p.categoryTags.join(' ')}"
               data-type="${escapeHtml(p.type)}"
               data-class="${escapeHtml(p.classification)}"
               data-media="${escapeHtml(p.media)}"
               data-gsm="${escapeHtml(p.gsm)}"
               data-side="${escapeHtml(p.side)}"
               data-finishing="${p.finishing.join(' ')}"
               data-price-val="${p.price}"
               data-title="${escapeHtml(p.name)}"
               data-img="${escapeHtml(p.imageSrc)}"
               data-badge="${escapeHtml(p.badgeText)}"
               data-desc="${escapeHtml(p.description)}"
               data-moq="${escapeHtml(p.moq)}"
               data-material="${escapeHtml(p.materialText)}"
               data-finishing-text="${escapeHtml(p.finishesText)}"
               data-turnaround="3 - 5 Days">
        <div class="card-media">
          <img src="${escapeHtml(p.imageSrc)}" alt="${escapeHtml(p.name)}" loading="lazy" onerror="this.onerror=null;this.src='/assets/images/products/custom-boxes.webp'">
          <button type="button" class="card-wishlist-btn" data-bs-toggle="modal" data-bs-target="#productDetailModal" title="Quick View Specs"><i class="bi bi-eye"></i></button>
        </div>
        <div class="card-details">
          <div class="card-header-row">
            <h3 class="card-title">${escapeHtml(p.name)}</h3>
            <span class="badge-stock">${p.stock > 0 ? Number(p.stock).toLocaleString('en-IN') + ' ' + (p.unit || 'Ready') : 'Custom Run'}</span>
          </div>
          <div class="spec-pills-wrap">
            <span class="spec-pill active">${escapeHtml(p.moq)}</span>
            <span class="spec-pill">${escapeHtml(p.materialText)}</span>
            <button type="button" class="btn-card-customize ms-auto" data-action="open-customizer" title="Customize features & specs" onclick="window.location.href='/pages/quotation.html'"><i class="bi bi-sliders"></i> Customize</button>
          </div>
          <p class="card-desc">${escapeHtml(p.description)}</p>
          <div class="card-footer-row">
            <div class="card-price">
              <span class="price-val">₹${p.price.toFixed(2)}</span><span class="price-unit">/ ${escapeHtml(p.unit)}</span>
            </div>
            <button class="btn-add-to-cart" type="button" 
                    data-id="${escapeHtml(p.id)}" 
                    data-title="${escapeHtml(p.name)}" 
                    data-price="${p.price}" 
                    data-img="${escapeHtml(p.imageSrc)}" 
                    data-moq="${escapeHtml(p.moq)}" 
                    data-unit="${escapeHtml(p.unit)}" 
                    data-category="${p.categoryTags.join(' ')}"
                    title="Add to Order Cart">
              <i class="bi bi-bag-plus-fill"></i> <span class="btn-text-label">Add to Cart</span>
            </button>
          </div>
        </div>
      </article>
    `;
  };

  // 4. Bind interactive elements within rendered cards
  const bindCardInteractiveHandlers = () => {
    document.querySelectorAll(".spec-pill").forEach((pill) => {
      pill.onclick = (e) => {
        const parent = pill.closest(".spec-pills-wrap");
        if (parent) {
          parent.querySelectorAll(".spec-pill").forEach((p) => p.classList.remove("active"));
          pill.classList.add("active");
        }
      };
    });
  };

  // 5. Computed Filter State Pipeline & Synchronized DOM Rendering Engine
  let computedFilteredProducts = [];

  const computeFilteredProducts = () => {
    // Retrieve active filter criteria
    const searchTerm = (filterSearchInput?.value || "").toLowerCase().trim();
    const selectedType = filterProductType?.value || "all";
    const selectedClass = filterClassification?.value || "all";
    const selectedMedia = filterMedia?.value || "all";
    const selectedGsm = filterGsm?.value || "all";
    const selectedSide = filterSide?.value || "all";
    const selectedFinishing = filterFinishing?.value || "all";
    const selectedPriceRange = filterPriceRange?.value || "all";
    const selectedStock = filterStockStatus?.value || "all";

    return masterProducts.filter((p) => {
      // 1. Category Tab Filter
      if (currentCategory !== "all" && !p.categoryTags.includes(currentCategory)) {
        return false;
      }

      // 2. Search Query (matches title, description, material, finish, or ID)
      if (searchTerm) {
        const matchesSearch =
          p.name.toLowerCase().includes(searchTerm) ||
          p.description.toLowerCase().includes(searchTerm) ||
          p.materialText.toLowerCase().includes(searchTerm) ||
          p.finishesText.toLowerCase().includes(searchTerm) ||
          p.id.toLowerCase().includes(searchTerm);
        if (!matchesSearch) return false;
      }

      // 3. Product Type Dropdown
      if (selectedType !== "all" && p.type !== selectedType) {
        return false;
      }

      // 4. Classification Dropdown
      if (selectedClass !== "all" && !p.classification.includes(selectedClass)) {
        return false;
      }

      // 5. Substrate / Media
      if (selectedMedia !== "all" && p.media !== selectedMedia) {
        return false;
      }

      // 6. GSM / Caliper
      if (selectedGsm !== "all" && p.gsm !== selectedGsm) {
        return false;
      }

      // 7. Printing Side
      if (selectedSide !== "all" && p.side !== selectedSide) {
        return false;
      }

      // 8. Finishing Effect
      if (selectedFinishing !== "all" && !p.finishing.includes(selectedFinishing)) {
        return false;
      }

      // 9. Price Range Filter
      if (selectedPriceRange !== "all") {
        if (selectedPriceRange === "under-5" && p.price >= 5) return false;
        if (selectedPriceRange === "5-25" && (p.price < 5 || p.price > 25)) return false;
        if (selectedPriceRange === "25-100" && (p.price < 25 || p.price > 100)) return false;
        if (selectedPriceRange === "above-100" && p.price <= 100) return false;
      }

      // 10. Stock Availability
      if (selectedStock !== "all") {
        if (selectedStock === "in-stock" && p.stock <= 0) return false;
        if (selectedStock === "custom" && p.stockStatus !== "custom") return false;
      }

      return true;
    });
  };

  const applyAllFilters = () => {
    if (!catalogueContainer) return;

    // A. Derive authoritative computed state from active filters
    computedFilteredProducts = computeFilteredProducts();

    // B. Synchronize 'Showing Products' Count and Active Category Label
    if (productCount) {
      productCount.textContent = computedFilteredProducts.length;
    }
    if (activeCategoryName) {
      activeCategoryName.textContent = categoryLabels[currentCategory] || "Filtered Products";
    }

    // C. Synchronize Toolbar "Clear All Filters" button visibility
    const activeFiltersCount = countActiveFilters();
    if (toolbarClearFiltersBtn) {
      toolbarClearFiltersBtn.classList.toggle("d-none", activeFiltersCount === 0);
    }

    // D. Render Computed Dataset to DOM Grid
    if (computedFilteredProducts.length === 0) {
      catalogueContainer.innerHTML = `
        <div class="catalogue-empty-state text-center py-5 w-100" style="grid-column: 1 / -1; width: 100%;">
          <div class="p-4 p-md-5 bg-white border rounded-4 d-inline-block shadow-sm" style="max-width: 480px;">
            <i class="bi bi-funnel text-muted display-4 mb-3 d-block"></i>
            <h4 class="fw-bold text-dark mb-2">No Products Found</h4>
            <p class="text-muted small mb-4">No products match your active filter criteria. Try adjusting your search query, price range, or click Clear All Filters.</p>
            <button type="button" class="btn btn-primary btn-sm px-4 py-2 rounded-pill fw-semibold shadow-sm" id="btnEmptyStateClear">
              <i class="bi bi-arrow-counterclockwise me-1"></i> Clear All Filters
            </button>
          </div>
        </div>
      `;
      const emptyBtn = document.getElementById("btnEmptyStateClear");
      if (emptyBtn) {
        emptyBtn.addEventListener("click", resetAllFilters);
      }
    } else {
      catalogueContainer.innerHTML = computedFilteredProducts.map(renderCardHtml).join('');
      bindCardInteractiveHandlers();
    }

    updateActiveFilterBadgeCount();
  };

  const countActiveFilters = () => {
    let count = 0;
    if ((filterSearchInput?.value || "").trim()) count++;
    if (filterProductType?.value && filterProductType.value !== "all") count++;
    if (filterClassification?.value && filterClassification.value !== "all") count++;
    if (filterMedia?.value && filterMedia.value !== "all") count++;
    if (filterGsm?.value && filterGsm.value !== "all") count++;
    if (filterSide?.value && filterSide.value !== "all") count++;
    if (filterFinishing?.value && filterFinishing.value !== "all") count++;
    if (filterPriceRange?.value && filterPriceRange.value !== "all") count++;
    if (filterStockStatus?.value && filterStockStatus.value !== "all") count++;
    if (currentCategory !== "all") count++;
    return count;
  };

  const updateActiveFilterBadgeCount = () => {
    const count = countActiveFilters();
    if (mobileActiveFilterCount) {
      mobileActiveFilterCount.textContent = count;
      mobileActiveFilterCount.classList.toggle("visible", count > 0);
    }
  };

  // 6. Category Selection Handler
  const setCategory = (targetCategory, updateHistory = true) => {
    currentCategory = targetCategory || "all";
    filterButtons.forEach((btn) => {
      const isActive = btn.getAttribute("data-filter") === currentCategory;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    if (mobileCategorySelect && mobileCategorySelect.value !== currentCategory) {
      mobileCategorySelect.value = currentCategory;
    }
    applyAllFilters();
    if (updateHistory) {
      const newUrl = currentCategory === "all" ? "all-categories.html" : `all-categories.html?category=${encodeURIComponent(currentCategory)}`;
      window.history.pushState({ category: currentCategory }, "", newUrl);
    }
  };

  filterButtons.forEach((btn) => btn.addEventListener("click", () => setCategory(btn.getAttribute("data-filter") || "all", true)));
  if (mobileCategorySelect) mobileCategorySelect.addEventListener("change", (e) => setCategory(e.target.value || "all", true));

  // 7. Sidebar Filter Event Listeners
  const sidebarSelects = [filterProductType, filterClassification, filterMedia, filterGsm, filterSide, filterFinishing, filterPriceRange, filterStockStatus];
  sidebarSelects.forEach((select) => {
    if (select) select.addEventListener("change", applyAllFilters);
  });
  if (filterSearchInput) {
    filterSearchInput.addEventListener("input", applyAllFilters);
  }

  // 8. Reset All Filters
  const resetAllFilters = () => {
    if (filterSearchInput) filterSearchInput.value = "";
    sidebarSelects.forEach((sel) => { if (sel) sel.value = "all"; });

    if (mfsSearchInput) mfsSearchInput.value = "";
    if (mfsProductType) mfsProductType.value = "all";
    if (mfsClassification) mfsClassification.value = "all";
    if (mfsMedia) mfsMedia.value = "all";
    if (mfsGsm) mfsGsm.value = "all";
    if (mfsFinishing) mfsFinishing.value = "all";
    if (mfsPriceRange) mfsPriceRange.value = "all";
    if (mfsStockStatus) mfsStockStatus.value = "all";

    setCategory("all", true);
  };

  if (btnResetFilters) btnResetFilters.addEventListener("click", resetAllFilters);
  if (btnClearAllFilters && btnClearAllFilters !== btnResetFilters) btnClearAllFilters.addEventListener("click", resetAllFilters);
  if (toolbarClearFiltersBtn) toolbarClearFiltersBtn.addEventListener("click", resetAllFilters);

  // 9. Mobile Filter Bottom Sheet
  const openMobileFilter = () => {
    if (!mobileFilterOverlay) return;
    if (mfsSearchInput && filterSearchInput) mfsSearchInput.value = filterSearchInput.value;
    if (mfsProductType && filterProductType) mfsProductType.value = filterProductType.value;
    if (mfsClassification && filterClassification) mfsClassification.value = filterClassification.value;
    if (mfsMedia && filterMedia) mfsMedia.value = filterMedia.value;
    if (mfsGsm && filterGsm) mfsGsm.value = filterGsm.value;
    if (mfsFinishing && filterFinishing) mfsFinishing.value = filterFinishing.value;
    if (mfsPriceRange && filterPriceRange) mfsPriceRange.value = filterPriceRange.value;
    if (mfsStockStatus && filterStockStatus) mfsStockStatus.value = filterStockStatus.value;

    mobileFilterOverlay.style.display = "block";
    requestAnimationFrame(() => mobileFilterOverlay.classList.add("open"));
    document.body.style.overflow = "hidden";
  };

  const closeMobileFilter = () => {
    if (!mobileFilterOverlay) return;
    mobileFilterOverlay.classList.remove("open");
    setTimeout(() => { mobileFilterOverlay.style.display = "none"; }, 340);
    document.body.style.overflow = "";
  };

  const applyMobileFilters = () => {
    if (filterSearchInput && mfsSearchInput) filterSearchInput.value = mfsSearchInput.value;
    if (filterProductType && mfsProductType) filterProductType.value = mfsProductType.value;
    if (filterClassification && mfsClassification) filterClassification.value = mfsClassification.value;
    if (filterMedia && mfsMedia) filterMedia.value = mfsMedia.value;
    if (filterGsm && mfsGsm) filterGsm.value = mfsGsm.value;
    if (filterFinishing && mfsFinishing) filterFinishing.value = mfsFinishing.value;
    if (filterPriceRange && mfsPriceRange) filterPriceRange.value = mfsPriceRange.value;
    if (filterStockStatus && mfsStockStatus) filterStockStatus.value = mfsStockStatus.value;
    applyAllFilters();
    closeMobileFilter();
  };

  const resetMobileFilters = () => {
    resetAllFilters();
    closeMobileFilter();
  };

  if (mobileFilterTrigger) mobileFilterTrigger.addEventListener("click", openMobileFilter);
  if (mobileFilterCloseBtn) mobileFilterCloseBtn.addEventListener("click", closeMobileFilter);
  if (mobileFilterOverlay) mobileFilterOverlay.addEventListener("click", (e) => { if (e.target === mobileFilterOverlay) closeMobileFilter(); });
  if (mfsApplyBtn) mfsApplyBtn.addEventListener("click", applyMobileFilters);
  if (mfsResetBtn) mfsResetBtn.addEventListener("click", resetMobileFilters);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && mobileFilterOverlay?.classList.contains("open")) closeMobileFilter(); });

  // 10. Load Catalog and Hydrate
  const loadCatalogData = async () => {
    let rawList = [];

    // 1. Initial seed data
    if (Array.isArray(SEED_PRODUCTS) && SEED_PRODUCTS.length > 0) {
      rawList = [...SEED_PRODUCTS];
    }

    // 2. Fetch fresh catalog from sheetsBridge or API
    try {
      if (typeof sheetsBridge !== 'undefined' && sheetsBridge.getProducts) {
        const bridgeList = await sheetsBridge.getProducts(false);
        if (Array.isArray(bridgeList) && bridgeList.length > 0) rawList = bridgeList;
      }
    } catch (_) {}

    if (rawList.length === 0 || rawList === SEED_PRODUCTS) {
      try {
        const res = await fetch(`/api/products?_t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          const apiList = Array.isArray(json) ? json : (json?.data || []);
          if (Array.isArray(apiList) && apiList.length > 0) rawList = apiList;
        }
      } catch (_) {}
    }

    // Filter to active products
    const activeRaw = rawList.filter(p => (p.status || 'ACTIVE').toUpperCase() !== 'INACTIVE');
    const finalRaw = activeRaw.length > 0 ? activeRaw : rawList;

    masterProducts = finalRaw.map(normalizeProduct);
    applyAllFilters();
  };

  // URL parameters on load
  const urlParams = new URLSearchParams(window.location.search);
  const initialCategory = urlParams.get("category") || "all";
  currentCategory = initialCategory;
  filterButtons.forEach((btn) => {
    const isActive = btn.getAttribute("data-filter") === currentCategory;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", isActive ? "true" : "false");
  });
  if (mobileCategorySelect) mobileCategorySelect.value = currentCategory;

  loadCatalogData();

  // Listen for real-time live product updates from Dashboard or Google Sheets
  window.addEventListener('smcg:products-updated', (e) => {
    if (e.detail && Array.isArray(e.detail) && e.detail.length > 0) {
      masterProducts = e.detail.map(normalizeProduct);
      applyAllFilters();
    } else {
      loadCatalogData();
    }
  });

  window.addEventListener('storage', (e) => {
    if (e.key === 'smcg_order_dashboard_products') {
      try {
        const parsed = JSON.parse(e.newValue || '[]');
        if (Array.isArray(parsed) && parsed.length > 0) {
          masterProducts = parsed.map(normalizeProduct);
          applyAllFilters();
          return;
        }
      } catch (_) {}
      loadCatalogData();
    }
  });

  window.addEventListener("popstate", (e) => {
    const cat = (e.state && e.state.category) || new URLSearchParams(window.location.search).get("category") || "all";
    setCategory(cat, false);
  });

  // 11. View Mode Toggle
  const setViewMode = (mode) => {
    if (!catalogueContainer) return;
    if (mode === "list") {
      catalogueContainer.classList.remove("view-gallery");
      catalogueContainer.classList.add("view-list");
      if (viewListBtn) viewListBtn.classList.add("active");
      if (viewGalleryBtn) viewGalleryBtn.classList.remove("active");
    } else {
      catalogueContainer.classList.remove("view-list");
      catalogueContainer.classList.add("view-gallery");
      if (viewGalleryBtn) viewGalleryBtn.classList.add("active");
      if (viewListBtn) viewListBtn.classList.remove("active");
    }
    localStorage.setItem("smcg_view_mode", mode);
  };

  if (viewGalleryBtn) viewGalleryBtn.addEventListener("click", () => setViewMode("gallery"));
  if (viewListBtn) viewListBtn.addEventListener("click", () => setViewMode("list"));
  setViewMode(localStorage.getItem("smcg_view_mode") || "gallery");

  // 12. Quick View Modal
  const productModal = document.getElementById("productDetailModal");
  if (productModal) {
    const modalTitle = document.getElementById("modalProductTitle");
    const modalImg = document.getElementById("modalProductImg");
    const modalBadge = document.getElementById("modalProductBadge");
    const modalDesc = document.getElementById("modalProductDesc");
    const modalMoq = document.getElementById("modalProductMoq");
    const modalMaterial = document.getElementById("modalProductMaterial");
    const modalFinishing2 = document.getElementById("modalProductFinishing");
    const modalTurnaround = document.getElementById("modalProductTurnaround");
    const modalQuoteBtn = document.getElementById("modalProductQuoteBtn");

    productModal.addEventListener("show.bs.modal", (event) => {
      const button = event.relatedTarget;
      if (!button) return;
      const card = button.closest(".all-cat-card");
      if (!card) return;

      const title = card.getAttribute("data-title") || "";
      const img = card.getAttribute("data-img") || "";
      const badge = card.getAttribute("data-badge") || "";
      const desc = card.getAttribute("data-desc") || "";
      const moq = card.getAttribute("data-moq") || "500 pcs";
      const material = card.getAttribute("data-material") || "Custom specified";
      const finishing = card.getAttribute("data-finishing-text") || "Spot UV, Foiling, Lamination";
      const turnaround = card.getAttribute("data-turnaround") || "3 - 5 Business Days";
      const price = card.getAttribute("data-price-val") || "0";
      const id = card.getAttribute("data-id") || `PROD-${Date.now()}`;

      if (modalTitle) modalTitle.textContent = title;
      if (modalImg) { modalImg.src = img; modalImg.alt = title; }
      if (modalBadge) {
        if (badge) { modalBadge.textContent = badge; modalBadge.style.display = "inline-block"; }
        else { modalBadge.style.display = "none"; }
      }
      if (modalDesc) modalDesc.textContent = desc;
      if (modalMoq) modalMoq.textContent = moq;
      if (modalMaterial) modalMaterial.textContent = material;
      if (modalFinishing2) modalFinishing2.textContent = finishing;
      if (modalTurnaround) modalTurnaround.textContent = turnaround;

      if (modalQuoteBtn) {
        modalQuoteBtn.innerHTML = `<i class="bi bi-cart-plus-fill"></i> Add to Cart`;
        modalQuoteBtn.setAttribute("data-id", id);
        modalQuoteBtn.setAttribute("data-title", title);
        modalQuoteBtn.setAttribute("data-price", price);
        modalQuoteBtn.setAttribute("data-img", img);
        modalQuoteBtn.setAttribute("data-moq", moq);
        modalQuoteBtn.classList.add("btn-add-to-cart");
      }
    });
  }

  // 13. Navbar Cart Badge Sync
  const syncNavCartBadge = () => {
    const navBadge = document.getElementById("navCartBadge");
    if (!navBadge) return;
    try {
      const cartData = localStorage.getItem("smcg_cart_items_v2");
      const items = cartData ? JSON.parse(cartData) : [];
      const count = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
      navBadge.textContent = count;
      navBadge.classList.toggle("has-items", count > 0);
    } catch (e) {
      navBadge.classList.remove("has-items");
    }
  };

  syncNavCartBadge();
  window.addEventListener("storage", syncNavCartBadge);
  document.addEventListener("click", (e) => {
    if (e.target.closest(".btn-add-to-cart, [data-action='add-cart'], .cart-qty-btn, .cart-remove-btn")) {
      setTimeout(syncNavCartBadge, 100);
      setTimeout(syncNavCartBadge, 500);
    }
  });
});
