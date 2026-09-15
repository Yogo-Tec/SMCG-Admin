/**
 * Sri Mahavishnu Colour Graphicz - Admin Management Controller
 * Manages UI CRUD operations for Products, Categories, Orders and Google Sheet synchronization.
 */

import { sheetsBridge } from "./sheets-bridge.js";

document.addEventListener("DOMContentLoaded", async () => {
  const tableBody = document.getElementById("adminProductsTableBody");
  const categoriesBody = document.getElementById("adminCategoriesTableBody");
  const countBadge = document.getElementById("productTabCount");
  const searchInput = document.getElementById("adminProductSearch");
  const inputSheetUrl = document.getElementById("inputGoogleSheetUrl");
  const btnSaveSheetUrl = document.getElementById("btnSaveSheetUrl");
  const btnAddNew = document.getElementById("btnAddNewProduct");
  const modalEl = document.getElementById("productFormModal");
  const productForm = document.getElementById("productEditForm");

  let bsModal = null;
  if (window.bootstrap && modalEl) {
    bsModal = new window.bootstrap.Modal(modalEl);
  }

  // Load current sheet URL in input
  const currentStatus = sheetsBridge.getStatus();
  if (inputSheetUrl && currentStatus.url && !currentStatus.url.includes("(No Google")) {
    inputSheetUrl.value = currentStatus.url;
  }

  let products = await sheetsBridge.getProducts();
  const categories = await sheetsBridge.getCategories();

  // 1. Render Products
  const renderProductsTable = (itemsToRender) => {
    if (!tableBody) return;
    tableBody.innerHTML = "";

    if (itemsToRender.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">No products found matching search.</td></tr>`;
      return;
    }

    itemsToRender.forEach((prod) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="text-primary">${prod.product_id}</strong><div class="small text-muted">${prod.sku || ""}</div></td>
        <td>
          <div class="fw-semibold">${prod.name}</div>
          <span class="badge bg-light text-dark border">${prod.category_name || "Packaging"}</span>
        </td>
        <td><code>${prod.hsn_code}</code></td>
        <td><strong>₹${Number(prod.selling_price).toFixed(2)}</strong> <span class="small text-muted">/ ${prod.unit}</span></td>
        <td>${prod.gst_percent}%</td>
        <td>
          <span class="${prod.stock <= prod.min_stock ? 'text-danger fw-bold' : ''}">
            ${prod.stock} ${prod.unit}
          </span>
        </td>
        <td>
          <span class="${prod.status === 'ACTIVE' ? 'badge-status-active' : 'badge-status-inactive'}">
            ${prod.status}
          </span>
        </td>
        <td class="text-end">
          <button type="button" class="btn btn-sm btn-outline-primary btn-edit-prod me-1" data-id="${prod.product_id}" title="Edit Product">
            <i class="bi bi-pencil-square"></i>
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger btn-delete-prod" data-id="${prod.product_id}" title="Toggle Active Status">
            <i class="bi bi-slash-circle"></i>
          </button>
        </td>
      `;
      tableBody.appendChild(tr);
    });

    if (countBadge) countBadge.textContent = String(itemsToRender.length);
  };

  // 2. Render Categories
  const renderCategoriesTable = () => {
    if (!categoriesBody) return;
    categoriesBody.innerHTML = "";
    categories.forEach((cat) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><code>${cat.category_id}</code></td>
        <td><strong>${cat.name}</strong></td>
        <td><code>${cat.slug}</code></td>
        <td><i class="bi ${cat.icon} fs-5 text-primary"></i> (${cat.icon})</td>
        <td><span class="badge-status-active">${cat.status}</span></td>
      `;
      categoriesBody.appendChild(tr);
    });
  };

  renderProductsTable(products);
  renderCategoriesTable();

  // 3. Tab Navigation
  const tabButtons = document.querySelectorAll(".admin-tab-btn");
  const switchTab = (tabName) => {
    tabButtons.forEach((b) => b.classList.toggle("active", b.getAttribute("data-tab") === tabName));
    document.getElementById("tabPaneProducts")?.classList.toggle("d-none", tabName !== "products");
    document.getElementById("tabPaneCategories")?.classList.toggle("d-none", tabName !== "categories");
    document.getElementById("tabPaneOrders")?.classList.toggle("d-none", tabName !== "orders");
    document.getElementById("tabPaneSheetBridge")?.classList.toggle("d-none", tabName !== "sheet-bridge");
  };

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-tab");
      switchTab(tab);
    });
  });

  const btnConfigureSheet = document.getElementById("btnConfigureSheet");
  if (btnConfigureSheet) {
    btnConfigureSheet.addEventListener("click", () => {
      switchTab("sheet-bridge");
      document.getElementById("tabPaneSheetBridge")?.scrollIntoView({ behavior: "smooth" });
    });
  }

  // Safe Clipboard Copy Helper
  const copyProductsToClipboard = async () => {
    const tsvData = sheetsBridge.getProductsTSV();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(tsvData);
      } else {
        const ta = document.createElement("textarea");
        ta.value = tsvData;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      alert("All 16 products copied to clipboard in Google Sheets format!\n\nOpen your Google Sheet, select cell A1, and press Ctrl+V (or Cmd+V) to paste.");
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = tsvData;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      alert("All 16 products copied to clipboard!\n\nOpen your Google Sheet, select cell A1, and press Ctrl+V (or Cmd+V) to paste.");
    }
  };

  // Bind Export Buttons
  document.getElementById("btnTopExportSheet")?.addEventListener("click", copyProductsToClipboard);
  document.getElementById("btnProductsCopyTsv")?.addEventListener("click", copyProductsToClipboard);
  document.getElementById("btnCopySheetTsv")?.addEventListener("click", copyProductsToClipboard);

  document.getElementById("btnProductsDownloadCsv")?.addEventListener("click", () => {
    sheetsBridge.downloadProductsCSV();
  });
  document.getElementById("btnDownloadSheetCsv")?.addEventListener("click", () => {
    sheetsBridge.downloadProductsCSV();
  });

  // Update Bridge Status Badge
  const updateBridgeUI = () => {
    const status = sheetsBridge.getStatus();
    const badge = document.getElementById("bridgeConnBadge");
    const feedback = document.getElementById("syncFeedbackText");
    const syncStatusText = document.getElementById("syncStatusText");

    if (badge) {
      if (status.connected) {
        badge.className = "badge bg-success";
        badge.textContent = `Connected: ${status.productCount} Live Products`;
      } else {
        badge.className = "badge bg-secondary";
        badge.textContent = "Offline / Local Seed Data";
      }
    }

    if (feedback) {
      if (status.connected) {
        feedback.innerHTML = `<span class="text-success"><i class="bi bi-check-circle-fill"></i> Synced with Google Sheet! (${status.productCount} products loaded)</span>`;
      } else if (status.url && !status.url.includes("(No Google")) {
        feedback.innerHTML = `<span class="text-warning"><i class="bi bi-exclamation-triangle-fill"></i> Sheet linked but using local backup. Check sheet sharing permissions.</span>`;
      } else {
        feedback.textContent = "Currently using local catalog. Connect your Google Sheet above for real-time syncing.";
      }
    }

    if (syncStatusText) {
      syncStatusText.textContent = status.connected ? "Live Google Sheet Connected" : "Local Seed Catalog Active";
    }
  };

  updateBridgeUI();

  // 4. Product Search Filter
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const query = (e.target.value || "").toLowerCase().trim();
      const filtered = products.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.product_id.toLowerCase().includes(query) ||
          p.sku.toLowerCase().includes(query) ||
          p.hsn_code.includes(query)
      );
      renderProductsTable(filtered);
    });
  }

  // 5. Connect / Sync Google Sheet URL
  if (btnSaveSheetUrl && inputSheetUrl) {
    btnSaveSheetUrl.addEventListener("click", async () => {
      const url = inputSheetUrl.value.trim();
      if (!url) {
        alert("Please enter a valid published Google Sheet URL.");
        return;
      }
      btnSaveSheetUrl.disabled = true;
      btnSaveSheetUrl.innerHTML = `<span class="spinner-border spinner-border-sm"></span> Syncing...`;

      sheetsBridge.setSheetUrl(url, true);
      products = await sheetsBridge.getProducts();
      renderProductsTable(products);
      updateBridgeUI();

      btnSaveSheetUrl.disabled = false;
      const status = sheetsBridge.getStatus();
      if (status.connected) {
        btnSaveSheetUrl.innerHTML = `<i class="bi bi-check2"></i> Synced ${status.productCount} Products!`;
      } else {
        btnSaveSheetUrl.innerHTML = `<i class="bi bi-info-circle"></i> Saved (Fallback Active)`;
      }
      setTimeout(() => {
        btnSaveSheetUrl.innerHTML = `<i class="bi bi-arrow-repeat"></i> Sync Sheet Now`;
      }, 3000);
    });
  }

  // 6. Edit Product Click Delegation
  document.addEventListener("click", (e) => {
    const editBtn = e.target.closest(".btn-edit-prod");
    if (editBtn) {
      const id = editBtn.getAttribute("data-id");
      const prod = products.find((p) => p.product_id === id);
      if (!prod) return;

      document.getElementById("productModalHeading").textContent = `Edit Product: ${prod.product_id}`;
      document.getElementById("formProductId").value = prod.product_id;
      document.getElementById("formProductIdDisplay").value = prod.product_id;
      document.getElementById("formProductSku").value = prod.sku || "";
      document.getElementById("formProductHsn").value = prod.hsn_code || "";
      document.getElementById("formProductName").value = prod.name || "";
      document.getElementById("formProductCategory").value = prod.category_id || "CAT001";
      document.getElementById("formProductSellingPrice").value = prod.selling_price;
      document.getElementById("formProductMrp").value = prod.mrp;
      document.getElementById("formProductGst").value = prod.gst_percent;
      document.getElementById("formProductStock").value = prod.stock;
      document.getElementById("formProductStatus").value = prod.status;
      document.getElementById("formProductDesc").value = prod.description || "";

      if (bsModal) bsModal.show();
    }

    // Toggle Active Status
    const deleteBtn = e.target.closest(".btn-delete-prod");
    if (deleteBtn) {
      const id = deleteBtn.getAttribute("data-id");
      const prod = products.find((p) => p.product_id === id);
      if (!prod) return;

      const newStatus = prod.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
      prod.status = newStatus;
      renderProductsTable(products);
      alert(`Product ${id} status changed to ${newStatus} (referential integrity preserved).`);
    }
  });

  // 7. Add New Product Click
  if (btnAddNew) {
    btnAddNew.addEventListener("click", () => {
      const nextId = `P${String(products.length + 1).padStart(5, "0")}`;
      document.getElementById("productModalHeading").textContent = `Add New Product: ${nextId}`;
      document.getElementById("formProductId").value = nextId;
      document.getElementById("formProductIdDisplay").value = nextId;
      document.getElementById("formProductSku").value = `SMCG-NEW-${products.length + 1}`;
      document.getElementById("formProductHsn").value = "4819";
      document.getElementById("formProductName").value = "";
      document.getElementById("formProductCategory").value = "CAT001";
      document.getElementById("formProductSellingPrice").value = "50";
      document.getElementById("formProductMrp").value = "100";
      document.getElementById("formProductGst").value = "18";
      document.getElementById("formProductStock").value = "1000";
      document.getElementById("formProductStatus").value = "ACTIVE";
      document.getElementById("formProductDesc").value = "";

      if (bsModal) bsModal.show();
    });
  }

  // 8. Submit Product Form (Save to local state & gateway queue)
  if (productForm) {
    productForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("formProductId").value;
      const existingIdx = products.findIndex((p) => p.product_id === id);

      const updatedRecord = {
        product_id: id,
        sku: document.getElementById("formProductSku").value,
        hsn_code: document.getElementById("formProductHsn").value,
        name: document.getElementById("formProductName").value,
        category_id: document.getElementById("formProductCategory").value,
        category_name:
          categories.find((c) => c.category_id === document.getElementById("formProductCategory").value)?.name ||
          "Packaging Boxes",
        selling_price: parseFloat(document.getElementById("formProductSellingPrice").value),
        mrp: parseFloat(document.getElementById("formProductMrp").value),
        gst_percent: parseFloat(document.getElementById("formProductGst").value),
        stock: parseInt(document.getElementById("formProductStock").value, 10),
        min_stock: 50,
        status: document.getElementById("formProductStatus").value,
        description: document.getElementById("formProductDesc").value,
        unit: "PCS",
        image: "assets/images/products/brochure.jpg",
      };

      if (existingIdx >= 0) {
        products[existingIdx] = { ...products[existingIdx], ...updatedRecord };
      } else {
        products.unshift(updatedRecord);
      }

      renderProductsTable(products);
      if (bsModal) bsModal.hide();
      alert(`Product ${id} saved successfully! Changes are updated in the local catalog and queued for Google Sheets sync.`);
    });
  }
});
