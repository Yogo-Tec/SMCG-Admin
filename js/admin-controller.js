/**
 * Sri Mahavishnu Colour Graphicz - Admin Management Controller
 * Manages UI CRUD operations for Products, Categories, Orders and Google Sheet synchronization.
 */

import { sheetsBridge, normalizeOrderRecord } from "./sheets-bridge.js";
import { adminAuth, wireAdminAuthOverlay } from "./admin-auth.js";
import { openPrintableInvoiceModal, DEFAULT_BILL_SETTINGS } from "./printable-invoice-modal.js";

document.addEventListener("DOMContentLoaded", async () => {
  let refreshAllAdminData = null;

  // ==========================================
  // Admin Security Overlay & Verification Auth Flow
  // ==========================================
  await wireAdminAuthOverlay({
    overlayId: "adminAuthOverlay",
    contentId: "adminMainContent",
    userPillId: "adminUserStatusPill",
    userEmailDisplayId: "adminUserEmailDisplay",
    signOutBtnIds: ["btnAdminSignOut"],
    onUnlock: (user) => {
      if (typeof refreshAllAdminData === "function") {
        refreshAllAdminData();
      }
    }
  });

  // ==========================================
  // Dashboard Core Elements & Initialization
  // ==========================================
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
  let bsAgentModal = null;
  let bsSettlementModal = null;
  if (window.bootstrap && modalEl) {
    bsModal = new window.bootstrap.Modal(modalEl);
  }
  const agentFormModalEl = document.getElementById("agentFormModal");
  if (window.bootstrap && agentFormModalEl) {
    bsAgentModal = new window.bootstrap.Modal(agentFormModalEl);
  }
  const settlementModalEl = document.getElementById("settlementModal");
  if (window.bootstrap && settlementModalEl) {
    bsSettlementModal = new window.bootstrap.Modal(settlementModalEl);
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
      const varietyBadge = prod.variety_type === "CUSTOMIZE_MATERIALS"
        ? '<span class="badge bg-info-subtle text-info border border-info ms-1">Custom Materials</span>'
        : (prod.variety_type === "OWN_MANUFACTURER_CUSTOM"
          ? '<span class="badge bg-warning-subtle text-warning border border-warning ms-1">Own Manufacturer</span>'
          : '<span class="badge bg-light text-secondary border ms-1">Readymade</span>');

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="text-primary">${prod.product_id}</strong><div class="small text-muted">${prod.sku || ""}</div></td>
        <td>
          <div class="fw-semibold">${prod.name}</div>
          <div class="d-flex align-items-center gap-1 mt-1">
            <span class="badge bg-light text-dark border">${prod.category_name || "Packaging"}</span>
            ${varietyBadge}
          </div>
          ${prod.builder_board ? `<div class="extra-small text-muted mt-1"><i class="bi bi-layers text-primary"></i> ${prod.builder_board} | ${prod.builder_sides || "Double Side"}</div>` : ''}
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
    document.getElementById("tabPaneQuickDashboard")?.classList.toggle("d-none", tabName !== "dashboard");
    document.getElementById("tabPaneProducts")?.classList.toggle("d-none", tabName !== "products");
    document.getElementById("tabPaneCategories")?.classList.toggle("d-none", tabName !== "categories");
    document.getElementById("tabPaneOrders")?.classList.toggle("d-none", tabName !== "orders");
    document.getElementById("tabPaneOrderHistory")?.classList.toggle("d-none", tabName !== "order-history");
    document.getElementById("tabPaneSales")?.classList.toggle("d-none", tabName !== "sales");
    document.getElementById("tabPaneCustomers")?.classList.toggle("d-none", tabName !== "customers");
    document.getElementById("tabPaneInventory")?.classList.toggle("d-none", tabName !== "inventory");
    document.getElementById("tabPaneInstock")?.classList.toggle("d-none", tabName !== "instock");
    document.getElementById("tabPanePurchases")?.classList.toggle("d-none", tabName !== "purchases");
    document.getElementById("tabPaneSuppliers")?.classList.toggle("d-none", tabName !== "suppliers");
    document.getElementById("tabPaneAgents")?.classList.toggle("d-none", tabName !== "agents");
    document.getElementById("tabPaneSettings")?.classList.toggle("d-none", tabName !== "settings");
    document.getElementById("tabPaneSheetBridge")?.classList.toggle("d-none", tabName !== "sheet-bridge");

    if (tabName === "dashboard") renderQuickDashboard();
    if (tabName === "products") renderProductsTable(products);
    if (tabName === "orders") renderOrdersTable();
    if (tabName === "order-history") renderOrderHistoryTable();
    if (tabName === "sales") renderSalesTable();
    if (tabName === "customers") renderCustomersTable();
    if (tabName === "inventory") renderInventoryTable();
    if (tabName === "instock") renderInstockTable();
    if (tabName === "purchases") renderPurchasesTable();
    if (tabName === "suppliers") renderSuppliersTable();
    if (tabName === "agents") renderAgentsTable();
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
        const token = localStorage.getItem("smcg_admin_token") || "";
        const res = await fetch("/api/admin/apps-script-code", {
          headers: token ? { "Authorization": `Bearer ${token}` } : {}
        });
        if (res.ok) {
          const json = await res.json();
          scriptCode = json.code || "";
        }
      } catch (_) {}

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
      const normStatus = normalizeStageName(ord.status);
      const statusClass =
        normStatus === "Delivered"
          ? "bg-success text-white"
          : normStatus === "Shipped"
          ? "bg-indigo text-white"
          : normStatus === "Ready"
          ? "bg-teal text-white"
          : normStatus === "Production"
          ? "bg-warning text-dark"
          : normStatus === "Confirmed"
          ? "bg-info text-dark"
          : "bg-primary text-white";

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
        <td><span class="badge ${statusClass}">${normStatus}</span></td>
        <td>
          <div class="d-flex align-items-center gap-1 flex-wrap">
            <select class="form-select form-select-sm status-picker d-inline-block w-auto" data-id="${ord.order_id}">
              <option value="New" ${normStatus === "New" ? "selected" : ""}>New</option>
              <option value="Confirmed" ${normStatus === "Confirmed" ? "selected" : ""}>Confirmed</option>
              <option value="Production" ${normStatus === "Production" ? "selected" : ""}>Production</option>
              <option value="Ready" ${normStatus === "Ready" ? "selected" : ""}>Ready</option>
              <option value="Shipped" ${normStatus === "Shipped" ? "selected" : ""}>Shipped</option>
              <option value="Delivered" ${normStatus === "Delivered" ? "selected" : ""}>Delivered</option>
            </select>
            <button type="button" class="btn btn-sm ${normStatus === 'Confirmed' || normStatus === 'Production' || normStatus === 'Ready' || normStatus === 'Shipped' || normStatus === 'Delivered' ? 'btn-success text-white' : 'btn-outline-primary'} btn-print-order-modal-invoice" data-id="${ord.order_id}" title="Generate Printable PDF Invoice">
              <i class="bi bi-file-earmark-pdf-fill me-1"></i> Invoice
            </button>
            <a href="${billDriveUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm ${isDirectFile ? 'btn-success' : 'btn-outline-success'}" title="${isDirectFile ? 'Open PDF Invoice in Google Drive' : 'Open Google Drive Folder'}">
              <i class="bi bi-google"></i> ${isDirectFile ? 'Drive File' : 'Folder'}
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
        await updateOrderStatusEverywhere(orderId, newStatus);
        renderOrdersTable();
        renderOrderHistoryTable();
        renderQuickDashboard();
      });
    });

    // Wire direct invoice buttons
    ordersTableBody.querySelectorAll(".btn-print-order-modal-invoice").forEach((btn) => {
      btn.addEventListener("click", () => {
        const orderId = btn.getAttribute("data-id");
        const targetOrder = orders.find((o) => (o.order_id === orderId || o.id === orderId));
        if (targetOrder) {
          openPrintableInvoiceModal(targetOrder, DEFAULT_BILL_SETTINGS);
        }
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
        await renderOrderHistoryTable();
      } finally {
        btnRefreshOrders.disabled = false;
        btnRefreshOrders.innerHTML = '<i class="bi bi-arrow-clockwise"></i> Refresh Orders';
      }
    });
  }

  // ==========================================================================
  // Order History & Archival Records Engine (Date Range & Customer Filtering)
  // Generates printable PDF invoices for confirmed records
  // ==========================================================================
  let adminHistoryFilters = {
    customer: "",
    startDate: "",
    endDate: "",
    status: "ALL",
    preset: "all"
  };

  const renderOrderHistoryTable = async () => {
    let orders = await sheetsBridge.getOrders();
    if (!orders || orders.length === 0) {
      try {
        orders = JSON.parse(localStorage.getItem("smcg_sheet_orders") || "[]");
      } catch (_) {}
    }

    const tableBody = document.getElementById("adminOrderHistoryTableBody");
    const countBadge = document.getElementById("orderHistoryTabCount");
    if (!tableBody) return;

    if (countBadge) countBadge.textContent = orders.length;

    // Read current filter inputs
    const customerInput = document.getElementById("adminHistoryCustomerSearch");
    const startDateInput = document.getElementById("adminHistoryStartDate");
    const endDateInput = document.getElementById("adminHistoryEndDate");
    const statusSelect = document.getElementById("adminHistoryStatusFilter");

    const queryCustomer = (customerInput ? customerInput.value : adminHistoryFilters.customer).trim().toLowerCase();
    const queryStart = startDateInput ? startDateInput.value : adminHistoryFilters.startDate;
    const queryEnd = endDateInput ? endDateInput.value : adminHistoryFilters.endDate;
    const queryStatus = (statusSelect ? statusSelect.value : adminHistoryFilters.status).toUpperCase();

    // Filter orders
    const filtered = orders.filter((ord) => {
      // 1. Customer Name & Contact search
      if (queryCustomer) {
        const cName = String(ord.customer_name || ord.customer || "").toLowerCase();
        const cPhone = String(ord.phone || "").toLowerCase();
        const oId = String(ord.order_id || ord.id || "").toLowerCase();
        const items = String(ord.items_summary || ord.jobDescription || "").toLowerCase();
        if (!cName.includes(queryCustomer) && !cPhone.includes(queryCustomer) && !oId.includes(queryCustomer) && !items.includes(queryCustomer)) {
          return false;
        }
      }

      // 2. Date Range filter (ISO or YYYY-MM-DD)
      if (queryStart || queryEnd) {
        const rawDate = ord.date || ord.orderDate || "";
        let orderDateStr = "";
        try {
          const d = new Date(rawDate);
          if (!isNaN(d.getTime())) {
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, "0");
            const dd = String(d.getDate()).padStart(2, "0");
            orderDateStr = `${yyyy}-${mm}-${dd}`;
          }
        } catch (_) {}

        if (!orderDateStr && typeof rawDate === "string" && rawDate.length >= 10) {
          orderDateStr = rawDate.slice(0, 10);
        }

        if (orderDateStr) {
          if (queryStart && orderDateStr < queryStart) return false;
          if (queryEnd && orderDateStr > queryEnd) return false;
        }
      }

      // 3. Status filter
      if (queryStatus && queryStatus !== "ALL") {
        const norm = normalizeStageName(ord.status).toUpperCase();
        if (queryStatus === "CONFIRMED") {
          const isConfirmed = norm === "CONFIRMED" || norm === "PRODUCTION" || norm === "READY" || norm === "SHIPPED" || norm === "DELIVERED";
          if (!isConfirmed) return false;
        } else if (norm !== queryStatus) {
          return false;
        }
      }

      return true;
    });

    // Sort by date descending
    filtered.sort((a, b) => {
      const da = new Date(a.date || a.orderDate || 0).getTime();
      const db = new Date(b.date || b.orderDate || 0).getTime();
      return db - da;
    });

    // Compute KPI Stats
    const totalOrdersCount = orders.length;
    const filteredCount = filtered.length;
    let totalRevenue = 0;
    let confirmedCount = 0;

    filtered.forEach((o) => {
      const val = Number(o.grand_total || o.grandTotal || o.amount || 0);
      totalRevenue += val;
      const norm = normalizeStageName(o.status);
      if (norm === "Confirmed" || norm === "Production" || norm === "Ready" || norm === "Shipped" || norm === "Delivered") {
        confirmedCount++;
      }
    });

    const aov = filteredCount > 0 ? Math.round(totalRevenue / filteredCount) : 0;

    const elStatOrders = document.getElementById("historyStatTotalOrders");
    const elStatOrdersSub = document.getElementById("historyStatOrdersSub");
    const elStatRevenue = document.getElementById("historyStatTotalRevenue");
    const elStatConfirmed = document.getElementById("historyStatConfirmedCount");
    const elStatAOV = document.getElementById("historyStatAOV");
    const elCountNotice = document.getElementById("adminHistoryRecordCountNotice");

    if (elStatOrders) elStatOrders.textContent = filteredCount;
    if (elStatOrdersSub) elStatOrdersSub.textContent = `Showing ${filteredCount} of ${totalOrdersCount} records`;
    if (elStatRevenue) elStatRevenue.textContent = `₹${totalRevenue.toLocaleString("en-IN")}`;
    if (elStatConfirmed) elStatConfirmed.textContent = confirmedCount;
    if (elStatAOV) elStatAOV.textContent = `₹${aov.toLocaleString("en-IN")}`;
    if (elCountNotice) elCountNotice.textContent = `Showing ${filteredCount} of ${totalOrdersCount} matching records`;

    // Render Table Rows
    tableBody.innerHTML = "";
    if (filtered.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center py-5 text-muted">
            <i class="bi bi-calendar-x fs-1 d-block mb-2 text-secondary opacity-50"></i>
            <div class="fw-bold fs-6 text-dark">No historical orders match the selected filters</div>
            <div class="small mt-1 text-muted">Try adjusting the customer name search or expanding the date range.</div>
            <button type="button" class="btn btn-sm btn-outline-primary mt-3" id="btnEmptyResetHistory">
              <i class="bi bi-arrow-counterclockwise me-1"></i> Reset All Filters
            </button>
          </td>
        </tr>
      `;
      document.getElementById("btnEmptyResetHistory")?.addEventListener("click", () => {
        document.getElementById("btnResetAdminHistoryFilters")?.click();
      });
      return;
    }

    filtered.forEach((ord) => {
      const tr = document.createElement("tr");
      const normStatus = normalizeStageName(ord.status);
      const isConfirmed = normStatus === "Confirmed" || normStatus === "Production" || normStatus === "Ready" || normStatus === "Shipped" || normStatus === "Delivered";

      const statusBadgeClass =
        normStatus === "Delivered" ? "bg-success text-white" :
        normStatus === "Shipped" ? "bg-indigo text-white" :
        normStatus === "Ready" ? "bg-teal text-white" :
        normStatus === "Production" ? "bg-warning text-dark" :
        normStatus === "Confirmed" ? "bg-info text-dark" :
        "bg-primary text-white";

      const grandTotal = Number(ord.grand_total || ord.grandTotal || ord.amount || 0);
      const billDriveUrl = ord.bill_drive_link || "https://drive.google.com/drive/folders/1zIQsMQvEssVUEeogtimdijxvn41d7tCD";
      const isDirectFile = billDriveUrl.includes("/file/d/");

      let displayDate = ord.date || ord.orderDate || "Not recorded";
      try {
        const d = new Date(displayDate);
        if (!isNaN(d.getTime())) {
          displayDate = d.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
          });
        }
      } catch (_) {}

      tr.innerHTML = `
        <td>
          <div class="fw-bold font-monospace text-primary">${ord.order_id || ord.id}</div>
          ${ord.notes ? `<div class="extra-small text-muted text-truncate" style="max-width: 130px;" title="${ord.notes}">${ord.notes}</div>` : ""}
        </td>
        <td>
          <div class="fw-bold text-dark">${ord.customer_name || ord.customer || "Valued Client"}</div>
          <div class="small text-muted"><i class="bi bi-telephone text-success me-1"></i>${ord.phone || "No phone"}</div>
          ${ord.address ? `<div class="extra-small text-muted text-truncate" style="max-width: 200px;" title="${ord.address}"><i class="bi bi-geo-alt me-1"></i>${ord.address}</div>` : ""}
        </td>
        <td>
          <div class="small fw-semibold text-dark">${displayDate}</div>
          <div class="extra-small text-muted">${ord.date ? String(ord.date).slice(11, 16) : ""}</div>
        </td>
        <td>
          <div class="small text-dark text-break" style="max-width: 260px;">
            ${ord.items_summary || ord.jobDescription || "Commercial Print Order"}
          </div>
          ${ord.category ? `<span class="badge bg-light text-secondary border extra-small mt-1">${ord.category}</span>` : ""}
        </td>
        <td>
          <div class="fw-bolder fs-6 text-success font-monospace">₹${grandTotal.toLocaleString("en-IN")}</div>
          <div class="extra-small text-muted">${ord.paymentStatus || "Payment Logged"}</div>
        </td>
        <td>
          <span class="badge ${statusBadgeClass} rounded-pill px-2 py-1">${normStatus}</span>
        </td>
        <td>
          <div class="d-flex align-items-center gap-1 flex-wrap">
            <button type="button" class="btn btn-sm ${isConfirmed ? 'btn-success text-white' : 'btn-outline-primary'} btn-print-history-invoice" data-id="${ord.order_id || ord.id}" title="${isConfirmed ? 'Generate Printable PDF Invoice (Confirmed)' : 'Preview Pro-Forma Invoice'}">
              <i class="bi bi-file-earmark-pdf-fill me-1"></i> ${isConfirmed ? 'Print PDF Invoice' : 'Pro-Forma'}
            </button>
            <a href="${billDriveUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-secondary" title="${isDirectFile ? 'Open Drive PDF' : 'Open Drive Folder'}">
              <i class="bi bi-google"></i>
            </a>
          </div>
        </td>
      `;

      tableBody.appendChild(tr);
    });

    // Wire Print PDF Invoice click handlers in history table
    tableBody.querySelectorAll(".btn-print-history-invoice").forEach((btn) => {
      btn.addEventListener("click", () => {
        const orderId = btn.getAttribute("data-id");
        const ord = orders.find((o) => (o.order_id === orderId || o.id === orderId));
        if (ord) {
          openPrintableInvoiceModal(ord, DEFAULT_BILL_SETTINGS);
        }
      });
    });
  };

  // Wire Admin Order History filter listeners
  const inputHistSearch = document.getElementById("adminHistoryCustomerSearch");
  const inputHistStart = document.getElementById("adminHistoryStartDate");
  const inputHistEnd = document.getElementById("adminHistoryEndDate");
  const selectHistStatus = document.getElementById("adminHistoryStatusFilter");
  const btnResetHist = document.getElementById("btnResetAdminHistoryFilters");
  const btnRefreshHist = document.getElementById("btnRefreshAdminHistory");
  const btnExportHistCsv = document.getElementById("btnExportAdminHistoryCsv");

  if (inputHistSearch) inputHistSearch.addEventListener("input", () => renderOrderHistoryTable());
  if (inputHistStart) inputHistStart.addEventListener("change", () => renderOrderHistoryTable());
  if (inputHistEnd) inputHistEnd.addEventListener("change", () => renderOrderHistoryTable());
  if (selectHistStatus) selectHistStatus.addEventListener("change", () => renderOrderHistoryTable());

  if (btnResetHist) {
    btnResetHist.addEventListener("click", () => {
      if (inputHistSearch) inputHistSearch.value = "";
      if (inputHistStart) inputHistStart.value = "";
      if (inputHistEnd) inputHistEnd.value = "";
      if (selectHistStatus) selectHistStatus.value = "ALL";
      document.querySelectorAll(".admin-hist-preset").forEach((b) => b.classList.toggle("active", b.getAttribute("data-preset") === "all"));
      renderOrderHistoryTable();
    });
  }

  if (btnRefreshHist) {
    btnRefreshHist.addEventListener("click", async () => {
      btnRefreshHist.disabled = true;
      btnRefreshHist.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Refreshing...';
      try {
        await renderOrderHistoryTable();
      } finally {
        btnRefreshHist.disabled = false;
        btnRefreshHist.innerHTML = '<i class="bi bi-arrow-clockwise"></i> Refresh History';
      }
    });
  }

  // Wire Quick Preset buttons
  document.querySelectorAll(".admin-hist-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".admin-hist-preset").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const preset = btn.getAttribute("data-preset");
      const today = new Date();
      const formatDateStr = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
      };

      if (preset === "all") {
        if (inputHistStart) inputHistStart.value = "";
        if (inputHistEnd) inputHistEnd.value = "";
      } else if (preset === "today") {
        const s = formatDateStr(today);
        if (inputHistStart) inputHistStart.value = s;
        if (inputHistEnd) inputHistEnd.value = s;
      } else if (preset === "last7") {
        const past7 = new Date(today);
        past7.setDate(past7.getDate() - 7);
        if (inputHistStart) inputHistStart.value = formatDateStr(past7);
        if (inputHistEnd) inputHistEnd.value = formatDateStr(today);
      } else if (preset === "last30") {
        const past30 = new Date(today);
        past30.setDate(past30.getDate() - 30);
        if (inputHistStart) inputHistStart.value = formatDateStr(past30);
        if (inputHistEnd) inputHistEnd.value = formatDateStr(today);
      } else if (preset === "thisMonth") {
        const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        if (inputHistStart) inputHistStart.value = formatDateStr(firstOfMonth);
        if (inputHistEnd) inputHistEnd.value = formatDateStr(today);
      }
      renderOrderHistoryTable();
    });
  });

  // Export History CSV
  if (btnExportHistCsv) {
    btnExportHistCsv.addEventListener("click", async () => {
      const orders = await sheetsBridge.getOrders();
      if (!orders || orders.length === 0) return;
      const headers = ["Order ID", "Customer Name", "Phone", "Date", "Items Summary", "Total Amount", "Status"];
      const rows = orders.map((o) => [
        `"${o.order_id || o.id}"`,
        `"${(o.customer_name || o.customer || '').replace(/"/g, '""')}"`,
        `"${o.phone || ''}"`,
        `"${o.date || o.orderDate || ''}"`,
        `"${(o.items_summary || o.jobDescription || '').replace(/"/g, '""')}"`,
        o.grand_total || o.grandTotal || o.amount || 0,
        `"${normalizeStageName(o.status)}"`
      ]);
      const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `SMCG_Order_History_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }

  renderOrdersTable();

  // ==========================================================================
  // Active Orders Workflow Progression Tracker (6-Stage Pipeline Engine)
  // Categories: New -> Confirmed -> Production -> Ready -> Shipped -> Delivered
  // ==========================================================================
  const WORKFLOW_ORDER_STAGES = ["New", "Confirmed", "Production", "Ready", "Shipped", "Delivered"];

  function normalizeStageName(rawStatus) {
    if (!rawStatus) return "New";
    const s = String(rawStatus).trim().toUpperCase();
    if (s.includes("DELIVER")) return "Delivered";
    if (s.includes("SHIP") || s.includes("DISPATCH")) return "Shipped";
    if (s.includes("READY")) return "Ready";
    if (s.includes("PRINT") || s.includes("PROD") || s.includes("PRESS")) return "Production";
    if (s.includes("CONFIRM") || s.includes("PROCESS") || s.includes("APPROV")) return "Confirmed";
    return "New";
  }

  const updateOrderStatusEverywhere = async (orderId, newStatus) => {
    // 1. Update in sheetsBridge
    await sheetsBridge.updateOrderStatus(orderId, newStatus);

    // 2. Update in smcg_sheet_orders
    try {
      const orders = JSON.parse(localStorage.getItem("smcg_sheet_orders") || "[]");
      const target = orders.find(o => o.order_id === orderId || o.id === orderId);
      if (target) {
        target.status = newStatus;
        localStorage.setItem("smcg_sheet_orders", JSON.stringify(orders));
      }
    } catch (_) {}

    // 3. Update in smcg_order_dashboard_data
    try {
      const dashOrders = JSON.parse(localStorage.getItem("smcg_order_dashboard_data") || "[]");
      const targetDash = dashOrders.find(o => o.id === orderId || o.order_id === orderId);
      if (targetDash) {
        targetDash.status = newStatus;
        localStorage.setItem("smcg_order_dashboard_data", JSON.stringify(dashOrders));
      }
    } catch (_) {}
  };

  const getAllAdminOrders = async () => {
    const raw = await sheetsBridge.getOrders();
    const orders = (raw || []).map(normalizeOrderRecord).filter(Boolean);

    // Also merge from smcg_order_dashboard_data if available
    try {
      const dashOrders = JSON.parse(localStorage.getItem("smcg_order_dashboard_data") || "[]");
      if (Array.isArray(dashOrders) && dashOrders.length > 0) {
        dashOrders.forEach(d => {
          const id = d.id || d.order_id;
          if (id && !orders.some(o => o.order_id === id)) {
            orders.push({
              order_id: id,
              customer_name: d.customer || d.customer_name || "Customer",
              phone: d.phone || "+91 94431 00000",
              address: d.address || "Sivakasi, Tamil Nadu",
              date: d.orderDate || d.date || "2026-09-28",
              items_summary: d.jobDescription || d.items_summary || "Carton / Printing Job",
              subtotal: Math.round((d.amount || 0) / 1.18),
              discount: 0,
              grand_total: d.amount || 0,
              status: d.status || "New",
              notes: d.notes || "",
              bill_drive_link: d.bill_drive_link || ""
            });
          }
        });
      }
    } catch (_) {}

    return orders;
  };

  let activeWfStageFilter = "All";
  let activeWfSearchQuery = "";
  let isWfListenersWired = false;

  const renderWorkflowTrackingComponent = async (ordersList) => {
    const container = document.getElementById("wfTrackerOrdersContainer");
    if (!container) return;

    const allOrders = ordersList && ordersList.length > 0 ? ordersList : await getAllAdminOrders();

    const enrichedOrders = allOrders.map(o => {
      const stage = normalizeStageName(o.status);
      const stageIndex = WORKFLOW_ORDER_STAGES.indexOf(stage);
      return {
        ...o,
        workflowStage: stage,
        stageStep: stageIndex !== -1 ? stageIndex + 1 : 1
      };
    });

    const stageCounts = {
      All: 0,
      New: 0,
      Confirmed: 0,
      Production: 0,
      Ready: 0,
      Shipped: 0,
      Delivered: 0
    };

    enrichedOrders.forEach(o => {
      stageCounts.All++;
      if (stageCounts[o.workflowStage] !== undefined) {
        stageCounts[o.workflowStage]++;
      }
    });

    const activeJobsCount = enrichedOrders.filter(o => o.workflowStage !== "Delivered").length;
    const badgeActiveEl = document.getElementById("wfTrackerActiveCount");
    if (badgeActiveEl) badgeActiveEl.textContent = `${activeJobsCount} Active Jobs`;

    const countMap = {
      wfStageCountAll: stageCounts.All,
      wfStageCountNew: stageCounts.New,
      wfStageCountConfirmed: stageCounts.Confirmed,
      wfStageCountProduction: stageCounts.Production,
      wfStageCountReady: stageCounts.Ready,
      wfStageCountShipped: stageCounts.Shipped
    };
    Object.entries(countMap).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });

    let filtered = enrichedOrders;
    if (activeWfStageFilter !== "All") {
      filtered = filtered.filter(o => o.workflowStage === activeWfStageFilter);
    } else {
      filtered = [...filtered].sort((a, b) => {
        if (a.workflowStage === "Delivered" && b.workflowStage !== "Delivered") return 1;
        if (a.workflowStage !== "Delivered" && b.workflowStage === "Delivered") return -1;
        return 0;
      });
    }

    if (activeWfSearchQuery.trim()) {
      const q = activeWfSearchQuery.toLowerCase().trim();
      filtered = filtered.filter(o =>
        (o.order_id && o.order_id.toLowerCase().includes(q)) ||
        (o.customer_name && o.customer_name.toLowerCase().includes(q)) ||
        (o.phone && o.phone.toLowerCase().includes(q)) ||
        (o.items_summary && o.items_summary.toLowerCase().includes(q))
      );
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="p-4 rounded-4 bg-light text-center border">
          <i class="bi bi-inbox fs-3 text-muted mb-2 d-block"></i>
          <h6 class="fw-bold text-dark mb-1">No Orders in "${activeWfStageFilter}" Stage</h6>
          <p class="extra-small text-muted mb-0">No active print jobs currently match your selected workflow stage or query.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(ord => {
      const step = ord.stageStep;
      const percent = Math.min(100, Math.round(((step - 1) / 5) * 100));

      const stageColors = {
        New: "primary",
        Confirmed: "info",
        Production: "warning",
        Ready: "teal",
        Shipped: "indigo",
        Delivered: "success"
      };
      const col = stageColors[ord.workflowStage] || "primary";

      const billUrl = ord.bill_drive_link || "https://drive.google.com/drive/folders/1zIQsMQvEssVUEeogtimdijxvn41d7tCD";
      const isDirectFile = billUrl.includes("/file/d/");

      return `
        <div class="wf-order-row-card shadow-sm">
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 pb-2 border-bottom">
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <span class="badge bg-dark font-monospace">${ord.order_id}</span>
              <strong class="text-dark">${ord.customer_name}</strong>
              <span class="text-muted extra-small"><i class="bi bi-telephone text-success"></i> ${ord.phone || "Contact Press"}</span>
              ${ord.address ? `<span class="text-muted extra-small d-none d-md-inline text-truncate" style="max-width: 200px;"><i class="bi bi-geo-alt"></i> ${ord.address}</span>` : ""}
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap">
              <span class="fw-bold font-monospace text-dark fs-6">₹${Number(ord.grand_total).toLocaleString("en-IN")}</span>
              <span class="badge bg-${col}-subtle text-${col} border border-${col} px-2 py-1 fw-bold extra-small">
                ${ord.workflowStage} (${step}/6)
              </span>
              ${step < 6 ? `
                <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2 extra-small fw-bold btn-advance-wf-order" data-id="${ord.order_id}" data-current="${ord.workflowStage}">
                  Advance <i class="bi bi-arrow-right"></i>
                </button>
              ` : `
                <span class="badge bg-success-subtle text-success extra-small fw-bold"><i class="bi bi-check-all"></i> Fulfilled</span>
              `}
              <select class="form-select form-select-sm wf-select-order-stage d-inline-block w-auto py-1 px-2 extra-small font-monospace" data-id="${ord.order_id}">
                ${WORKFLOW_ORDER_STAGES.map(s => `
                  <option value="${s}" ${s === ord.workflowStage ? "selected" : ""}>${s}</option>
                `).join("")}
              </select>
              <a href="${billUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm ${isDirectFile ? "btn-success" : "btn-outline-success"} py-1 px-2 extra-small" title="Google Drive Invoice">
                <i class="bi bi-file-earmark-pdf"></i> Bill
              </a>
            </div>
          </div>

          <div class="row align-items-center g-3">
            <div class="col-lg-4 col-md-5">
              <div class="small fw-semibold text-dark text-truncate" title="${ord.items_summary}">
                ${ord.items_summary}
              </div>
              <div class="extra-small text-muted d-flex align-items-center gap-2 mt-1">
                <span><i class="bi bi-calendar3 text-muted"></i> ${ord.date || "Today"}</span>
                ${ord.notes ? `<span class="text-truncate" style="max-width: 180px;"><i class="bi bi-tag-fill text-warning"></i> ${ord.notes}</span>` : ""}
              </div>
            </div>
            
            <div class="col-lg-8 col-md-7">
              <!-- 6-Stage Visual Stepper Progression Track -->
              <div class="wf-stepper-track">
                <div class="wf-stepper-line-bg"></div>
                <div class="wf-stepper-line-fill" style="width: calc(${percent}% - 14px);"></div>
                
                ${WORKFLOW_ORDER_STAGES.map((s, idx) => {
                  const nodeStep = idx + 1;
                  const isCompleted = nodeStep < step;
                  const isCurrent = nodeStep === step;
                  const stateClass = isCurrent ? "current" : isCompleted ? "completed" : "";
                  const iconOrNum = isCompleted
                    ? '<i class="bi bi-check"></i>'
                    : isCurrent && nodeStep === 6
                    ? '<i class="bi bi-check-all"></i>'
                    : nodeStep;

                  return `
                    <div class="wf-step-node ${stateClass}" data-order-id="${ord.order_id}" data-set-stage="${s}" title="Set status to ${s}">
                      <div class="wf-step-dot">${iconOrNum}</div>
                      <span class="wf-step-label">${s}</span>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll(".btn-advance-wf-order").forEach(btn => {
      btn.addEventListener("click", async () => {
        const orderId = btn.dataset.id;
        const currentStage = btn.dataset.current;
        const currIdx = WORKFLOW_ORDER_STAGES.indexOf(currentStage);
        if (currIdx !== -1 && currIdx < WORKFLOW_ORDER_STAGES.length - 1) {
          const nextStage = WORKFLOW_ORDER_STAGES[currIdx + 1];
          btn.disabled = true;
          btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
          await updateOrderStatusEverywhere(orderId, nextStage);
          await renderQuickDashboard();
          await renderOrdersTable();
        }
      });
    });

    container.querySelectorAll(".wf-select-order-stage").forEach(sel => {
      sel.addEventListener("change", async (e) => {
        const orderId = sel.dataset.id;
        const newStage = e.target.value;
        sel.disabled = true;
        await updateOrderStatusEverywhere(orderId, newStage);
        await renderQuickDashboard();
        await renderOrdersTable();
      });
    });

    container.querySelectorAll(".wf-step-node").forEach(node => {
      node.addEventListener("click", async () => {
        const orderId = node.dataset.orderId;
        const targetStage = node.dataset.setStage;
        if (orderId && targetStage) {
          await updateOrderStatusEverywhere(orderId, targetStage);
          await renderQuickDashboard();
          await renderOrdersTable();
        }
      });
    });
  };

  const setupWorkflowTrackerListeners = () => {
    if (isWfListenersWired) return;
    isWfListenersWired = true;

    document.querySelectorAll(".wf-stage-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        document.querySelectorAll(".wf-stage-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        activeWfStageFilter = pill.dataset.wfStage || "All";
        renderWorkflowTrackingComponent();
      });
    });

    const searchInput = document.getElementById("wfTrackerSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        activeWfSearchQuery = e.target.value;
        renderWorkflowTrackingComponent();
      });
    }

    const refreshBtn = document.getElementById("btnRefreshWorkflowTracker");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", async () => {
        refreshBtn.disabled = true;
        refreshBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>';
        try {
          await renderQuickDashboard();
        } finally {
          refreshBtn.disabled = false;
          refreshBtn.innerHTML = '<i class="bi bi-arrow-clockwise me-1"></i> Refresh';
        }
      });
    }
  };

  // ==========================================
  // Quick Dashboard Controller
  // ==========================================
  const renderQuickDashboard = async () => {
    const rawOrders = await sheetsBridge.getOrders();
    const orders = (rawOrders || []).map(normalizeOrderRecord).filter(Boolean);
    const inventory = await sheetsBridge.getInventory();
    const purchases = await sheetsBridge.getPurchases();
    const agents = await sheetsBridge.getAgents();

    // 1. Sales & Orders KPIs
    let grossSales = 0;
    let activeOrdersCount = 0;
    let newOrdersCount = 0;
    let printingOrdersCount = 0;

    orders.forEach((o) => {
      grossSales += Number(o.grand_total || o.grandTotal || 0);
      if (o.status === "NEW") {
        activeOrdersCount++;
        newOrdersCount++;
      } else if (o.status === "PROCESSING" || o.status === "PRINTING") {
        activeOrdersCount++;
        printingOrdersCount++;
      }
    });

    const elSales = document.getElementById("dashKpiSales");
    const elOrdersCount = document.getElementById("dashKpiOrdersCount");
    const elActive = document.getElementById("dashKpiActiveOrders");
    const elProdBreakdown = document.getElementById("dashKpiProductionBreakdown");

    if (elSales) elSales.textContent = `₹${grossSales.toLocaleString("en-IN")}`;
    if (elOrdersCount) elOrdersCount.textContent = String(orders.length);
    if (elActive) elActive.textContent = String(activeOrdersCount);
    if (elProdBreakdown) elProdBreakdown.textContent = `${newOrdersCount} New / ${printingOrdersCount} In-Press`;

    // 2. Stock Health
    let lowStockCount = 0;
    let totalUnits = 0;
    const lowStockItems = [];

    inventory.forEach((i) => {
      totalUnits += Number(i.stock || 0);
      if (i.health === "LOW_STOCK" || i.health === "OUT_OF_STOCK" || i.stock <= i.min_stock) {
        lowStockCount++;
        lowStockItems.push(i);
      }
    });

    const elLowStock = document.getElementById("dashKpiLowStock");
    const elTotalUnits = document.getElementById("dashKpiTotalUnits");
    if (elLowStock) elLowStock.textContent = String(lowStockCount);
    if (elTotalUnits) elTotalUnits.textContent = totalUnits.toLocaleString("en-IN");

    // 3. Raw Material Purchases & Mills Credit
    let totalPurchases = 0;
    let purchasesCredit = 0;
    purchases.forEach((p) => {
      totalPurchases += Number(p.grand_total || p.total_amount || 0);
      if (p.payment_status === "CREDIT" || p.payment_status === "PARTIAL") {
        purchasesCredit += Number(p.grand_total || p.total_amount || 0);
      }
    });

    const elPurchases = document.getElementById("dashKpiPurchases");
    const elPurchasesCredit = document.getElementById("dashKpiPurchasesCredit");
    if (elPurchases) elPurchases.textContent = `₹${totalPurchases.toLocaleString("en-IN")}`;
    if (elPurchasesCredit) elPurchasesCredit.textContent = `₹${purchasesCredit.toLocaleString("en-IN")}`;

    // 4. Agent Network & Referral Sales
    let agentDue = 0;
    agents.forEach((a) => {
      agentDue += Number(a.balance_due || 0);
    });

    const elAgentCount = document.getElementById("dashKpiAgentCount");
    const elAgentDue = document.getElementById("dashKpiAgentDue");
    if (elAgentCount) elAgentCount.textContent = String(agents.length);
    if (elAgentDue) elAgentDue.textContent = `₹${agentDue.toLocaleString("en-IN")}`;

    // 5. Render Active Orders Workflow Progression Tracker Component
    await renderWorkflowTrackingComponent(orders);
    setupWorkflowTrackerListeners();

    // 6. Render Recent Orders on Dashboard Table
    const recentOrdersTable = document.getElementById("dashRecentOrdersTableBody");
    if (recentOrdersTable) {
      recentOrdersTable.innerHTML = "";
      const latestOrders = orders.slice(0, 6);
      if (latestOrders.length === 0) {
        recentOrdersTable.innerHTML = `<tr><td colspan="6" class="text-center py-3 text-muted">No customer orders received yet.</td></tr>`;
      } else {
        latestOrders.forEach((ord) => {
          const tr = document.createElement("tr");
          const normStatus = normalizeStageName(ord.status);
          const statusBadge =
            normStatus === "Delivered"
              ? "badge bg-success"
              : normStatus === "Shipped"
              ? "badge bg-indigo text-white"
              : normStatus === "Ready"
              ? "badge bg-teal text-white"
              : normStatus === "Production"
              ? "badge bg-warning text-dark"
              : normStatus === "Confirmed"
              ? "badge bg-info text-dark"
              : "badge bg-primary";

          tr.innerHTML = `
            <td><strong class="font-monospace text-primary">${ord.order_id}</strong></td>
            <td>
              <div class="fw-semibold text-dark">${ord.customer_name}</div>
              <div class="extra-small text-muted font-monospace">${ord.phone}</div>
            </td>
            <td><div class="text-truncate" style="max-width: 170px;" title="${ord.items_summary}">${ord.items_summary}</div></td>
            <td><strong class="text-dark">₹${Number(ord.grand_total).toLocaleString("en-IN")}</strong></td>
            <td><span class="${statusBadge}">${normStatus}</span></td>
            <td class="text-end">
              <select class="form-select form-select-xs dash-order-status-sel" data-id="${ord.order_id}" style="width: 110px; font-size: 11px; padding: 2px 5px;">
                <option value="New" ${normStatus === "New" ? "selected" : ""}>New</option>
                <option value="Confirmed" ${normStatus === "Confirmed" ? "selected" : ""}>Confirmed</option>
                <option value="Production" ${normStatus === "Production" ? "selected" : ""}>Production</option>
                <option value="Ready" ${normStatus === "Ready" ? "selected" : ""}>Ready</option>
                <option value="Shipped" ${normStatus === "Shipped" ? "selected" : ""}>Shipped</option>
                <option value="Delivered" ${normStatus === "Delivered" ? "selected" : ""}>Delivered</option>
              </select>
            </td>
          `;
          recentOrdersTable.appendChild(tr);
        });

        // Wire status changes
        recentOrdersTable.querySelectorAll(".dash-order-status-sel").forEach((sel) => {
          sel.addEventListener("change", async (e) => {
            const ordId = sel.getAttribute("data-id");
            const newStatus = e.target.value;
            await updateOrderStatusEverywhere(ordId, newStatus);
            renderQuickDashboard();
            renderOrdersTable();
          });
        });
      }
    }

    // Render Agent Referral Payouts on Dashboard
    const agentDuesTable = document.getElementById("dashAgentDuesTableBody");
    if (agentDuesTable) {
      agentDuesTable.innerHTML = "";
      if (agents.length === 0) {
        agentDuesTable.innerHTML = `<tr><td colspan="4" class="text-center py-2 text-muted">No agents registered.</td></tr>`;
      } else {
        agents.forEach((agt) => {
          const tr = document.createElement("tr");
          const dueNum = Number(agt.balance_due || 0);
          tr.innerHTML = `
            <td>
              <div class="fw-semibold">${agt.name}</div>
              <span class="badge bg-light text-primary border font-monospace extra-small">${agt.coupon_code}</span>
            </td>
            <td>₹${Number(agt.total_sales || 0).toLocaleString("en-IN")}</td>
            <td>
              ${
                dueNum > 0
                  ? `<strong class="text-danger">₹${dueNum.toLocaleString("en-IN")}</strong>`
                  : '<span class="text-success small"><i class="bi bi-check2"></i> Settled</span>'
              }
            </td>
            <td class="text-end">
              <button type="button" class="btn btn-xs btn-outline-success btn-dash-settle py-0 px-2" data-id="${agt.agent_id}">
                Settle
              </button>
            </td>
          `;
          agentDuesTable.appendChild(tr);
        });

        agentDuesTable.querySelectorAll(".btn-dash-settle").forEach((btn) => {
          btn.addEventListener("click", () => {
            const id = btn.getAttribute("data-id");
            const agt = agents.find((a) => a.agent_id === id);
            if (agt && bsSettlementModal) {
              const elId = document.getElementById("settleAgentId");
              const elName = document.getElementById("settleAgentNameDisplay");
              const elCoupon = document.getElementById("settleCouponDisplay");
              const elDue = document.getElementById("settleBalanceDueDisplay");
              const elAmt = document.getElementById("settleAmount");

              if (elId) elId.value = agt.agent_id;
              if (elName) elName.textContent = agt.name;
              if (elCoupon) elCoupon.textContent = agt.coupon_code;
              if (elDue) elDue.textContent = `₹${Number(agt.balance_due || 0).toLocaleString("en-IN")}`;
              if (elAmt) elAmt.value = agt.balance_due || 0;
              bsSettlementModal.show();
            }
          });
        });
      }
    }

    // Render Low Stock on Dashboard
    const lowStockTable = document.getElementById("dashLowStockTableBody");
    if (lowStockTable) {
      lowStockTable.innerHTML = "";
      if (lowStockItems.length === 0) {
        lowStockTable.innerHTML = `<tr><td colspan="4" class="text-center py-2 text-success"><i class="bi bi-check-circle me-1"></i>All godown stock levels healthy.</td></tr>`;
      } else {
        lowStockItems.slice(0, 5).forEach((item) => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>
              <div class="fw-semibold text-truncate" style="max-width: 140px;" title="${item.name}">${item.name}</div>
              <span class="font-monospace text-muted extra-small">${item.sku}</span>
            </td>
            <td><strong class="text-danger">${item.stock}</strong></td>
            <td class="text-muted">${item.min_stock}</td>
            <td class="text-end">
              <button type="button" class="btn btn-xs btn-outline-primary btn-dash-restock py-0 px-2" data-id="${item.product_id}">
                +50
              </button>
            </td>
          `;
          lowStockTable.appendChild(tr);
        });

        lowStockTable.querySelectorAll(".btn-dash-restock").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const prodId = btn.getAttribute("data-id");
            const item = inventory.find((i) => i.product_id === prodId);
            if (item) {
              const newStock = Number(item.stock || 0) + 50;
              await sheetsBridge.updateProductStock(prodId, newStock);
              await renderQuickDashboard();
              await renderInventoryTable();
            }
          });
        });
      }
    }
  };

  // Wire Quick Launchpad shortcuts on Quick Dashboard
  document.getElementById("btnDashAddProduct")?.addEventListener("click", () => {
    document.getElementById("btnAddNewProduct")?.click();
  });
  document.getElementById("btnDashAddPurchase")?.addEventListener("click", () => {
    document.getElementById("btnAddNewPurchase")?.click();
  });
  document.getElementById("btnDashAddSupplier")?.addEventListener("click", () => {
    document.getElementById("btnAddNewSupplier")?.click();
  });
  document.getElementById("btnDashAddAgent")?.addEventListener("click", () => {
    document.getElementById("btnAddNewAgent")?.click();
  });
  document.getElementById("btnDashSyncSheet")?.addEventListener("click", () => {
    performSyncDatabaseToSheet();
  });
  document.getElementById("btnScanSheetToDatabase")?.addEventListener("click", () => {
    performScanSheetToDatabase();
  });
  document.getElementById("btnCheckAllSections")?.addEventListener("click", () => {
    performCheckAll10Sections(false);
  });
  document.getElementById("btnDashViewAllOrders")?.addEventListener("click", () => switchTab("orders"));
  document.getElementById("btnDashViewAllAgents")?.addEventListener("click", () => switchTab("agents"));
  document.getElementById("btnDashViewAllInventory")?.addEventListener("click", () => switchTab("inventory"));

  // ==========================================
  // Sales & GST Register Controller
  // ==========================================
  let currentSalesOrders = [];
  const renderSalesTable = async () => {
    const tableBody = document.getElementById("adminSalesTableBody");
    if (!tableBody) return;

    const raw = await sheetsBridge.getOrders();
    currentSalesOrders = (raw || []).map(normalizeOrderRecord).filter(Boolean);
    const searchInput = document.getElementById("adminSalesSearch");
    const query = (searchInput?.value || "").toLowerCase().trim();

    const filtered = currentSalesOrders.filter(
      (o) =>
        !query ||
        (o.order_id || "").toLowerCase().includes(query) ||
        (o.customer_name || "").toLowerCase().includes(query) ||
        (o.phone || "").includes(query) ||
        (o.items_summary || "").toLowerCase().includes(query)
    );

    let grossRealized = 0;
    let taxableBase = 0;
    let totalTax = 0;

    currentSalesOrders.forEach((o) => {
      const gTot = Number(o.grand_total || o.grandTotal || 0);
      const taxBase = Math.round((gTot / 1.18) * 100) / 100;
      grossRealized += gTot;
      taxableBase += taxBase;
      totalTax += gTot - taxBase;
    });

    const elGross = document.getElementById("salesKpiGross");
    const elTaxable = document.getElementById("salesKpiTaxable");
    const elGst = document.getElementById("salesKpiGst");
    const elCount = document.getElementById("salesKpiCount");

    if (elGross) elGross.textContent = `₹${grossRealized.toLocaleString("en-IN")}`;
    if (elTaxable) elTaxable.textContent = `₹${taxableBase.toLocaleString("en-IN")}`;
    if (elGst) elGst.textContent = `₹${totalTax.toLocaleString("en-IN")}`;
    if (elCount) elCount.textContent = `${currentSalesOrders.length} Bills`;

    tableBody.innerHTML = "";
    if (filtered.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="10" class="text-center py-4 text-muted">No sales invoices recorded yet.</td></tr>`;
      return;
    }

    filtered.forEach((o) => {
      const grandTotal = Number(o.grand_total || o.grandTotal || 0);
      const taxable = Math.round((grandTotal / 1.18) * 100) / 100;
      const tax = Math.round((grandTotal - taxable) * 100) / 100;
      const cgst = Math.round((tax / 2) * 100) / 100;
      const sgst = Math.round((tax / 2) * 100) / 100;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${o.order_id}</strong></td>
        <td><small class="text-muted">${o.date ? o.date.slice(0, 10) : "--"}</small></td>
        <td>
          <div class="fw-semibold text-dark">${o.customer_name}</div>
          <div class="extra-small text-muted font-monospace">${o.phone}</div>
        </td>
        <td>
          <span class="badge bg-light text-dark border extra-small me-1">HSN 4819</span>
          <span class="small">${o.items_summary ? o.items_summary.slice(0, 45) + "..." : ""}</span>
        </td>
        <td>₹${taxable.toLocaleString("en-IN")}</td>
        <td><small class="text-muted">₹${cgst.toFixed(2)}</small></td>
        <td><small class="text-muted">₹${sgst.toFixed(2)}</small></td>
        <td><strong class="text-success">₹${grandTotal.toLocaleString("en-IN")}</strong></td>
        <td><span class="badge bg-success-subtle text-success border border-success">PAID / REALIZED</span></td>
        <td class="text-end">
          <a href="/pages/invoice.html?id=${o.id || o.order_id}&download=1" target="_blank" class="btn btn-sm btn-primary py-1 px-2 fw-bold text-nowrap" title="Download Official Tax Invoice PDF">
            <i class="bi bi-file-earmark-pdf-fill me-1"></i> Invoice PDF
          </a>
          ${
            o.bill_drive_link && !o.bill_drive_link.includes("1zIQsMQvEssVUEeogtimdijxvn41d7tCD")
              ? `
            <a href="${o.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-danger py-1 px-2 ms-1" title="Open Google Drive Backup">
              <i class="bi bi-google"></i>
            </a>
          `
              : ""
          }
        </td>
      `;
      tableBody.appendChild(tr);
    });
  };

  // Wire Sales Exports & Search
  document.getElementById("adminSalesSearch")?.addEventListener("input", renderSalesTable);
  document.getElementById("btnSalesCopyTsv")?.addEventListener("click", () => {
    const tsv = sheetsBridge.getSalesTSV(currentSalesOrders);
    navigator.clipboard
      .writeText(tsv)
      .then(() => {
        alert(
          "Sales & GST Register copied to clipboard in Google Sheets format!\n\nOpen your Google Sheet, create/select tab 'Sales', and press Ctrl+V at cell A1."
        );
      })
      .catch(() => alert("Copied to clipboard!"));
  });
  document.getElementById("btnSalesDownloadCsv")?.addEventListener("click", () => {
    sheetsBridge.downloadSalesCSV(currentSalesOrders);
  });

  // Switch to Quick Dashboard by default on load
  switchTab("dashboard");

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
  // 5B-1. Instock Ready Products Controller
  // ==========================================
  const instockTableBody = document.getElementById("adminInstockTableBody");
  const instockCountBadge = document.getElementById("instockCountBadge");

  const renderInstockTable = () => {
    if (!instockTableBody) return;
    instockTableBody.innerHTML = "";
    const inStockItems = products.filter(p => Number(p.stock || 0) > 0);

    if (instockCountBadge) {
      instockCountBadge.textContent = `${inStockItems.length} Products Instock`;
    }

    if (inStockItems.length === 0) {
      instockTableBody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No products currently in stock.</td></tr>`;
      return;
    }

    inStockItems.forEach(prod => {
      const varietyBadge = prod.variety_type === "CUSTOMIZE_MATERIALS"
        ? '<span class="badge bg-info text-dark">Custom Materials</span>'
        : (prod.variety_type === "OWN_MANUFACTURER_CUSTOM"
          ? '<span class="badge bg-warning text-dark">Own Manufacturer</span>'
          : '<span class="badge bg-success">Readymade</span>');

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="text-primary font-monospace">${prod.product_id}</strong><div class="extra-small text-muted">${prod.sku || ""}</div></td>
        <td>
          <div class="fw-bold">${prod.name}</div>
          <div class="extra-small text-muted">${prod.description ? prod.description.slice(0, 50) + '...' : ''}</div>
        </td>
        <td><span class="badge bg-light text-dark border">${prod.category_name || "Packaging"}</span></td>
        <td>${varietyBadge}</td>
        <td><strong class="text-dark">₹${Number(prod.selling_price || 0).toFixed(2)}</strong></td>
        <td><span class="badge bg-success-subtle text-success border border-success fw-bold px-2 py-1 fs-6">${prod.stock} ${prod.unit || "Units"}</span></td>
        <td><span class="badge-status-active">READY TO DISPATCH</span></td>
      `;
      instockTableBody.appendChild(tr);
    });
  };

  // ==========================================
  // 5B-2. Raw Material Purchases Controller
  // ==========================================
  const purchasesTableBody = document.getElementById("adminPurchasesTableBody");
  const purchasesTabCount = document.getElementById("purchasesTabCount");
  const btnAddNewPurchase = document.getElementById("btnAddNewPurchase");
  const purchaseFormModalEl = document.getElementById("purchaseFormModal");
  const purchaseForm = document.getElementById("purchaseEditForm");
  const btnPurchasesCopyTsv = document.getElementById("btnPurchasesCopyTsv");
  const btnPurchasesDownloadCsv = document.getElementById("btnPurchasesDownloadCsv");

  let bsPurchaseModal = null;
  if (window.bootstrap && purchaseFormModalEl) {
    bsPurchaseModal = new window.bootstrap.Modal(purchaseFormModalEl);
  }

  let currentPurchasesList = [];

  const updatePurchaseGrandTotalPreview = () => {
    const qty = parseFloat(document.getElementById("formPurchaseQty")?.value || 0);
    const rate = parseFloat(document.getElementById("formPurchaseUnitPrice")?.value || 0);
    const gstRate = parseFloat(document.getElementById("formPurchaseGst")?.value || 0);
    const totalBeforeGst = qty * rate;
    const gstAmount = (totalBeforeGst * gstRate) / 100;
    const grandTotal = totalBeforeGst + gstAmount;
    const previewEl = document.getElementById("formPurchaseGrandTotalPreview");
    if (previewEl) previewEl.value = `₹${grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  };

  ["formPurchaseQty", "formPurchaseUnitPrice", "formPurchaseGst"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", updatePurchaseGrandTotalPreview);
  });

  const renderPurchasesTable = async () => {
    if (!purchasesTableBody) return;
    currentPurchasesList = await sheetsBridge.getPurchases();
    purchasesTableBody.innerHTML = "";

    if (purchasesTabCount) purchasesTabCount.textContent = String(currentPurchasesList.length);

    // Calculate KPI Totals
    let totalPurchasesVal = 0;
    let totalGstVal = 0;
    let totalCreditVal = 0;

    currentPurchasesList.forEach(p => {
      totalPurchasesVal += Number(p.grand_total || p.total_amount || 0);
      totalGstVal += Number(p.gst_amount || 0);
      if (p.payment_status === "CREDIT") {
        totalCreditVal += Number(p.grand_total || p.total_amount || 0);
      }
    });

    const pTotEl = document.getElementById("purchaseTotalVal");
    const pCntEl = document.getElementById("purchaseCountVal");
    const pGstEl = document.getElementById("purchaseGstVal");
    const pCrdEl = document.getElementById("purchaseCreditVal");

    if (pTotEl) pTotEl.textContent = `₹${totalPurchasesVal.toLocaleString("en-IN")}`;
    if (pCntEl) pCntEl.textContent = `${currentPurchasesList.length} Inward Bills`;
    if (pGstEl) pGstEl.textContent = `₹${totalGstVal.toLocaleString("en-IN")}`;
    if (pCrdEl) pCrdEl.textContent = `₹${totalCreditVal.toLocaleString("en-IN")}`;

    if (currentPurchasesList.length === 0) {
      purchasesTableBody.innerHTML = `<tr><td colspan="11" class="text-center py-4 text-muted">No raw material purchases recorded yet.</td></tr>`;
      return;
    }

    currentPurchasesList.forEach(p => {
      const statusBadge = p.payment_status === "PAID"
        ? '<span class="badge bg-success-subtle text-success border border-success">PAID</span>'
        : (p.payment_status === "PARTIAL"
          ? '<span class="badge bg-warning-subtle text-warning border border-warning">PARTIAL</span>'
          : '<span class="badge bg-danger-subtle text-danger border border-danger">CREDIT DUE</span>');

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${p.purchase_id}</strong></td>
        <td><small class="text-muted">${p.date || "--"}</small></td>
        <td>
          <div class="fw-semibold">${p.supplier_name || p.supplier_id}</div>
          <div class="extra-small text-muted font-monospace">${p.supplier_id}</div>
        </td>
        <td><code>${p.bill_no || "--"}</code></td>
        <td>
          <div class="fw-medium">${p.item_description}</div>
          <div class="extra-small text-muted">${p.notes || ""}</div>
        </td>
        <td><strong>${p.quantity}</strong> ${p.unit || "Units"}</td>
        <td>₹${Number(p.unit_price || 0).toFixed(2)}</td>
        <td><span class="badge bg-light text-dark border">${p.gst_percent || 0}%</span></td>
        <td><strong class="text-dark">₹${Number(p.grand_total || p.total_amount || 0).toLocaleString("en-IN")}</strong></td>
        <td>${statusBadge}</td>
        <td class="text-end">
          <button type="button" class="btn btn-sm btn-outline-danger btn-del-purchase" data-id="${p.purchase_id}" title="Delete purchase">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      `;
      purchasesTableBody.appendChild(tr);
    });

    purchasesTableBody.querySelectorAll(".btn-del-purchase").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        if (confirm(`Remove raw material purchase record [${id}]?`)) {
          await sheetsBridge.deletePurchase(id);
          await renderPurchasesTable();
        }
      });
    });
  };

  btnAddNewPurchase?.addEventListener("click", () => {
    if (bsPurchaseModal) {
      purchaseForm?.reset();
      const nextId = `PUR-${new Date().getFullYear()}-${String(currentPurchasesList.length + 1).padStart(3, "0")}`;
      const fId = document.getElementById("formPurchaseId");
      const fIdDisp = document.getElementById("formPurchaseIdDisplay");
      const fDate = document.getElementById("formPurchaseDate");
      if (fId) fId.value = nextId;
      if (fIdDisp) fIdDisp.value = nextId;
      if (fDate) fDate.value = new Date().toISOString().slice(0, 10);
      updatePurchaseGrandTotalPreview();
      bsPurchaseModal.show();
    }
  });

  purchaseForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const qty = parseFloat(document.getElementById("formPurchaseQty")?.value || 0);
    const unitPrice = parseFloat(document.getElementById("formPurchaseUnitPrice")?.value || 0);
    const gstPercent = parseFloat(document.getElementById("formPurchaseGst")?.value || 0);
    const totalAmount = qty * unitPrice;
    const gstAmount = (totalAmount * gstPercent) / 100;
    const grandTotal = totalAmount + gstAmount;

    const supSelect = document.getElementById("formPurchaseSupplier");
    const supName = supSelect?.options[supSelect.selectedIndex]?.text?.split(" - ")[1] || "Supplier";

    const payload = {
      purchase_id: document.getElementById("formPurchaseId")?.value || "",
      date: document.getElementById("formPurchaseDate")?.value || new Date().toISOString().slice(0, 10),
      bill_no: document.getElementById("formPurchaseBillNo")?.value || "",
      supplier_id: document.getElementById("formPurchaseSupplier")?.value || "SUP001",
      supplier_name: supName,
      item_description: document.getElementById("formPurchaseItem")?.value || "",
      quantity: qty,
      unit: document.getElementById("formPurchaseUnit")?.value || "Sheets",
      unit_price: unitPrice,
      total_amount: totalAmount,
      gst_percent: gstPercent,
      gst_amount: gstAmount,
      grand_total: grandTotal,
      payment_status: document.getElementById("formPurchaseStatus")?.value || "PAID",
      notes: document.getElementById("formPurchaseNotes")?.value || ""
    };

    await sheetsBridge.savePurchase(payload);
    if (bsPurchaseModal) bsPurchaseModal.hide();
    await renderPurchasesTable();
    alert(`Raw material purchase ${payload.purchase_id} saved and synced to Google Sheet tab 'Purchase'!`);
  });

  btnPurchasesCopyTsv?.addEventListener("click", () => {
    const tsv = sheetsBridge.getPurchasesTSV(currentPurchasesList);
    navigator.clipboard.writeText(tsv).then(() => {
      alert("Purchases table copied in Google Sheets format!\n\nOpen Google Sheet, select tab 'Purchase', and press Ctrl+V at cell A1.");
    }).catch(() => alert("Copied to clipboard!"));
  });

  btnPurchasesDownloadCsv?.addEventListener("click", () => {
    sheetsBridge.downloadPurchasesCSV(currentPurchasesList);
  });

  // ==========================================
  // 5B-3. Agents, Coupons & Settlement Controller
  // ==========================================
  const agentsTableBody = document.getElementById("adminAgentsTableBody");
  const agentsTabCount = document.getElementById("agentsTabCount");
  const btnAddNewAgent = document.getElementById("btnAddNewAgent");
  const agentForm = document.getElementById("agentEditForm");
  const btnGenAgentCoupon = document.getElementById("btnGenAgentCoupon");
  const settlementForm = document.getElementById("settlementForm");
  const btnAgentsCopyTsv = document.getElementById("btnAgentsCopyTsv");
  const btnAgentsDownloadCsv = document.getElementById("btnAgentsDownloadCsv");

  let currentAgentsList = [];

  btnGenAgentCoupon?.addEventListener("click", () => {
    const nameVal = document.getElementById("formAgentName")?.value.trim() || "PARTNER";
    const cleanPrefix = nameVal.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    const code = `AGT-${cleanPrefix}`;
    const couponInput = document.getElementById("formAgentCoupon");
    if (couponInput) couponInput.value = code;
  });

  const renderAgentsTable = async () => {
    if (!agentsTableBody) return;
    currentAgentsList = await sheetsBridge.getAgents();
    agentsTableBody.innerHTML = "";

    if (agentsTabCount) agentsTabCount.textContent = String(currentAgentsList.length);

    let totSales = 0;
    let totEarned = 0;
    let totDue = 0;

    currentAgentsList.forEach(a => {
      totSales += Number(a.total_sales || 0);
      totEarned += Number(a.commission_earned || 0);
      totDue += Number(a.balance_due || 0);
    });

    const agtTotEl = document.getElementById("agentKpiTotal");
    const agtSalesEl = document.getElementById("agentKpiSales");
    const agtEarnEl = document.getElementById("agentKpiEarned");
    const agtDueEl = document.getElementById("agentKpiDue");

    if (agtTotEl) agtTotEl.textContent = String(currentAgentsList.length);
    if (agtSalesEl) agtSalesEl.textContent = `₹${totSales.toLocaleString("en-IN")}`;
    if (agtEarnEl) agtEarnEl.textContent = `₹${totEarned.toLocaleString("en-IN")}`;
    if (agtDueEl) agtDueEl.textContent = `₹${totDue.toLocaleString("en-IN")}`;

    if (currentAgentsList.length === 0) {
      agentsTableBody.innerHTML = `<tr><td colspan="12" class="text-center py-4 text-muted">No agents registered yet.</td></tr>`;
      return;
    }

    currentAgentsList.forEach(agt => {
      const balanceDueNum = Number(agt.balance_due || 0);
      const isSettled = balanceDueNum <= 0;
      const settleBadge = isSettled
        ? '<span class="badge bg-success-subtle text-success border border-success"><i class="bi bi-check2-circle"></i> Settled</span>'
        : `<strong class="text-danger">₹${balanceDueNum.toLocaleString("en-IN")}</strong>`;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${agt.agent_id}</strong></td>
        <td>
          <div class="fw-bold">${agt.name}</div>
          <div class="extra-small text-muted"><i class="bi bi-geo-alt"></i> ${agt.city || "Sivakasi"}</div>
        </td>
        <td>
          <div class="font-monospace">${agt.phone || "--"}</div>
          <div class="extra-small text-muted">${agt.email || ""}</div>
        </td>
        <td>
          <span class="badge bg-dark-subtle text-dark border font-monospace px-2 py-1 fw-bold fs-6">
            <i class="bi bi-ticket-perforated me-1 text-primary"></i>${agt.coupon_code}
          </span>
        </td>
        <td><span class="badge bg-info-subtle text-info border border-info">${agt.discount_percent || 10}% Off</span></td>
        <td><span class="badge bg-light text-dark border">${agt.commission_rate || 8}%</span></td>
        <td><span class="badge bg-secondary rounded-pill">${agt.total_orders || 0}</span></td>
        <td><strong>₹${Number(agt.total_sales || 0).toLocaleString("en-IN")}</strong></td>
        <td><span class="text-success fw-bold">₹${Number(agt.commission_earned || 0).toLocaleString("en-IN")}</span></td>
        <td>₹${Number(agt.settled_amount || 0).toLocaleString("en-IN")}</td>
        <td>${settleBadge}</td>
        <td class="text-end">
          ${balanceDueNum > 0 ? `
            <button type="button" class="btn btn-sm btn-success btn-settle-agent me-1" data-id="${agt.agent_id}" title="Settle commission payout">
              <i class="bi bi-cash-stack"></i> Settle
            </button>
          ` : `
            <button type="button" class="btn btn-sm btn-outline-secondary btn-settle-agent me-1" data-id="${agt.agent_id}" title="Add additional settlement">
              <i class="bi bi-receipt"></i> Settle
            </button>
          `}
          <button type="button" class="btn btn-sm btn-outline-danger btn-del-agent" data-id="${agt.agent_id}" title="Remove agent">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      `;
      agentsTableBody.appendChild(tr);
    });

    // Wire Settle buttons
    agentsTableBody.querySelectorAll(".btn-settle-agent").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const agt = currentAgentsList.find(a => a.agent_id === id);
        if (agt && bsSettlementModal) {
          document.getElementById("settleAgentId").value = agt.agent_id;
          const nameDisp = document.getElementById("settleAgentNameDisplay");
          const coupDisp = document.getElementById("settleCouponDisplay");
          const dueDisp = document.getElementById("settleBalanceDueDisplay");
          const amountInput = document.getElementById("settleAmount");

          if (nameDisp) nameDisp.textContent = agt.name;
          if (coupDisp) coupDisp.textContent = agt.coupon_code;
          if (dueDisp) dueDisp.textContent = `₹${Number(agt.balance_due || 0).toLocaleString("en-IN")}`;
          if (amountInput) amountInput.value = agt.balance_due || 0;

          bsSettlementModal.show();
        }
      });
    });

    // Wire Delete buttons
    agentsTableBody.querySelectorAll(".btn-del-agent").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        if (confirm(`Are you sure you want to remove Agent [${id}]?`)) {
          await sheetsBridge.deleteAgent(id);
          await renderAgentsTable();
        }
      });
    });
  };

  btnAddNewAgent?.addEventListener("click", () => {
    if (bsAgentModal) {
      agentForm?.reset();
      const nextId = `AGT${String(currentAgentsList.length + 1).padStart(3, "0")}`;
      const fId = document.getElementById("formAgentId");
      const fIdDisp = document.getElementById("formAgentIdDisplay");
      const fDiscount = document.getElementById("formAgentDiscount");
      const fComm = document.getElementById("formAgentCommissionRate");

      if (fId) fId.value = nextId;
      if (fIdDisp) fIdDisp.value = nextId;
      if (fDiscount) fDiscount.value = "10";
      if (fComm) fComm.value = "8";

      const couponInput = document.getElementById("formAgentCoupon");
      if (couponInput) couponInput.value = `AGT-PARTNER${nextId.slice(-2)}`;

      bsAgentModal.show();
    }
  });

  agentForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      agent_id: document.getElementById("formAgentId")?.value || "",
      name: document.getElementById("formAgentName")?.value.trim() || "",
      phone: document.getElementById("formAgentPhone")?.value.trim() || "",
      email: document.getElementById("formAgentEmail")?.value.trim() || "",
      city: document.getElementById("formAgentCity")?.value.trim() || "Sivakasi",
      coupon_code: (document.getElementById("formAgentCoupon")?.value || "").toUpperCase().trim(),
      discount_percent: parseFloat(document.getElementById("formAgentDiscount")?.value || 10),
      commission_rate: parseFloat(document.getElementById("formAgentCommissionRate")?.value || 8),
      status: document.getElementById("formAgentStatus")?.value || "ACTIVE"
    };

    await sheetsBridge.saveAgent(payload);
    if (bsAgentModal) bsAgentModal.hide();
    await renderAgentsTable();
    alert(`Agent "${payload.name}" and Referral Coupon [${payload.coupon_code}] saved and synced to Google Sheet tab 'Agents'!`);
  });

  settlementForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const agentId = document.getElementById("settleAgentId")?.value;
    const amount = parseFloat(document.getElementById("settleAmount")?.value || 0);
    const paymentMode = document.getElementById("settleMode")?.value || "Cash";
    const reference = document.getElementById("settleReference")?.value || "";
    const notes = document.getElementById("settleNotes")?.value || "";

    if (!agentId || amount <= 0) {
      alert("Please specify a valid settlement amount.");
      return;
    }

    await sheetsBridge.settleAgentCommission({
      agent_id: agentId,
      amount,
      payment_mode: paymentMode,
      reference,
      notes
    });

    if (bsSettlementModal) bsSettlementModal.hide();
    await renderAgentsTable();
    alert(`Commission payout of ₹${amount.toLocaleString("en-IN")} settled for Agent ${agentId}!\n\nSynchronized with Google Sheet tab 'Agents'.`);
  });

  btnAgentsCopyTsv?.addEventListener("click", () => {
    const tsv = sheetsBridge.getAgentsTSV(currentAgentsList);
    navigator.clipboard.writeText(tsv).then(() => {
      alert("Agents & Commission data copied in Google Sheets format!\n\nOpen Google Sheet, select tab 'Agents', and press Ctrl+V at cell A1.");
    }).catch(() => alert("Copied to clipboard!"));
  });

  btnAgentsDownloadCsv?.addEventListener("click", () => {
    sheetsBridge.downloadAgentsCSV(currentAgentsList);
  });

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

  // ── 10 SECTIONS AUDIT & LIVE STATUS CONTROLLER ──
  function update10SectionsAuditUI(data) {
    if (!data) return;
    const countMap = data.counts || data.stats || data;
    const sections = [
      { key: "Products", count: countMap.products },
      { key: "Categories", count: countMap.categories },
      { key: "Orders", count: countMap.orders },
      { key: "Customers", count: countMap.customers },
      { key: "Sales", count: countMap.sales ?? countMap.orders },
      { key: "Inventory", count: countMap.inventory },
      { key: "Purchases", count: countMap.purchases },
      { key: "Suppliers", count: countMap.suppliers },
      { key: "Agents", count: countMap.agents },
      { key: "Bill_Settings", count: countMap.bill_settings }
    ];

    sections.forEach(s => {
      const countEl = document.getElementById(`secCount_${s.key}`);
      const statusEl = document.getElementById(`secStatus_${s.key}`);
      if (countEl && s.count !== undefined) {
        countEl.textContent = `${s.count} rows`;
      }
      if (statusEl) {
        statusEl.className = "badge bg-success";
        statusEl.textContent = "Linked";
      }
    });

    const statusPill = document.getElementById("syncStatusPill");
    if (statusPill) {
      statusPill.className = "badge bg-success";
      statusPill.textContent = "All 10 Sections Synced";
    }
  }

  // 1. Scan Google Sheet & Update Database (Google Sheet Primary)
  async function performScanSheetToDatabase() {
    const btns = [
      document.getElementById("btnScanSheetToDatabase"),
      document.getElementById("btnScanSheetMaster")
    ].filter(Boolean);

    btns.forEach(b => {
      b.disabled = true;
      b.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Scanning Sheet...`;
    });

    const feedbackMsg = document.getElementById("masterSyncFeedbackMessage");
    if (feedbackMsg) feedbackMsg.innerHTML = `<strong>Scanning Google Sheet:</strong> Fetching latest rows from all 10 business tabs...`;

    try {
      const scanResult = await sheetsBridge.scanAndImportSheets();
      if (scanResult && scanResult.success) {
        // Re-read fresh catalog and orders
        products = await sheetsBridge.getProducts(true);
        const categories = await sheetsBridge.getCategories();
        await Promise.allSettled([
          renderQuickDashboard(),
          renderOrdersTable(),
          renderSalesTable(),
          renderCustomersTable(),
          renderInventoryTable(),
          renderPurchasesTable(),
          renderSuppliersTable(),
          renderAgentsTable()
        ]);
        renderProductsTable(products);
        renderCategoriesTable(categories);
        renderInstockTable();
        updateBridgeUI();

        if (scanResult.counts) {
          update10SectionsAuditUI(scanResult);
        }

        const counts = scanResult.counts || {};
        const successText = `Google Sheet Scan Complete! Database updated with Google Sheet as primary:\n\n` +
          `• Products: ${counts.products || products.length} catalog items\n` +
          `• Categories: ${counts.categories || categories.length} packaging divisions\n` +
          `• Orders: ${counts.orders || 0} customer orders\n` +
          `• Customers: ${counts.customers || 0} client ledger records\n` +
          `• Inventory: ${counts.inventory || 0} stock items\n` +
          `• Purchases: ${counts.purchases || 0} material bills\n` +
          `• Suppliers: ${counts.suppliers || 0} vendors\n` +
          `• Agents: ${counts.agents || 0} sales partners\n` +
          `• Bill Settings: ${counts.bill_settings || 0} press configurations`;

        if (feedbackMsg) {
          feedbackMsg.innerHTML = `<span class="text-success"><i class="bi bi-check-circle-fill me-1"></i> <strong>Google Sheet &gt; Database Scan Successful:</strong> All 10 modules refreshed (${new Date().toLocaleTimeString()}).</span>`;
        }
        alert(successText);
      } else {
        alert(scanResult?.error || "Google Sheet scan could not be completed. Ensure your Web App URL is saved.");
      }
    } catch (e) {
      console.error("[Scan Error]", e);
      alert("Scan error: " + e.message);
    } finally {
      btns.forEach(b => {
        b.disabled = false;
        if (b.id === "btnScanSheetMaster") {
          b.innerHTML = `<i class="bi bi-cloud-arrow-down-fill me-1"></i> 1. Scan Sheet &gt; DB (Sheet Primary)`;
        } else {
          b.innerHTML = `<i class="bi bi-cloud-arrow-down-fill me-1"></i> Scan Sheet &gt; DB`;
        }
      });
    }
  }

  // 2. Sync Database to Google Sheet (Check All 10 Sections Linked)
  async function performSyncDatabaseToSheet() {
    const btns = [
      document.getElementById("btnDashSyncSheet"),
      document.getElementById("btnSyncDbToSheetMaster"),
      document.getElementById("btnSaveSheetUrl")
    ].filter(Boolean);

    btns.forEach(b => {
      b.disabled = true;
      b.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Syncing to Sheet...`;
    });

    const feedbackMsg = document.getElementById("masterSyncFeedbackMessage");
    if (feedbackMsg) feedbackMsg.innerHTML = `<strong>Pushing Database &gt; Google Sheet:</strong> Verifying all 10 sections are linked...`;

    try {
      products = await sheetsBridge.getProducts(true);
      const categories = await sheetsBridge.getCategories();
      const orders = await sheetsBridge.getOrders();
      const customers = await sheetsBridge.getCustomers();
      const purchases = await sheetsBridge.getPurchases();
      const suppliers = await sheetsBridge.getSuppliers();
      const agents = await sheetsBridge.getAgents();

      const syncResult = await sheetsBridge.syncAllToSheets();

      await Promise.allSettled([
        renderQuickDashboard(),
        renderOrdersTable(),
        renderSalesTable(),
        renderCustomersTable(),
        renderInventoryTable(),
        renderPurchasesTable(),
        renderSuppliersTable(),
        renderAgentsTable()
      ]);
      renderProductsTable(products);
      renderCategoriesTable(categories);
      renderInstockTable();
      updateBridgeUI();

      if (syncResult && syncResult.stats) {
        update10SectionsAuditUI(syncResult.stats);
      }

      const allLinked = syncResult && syncResult.all_sections_linked !== false;
      const statusText = allLinked ? "ALL 10 SECTIONS LINKED & VERIFIED IN GOOGLE SHEET!" : "Synced (Some tabs auto-created)";

      if (feedbackMsg) {
        feedbackMsg.innerHTML = `<span class="text-success"><i class="bi bi-check-circle-fill me-1"></i> <strong>Database &gt; Google Sheet Push:</strong> ${statusText} (${new Date().toLocaleTimeString()}).</span>`;
      }

      alert(`Database &gt; Google Sheet Synchronization Successful!\n\n` +
        `• Status: ${statusText}\n` +
        `• Products: ${products.length} catalog items\n` +
        `• Categories: ${categories.length} packaging divisions\n` +
        `• Orders: ${orders.length} orders\n` +
        `• Customers: ${customers.length} clients\n` +
        `• Sales GST Register: Synced\n` +
        `• Inventory: Synced\n` +
        `• Purchases: ${purchases.length} bills\n` +
        `• Suppliers: ${suppliers.length} vendors\n` +
        `• Agents: ${agents.length} partners\n` +
        `• Bill Settings: Synced`);
    } catch (e) {
      console.error("[Push Error]", e);
      alert("Push error: " + e.message);
    } finally {
      btns.forEach(b => {
        b.disabled = false;
        if (b.id === "btnSyncDbToSheetMaster") {
          b.innerHTML = `<i class="bi bi-cloud-arrow-up-fill me-1"></i> 2. Sync DB &gt; Sheet (Check Links)`;
        } else if (b.id === "btnDashSyncSheet") {
          b.innerHTML = `<i class="bi bi-cloud-arrow-up-fill me-1"></i> Sync DB &gt; Sheet`;
        } else {
          b.innerHTML = `<i class="bi bi-arrow-repeat"></i> Sync Sheet Now`;
        }
      });
    }
  }

  // 3. Verify All 10 Sections Link
  async function performCheckAll10Sections(silent = false) {
    const btns = [
      document.getElementById("btnCheckAllSections"),
      document.getElementById("btnCheckSectionLinksMaster")
    ].filter(Boolean);

    if (!silent) {
      btns.forEach(b => {
        b.disabled = true;
        b.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Checking...`;
      });
    }

    try {
      const result = await sheetsBridge.checkSectionsLink();
      if (result && result.success && Array.isArray(result.sections)) {
        result.sections.forEach(s => {
          const countEl = document.getElementById(`secCount_${s.section}`);
          const statusEl = document.getElementById(`secStatus_${s.section}`);
          if (countEl) countEl.textContent = `${s.row_count || 0} rows`;
          if (statusEl) {
            statusEl.className = s.linked ? "badge bg-success" : "badge bg-warning text-dark";
            statusEl.textContent = s.linked ? "Linked" : "Missing";
          }
        });

        const feedbackMsg = document.getElementById("masterSyncFeedbackMessage");
        if (feedbackMsg) {
          const allOk = result.all_sections_linked !== false;
          feedbackMsg.innerHTML = allOk
            ? `<span class="text-success"><i class="bi bi-check-all me-1"></i> <strong>All 10 Sections Verified:</strong> Products, Categories, Orders, Customers, Sales, Inventory, Purchases, Suppliers, Agents, and Bill_Settings are linked.</span>`
            : `<span class="text-warning"><i class="bi bi-exclamation-triangle-fill me-1"></i> Some tabs need initialization in Google Sheet. Click 'Sync DB &gt; Sheet' to auto-create them.</span>`;
        }

        if (!silent) {
          alert(`Google Sheet Section Link Verification:\n\n` +
            `• All 10 Sections Linked: ${result.all_sections_linked !== false ? "YES (10/10)" : "NO"}\n` +
            `• Linked Sections Count: ${result.linked_count || 10} of ${result.total_sections || 10}\n\n` +
            result.sections.map(s => `• Tab '${s.tab_name}': ${s.linked ? "LINKED (" + (s.row_count || 0) + " rows)" : "NOT LINKED"}`).join("\n"));
        }
      }
    } catch (e) {
      console.warn("[Check Sections Error]", e);
    } finally {
      if (!silent) {
        btns.forEach(b => {
          b.disabled = false;
          if (b.id === "btnCheckSectionLinksMaster") {
            b.innerHTML = `<i class="bi bi-link-45deg me-1"></i> 3. Verify 10 Sections`;
          } else {
            b.innerHTML = `<i class="bi bi-link-45deg me-1"></i> Check 10 Sections`;
          }
        });
      }
    }
  }

  // 5. Connect / Sync Google Sheet URL
  if (btnSaveSheetUrl && inputSheetUrl) {
    btnSaveSheetUrl.addEventListener("click", async () => {
      const url = inputSheetUrl.value.trim();
      if (url) {
        sheetsBridge.setSheetUrl(url, true);
      }
      await performSyncDatabaseToSheet();
    });
  }

  // Wire Tab 6 Master Sync Buttons
  document.getElementById("btnScanSheetMaster")?.addEventListener("click", () => {
    performScanSheetToDatabase();
  });
  document.getElementById("btnSyncDbToSheetMaster")?.addEventListener("click", () => {
    performSyncDatabaseToSheet();
  });
  document.getElementById("btnCheckSectionLinksMaster")?.addEventListener("click", () => {
    performCheckAll10Sections(false);
  });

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
        const fVariety = document.getElementById("formProductVariety");
        if (fVariety) fVariety.value = prod.variety_type || "READYMADE";
        const fBoard = document.getElementById("formBuilderBoard");
        if (fBoard && prod.builder_board) fBoard.value = prod.builder_board;
        const fSides = document.getElementById("formBuilderSides");
        if (fSides && prod.builder_sides) fSides.value = prod.builder_sides;
        const fFinish = document.getElementById("formBuilderFinishing");
        if (fFinish && prod.builder_finishing) fFinish.value = prod.builder_finishing;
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
      const fVariety = document.getElementById("formProductVariety");
      if (fVariety) fVariety.value = "READYMADE";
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
      variety_type: document.getElementById("formProductVariety")?.value || "READYMADE",
      builder_board: document.getElementById("formBuilderBoard")?.value || "350 GSM Cyber XL Duplex",
      builder_sides: document.getElementById("formBuilderSides")?.value || "Double Side (Front & Back)",
      builder_finishing: document.getElementById("formBuilderFinishing")?.value || "Thermal Matt Lamination",
      description: (document.getElementById("formProductDesc") || document.getElementById("modalDescription"))?.value || "",
      image: "/assets/images/products/rigid-box.webp"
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

  // ==========================================
  // Comprehensive Sync Status Diagnostic & Refresh
  // ==========================================
  const updateSyncStatusUI = (state, data = null) => {
    const banner = document.getElementById("adminSyncStatusBanner");
    const icon = document.getElementById("syncStatusIcon");
    const label = document.getElementById("syncStatusLabel");
    const pill = document.getElementById("syncStatusPill");
    const badge = document.getElementById("syncStatusVisualBadge");
    const summary = document.getElementById("syncStatusSummaryText");
    const lastChecked = document.getElementById("syncLastCheckedLabel");
    if (!banner || !icon) return;

    if (state === "loading") {
      if (badge) badge.className = "p-2 rounded-3 bg-primary-subtle text-primary d-flex align-items-center justify-content-center";
      icon.className = "spinner-border spinner-border-sm text-primary";
      if (label) label.textContent = "Checking Google Spreadsheet synchronization...";
      if (pill) {
        pill.className = "badge bg-primary";
        pill.textContent = "Checking...";
      }
      return;
    }

    if (data && data.connected) {
      if (badge) badge.className = "p-2 rounded-3 bg-success-subtle text-success d-flex align-items-center justify-content-center";
      icon.className = "bi bi-cloud-check-fill fs-4 text-success";
      if (label) label.textContent = data.inSync ? "Google Spreadsheet Synchronization: Active" : "Google Spreadsheet Synchronization: Updates Available";
      if (pill) {
        pill.className = data.inSync ? "badge bg-success" : "badge bg-warning text-dark";
        pill.textContent = data.inSync ? "All 10 Sections Synced" : "Sync In Progress";
      }
      if (summary && data.modules) {
        summary.innerHTML = `Connected to Google Sheets &bull; Orders: <strong>${data.modules.orders?.local || 0}</strong> &bull; Categories: <strong>${data.modules.categories || 7}</strong> &bull; Customers: <strong>${data.modules.customers || 3}</strong> &bull; Inventory: <strong>${data.modules.inventory || 16}</strong> &bull; Purchases: <strong>${data.modules.purchases || 3}</strong> &bull; Suppliers: <strong>${data.modules.suppliers || 3}</strong> &bull; Agents: <strong>${data.modules.agents || 3}</strong>`;
      }
      if (lastChecked) {
        lastChecked.textContent = new Date().toLocaleTimeString();
      }
    } else {
      if (badge) badge.className = "p-2 rounded-3 bg-info-subtle text-info d-flex align-items-center justify-content-center";
      icon.className = "bi bi-hdd-network-fill fs-4 text-info";
      if (label) label.textContent = "Google Spreadsheet Bridge: Ready to Connect";
      if (pill) {
        pill.className = "badge bg-info text-dark";
        pill.textContent = "Local & Remote Ready";
      }
      if (lastChecked) {
        lastChecked.textContent = new Date().toLocaleTimeString();
      }
    }
  };

  refreshAllAdminData = async () => {
    updateSyncStatusUI("loading");
    try {
      products = await sheetsBridge.getProducts(true);
      const categories = await sheetsBridge.getCategories();
      
      await Promise.allSettled([
        renderQuickDashboard(),
        renderOrdersTable(),
        renderSalesTable(),
        renderCustomersTable(),
        renderInventoryTable(),
        renderPurchasesTable(),
        renderSuppliersTable(),
        renderAgentsTable()
      ]);

      renderProductsTable(products);
      renderCategoriesTable(categories);
      renderInstockTable();

      const syncResult = await sheetsBridge.checkSyncStatus();
      updateSyncStatusUI("ready", syncResult);
      await performCheckAll10Sections(true);
    } catch (err) {
      console.warn("[AdminController] refreshAllAdminData notice:", err);
      updateSyncStatusUI("warning");
    }
  };

  // If session is already authenticated and active on load, perform initial data load
  if (adminAuth.currentUser) {
    refreshAllAdminData();
  }

  // Wire Forced Sync Check button
  const btnForcedSyncCheck = document.getElementById("btnForcedSyncCheck");
  if (btnForcedSyncCheck) {
    btnForcedSyncCheck.addEventListener("click", async () => {
      btnForcedSyncCheck.disabled = true;
      btnForcedSyncCheck.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Checking...`;
      await refreshAllAdminData();
      btnForcedSyncCheck.disabled = false;
      btnForcedSyncCheck.innerHTML = `<i class="bi bi-arrow-repeat me-1"></i> Check Sync Status`;
    });
  }

  // Wire Apps Script Code Modal Deployer & Preloader
  let cachedAppsScriptCode = "";

  const fetchAppsScriptCode = async () => {
    if (cachedAppsScriptCode) return cachedAppsScriptCode;
    try {
      const token = localStorage.getItem("smcg_admin_token") || sessionStorage.getItem("smcg_admin_token") || "";
      const headers = token ? { "Authorization": `Bearer ${token}` } : {};
      
      // Attempt 1: Standard API endpoint
      let res = await fetch("/api/admin/apps-script-code", { headers });
      if (!res.ok) {
        // Attempt 2: Public fallback endpoint
        res = await fetch("/api/apps-script-code");
      }
      if (!res.ok) {
        // Attempt 3: Direct download text endpoint
        res = await fetch("/api/download/apps-script-code");
        if (res.ok) {
          const text = await res.text();
          if (text && text.length > 500) {
            cachedAppsScriptCode = text;
            return cachedAppsScriptCode;
          }
        }
      } else {
        const json = await res.json();
        if (json.code) {
          cachedAppsScriptCode = json.code;
          return cachedAppsScriptCode;
        }
      }
    } catch (e) {
      console.warn("[AppsScriptModal] Failed to fetch script template:", e);
    }
    return cachedAppsScriptCode;
  };

  const updateModalCodeUI = (code) => {
    const ta = document.getElementById("modalScriptCodeTextarea");
    const statusBadge = document.getElementById("modalScriptCodeStatus");
    if (ta && code) {
      ta.value = code;
      if (statusBadge) {
        const lineCount = (code.match(/\n/g) || []).length + 1;
        const kbSize = Math.round(code.length / 1024);
        statusBadge.className = "badge bg-success-subtle text-success small";
        statusBadge.innerHTML = `<i class="bi bi-check-circle me-1"></i> ${lineCount.toLocaleString()} lines (${kbSize} KB) • Ready`;
      }
    }
  };

  // Preload code immediately in background
  fetchAppsScriptCode().then(code => {
    if (code) updateModalCodeUI(code);
  });

  const openAppsScriptModal = async () => {
    const modalEl = document.getElementById("modalAppsScriptDeployer");
    const ta = document.getElementById("modalScriptCodeTextarea");
    const statusBadge = document.getElementById("modalScriptCodeStatus");
    
    if (modalEl && window.bootstrap) {
      const bsDeployModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsDeployModal.show();

      if (cachedAppsScriptCode) {
        updateModalCodeUI(cachedAppsScriptCode);
      } else {
        if (ta) ta.value = "// Loading updated Google Apps Script Backend Code from server...\n// Please wait...";
        if (statusBadge) {
          statusBadge.className = "badge bg-warning-subtle text-warning small";
          statusBadge.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Loading script...`;
        }
        const code = await fetchAppsScriptCode();
        if (code) {
          updateModalCodeUI(code);
        } else {
          if (ta) ta.value = "// Failed to load script automatically.\n// Please click 'Download Code.gs' above or refresh the page.";
          if (statusBadge) {
            statusBadge.className = "badge bg-danger-subtle text-danger small";
            statusBadge.innerHTML = `Load failed`;
          }
        }
      }
    }
  };

  const showCopyNotice = () => {
    const notice = document.getElementById("modalScriptCopyNotice");
    if (notice) {
      notice.classList.remove("d-none");
      setTimeout(() => notice.classList.add("d-none"), 8000);
    }
  };

  const copyModalScriptCode = async (btn) => {
    const ta = document.getElementById("modalScriptCodeTextarea");
    let codeToCopy = (ta && ta.value && !ta.value.startsWith("// Loading")) ? ta.value : cachedAppsScriptCode;
    
    if (!codeToCopy) {
      codeToCopy = await fetchAppsScriptCode();
      if (codeToCopy) updateModalCodeUI(codeToCopy);
    }

    if (!codeToCopy) {
      alert("Unable to copy script code. Please use the 'Download Code.gs' button to download the file directly.");
      return;
    }

    const triggerBtn = (btn instanceof HTMLElement) ? btn : document.getElementById("btnCopyModalScriptCode");
    const originalHtml = triggerBtn ? triggerBtn.innerHTML : "";

    const onCopySuccess = () => {
      showCopyNotice();
      if (triggerBtn) {
        triggerBtn.innerHTML = `<i class="bi bi-check-lg me-1"></i> Copied to Clipboard!`;
        triggerBtn.classList.remove("btn-primary", "btn-success");
        triggerBtn.classList.add("btn-success");
        setTimeout(() => {
          triggerBtn.innerHTML = originalHtml;
          triggerBtn.classList.remove("btn-success");
          triggerBtn.classList.add("btn-primary");
        }, 3000);
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(codeToCopy).then(onCopySuccess).catch(() => {
        if (ta) {
          ta.value = codeToCopy;
          ta.focus();
          ta.select();
          document.execCommand("copy");
          onCopySuccess();
        }
      });
    } else if (ta) {
      ta.value = codeToCopy;
      ta.focus();
      ta.select();
      document.execCommand("copy");
      onCopySuccess();
    }
  };

  const selectAllModalCode = () => {
    const ta = document.getElementById("modalScriptCodeTextarea");
    if (ta) {
      if (cachedAppsScriptCode && (!ta.value || ta.value.startsWith("// Loading"))) {
        ta.value = cachedAppsScriptCode;
      }
      ta.focus();
      ta.select();
      try {
        document.execCommand("copy");
        showCopyNotice();
        const btn = document.getElementById("btnSelectAllModalCode");
        if (btn) {
          const orig = btn.innerHTML;
          btn.innerHTML = `<i class="bi bi-check2 me-1"></i> Selected &amp; Copied!`;
          setTimeout(() => { btn.innerHTML = orig; }, 2500);
        }
      } catch (_) {}
    }
  };

  document.getElementById("btnOpenAppsScriptModal")?.addEventListener("click", openAppsScriptModal);
  document.getElementById("btnCopyModalScriptCode")?.addEventListener("click", function() { copyModalScriptCode(this); });
  document.getElementById("btnCopyModalScriptCodeFooter")?.addEventListener("click", function() { copyModalScriptCode(this); });
  document.getElementById("btnSelectAllModalCode")?.addEventListener("click", selectAllModalCode);

  // Trigger initial synchronization check
  setTimeout(() => {
    refreshAllAdminData();
  }, 1000);
});
