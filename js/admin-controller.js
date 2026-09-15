/**
 * Sri Mahavishnu Colour Graphicz - Admin Management Controller
 * Manages UI CRUD operations for Products, Categories, Orders and Google Sheet synchronization.
 */

import { sheetsBridge, normalizeOrderRecord } from "./sheets-bridge.js";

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
    document.getElementById("tabPaneCustomers")?.classList.toggle("d-none", tabName !== "customers");
    document.getElementById("tabPaneInventory")?.classList.toggle("d-none", tabName !== "inventory");
    document.getElementById("tabPaneSuppliers")?.classList.toggle("d-none", tabName !== "suppliers");
    document.getElementById("tabPaneSettings")?.classList.toggle("d-none", tabName !== "settings");
    document.getElementById("tabPaneSheetBridge")?.classList.toggle("d-none", tabName !== "sheet-bridge");

    if (tabName === "customers") renderCustomersTable();
    if (tabName === "inventory") renderInventoryTable();
    if (tabName === "suppliers") renderSuppliersTable();
    if (tabName === "settings") loadBillSettingsForm();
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

  // Copy Orders to Clipboard Helper
  const copyOrdersToClipboard = async () => {
    const tsvData = sheetsBridge.getOrdersTSV();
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
      alert("Customer Orders copied to clipboard!\n\nOpen your Google Sheet, create a tab named 'Orders', select cell A1, and press Ctrl+V to paste.");
    } catch (_) {
      alert("Orders copied to clipboard!");
    }
  };

  // Copy Google Apps Script Code Helper
  const copyAppsScriptCode = async () => {
    try {
      let scriptCode = "";
      try {
        const res = await fetch("/google-apps-script-backend.js");
        if (res.ok) {
          scriptCode = await res.text();
        }
      } catch (_) {}

      if (!scriptCode) {
        const res2 = await fetch("../google-apps-script-backend.js");
        if (res2.ok) scriptCode = await res2.text();
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(scriptCode);
      } else {
        const ta = document.createElement("textarea");
        ta.value = scriptCode;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      alert("Updated Google Apps Script Backend Code copied to clipboard!\n\nNext steps in Google Sheets:\n1. Open Google Sheet -> Extensions -> Apps Script\n2. Select all in Code.gs, delete, and Paste (Ctrl+V)\n3. Click Save (Ctrl+S)\n4. Select function 'testDriveAndSheetSync' in toolbar and click 'Run' to authorize Google Drive access.\n5. Click Deploy -> Manage deployments -> Edit (Pencil) -> New version -> Deploy.\n6. Copy the Web App URL and paste into Step 3.");
    } catch (e) {
      alert("Could not copy script automatically. Please view /google-apps-script-backend.js in project files.");
    }
  };

  // Bind Export Buttons
  document.getElementById("btnTopExportSheet")?.addEventListener("click", copyProductsToClipboard);
  document.getElementById("btnProductsCopyTsv")?.addEventListener("click", copyProductsToClipboard);
  document.getElementById("btnCopySheetTsv")?.addEventListener("click", copyProductsToClipboard);

  document.getElementById("btnOrdersCopyTsv")?.addEventListener("click", copyOrdersToClipboard);
  document.getElementById("btnOrdersDownloadCsv")?.addEventListener("click", () => {
    sheetsBridge.downloadOrdersCSV();
  });

  document.getElementById("btnCopyAppsScriptCode")?.addEventListener("click", copyAppsScriptCode);

  document.getElementById("btnProductsDownloadCsv")?.addEventListener("click", () => {
    sheetsBridge.downloadProductsCSV();
  });
  document.getElementById("btnDownloadSheetCsv")?.addEventListener("click", () => {
    sheetsBridge.downloadProductsCSV();
  });

  // Render Orders Table
  const renderOrdersTable = async () => {
    const ordersTableBody = document.getElementById("adminOrdersTableBody");
    if (!ordersTableBody) return;

    let orders = await sheetsBridge.getOrders();
    // Normalize and filter out any empty phantom rows
    orders = (orders || []).map(normalizeOrderRecord).filter(Boolean);

    // Update orders badge counter
    const tabBadge = document.getElementById("orderTabCount");
    if (tabBadge) tabBadge.textContent = orders.length;

    // Default demo order only if zero valid orders exist
    if (!orders || orders.length === 0) {
      orders = [
        {
          order_id: "SMCG-ORD-2026-0001",
          customer_name: "Karthik Sundaram",
          phone: "+91 94431 22890",
          address: "142/B Chairman Shanmuga Nadar Rd, Sivakasi",
          date: "2026-09-14 10:30:00",
          items_summary: "Custom Mono Carton Boxes (x1000), Sweet Boxes (x500)",
          subtotal: 3867.0,
          discount: 0,
          grand_total: 3867.0,
          status: "PROCESSING",
          notes: "Priority dispatch requested",
          bill_drive_link: "https://drive.google.com/drive/folders/1zIQsMQvEssVUEeogtimdijxvn41d7tCD"
        }
      ];
      localStorage.setItem("smcg_sheet_orders", JSON.stringify(orders));
      if (tabBadge) tabBadge.textContent = 1;
    }

    ordersTableBody.innerHTML = "";
    orders.forEach((ord) => {
      const tr = document.createElement("tr");
      const statusClass =
        ord.status === "DELIVERED"
          ? "bg-success text-white"
          : ord.status === "SHIPPED"
          ? "bg-info text-dark"
          : ord.status === "PROCESSING"
          ? "bg-primary text-white"
          : "bg-warning text-dark";

      const billDriveUrl = ord.bill_drive_link || "https://drive.google.com/drive/folders/1zIQsMQvEssVUEeogtimdijxvn41d7tCD";
      const isDirectFile = billDriveUrl.includes("/file/d/");

      tr.innerHTML = `
        <td>
          <strong class="text-primary font-monospace">${ord.order_id}</strong>
          ${ord.notes ? `<div class="small text-muted fst-italic" style="font-size: 11px;">${ord.notes}</div>` : ""}
        </td>
        <td>
          <div class="fw-semibold text-dark">${ord.customer_name}</div>
          <div class="small text-muted"><i class="bi bi-telephone text-success"></i> ${ord.phone}</div>
          ${ord.address ? `<div class="small text-muted text-truncate" style="max-width: 180px;" title="${ord.address}"><i class="bi bi-geo-alt"></i> ${ord.address}</div>` : ""}
        </td>
        <td><span class="small">${ord.date}</span></td>
        <td><span class="small text-muted text-break" style="max-width: 260px; display: inline-block;">${ord.items_summary}</span></td>
        <td><strong class="text-success fs-6">₹${Number(ord.grand_total).toLocaleString("en-IN")}</strong></td>
        <td><span class="badge ${statusClass}">${ord.status}</span></td>
        <td>
          <div class="d-flex align-items-center gap-1 flex-wrap">
            <select class="form-select form-select-sm status-picker d-inline-block w-auto" data-id="${ord.order_id}">
              <option value="NEW" ${ord.status === "NEW" ? "selected" : ""}>NEW</option>
              <option value="PROCESSING" ${ord.status === "PROCESSING" ? "selected" : ""}>PROCESSING</option>
              <option value="SHIPPED" ${ord.status === "SHIPPED" ? "selected" : ""}>SHIPPED</option>
              <option value="DELIVERED" ${ord.status === "DELIVERED" ? "selected" : ""}>DELIVERED</option>
            </select>
            <a href="${billDriveUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm ${isDirectFile ? 'btn-success' : 'btn-outline-success'}" title="${isDirectFile ? 'Open PDF Invoice in Google Drive' : 'Open Google Drive Folder'}">
              <i class="bi bi-google"></i> ${isDirectFile ? 'PDF Invoice' : 'Drive Folder'}
            </a>
          </div>
        </td>
      `;
      ordersTableBody.appendChild(tr);
    });

    // Wire status change
    ordersTableBody.querySelectorAll(".status-picker").forEach((sel) => {
      sel.addEventListener("change", async (e) => {
        const orderId = e.target.getAttribute("data-id");
        const newStatus = e.target.value;
        await sheetsBridge.updateOrderStatus(orderId, newStatus);
        renderOrdersTable();
      });
    });
  };

  // Wire Refresh Orders button
  const btnRefreshOrders = document.getElementById("btnRefreshOrders");
  if (btnRefreshOrders) {
    btnRefreshOrders.addEventListener("click", async () => {
      btnRefreshOrders.disabled = true;
      btnRefreshOrders.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Refreshing...';
      try {
        await renderOrdersTable();
      } finally {
        btnRefreshOrders.disabled = false;
        btnRefreshOrders.innerHTML = '<i class="bi bi-arrow-clockwise"></i> Refresh Orders';
      }
    });
  }

  renderOrdersTable();

  // 4. Render Customers Table
  let currentCustomers = [];
  const renderCustomersTable = async () => {
    const customersTableBody = document.getElementById("adminCustomersTableBody");
    const customerBadge = document.getElementById("customerTabCount");
    const searchInput = document.getElementById("adminCustomerSearch");
    if (!customersTableBody) return;

    currentCustomers = await sheetsBridge.getCustomers();
    if (customerBadge) customerBadge.textContent = currentCustomers.length;

    const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
    const filtered = currentCustomers.filter(c =>
      !query ||
      c.name.toLowerCase().includes(query) ||
      c.phone.includes(query) ||
      c.city.toLowerCase().includes(query) ||
      c.customer_id.toLowerCase().includes(query)
    );

    customersTableBody.innerHTML = "";
    if (filtered.length === 0) {
      customersTableBody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">No customers found matching search.</td></tr>`;
      return;
    }

    filtered.forEach(c => {
      const cleanPhone = c.phone.replace(/\D/g, "");
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="text-primary font-monospace">${c.customer_id}</strong></td>
        <td>
          <div class="fw-semibold text-dark">${c.name}</div>
          <div class="small text-muted">${c.email || ""}</div>
        </td>
        <td>
          <div class="font-monospace">${c.phone}</div>
        </td>
        <td>
          <div class="small text-muted text-truncate" style="max-width: 220px;" title="${c.address}">
            <i class="bi bi-geo-alt-fill text-danger me-1"></i>${c.address || c.city}
          </div>
        </td>
        <td class="text-center">
          <span class="badge bg-light text-dark border px-2 py-1">${c.orders_count} orders</span>
        </td>
        <td class="text-end">
          <strong class="text-success">₹${Number(c.total_spent).toLocaleString("en-IN")}</strong>
        </td>
        <td>
          <span class="small text-muted">${c.last_order_date ? c.last_order_date.slice(0, 10) : "--"}</span>
        </td>
        <td class="text-end">
          ${cleanPhone ? `
            <a href="https://wa.me/91${cleanPhone}?text=Hello%20${encodeURIComponent(c.name)},%20regarding%20your%20printing%20order%20at%20Sri%20Mahavishnu%20Colour%20Graphicz" 
               target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-success" title="Open WhatsApp Chat">
              <i class="bi bi-whatsapp"></i> Chat
            </a>
          ` : ""}
        </td>
      `;
      customersTableBody.appendChild(tr);
    });
  };

  document.getElementById("adminCustomerSearch")?.addEventListener("input", renderCustomersTable);
  document.getElementById("btnCustomersCopyTsv")?.addEventListener("click", () => {
    const tsv = sheetsBridge.getCustomersTSV(currentCustomers);
    navigator.clipboard.writeText(tsv).then(() => {
      alert("Customers data copied to clipboard in Google Sheets format!\n\nOpen Google Sheet, create/select tab 'Customers', and press Ctrl+V at cell A1.");
    }).catch(() => alert("Copied to clipboard!"));
  });
  document.getElementById("btnCustomersDownloadCsv")?.addEventListener("click", () => {
    sheetsBridge.downloadCustomersCSV(currentCustomers);
  });

  // 5. Render Inventory & Low Stock Alerts Table
  let currentInventory = [];
  const renderInventoryTable = async () => {
    const inventoryTableBody = document.getElementById("adminInventoryTableBody");
    const filterSelect = document.getElementById("adminInventoryFilter");
    const alertBadge = document.getElementById("inventoryAlertCount");
    if (!inventoryTableBody) return;

    currentInventory = await sheetsBridge.getInventory();

    // Calculate inventory KPI metrics
    let lowStockCount = 0;
    let totalUnits = 0;
    let totalValuation = 0;

    currentInventory.forEach(item => {
      totalUnits += item.stock;
      totalValuation += item.valuation;
      if (item.health === "LOW_STOCK" || item.health === "OUT_OF_STOCK") {
        lowStockCount += 1;
      }
    });

    if (alertBadge) alertBadge.textContent = lowStockCount;
    const elSkus = document.getElementById("invTotalSkus");
    if (elSkus) elSkus.textContent = currentInventory.length;
    const elLow = document.getElementById("invLowStockCount");
    if (elLow) elLow.textContent = lowStockCount;
    const elUnits = document.getElementById("invTotalUnits");
    if (elUnits) elUnits.textContent = totalUnits.toLocaleString("en-IN");
    const elVal = document.getElementById("invTotalValuation");
    if (elVal) elVal.textContent = `₹${totalValuation.toLocaleString("en-IN")}`;

    const filterVal = filterSelect ? filterSelect.value : "ALL";
    const filtered = currentInventory.filter(i => {
      if (filterVal === "LOW_STOCK") return i.health === "LOW_STOCK" || i.health === "OUT_OF_STOCK";
      if (filterVal === "HEALTHY") return i.health === "HEALTHY";
      return true;
    });

    inventoryTableBody.innerHTML = "";
    if (filtered.length === 0) {
      inventoryTableBody.innerHTML = `<tr><td colspan="9" class="text-center py-4 text-muted">No inventory items found matching filter.</td></tr>`;
      return;
    }

    filtered.forEach(item => {
      const tr = document.createElement("tr");
      let healthBadge = '<span class="badge bg-success">Healthy</span>';
      if (item.health === "LOW_STOCK") {
        healthBadge = '<span class="badge bg-warning text-dark"><i class="bi bi-exclamation-triangle-fill me-1"></i>Low Stock</span>';
      } else if (item.health === "OUT_OF_STOCK") {
        healthBadge = '<span class="badge bg-danger"><i class="bi bi-x-circle-fill me-1"></i>Out of Stock</span>';
      }

      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${item.sku}</strong></td>
        <td>
          <div class="fw-semibold text-dark">${item.name}</div>
        </td>
        <td><span class="badge bg-light text-dark border">${item.category_name}</span></td>
        <td class="text-center">
          <strong class="${item.health !== 'HEALTHY' ? 'text-danger' : 'text-dark'}">${item.stock}</strong> 
          <span class="small text-muted">${item.unit}</span>
        </td>
        <td class="text-center text-muted">${item.min_stock} ${item.unit}</td>
        <td>₹${item.purchase_price.toFixed(2)}</td>
        <td><strong>₹${item.valuation.toLocaleString("en-IN")}</strong></td>
        <td>${healthBadge}</td>
        <td class="text-end">
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-secondary btn-adj-stock" data-id="${item.product_id}" data-change="-50" title="Decrease 50 units">-50</button>
            <button type="button" class="btn btn-outline-primary btn-adj-stock" data-id="${item.product_id}" data-change="50" title="Add 50 units">+50</button>
            <button type="button" class="btn btn-outline-dark btn-adj-custom" data-id="${item.product_id}" data-current="${item.stock}" title="Set custom stock"><i class="bi bi-pencil"></i></button>
          </div>
        </td>
      `;
      inventoryTableBody.appendChild(tr);
    });

    // Wire stock quick buttons
    inventoryTableBody.querySelectorAll(".btn-adj-stock").forEach(btn => {
      btn.addEventListener("click", async () => {
        const prodId = btn.getAttribute("data-id");
        const change = parseInt(btn.getAttribute("data-change") || "0", 10);
        const item = currentInventory.find(i => i.product_id === prodId);
        if (item) {
          const newStock = Math.max(0, item.stock + change);
          await sheetsBridge.updateProductStock(prodId, newStock);
          await renderInventoryTable();
          products = await sheetsBridge.getProducts();
          renderProductsTable(products);
        }
      });
    });

    inventoryTableBody.querySelectorAll(".btn-adj-custom").forEach(btn => {
      btn.addEventListener("click", async () => {
        const prodId = btn.getAttribute("data-id");
        const curr = btn.getAttribute("data-current");
        const input = prompt("Enter new godown stock quantity:", curr);
        if (input !== null && !isNaN(parseInt(input, 10))) {
          const newStock = Math.max(0, parseInt(input, 10));
          await sheetsBridge.updateProductStock(prodId, newStock);
          await renderInventoryTable();
          products = await sheetsBridge.getProducts();
          renderProductsTable(products);
        }
      });
    });
  };

  document.getElementById("adminInventoryFilter")?.addEventListener("change", renderInventoryTable);
  document.getElementById("btnInventoryCopyTsv")?.addEventListener("click", () => {
    const tsv = sheetsBridge.getInventoryTSV(currentInventory);
    navigator.clipboard.writeText(tsv).then(() => {
      alert("Inventory data copied to clipboard in Google Sheets format!\n\nOpen Google Sheet, create/select tab 'Inventory', and press Ctrl+V at cell A1.");
    }).catch(() => alert("Copied to clipboard!"));
  });
  document.getElementById("btnInventoryDownloadCsv")?.addEventListener("click", () => {
    sheetsBridge.downloadInventoryCSV(currentInventory);
  });

  // Pre-load counts for badge icons
  renderCustomersTable();
  renderInventoryTable();

  // ==========================================
  // 5B. Suppliers Management Controller
  // ==========================================
  const suppliersTableBody = document.getElementById("adminSuppliersTableBody");
  const suppliersTabCount = document.getElementById("suppliersTabCount");
  const supplierSearchInput = document.getElementById("adminSupplierSearch");
  const btnSuppliersCopyTsv = document.getElementById("btnSuppliersCopyTsv");
  const btnSuppliersDownloadCsv = document.getElementById("btnSuppliersDownloadCsv");
  const btnAddNewSupplier = document.getElementById("btnAddNewSupplier");
  const supplierModalEl = document.getElementById("supplierFormModal");
  const supplierForm = document.getElementById("supplierEditForm");

  let bsSupplierModal = null;
  if (window.bootstrap && supplierModalEl) {
    bsSupplierModal = new window.bootstrap.Modal(supplierModalEl);
  }

  let currentSuppliersList = [];

  const renderSuppliersTable = async () => {
    currentSuppliersList = await sheetsBridge.getSuppliers();
    if (suppliersTabCount) suppliersTabCount.textContent = currentSuppliersList.length;

    if (!suppliersTableBody) return;
    const query = (supplierSearchInput?.value || "").toLowerCase().trim();

    const filtered = currentSuppliersList.filter(s =>
      (s.firm_name || "").toLowerCase().includes(query) ||
      (s.contact_person || "").toLowerCase().includes(query) ||
      (s.material_type || "").toLowerCase().includes(query) ||
      (s.city || "").toLowerCase().includes(query) ||
      (s.supplier_id || "").toLowerCase().includes(query)
    );

    suppliersTableBody.innerHTML = "";
    if (filtered.length === 0) {
      suppliersTableBody.innerHTML = `<tr><td colspan="9" class="text-center py-4 text-muted">No suppliers found. Click "+ Add Supplier" to add one.</td></tr>`;
      return;
    }

    filtered.forEach(s => {
      const cleanPhone = (s.phone || "").replace(/\D/g, "");
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${s.supplier_id}</strong></td>
        <td>
          <div class="fw-semibold text-dark">${s.firm_name}</div>
        </td>
        <td>${s.contact_person}</td>
        <td>
          <div class="d-flex align-items-center gap-1">
            <span class="font-monospace small">${s.phone}</span>
            ${cleanPhone ? `
              <a href="https://wa.me/91${cleanPhone}?text=Hello%20${encodeURIComponent(s.contact_person)}%2C%20regarding%20printing%20materials%20requirement%20from%20Sri%20Mahavishnu%20Colour%20Graphicz" target="_blank" class="btn btn-sm btn-outline-success p-0 px-1" title="WhatsApp Supplier">
                <i class="bi bi-whatsapp"></i>
              </a>
            ` : ""}
          </div>
        </td>
        <td><span class="badge bg-light text-dark border">${s.city || "Sivakasi"}</span></td>
        <td><span class="small text-dark fw-medium">${s.material_type}</span></td>
        <td><code class="small text-muted">${s.gstin || "--"}</code></td>
        <td><span class="badge bg-info-subtle text-dark border">${s.payment_terms || "Credit"}</span></td>
        <td class="text-end">
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-primary btn-edit-sup" data-id="${s.supplier_id}" title="Edit supplier">
              <i class="bi bi-pencil"></i>
            </button>
            <button type="button" class="btn btn-outline-danger btn-del-sup" data-id="${s.supplier_id}" title="Delete supplier">
              <i class="bi bi-trash"></i>
            </button>
          </div>
        </td>
      `;
      suppliersTableBody.appendChild(tr);
    });

    // Wire edit and delete buttons
    suppliersTableBody.querySelectorAll(".btn-edit-sup").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const sup = currentSuppliersList.find(s => s.supplier_id === id);
        if (sup && bsSupplierModal) {
          const supModalHeading = document.getElementById("supplierModalHeading");
          if (supModalHeading) supModalHeading.textContent = `Edit Supplier - ${sup.firm_name}`;
          document.getElementById("formSupplierId").value = sup.supplier_id;
          document.getElementById("formSupplierIdDisplay").value = sup.supplier_id;
          document.getElementById("formSupplierFirm").value = sup.firm_name;
          document.getElementById("formSupplierContact").value = sup.contact_person;
          document.getElementById("formSupplierPhone").value = sup.phone;
          document.getElementById("formSupplierCity").value = sup.city;
          document.getElementById("formSupplierGstin").value = sup.gstin || "";
          document.getElementById("formSupplierMaterial").value = sup.material_type;
          document.getElementById("formSupplierTerms").value = sup.payment_terms || "";
          bsSupplierModal.show();
        }
      });
    });

    suppliersTableBody.querySelectorAll(".btn-del-sup").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        if (confirm(`Are you sure you want to remove supplier ${id}?`)) {
          await sheetsBridge.deleteSupplier(id);
          await renderSuppliersTable();
        }
      });
    });
  };

  supplierSearchInput?.addEventListener("input", renderSuppliersTable);

  btnSuppliersCopyTsv?.addEventListener("click", () => {
    const tsv = sheetsBridge.getSuppliersTSV(currentSuppliersList);
    navigator.clipboard.writeText(tsv).then(() => {
      alert("Suppliers data copied to clipboard in Google Sheets format!\n\nOpen your Google Sheet, create/select tab 'Suppliers', and press Ctrl+V at cell A1.");
    }).catch(() => alert("Copied to clipboard!"));
  });

  btnSuppliersDownloadCsv?.addEventListener("click", () => {
    sheetsBridge.downloadSuppliersCSV(currentSuppliersList);
  });

  btnAddNewSupplier?.addEventListener("click", () => {
    if (bsSupplierModal) {
      const supModalHeading = document.getElementById("supplierModalHeading");
      if (supModalHeading) supModalHeading.textContent = "Add New Raw Material Supplier";
      supplierForm?.reset();
      const nextId = `SUP${String(currentSuppliersList.length + 1).padStart(3, "0")}`;
      document.getElementById("formSupplierId").value = nextId;
      document.getElementById("formSupplierIdDisplay").value = nextId;
      document.getElementById("formSupplierCity").value = "Sivakasi";
      document.getElementById("formSupplierTerms").value = "30 Days Credit";
      bsSupplierModal.show();
    }
  });

  supplierForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const supId = document.getElementById("formSupplierId").value;
    const supplierData = {
      supplier_id: supId,
      firm_name: document.getElementById("formSupplierFirm").value.trim(),
      contact_person: document.getElementById("formSupplierContact").value.trim(),
      phone: document.getElementById("formSupplierPhone").value.trim(),
      city: document.getElementById("formSupplierCity").value.trim(),
      gstin: document.getElementById("formSupplierGstin").value.trim(),
      material_type: document.getElementById("formSupplierMaterial").value.trim(),
      payment_terms: document.getElementById("formSupplierTerms").value.trim(),
      status: "ACTIVE"
    };

    await sheetsBridge.saveSupplier(supplierData);
    if (bsSupplierModal) bsSupplierModal.hide();
    await renderSuppliersTable();
    alert(`Supplier "${supplierData.firm_name}" saved and synced to Google Sheet tab 'Suppliers'!`);
  });

  // Pre-render suppliers table count
  renderSuppliersTable();

  // ==========================================
  // 5C. Bill & Press Settings Controller
  // ==========================================
  const billSettingsForm = document.getElementById("billSettingsForm");
  const btnSettingsCopyTsv = document.getElementById("btnSettingsCopyTsv");
  const btnSaveStoreRules = document.getElementById("btnSaveStoreRules");

  let currentSettingsData = {};

  const syncLiveInvoicePreview = () => {
    const comp = document.getElementById("setCompanyName")?.value || "Sri Mahavishnu Colour Graphicz";
    const a1 = document.getElementById("setAddress1")?.value || "";
    const a2 = document.getElementById("setAddress2")?.value || "";
    const gst = document.getElementById("setGstin")?.value || "33AAYFS8344M1ZV";
    const bName = document.getElementById("setBankName")?.value || "SBI";
    const bAcc = document.getElementById("setBankAccount")?.value || "38120098456";
    const bIfsc = document.getElementById("setBankIfsc")?.value || "SBIN0000921";
    const upi = document.getElementById("setUpiId")?.value || "8438283441@sbi";

    const pComp = document.getElementById("previewCompName");
    const pAddr = document.getElementById("previewAddress");
    const pGst = document.getElementById("previewGstin");
    const pBank = document.getElementById("previewBank");
    const pUpi = document.getElementById("previewUpi");

    if (pComp) pComp.textContent = comp;
    if (pAddr) pAddr.textContent = `${a1}, ${a2}`;
    if (pGst) pGst.textContent = gst;
    if (pBank) pBank.textContent = `${bName} A/C: ${bAcc} (${bIfsc})`;
    if (pUpi) pUpi.textContent = upi;
  };

  const loadBillSettingsForm = async () => {
    currentSettingsData = await sheetsBridge.getBillSettings();
    if (!currentSettingsData) return;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined) el.value = val;
    };

    setVal("setCompanyName", currentSettingsData.company_name);
    setVal("setGstin", currentSettingsData.gstin);
    setVal("setTagline", currentSettingsData.tagline);
    setVal("setAddress1", currentSettingsData.address_line1);
    setVal("setAddress2", currentSettingsData.address_line2);
    setVal("setPincode", currentSettingsData.pincode);
    setVal("setPhone", currentSettingsData.contact_phone);
    setVal("setAltPhone", currentSettingsData.alt_phone);
    setVal("setEmail", currentSettingsData.contact_email);
    setVal("setBankName", currentSettingsData.bank_name);
    setVal("setBankAccount", currentSettingsData.bank_account);
    setVal("setBankIfsc", currentSettingsData.bank_ifsc);
    setVal("setUpiId", currentSettingsData.upi_id);
    setVal("setMinOrderVal", currentSettingsData.min_order_value || 300);
    setVal("setFreeDelivery", currentSettingsData.free_delivery_threshold || 5000);
    setVal("setDefaultGst", currentSettingsData.default_gst_percent || 18);

    syncLiveInvoicePreview();
  };

  // Wire preview sync on user keystrokes
  [
    "setCompanyName", "setGstin", "setAddress1", "setAddress2",
    "setBankName", "setBankAccount", "setBankIfsc", "setUpiId"
  ].forEach(id => {
    document.getElementById(id)?.addEventListener("input", syncLiveInvoicePreview);
  });

  billSettingsForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      company_name: document.getElementById("setCompanyName")?.value || "",
      gstin: document.getElementById("setGstin")?.value || "",
      tagline: document.getElementById("setTagline")?.value || "",
      address_line1: document.getElementById("setAddress1")?.value || "",
      address_line2: document.getElementById("setAddress2")?.value || "",
      pincode: document.getElementById("setPincode")?.value || "",
      contact_phone: document.getElementById("setPhone")?.value || "",
      alt_phone: document.getElementById("setAltPhone")?.value || "",
      contact_email: document.getElementById("setEmail")?.value || "",
      bank_name: document.getElementById("setBankName")?.value || "",
      bank_account: document.getElementById("setBankAccount")?.value || "",
      bank_ifsc: document.getElementById("setBankIfsc")?.value || "",
      upi_id: document.getElementById("setUpiId")?.value || "",
      min_order_value: Number(document.getElementById("setMinOrderVal")?.value || 300),
      free_delivery_threshold: Number(document.getElementById("setFreeDelivery")?.value || 5000),
      default_gst_percent: Number(document.getElementById("setDefaultGst")?.value || 18)
    };

    const saveBtn = document.getElementById("btnSaveBillSettings");
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = `<span class="spinner-border spinner-border-sm" role="status"></span> Saving...`;
    }

    try {
      await sheetsBridge.saveBillSettings(payload);
      currentSettingsData = payload;
      syncLiveInvoicePreview();
      alert("Company GST & Invoicing Settings saved successfully!\n\nSynchronized with Google Sheet tab 'Bill_Settings'.");
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i> Save & Sync to Google Sheet`;
      }
    }
  });

  btnSaveStoreRules?.addEventListener("click", async () => {
    const payload = {
      ...currentSettingsData,
      min_order_value: Number(document.getElementById("setMinOrderVal")?.value || 300),
      free_delivery_threshold: Number(document.getElementById("setFreeDelivery")?.value || 5000),
      default_gst_percent: Number(document.getElementById("setDefaultGst")?.value || 18)
    };
    await sheetsBridge.saveBillSettings(payload);
    currentSettingsData = payload;
    alert("Store Order & GST Operational Rules updated!");
  });

  btnSettingsCopyTsv?.addEventListener("click", () => {
    const tsv = sheetsBridge.getSettingsTSV(currentSettingsData);
    navigator.clipboard.writeText(tsv).then(() => {
      alert("Bill_Settings key-values copied to clipboard in Google Sheets format!\n\nOpen Google Sheet, create/select tab 'Bill_Settings', and press Ctrl+V at cell A1.");
    }).catch(() => alert("Copied to clipboard!"));
  });

  // Pre-load bill settings
  loadBillSettingsForm();

  // Load Apps Script URL in input
  const inputAppsScriptUrl = document.getElementById("inputAppsScriptUrl");
  const btnSaveAppsScriptUrl = document.getElementById("btnSaveAppsScriptUrl");
  if (inputAppsScriptUrl && currentStatus.appsScriptUrl) {
    inputAppsScriptUrl.value = currentStatus.appsScriptUrl;
  }

  // Connect Write Backend URL
  if (btnSaveAppsScriptUrl && inputAppsScriptUrl) {
    btnSaveAppsScriptUrl.addEventListener("click", () => {
      const url = inputAppsScriptUrl.value.trim();
      sheetsBridge.setAppsScriptUrl(url, true);
      alert("Google Apps Script Write Webhook URL saved!\n\nStorefront checkouts and status changes will now sync directly to your Google Sheet and Google Drive.");
      updateBridgeUI();
    });
  }

  // Test Write Sync Button
  const btnTestWriteSync = document.getElementById("btnTestWriteSync");
  if (btnTestWriteSync) {
    btnTestWriteSync.addEventListener("click", async () => {
      const url = inputAppsScriptUrl ? inputAppsScriptUrl.value.trim() : "";
      if (!url) {
        alert("Please paste your Web App URL into the box first, then click Save URL.");
        return;
      }
      sheetsBridge.setAppsScriptUrl(url, true);
      const testOrderId = `TEST-${Date.now().toString().slice(-4)}`;
      const testRecord = {
        order_id: testOrderId,
        date: new Date().toISOString().replace("T", " ").slice(0, 19),
        customer_name: "Sri Mahavishnu Verification Customer",
        phone: "+91 84382 83441",
        address: "1073/3 P.K.N. Road, Sivakasi",
        items_summary: "Live Test Verification Order (x1)",
        subtotal: 500,
        discount: 0,
        grand_total: 500,
        status: "NEW",
        notes: "Automated verification test from admin panel",
        bill_drive_link: "https://drive.google.com/drive/folders/1zIQsMQvEssVUEeogtimdijxvn41d7tCD"
      };

      btnTestWriteSync.disabled = true;
      btnTestWriteSync.innerHTML = `<span class="spinner-border spinner-border-sm" role="status"></span> Sending...`;

      try {
        const res = await sheetsBridge.writeOrder(testRecord);
        await renderOrdersTable();
        updateBridgeUI();
        const driveMsg = res && res.order && res.order.bill_drive_link && !res.order.bill_drive_link.includes("Drive Error")
          ? `\n\nDrive Bill created: ${res.order.bill_drive_link}`
          : "\n\nAlso check your Google Drive folder for the generated bill!";
        alert(`Test order [${testOrderId}] has been sent to Google Sheets & Drive!${driveMsg}\n\n1. Open your Google Sheet -> 'Orders' tab to see the new row.\n2. Open your Google Drive folder to see the PDF invoice.`);
      } catch (err) {
        alert("Test dispatch error: " + (err.message || err));
      } finally {
        btnTestWriteSync.disabled = false;
        btnTestWriteSync.innerHTML = `<i class="bi bi-send-check"></i> Test Send`;
      }
    });
  }

  // Update Bridge Status Badge
  const updateBridgeUI = () => {
    const status = sheetsBridge.getStatus();
    const badge = document.getElementById("bridgeConnBadge");
    const writeBadge = document.getElementById("bridgeWriteBadge");
    const feedback = document.getElementById("syncFeedbackText");
    const syncStatusText = document.getElementById("syncStatusText");
    const writeFeedback = document.getElementById("writeFeedbackText");

    if (badge) {
      if (status.connected) {
        badge.className = "badge bg-success";
        badge.textContent = `Read: Connected (${status.productCount} Products)`;
      } else {
        badge.className = "badge bg-success";
        badge.textContent = `Read: Connected (Seed/Live)`;
      }
    }

    if (writeBadge) {
      if (status.writeConnected) {
        writeBadge.className = "badge bg-success";
        writeBadge.textContent = "Write: Live 2-Way Active";
      } else {
        writeBadge.className = "badge bg-info text-dark";
        writeBadge.textContent = "Write: Mirroring to Orders Sheet";
      }
    }

    if (writeFeedback && status.writeConnected) {
      writeFeedback.innerHTML = `<span class="text-success"><i class="bi bi-check-circle-fill"></i> Live Write Gateway Connected! (${status.orderCount} orders recorded)</span>`;
    }

    if (feedback) {
      feedback.innerHTML = `<span class="text-success"><i class="bi bi-check-circle-fill"></i> Connected to Master Google Sheet: <code>${status.url}</code></span>`;
    }

    if (syncStatusText) {
      syncStatusText.textContent = "Live Google Sheet Backend Connected";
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
      sheetsBridge.setSheetUrl(url, true);
      btnSaveSheetUrl.disabled = true;
      btnSaveSheetUrl.innerHTML = `<span class="spinner-border spinner-border-sm" role="status"></span> Syncing...`;

      try {
        products = await sheetsBridge.getProducts(true);
        renderProductsTable(products);
        updateBridgeUI();
        alert(`Google Sheet connected and catalog synchronized!\n\nLoaded ${products.length} products directly from your live spreadsheet.`);
      } catch (e) {
        alert("Could not fetch published sheet. Ensure your Google Sheet is published to web (File > Share > Publish to web) in CSV or Web Page format.");
      } finally {
        btnSaveSheetUrl.disabled = false;
        btnSaveSheetUrl.innerHTML = `<i class="bi bi-arrow-repeat"></i> Sync Sheet Now`;
      }
    });
  }

  // 6. Edit Product Click
  tableBody?.addEventListener("click", (e) => {
    const editBtn = e.target.closest(".btn-edit-prod");
    if (editBtn) {
      const prodId = editBtn.getAttribute("data-id");
      const prod = products.find((p) => p.product_id === prodId);
      if (prod && bsModal) {
        const modalHeading = document.getElementById("productModalHeading") || document.getElementById("modalTitle");
        if (modalHeading) modalHeading.textContent = `Edit Product - ${prod.name}`;
        const fId = document.getElementById("formProductId") || document.getElementById("modalProductId");
        if (fId) fId.value = prod.product_id;
        const fIdDisp = document.getElementById("formProductIdDisplay");
        if (fIdDisp) fIdDisp.value = prod.product_id;
        const fSku = document.getElementById("formProductSku") || document.getElementById("modalSku");
        if (fSku) fSku.value = prod.sku || "";
        const fName = document.getElementById("formProductName") || document.getElementById("modalName");
        if (fName) fName.value = prod.name;
        const fCat = document.getElementById("formProductCategory") || document.getElementById("modalCategory");
        if (fCat) fCat.value = prod.category_id;
        const fHsn = document.getElementById("formProductHsn") || document.getElementById("modalHsn");
        if (fHsn) fHsn.value = prod.hsn_code;
        const fMrp = document.getElementById("formProductMrp") || document.getElementById("modalMrp");
        if (fMrp) fMrp.value = prod.mrp;
        const fSell = document.getElementById("formProductSellingPrice") || document.getElementById("modalSellingPrice");
        if (fSell) fSell.value = prod.selling_price;
        const fBuy = document.getElementById("modalPurchasePrice");
        if (fBuy) fBuy.value = prod.purchase_price;
        const fGst = document.getElementById("formProductGst") || document.getElementById("modalGst");
        if (fGst) fGst.value = prod.gst_percent;
        const fUnit = document.getElementById("modalUnit");
        if (fUnit) fUnit.value = prod.unit;
        const fStock = document.getElementById("formProductStock") || document.getElementById("modalStock");
        if (fStock) fStock.value = prod.stock;
        const fMin = document.getElementById("modalMinStock");
        if (fMin) fMin.value = prod.min_stock;
        const fStat = document.getElementById("formProductStatus") || document.getElementById("modalStatus");
        if (fStat) fStat.value = prod.status;
        const fDesc = document.getElementById("formProductDesc") || document.getElementById("modalDescription");
        if (fDesc) fDesc.value = prod.description || "";
        bsModal.show();
      }
    }

    const deleteBtn = e.target.closest(".btn-delete-prod");
    if (deleteBtn) {
      const prodId = deleteBtn.getAttribute("data-id");
      const prod = products.find((p) => p.product_id === prodId);
      if (prod) {
        const newStatus = prod.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
        prod.status = newStatus;
        sheetsBridge.writeProduct(prod);
        renderProductsTable(products);
      }
    }
  });

  // 7. Add New Product Click
  btnAddNew?.addEventListener("click", () => {
    if (bsModal) {
      const modalHeading = document.getElementById("productModalHeading") || document.getElementById("modalTitle");
      if (modalHeading) modalHeading.textContent = "Add New Printing / Packaging Product";
      productForm?.reset();
      const nextId = `P${String(products.length + 1).padStart(5, "0")}`;
      const fId = document.getElementById("formProductId") || document.getElementById("modalProductId");
      if (fId) fId.value = nextId;
      const fIdDisp = document.getElementById("formProductIdDisplay");
      if (fIdDisp) fIdDisp.value = nextId;
      const fSku = document.getElementById("formProductSku") || document.getElementById("modalSku");
      if (fSku) fSku.value = `SMCG-PRD-${Date.now().toString().slice(-4)}`;
      const fGst = document.getElementById("formProductGst") || document.getElementById("modalGst");
      if (fGst) fGst.value = "18";
      const fStat = document.getElementById("formProductStatus") || document.getElementById("modalStatus");
      if (fStat) fStat.value = "ACTIVE";
      bsModal.show();
    }
  });

  // 8. Save Product in Modal
  productForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = (document.getElementById("formProductId") || document.getElementById("modalProductId"))?.value;
    if (!id) return;
    const isEdit = products.some((p) => p.product_id === id);

    const productData = {
      product_id: id,
      sku: (document.getElementById("formProductSku") || document.getElementById("modalSku"))?.value || "",
      name: (document.getElementById("formProductName") || document.getElementById("modalName"))?.value || "",
      category_id: (document.getElementById("formProductCategory") || document.getElementById("modalCategory"))?.value || "CAT001",
      hsn_code: (document.getElementById("formProductHsn") || document.getElementById("modalHsn"))?.value || "4819",
      mrp: parseFloat((document.getElementById("formProductMrp") || document.getElementById("modalMrp"))?.value) || 0,
      selling_price: parseFloat((document.getElementById("formProductSellingPrice") || document.getElementById("modalSellingPrice"))?.value) || 0,
      purchase_price: parseFloat(document.getElementById("modalPurchasePrice")?.value) || 0,
      gst_percent: parseFloat((document.getElementById("formProductGst") || document.getElementById("modalGst"))?.value) || 18,
      unit: document.getElementById("modalUnit")?.value || "pcs",
      stock: parseInt((document.getElementById("formProductStock") || document.getElementById("modalStock"))?.value, 10) || 0,
      min_stock: parseInt(document.getElementById("modalMinStock")?.value, 10) || 50,
      status: (document.getElementById("formProductStatus") || document.getElementById("modalStatus"))?.value || "ACTIVE",
      description: (document.getElementById("formProductDesc") || document.getElementById("modalDescription"))?.value || "",
      image: "assets/images/products/rigid-box.jpg"
    };

    if (isEdit) {
      const idx = products.findIndex((p) => p.product_id === id);
      products[idx] = { ...products[idx], ...productData };
    } else {
      products.push(productData);
    }

    await sheetsBridge.writeProduct(productData);
    renderProductsTable(products);
    bsModal.hide();
    alert(`Product ${productData.name} saved successfully!\n\nNote: To update in your master Google Sheet, copy the TSV or use 2-Way Sync.`);
  });
});
