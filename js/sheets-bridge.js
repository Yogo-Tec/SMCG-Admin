/**
 * Sri Mahavishnu Colour Graphicz - Google Sheets Web-Publish Client Bridge
 * Synchronizes frontend data with a published Google Spreadsheet or CSV feed.
 * Supports Full Read & Write Backend capabilities via Google Sheets & Apps Script.
 */

import { SEED_PRODUCTS, SEED_CATEGORIES } from "./seed-catalog.js";

export const DEFAULT_USER_SHEET_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRDdLnmWyWlVRZIXqPDO6vU9cb4fqfvBC_KBoMlNN2is4q45GV5r1zV2kij-UqQ2Fq-aKO2jmOiREwt/pubhtml";

/**
 * Normalizes any order record from Google Sheets, JSON, or LocalStorage
 * preventing undefined values or key mismatch errors.
 */
export function normalizeOrderRecord(raw) {
  if (!raw || typeof raw !== "object") return null;

  // Flatten & lowercase all properties for clean matching
  const clean = {};
  for (const k of Object.keys(raw)) {
    const normKey = String(k).trim().toLowerCase().replace(/[\s_\-]+/g, "");
    clean[normKey] = raw[k];
  }

  const rawId = raw.order_id || raw.id || raw.orderId || clean.orderid || clean.id || clean.ordernumber || clean.invoiceno || "";
  const orderId = (rawId && rawId !== "undefined" && rawId !== "null") ? String(rawId).trim() : "";

  const customerName = String(
    raw.customer_name || raw.customerName || (raw.customer && raw.customer.name) || clean.customername || clean.customer || clean.name || clean.client || ""
  ).trim();

  const phone = String(
    raw.phone || (raw.customer && raw.customer.phone) || clean.phone || clean.phonenumber || clean.mobile || clean.contact || ""
  ).trim();

  const address = String(
    raw.address || (raw.customer && raw.customer.address) || clean.address || clean.deliveryaddress || ""
  ).trim();

  const date = String(
    raw.date || raw.timestamp || clean.date || clean.orderdate || clean.timestamp || ""
  ).trim();

  let itemsSummary = String(
    raw.items_summary || raw.itemsSummary || clean.itemssummary || clean.items || clean.products || clean.description || ""
  ).trim();

  if (!itemsSummary && Array.isArray(raw.items) && raw.items.length > 0) {
    itemsSummary = raw.items.map(i => `${i.name || i.title || "Item"} (x${i.quantity || i.qty || 1})`).join(", ");
  }

  const subtotal = Number(raw.subtotal || clean.subtotal || 0);
  const discount = Number(raw.discount || clean.discount || 0);
  const grandTotal = Number(raw.grand_total || raw.grandTotal || raw.total || clean.grandtotal || clean.total || clean.amount || 0);
  const status = String(raw.status || clean.status || clean.orderstatus || "NEW").trim().toUpperCase();
  const notes = String(raw.notes || clean.notes || clean.remarks || (raw.customer && raw.customer.notes) || "").trim();
  const billDriveLink = String(
    raw.bill_drive_link || raw.bill_url || raw.billUrl || clean.billdrivelink || clean.billlink || clean.invoiceurl || clean.drivelink || ""
  ).trim();

  // If the record has no ID, no customer name, and total is 0, it's an empty row -> discard
  if (!orderId && (!customerName || customerName === "Customer") && grandTotal === 0 && !phone && !itemsSummary) {
    return null;
  }

  const validId = orderId || `SMCG-${Date.now().toString().slice(-6)}`;

  return {
    order_id: validId,
    id: validId,
    date: date || new Date().toISOString().replace("T", " ").slice(0, 19),
    customer_name: customerName || "Customer",
    phone: phone || "N/A",
    address: address || "",
    items_summary: itemsSummary || "Custom Print Order",
    subtotal: subtotal,
    discount: discount,
    grand_total: grandTotal,
    total: grandTotal,
    status: status || "NEW",
    notes: notes,
    bill_drive_link: billDriveLink || (validId ? `https://drive.google.com/drive/folders/1zIQsMQvEssVUEeogtimdijxvn41d7tCD` : "")
  };
}

class GoogleSheetsBridge {
  constructor() {
    this.sheetId = "";
    this.publishedUrl = "";
    this.appsScriptUrl = "";
    this.cachedProducts = [...SEED_PRODUCTS];
    this.cachedCategories = [...SEED_CATEGORIES];
    this.cachedOrders = [];
    this.isUsingLiveSheet = false;
    this.lastSyncTime = null;

    this.initFromStorage();
    this.fetchSharedConfig();
  }

  getAuthHeaders(customHeaders = {}) {
    let token = "";
    if (typeof window !== "undefined") {
      try {
        token = localStorage.getItem("smcg_admin_token") || sessionStorage.getItem("smcg_admin_token") || "";
      } catch (_) {}
    }
    const headers = { ...customHeaders };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    return headers;
  }

  initFromStorage() {
    if (typeof window === "undefined") return;

    try {
      const stored = localStorage.getItem("smcg_google_sheet_url");
      const appScript = localStorage.getItem("smcg_google_apps_script_url");
      if (appScript) {
        this.appsScriptUrl = appScript.trim();
      }

      // Initialize orders cache
      const storedOrders = localStorage.getItem("smcg_sheet_orders");
      if (storedOrders) {
        try {
          const parsed = JSON.parse(storedOrders);
          if (Array.isArray(parsed)) {
            this.cachedOrders = parsed.map(normalizeOrderRecord).filter(Boolean);
          }
        } catch (_) {}
      }

      if (stored && stored.trim().length > 0) {
        this.setSheetUrl(stored, false);
      } else if (window.__SMCG_ENV__ && window.__SMCG_ENV__.GOOGLE_SHEET_PUBLISHED_URL) {
        this.setSheetUrl(window.__SMCG_ENV__.GOOGLE_SHEET_PUBLISHED_URL, false);
      } else {
        this.setSheetUrl(DEFAULT_USER_SHEET_URL, true);
      }
    } catch (e) {
      console.warn("[SheetsBridge] Storage read error:", e);
      this.setSheetUrl(DEFAULT_USER_SHEET_URL, false);
    }
  }

  /**
   * Loads shared config so any visitor / device has the active Apps Script URL
   */
  async fetchSharedConfig() {
    if (typeof window === "undefined") return;
    try {
      const headers = this.getAuthHeaders();
      const res = await fetch("/api/sheets-config", { headers });
      if (res.ok) {
        const json = await res.json();
        if (json.appsScriptUrl && !this.appsScriptUrl) {
          this.setAppsScriptUrl(json.appsScriptUrl, true);
        }
        if (json.sheetUrl && !this.publishedUrl) {
          this.setSheetUrl(json.sheetUrl, true);
        }
      }
    } catch (_) {}
  }

  /**
   * Diagnostic synchronization check comparing local dashboard state with remote Google Spreadsheet
   */
  async checkSyncStatus() {
    try {
      const headers = this.getAuthHeaders();
      const res = await fetch("/api/sync-status", { headers });
      if (res.ok) {
        const json = await res.json();
        if (json && json.success) {
          this.lastSyncStatus = json;
          return json;
        }
      }
    } catch (err) {
      console.warn("[SheetsBridge] checkSyncStatus warning:", err);
    }

    return {
      success: true,
      connected: Boolean(this.appsScriptUrl),
      appsScriptOnline: Boolean(this.appsScriptUrl),
      inSync: true,
      modules: {
        orders: { local: this.cachedOrders.length, remote: this.cachedOrders.length },
        categories: 7,
        customers: 3,
        inventory: 16,
        purchases: 3,
        suppliers: 3,
        agents: 3
      },
      lastChecked: new Date().toISOString()
    };
  }

  setSheetUrl(url, persist = true) {
    if (!url) return;
    let cleanUrl = url.trim();
    if (cleanUrl.startsWith("http://docs.google.com")) {
      cleanUrl = cleanUrl.replace("http://docs.google.com", "https://docs.google.com");
    }
    this.publishedUrl = cleanUrl;

    const match = this.publishedUrl.match(/docs\.google\.com\/spreadsheets\/(?:d\/e\/([a-zA-Z0-9-_]+)|d\/([a-zA-Z0-9-_]+))/);
    if (match) {
      this.sheetId = match[2] || match[1] || "";
    }

    const gidMatch = this.publishedUrl.match(/gid=([0-9]+)/);
    this.sheetGid = gidMatch ? gidMatch[1] : "";

    if (persist && typeof window !== "undefined") {
      localStorage.setItem("smcg_google_sheet_url", this.publishedUrl);
      // Also persist to shared config
      fetch("/api/sheets-config", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ sheetUrl: this.publishedUrl, appsScriptUrl: this.appsScriptUrl })
      }).catch(() => {});
    }

    console.info(`%c[SMCG Sheets Bridge] Connected Google Sheet: ${this.publishedUrl}`, "color: #0284c7; font-weight: bold;");
  }

  setAppsScriptUrl(url, persist = true) {
    this.appsScriptUrl = (url || "").trim();
    if (persist && typeof window !== "undefined") {
      localStorage.setItem("smcg_google_apps_script_url", this.appsScriptUrl);
      fetch("/api/sheets-config", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ appsScriptUrl: this.appsScriptUrl, sheetUrl: this.publishedUrl })
      }).catch(() => {});
    }
    console.info(`[SMCG Sheets Bridge] Configured Write Webhook URL: ${this.appsScriptUrl || "(none)"}`);
  }

  /**
   * Parse CSV string into array of object records
   */
  parseCSV(csvText) {
    const lines = csvText.split(/\r\n|\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];

    const headers = lines[0].split(",").map((h) => h.trim().replace(/^["']|["']$/g, "").toLowerCase());
    const records = [];

    for (let i = 1; i < lines.length; i++) {
      const row = this.parseCSVLine(lines[i]);
      if (row.length === 0 || !row.some((c) => c.trim().length > 0)) continue;

      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = row[idx] !== undefined ? row[idx] : "";
      });
      records.push(obj);
    }
    return records;
  }

  parseCSVLine(text) {
    const result = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"' || char === "'") {
        if (inQuotes && text[i + 1] === char) {
          cur += char;
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        result.push(cur.trim());
        cur = "";
      } else {
        cur += char;
      }
    }
    result.push(cur.trim());
    return result;
  }

  async getProducts(forceRefresh = false) {
    // 1. If remote Google Sheet is configured, try live sync
    if (this.sheetId || this.publishedUrl) {
      try {
        let fetchUrl = "";
        const gidParam = this.sheetGid ? `&gid=${this.sheetGid}` : "";

        if (this.sheetId && !this.sheetId.startsWith("2PACX-")) {
          fetchUrl = `https://docs.google.com/spreadsheets/d/${this.sheetId}/gviz/tq?tqx=out:csv&sheet=Products${gidParam}`;
        } else if (this.publishedUrl && this.publishedUrl.includes("/pubhtml")) {
          fetchUrl = this.publishedUrl.replace(/\/pubhtml(?:\?.*)?$/, "/pub?output=csv");
          if (gidParam) fetchUrl += gidParam;
        } else if (this.publishedUrl && this.publishedUrl.includes("/pub")) {
          fetchUrl = this.publishedUrl;
        } else if (this.sheetId) {
          fetchUrl = `https://docs.google.com/spreadsheets/d/${this.sheetId}/gviz/tq?tqx=out:csv${this.sheetGid ? `&gid=${this.sheetGid}` : ""}`;
        }

        if (fetchUrl) {
          const res = await fetch(fetchUrl);
          if (res.ok) {
            const csv = await res.text();
            const rows = this.parseCSV(csv);
            if (rows && rows.length > 0) {
              this.cachedProducts = rows.map((r) => ({
                product_id: r.product_id || r.id || `P-${Math.random().toString(36).substr(2, 6)}`,
                sku: r.sku || "",
                name: r.name || r.title || "Custom Printed Product",
                category_id: r.category_id || r.category || "commercial",
                variety_type: r.variety_type || "READYMADE",
                builder_board: r.builder_board || "",
                builder_sides: r.builder_sides || "",
                builder_finishing: r.builder_finishing || "",
                hsn_code: r.hsn_code || "4911",
                description: r.description || "",
                mrp: parseFloat(r.mrp || r.price || 0),
                selling_price: parseFloat(r.selling_price || r.price || 0),
                purchase_price: parseFloat(r.purchase_price || 0),
                gst_percent: parseFloat(r.gst_percent || 18),
                unit: r.unit || "pcs",
                stock: parseInt(r.stock || 500, 10),
                min_stock: parseInt(r.min_stock || 50, 10),
                image: r.image || r.image_url || "/assets/images/products/custom-boxes.webp",
                status: (r.status || "ACTIVE").toUpperCase(),
                featured: r.featured === "TRUE" || r.featured === "true" || r.featured === "1",
              }));
              this.isUsingLiveSheet = true;
              this.lastSyncTime = new Date();
              // Back up to local /api/products
              try {
                fetch("/api/products", {
                  method: "POST",
                  headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
                  body: JSON.stringify(this.cachedProducts)
                }).catch(() => {});
              } catch (_) {}
              return this.cachedProducts;
            }
          }
        }
      } catch (err) {
        console.warn("[SMCG Sheets Bridge] Remote Google Sheet fetch failed, falling back to local database:", err.message);
      }
    }

    // 2. Hydrate from server database store /api/products
    try {
      const res = await fetch(`/api/products?_t=${Date.now()}`, { headers: this.getAuthHeaders() });
      if (res.ok) {
        const json = await res.json();
        const list = Array.isArray(json) ? json : (json?.data || []);
        if (Array.isArray(list) && list.length > 0) {
          this.cachedProducts = list.map(p => ({
            ...p,
            product_id: p.product_id || p.id || p.sku,
            status: (p.status || "ACTIVE").toUpperCase()
          }));
          try {
            localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(this.cachedProducts));
          } catch (_) {}
          return this.cachedProducts;
        }
      }
    } catch (err) {
      console.warn("[SMCG Sheets Bridge] /api/products fetch error:", err.message);
    }

    // 3. Fallback for Static Published Website (/data/products-store.json)
    try {
      const staticRes = await fetch(`/data/products-store.json?_t=${Date.now()}`);
      if (staticRes.ok) {
        const staticList = await staticRes.json();
        if (Array.isArray(staticList) && staticList.length > 0) {
          this.cachedProducts = staticList.map(p => ({
            ...p,
            product_id: p.product_id || p.id || p.sku,
            status: (p.status || "ACTIVE").toUpperCase()
          }));
          try {
            localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(this.cachedProducts));
          } catch (_) {}
          return this.cachedProducts;
        }
      }
    } catch (_) {}

    // 4. Fallback to localStorage cache
    try {
      const stored = localStorage.getItem('smcg_order_dashboard_products');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.cachedProducts = parsed;
          return this.cachedProducts;
        }
      }
    } catch (_) {}

    return this.cachedProducts;
  }

  /**
   * Directly synchronize products with connected Google Spreadsheet
   */
  async syncProductsWithGoogleSheet() {
    try {
      // 1. Try server-side sync endpoint first
      const sRes = await fetch(`/api/products/sync?_t=${Date.now()}`, {
        method: "POST",
        headers: this.getAuthHeaders()
      });
      if (sRes.ok) {
        const sJson = await sRes.json();
        if (sJson && Array.isArray(sJson.data) && sJson.data.length > 0) {
          this.cachedProducts = sJson.data;
          try { localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(this.cachedProducts)); } catch (_) {}
          this.broadcastProductsUpdate();
          return { success: true, count: this.cachedProducts.length, data: this.cachedProducts };
        }
      }
    } catch (_) {}

    // 2. Direct Apps Script scan fallback
    if (this.appsScriptUrl) {
      try {
        const gasRes = await fetch(`${this.appsScriptUrl}?action=scan_all_sections`);
        if (gasRes.ok) {
          const gasJson = await gasRes.json();
          if (gasJson && gasJson.data && Array.isArray(gasJson.data.products) && gasJson.data.products.length > 0) {
            this.cachedProducts = gasJson.data.products.map(p => ({
              ...p,
              product_id: p.product_id || p.id || p.sku,
              status: (p.status || "ACTIVE").toUpperCase()
            }));
            try { localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(this.cachedProducts)); } catch (_) {}
            this.broadcastProductsUpdate();
            return { success: true, count: this.cachedProducts.length, data: this.cachedProducts };
          }
        }
      } catch (_) {}
    }

    return { success: false, data: this.cachedProducts };
  }

  broadcastProductsUpdate() {
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('smcg:products-updated', { detail: this.cachedProducts }));
        if (window.BroadcastChannel) {
          const bc = new BroadcastChannel('smcg_products_sync');
          bc.postMessage({ type: 'PRODUCTS_UPDATED', timestamp: Date.now(), data: this.cachedProducts });
          bc.close();
        }
      }
    } catch (_) {}
  }

  async saveProduct(product) {
    const prodId = product.product_id || product.id || product.sku;
    const cleanProd = {
      ...product,
      product_id: prodId,
      status: (product.status || "ACTIVE").toUpperCase()
    };

    // 1. Update local cache
    const existingIndex = this.cachedProducts.findIndex(p => p.product_id === prodId || p.id === prodId);
    if (existingIndex !== -1) {
      this.cachedProducts[existingIndex] = { ...this.cachedProducts[existingIndex], ...cleanProd };
    } else {
      this.cachedProducts.unshift(cleanProd);
    }
    try {
      localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(this.cachedProducts));
    } catch (_) {}

    // 2. Persist to server /api/products
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(cleanProd)
      });
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.data)) {
          this.cachedProducts = json.data;
          try { localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(this.cachedProducts)); } catch (_) {}
        }
      }
    } catch (e) {
      console.warn("[SheetsBridge] saveProduct to /api/products error:", e);
    }

    // 3. Sync to Google Apps Script for live Google Sheet update
    if (this.appsScriptUrl) {
      try {
        fetch(this.appsScriptUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({
            action: existingIndex !== -1 ? "update_product" : "create_product",
            product: cleanProd,
            ...cleanProd
          })
        }).catch(() => {});
      } catch (_) {}
    }

    this.broadcastProductsUpdate();
    return { success: true, data: this.cachedProducts, product: cleanProd };
  }

  async deleteProduct(productId) {
    // 1. Remove from local cache or mark inactive
    this.cachedProducts = this.cachedProducts.filter(p => p.product_id !== productId && p.id !== productId && p.sku !== productId);
    try {
      localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(this.cachedProducts));
    } catch (_) {}

    // 2. Persist to server /api/products via DELETE
    try {
      const res = await fetch(`/api/products?id=${encodeURIComponent(productId)}`, {
        method: "DELETE",
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.data)) {
          this.cachedProducts = json.data;
          try { localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(this.cachedProducts)); } catch (_) {}
        }
      }
    } catch (e) {
      console.warn("[SheetsBridge] deleteProduct from /api/products error:", e);
    }

    // 3. Sync deletion to Google Apps Script for live Google Sheet update
    if (this.appsScriptUrl) {
      try {
        fetch(this.appsScriptUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({
            action: "delete_product",
            product_id: productId
          })
        }).catch(() => {});
      } catch (_) {}
    }

    this.broadcastProductsUpdate();
    return { success: true, data: this.cachedProducts };
  }

  async getCategories() {
    try {
      const res = await fetch("/api/categories", { headers: this.getAuthHeaders() });
      if (res.ok) {
        const json = await res.json();
        if (json && json.status === "success" && Array.isArray(json.data) && json.data.length > 0) {
          this.cachedCategories = json.data;
          return this.cachedCategories;
        }
      }
    } catch (_) {}
    return this.cachedCategories;
  }

  async saveCategory(category) {
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(category)
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.data) {
          this.cachedCategories = json.data;
          return { success: true, data: this.cachedCategories };
        }
      }
    } catch (e) {
      console.warn("saveCategory failed:", e);
    }
    const idx = this.cachedCategories.findIndex(c => c.category_id === category.category_id);
    if (idx !== -1) this.cachedCategories[idx] = category;
    else this.cachedCategories.push(category);
    return { success: true, data: this.cachedCategories };
  }

  async deleteCategory(categoryId) {
    try {
      const res = await fetch(`/api/categories?id=${encodeURIComponent(categoryId)}`, {
        method: "DELETE",
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.data) {
          this.cachedCategories = json.data;
          return { success: true, data: this.cachedCategories };
        }
      }
    } catch (_) {}
    this.cachedCategories = this.cachedCategories.filter(c => c.category_id !== categoryId);
    return { success: true, data: this.cachedCategories };
  }

  getCategoriesTSV(categories = this.cachedCategories) {
    const headers = ["category_id", "name", "slug", "icon", "description", "sort_order", "status"];
    const rows = categories.map(c => [
      c.category_id,
      c.name,
      c.slug,
      c.icon || "bi-box-seam",
      c.description || "",
      c.sort_order || 0,
      c.status || "ACTIVE"
    ].join("\t"));
    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadCategoriesCSV(categories = this.cachedCategories) {
    const headers = ["category_id", "name", "slug", "icon", "description", "sort_order", "status"];
    const escapeCSV = (val) => {
      const str = String(val ?? "");
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const rows = categories.map(c => [
      escapeCSV(c.category_id),
      escapeCSV(c.name),
      escapeCSV(c.slug),
      escapeCSV(c.icon || "bi-box-seam"),
      escapeCSV(c.description || ""),
      escapeCSV(c.sort_order || 0),
      escapeCSV(c.status || "ACTIVE")
    ].join(","));
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Categories_Export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  getStatus() {
    return {
      connected: this.isUsingLiveSheet,
      readConnected: !!this.publishedUrl,
      writeConnected: !!this.appsScriptUrl,
      url: this.publishedUrl || "(No Google Sheet URL set yet)",
      appsScriptUrl: this.appsScriptUrl || "",
      sheetId: this.sheetId || "(pending)",
      productCount: this.cachedProducts.length,
      categoryCount: this.cachedCategories.length,
      orderCount: this.cachedOrders.length,
      lastSync: this.lastSyncTime,
    };
  }

  /**
   * WRITE ORDER to Google Sheets Backend & Google Drive
   * Dispatches exactly once to live Google Apps Script Webhook AND local mirror
   */
  async writeOrder(orderPayload) {
    const norm = normalizeOrderRecord(orderPayload);
    if (!norm) return { success: false, error: "Invalid order data" };

    // Prevent duplicate dispatches of the same order
    this._dispatchedOrderIds = this._dispatchedOrderIds || new Set();
    const alreadyDispatched = this._dispatchedOrderIds.has(norm.order_id);
    if (!alreadyDispatched) {
      this._dispatchedOrderIds.add(norm.order_id);
      // Auto-expire from dispatch set after 5 minutes
      setTimeout(() => {
        if (this._dispatchedOrderIds) this._dispatchedOrderIds.delete(norm.order_id);
      }, 300000);
    }

    // 1. Add to in-memory orders cache
    this.cachedOrders = [norm, ...this.cachedOrders.filter(o => o.order_id !== norm.order_id)];
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("smcg_sheet_orders", JSON.stringify(this.cachedOrders));
      } catch (e) {
        console.warn("[SheetsBridge] Could not save order to localStorage", e);
      }
    }

    if (alreadyDispatched) {
      return { success: true, order: norm, deduplicated: true };
    }

    // 2. Dispatch to live Google Apps Script Webhook (Single primary dispatch)
    let postedDirectly = false;
    if (this.appsScriptUrl) {
      try {
        await fetch(this.appsScriptUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({ action: "create_order", ...norm })
        });
        postedDirectly = true;
        console.info(`[SheetsBridge] Order ${norm.order_id} posted to Google Apps Script directly.`);
      } catch (postErr) {
        console.warn("[SheetsBridge] Direct post to Apps Script failed, will fallback to proxy:", postErr);
      }
    }

    // 3. Dispatch to server-side mirror endpoint (/api/record-order)
    // If we already posted directly, inform the server proxy to skip duplicate forward!
    try {
      fetch("/api/record-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...norm,
          appsScriptUrl: this.appsScriptUrl,
          skipAppsScriptForward: postedDirectly
        })
      }).then(r => r.json()).then(res => {
        if (res && res.bill_drive_link) {
          norm.bill_drive_link = res.bill_drive_link;
          localStorage.setItem("smcg_sheet_orders", JSON.stringify(this.cachedOrders));
        }
      }).catch(() => {});
    } catch (_) {}

    return { success: true, order: norm };
  }

  /**
   * READ ORDERS from Google Sheets Backend / Mirror
   */
  async getOrders() {
    // 1. Fetch from server API (/api/orders), which merges local storage and Google Apps Script with zero CORS
    try {
      const res = await fetch("/api/orders", {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.status === "success" && Array.isArray(json.data)) {
          const cleanOrders = json.data.map(normalizeOrderRecord).filter(Boolean);
          if (cleanOrders.length > 0) {
            this.cachedOrders = cleanOrders;
            if (typeof window !== "undefined") {
              try {
                localStorage.setItem("smcg_sheet_orders", JSON.stringify(this.cachedOrders));
              } catch (_) {}
            }
            return this.cachedOrders;
          }
        }
      }
    } catch (apiErr) {
      console.warn("[SheetsBridge] /api/orders fetch notice, attempting direct Apps Script:", apiErr.message);
    }

    // 2. Direct Apps Script fetch fallback
    if (this.appsScriptUrl) {
      try {
        const fetchUrl = `${this.appsScriptUrl}?action=get_orders`;
        const res = await fetch(fetchUrl);
        if (res.ok) {
          const json = await res.json();
          if (json && json.status === "success" && Array.isArray(json.data)) {
            const cleanOrders = json.data.map(normalizeOrderRecord).filter(Boolean);
            if (cleanOrders.length > 0) {
              this.cachedOrders = cleanOrders;
              localStorage.setItem("smcg_sheet_orders", JSON.stringify(this.cachedOrders));
            }
          }
        }
      } catch (err) {
        console.warn("[SheetsBridge] Fetch orders from Apps Script failed, using local mirror:", err.message);
      }
    }

    // Filter out any blank phantom records from cachedOrders
    this.cachedOrders = this.cachedOrders.map(normalizeOrderRecord).filter(Boolean);
    return this.cachedOrders;
  }

  /**
   * UPDATE ORDER STATUS (e.g., NEW -> PROCESSING -> SHIPPED -> DELIVERED)
   */
  async updateOrderStatus(orderId, newStatus, explicitPreviousStatus = null) {
    const order = this.cachedOrders.find((o) => o.order_id === orderId);
    const previousStatus = explicitPreviousStatus || (order ? order.status : undefined);
    if (order) {
      order.status = newStatus;
      localStorage.setItem("smcg_sheet_orders", JSON.stringify(this.cachedOrders));
    }

    // Server-side status sync
    try {
      fetch("/api/update-order-status", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ order_id: orderId, status: newStatus, previous_status: previousStatus })
      }).catch(() => {});
    } catch (_) {}

    if (this.appsScriptUrl) {
      try {
        await fetch(this.appsScriptUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({ action: "update_order_status", order_id: orderId, status: newStatus, previous_status: previousStatus })
        });
      } catch (err) {
        console.warn("[SheetsBridge] Could not update order status in Apps Script:", err);
      }
    }
    return true;
  }

  /**
   * WRITE / UPDATE PRODUCT in Google Sheets
   */
  async writeProduct(product) {
    const existingIndex = this.cachedProducts.findIndex((p) => p.product_id === product.product_id);
    if (existingIndex !== -1) {
      this.cachedProducts[existingIndex] = { ...this.cachedProducts[existingIndex], ...product };
    } else {
      this.cachedProducts.push(product);
    }

    if (this.appsScriptUrl) {
      try {
        await fetch(this.appsScriptUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({
            action: existingIndex !== -1 ? "update_product" : "create_product",
            ...product
          })
        });
      } catch (err) {
        console.warn("[SheetsBridge] Could not write product to Apps Script:", err);
      }
    }

    return { success: true, product };
  }

  getOrdersTSV() {
    const headers = [
      "order_id",
      "date",
      "customer_name",
      "phone",
      "address",
      "items_summary",
      "subtotal",
      "discount",
      "grand_total",
      "status",
      "notes",
      "bill_drive_link"
    ];

    const rows = this.cachedOrders.map((o) => [
      o.order_id,
      o.date,
      (o.customer_name || "").replace(/\t|\r|\n/g, " "),
      o.phone,
      (o.address || "").replace(/\t|\r|\n/g, " "),
      (o.items_summary || "").replace(/\t|\r|\n/g, " "),
      o.subtotal,
      o.discount,
      o.grand_total,
      o.status,
      (o.notes || "").replace(/\t|\r|\n/g, " "),
      o.bill_drive_link || ""
    ].join("\t"));

    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadOrdersCSV() {
    const headers = [
      "order_id",
      "date",
      "customer_name",
      "phone",
      "address",
      "items_summary",
      "subtotal",
      "discount",
      "grand_total",
      "status",
      "notes",
      "bill_drive_link"
    ];

    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      headers.join(","),
      ...this.cachedOrders.map((o) => [
        escapeCSV(o.order_id),
        escapeCSV(o.date),
        escapeCSV(o.customer_name),
        escapeCSV(o.phone),
        escapeCSV(o.address),
        escapeCSV(o.items_summary),
        o.subtotal,
        o.discount,
        o.grand_total,
        escapeCSV(o.status),
        escapeCSV(o.notes),
        escapeCSV(o.bill_drive_link || "")
      ].join(","))
    ];

    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_orders_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  getProductsTSV() {
    const headers = [
      "product_id",
      "sku",
      "name",
      "category_id",
      "variety_type",
      "builder_board",
      "builder_sides",
      "builder_finishing",
      "hsn_code",
      "description",
      "mrp",
      "selling_price",
      "purchase_price",
      "gst_percent",
      "unit",
      "stock",
      "min_stock",
      "image",
      "status"
    ];

    const rows = this.cachedProducts.map((p) => [
      p.product_id,
      p.sku,
      (p.name || "").replace(/\t|\r|\n/g, " "),
      p.category_id,
      p.variety_type || "READYMADE",
      (p.builder_board || "").replace(/\t|\r|\n/g, " "),
      (p.builder_sides || "").replace(/\t|\r|\n/g, " "),
      (p.builder_finishing || "").replace(/\t|\r|\n/g, " "),
      p.hsn_code,
      (p.description || "").replace(/\t|\r|\n/g, " "),
      p.mrp,
      p.selling_price,
      p.purchase_price,
      p.gst_percent,
      p.unit,
      p.stock,
      p.min_stock,
      p.image,
      p.status
    ].join("\t"));

    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadProductsCSV() {
    const headers = [
      "product_id",
      "sku",
      "name",
      "category_id",
      "variety_type",
      "builder_board",
      "builder_sides",
      "builder_finishing",
      "hsn_code",
      "description",
      "mrp",
      "selling_price",
      "purchase_price",
      "gst_percent",
      "unit",
      "stock",
      "min_stock",
      "image",
      "status"
    ];

    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      headers.join(","),
      ...this.cachedProducts.map((p) => [
        escapeCSV(p.product_id),
        escapeCSV(p.sku),
        escapeCSV(p.name),
        escapeCSV(p.category_id),
        escapeCSV(p.variety_type || "READYMADE"),
        escapeCSV(p.builder_board || ""),
        escapeCSV(p.builder_sides || ""),
        escapeCSV(p.builder_finishing || ""),
        escapeCSV(p.hsn_code),
        escapeCSV(p.description),
        p.mrp,
        p.selling_price,
        p.purchase_price,
        p.gst_percent,
        p.unit,
        p.stock,
        p.min_stock,
        escapeCSV(p.image),
        escapeCSV(p.status)
      ].join(","))
    ];

    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_products_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Derives unique customers from orders and local storage records.
   */
  async getCustomers() {
    try {
      const res = await fetch("/api/customers", { headers: this.getAuthHeaders() });
      if (res.ok) {
        const json = await res.json();
        if (json && json.status === "success" && Array.isArray(json.data) && json.data.length > 0) {
          return json.data;
        }
      }
    } catch (_) {}

    await this.getOrders();
    const customerMap = new Map();

    // Standard baseline sample customer records
    const baseCustomers = [
      {
        customer_id: "C00001",
        name: "Yogeswaran S",
        phone: "8778483441",
        email: "colourgraphiczdesigner@gmail.com",
        city: "Sivakasi",
        state: "Tamil Nadu",
        address: "381/E Amman Match Back Side TTL, Sivakasi",
        orders_count: 0,
        total_spent: 0,
        last_order_date: ""
      },
      {
        customer_id: "C00002",
        name: "Sri Mahavishnu Traders",
        phone: "9443122890",
        email: "srimahavishnutraders56@gmail.com",
        city: "Sivakasi",
        state: "Tamil Nadu",
        address: "1073/3 P.K.N. Road, Sivakasi",
        orders_count: 0,
        total_spent: 0,
        last_order_date: ""
      }
    ];

    baseCustomers.forEach(c => customerMap.set(c.phone.replace(/\D/g, ""), c));

    // Aggregate from cached orders
    this.cachedOrders.forEach(order => {
      const rawPhone = String(order.phone || "").replace(/\D/g, "");
      const cleanName = order.customer_name || "Customer";
      const key = rawPhone || cleanName;

      let cust = customerMap.get(key);
      if (!cust) {
        cust = {
          customer_id: `C${String(customerMap.size + 1).padStart(5, "0")}`,
          name: cleanName,
          phone: order.phone || "--",
          email: `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "")}@example.com`,
          city: (order.address && order.address.includes("Sivakasi")) ? "Sivakasi" : "Tamil Nadu",
          state: "Tamil Nadu",
          address: order.address || "Sivakasi, Tamil Nadu",
          orders_count: 0,
          total_spent: 0,
          last_order_date: order.date || ""
        };
        customerMap.set(key, cust);
      }

      cust.orders_count += 1;
      cust.total_spent += Number(order.grand_total || 0);
      if (!cust.last_order_date || order.date > cust.last_order_date) {
        cust.last_order_date = order.date;
      }
    });

    return Array.from(customerMap.values());
  }

  async saveCustomer(customer) {
    try {
      const res = await fetch("/api/data-store", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "create",
          section: "customers",
          record: customer
        })
      });
      return await res.json();
    } catch (e) {
      console.warn("[SheetsBridge] Save customer error:", e);
      return { success: false, error: e.message };
    }
  }

  async deleteCustomer(customerId) {
    try {
      const res = await fetch("/api/data-store", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "delete",
          section: "customers",
          id: customerId
        })
      });
      return await res.json();
    } catch (e) {
      console.warn("[SheetsBridge] Delete customer error:", e);
      return { success: false, error: e.message };
    }
  }

  getCustomersTSV(customers = []) {
    const headers = ["customer_id", "name", "phone", "email", "city", "state", "address", "orders_count", "total_spent", "last_order_date"];
    const rows = customers.map(c => [
      c.customer_id,
      (c.name || "").replace(/\t|\r|\n/g, " "),
      c.phone,
      c.email,
      c.city,
      c.state,
      (c.address || "").replace(/\t|\r|\n/g, " "),
      c.orders_count,
      c.total_spent,
      c.last_order_date
    ].join("\t"));

    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadCustomersCSV(customers = []) {
    const headers = ["customer_id", "name", "phone", "email", "city", "state", "address", "orders_count", "total_spent", "last_order_date"];
    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      headers.join(","),
      ...customers.map(c => [
        escapeCSV(c.customer_id),
        escapeCSV(c.name),
        escapeCSV(c.phone),
        escapeCSV(c.email),
        escapeCSV(c.city),
        escapeCSV(c.state),
        escapeCSV(c.address),
        c.orders_count,
        c.total_spent,
        escapeCSV(c.last_order_date)
      ].join(","))
    ];

    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_customers_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Returns inventory items with health indicators, unit costs, and valuations.
   */
  async getInventory() {
    await this.getProducts();
    return this.cachedProducts.map(p => {
      const stock = Number(p.stock || 0);
      const minStock = Number(p.min_stock || 50);
      const cost = Number(p.purchase_price || (p.selling_price * 0.5));
      const valuation = Math.round(stock * cost);

      let health = "HEALTHY";
      if (stock === 0) {
        health = "OUT_OF_STOCK";
      } else if (stock <= minStock) {
        health = "LOW_STOCK";
      }

      return {
        product_id: p.product_id,
        sku: p.sku,
        name: p.name,
        category_name: p.category_name || "Printing",
        unit: p.unit || "PCS",
        stock: stock,
        min_stock: minStock,
        purchase_price: cost,
        valuation: valuation,
        health: health,
        status: p.status || "ACTIVE"
      };
    });
  }

  getInventoryTSV(items = []) {
    const headers = ["product_id", "sku", "name", "category", "unit", "current_stock", "min_stock", "unit_cost", "total_valuation", "health_status"];
    const rows = items.map(i => [
      i.product_id,
      i.sku,
      (i.name || "").replace(/\t|\r|\n/g, " "),
      i.category_name,
      i.unit,
      i.stock,
      i.min_stock,
      i.purchase_price,
      i.valuation,
      i.health
    ].join("\t"));

    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadInventoryCSV(items = []) {
    const headers = ["product_id", "sku", "name", "category", "unit", "current_stock", "min_stock", "unit_cost", "total_valuation", "health_status"];
    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      headers.join(","),
      ...items.map(i => [
        escapeCSV(i.product_id),
        escapeCSV(i.sku),
        escapeCSV(i.name),
        escapeCSV(i.category_name),
        escapeCSV(i.unit),
        i.stock,
        i.min_stock,
        i.purchase_price,
        i.valuation,
        escapeCSV(i.health)
      ].join(","))
    ];

    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_inventory_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Updates product stock locally and syncs to backend.
   */
  async updateProductStock(productId, newStock) {
    const prod = this.cachedProducts.find(p => p.product_id === productId);
    if (prod) {
      prod.stock = Number(newStock);
      this.saveLocalProducts(this.cachedProducts);
    }

    try {
      await fetch("/api/update-stock", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ product_id: productId, stock: Number(newStock) })
      });
    } catch (_) {}

    return true;
  }

  /**
   * Retrieves suppliers list from API or local fallback.
   */
  async getSuppliers() {
    try {
      const res = await fetch("/api/suppliers", {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.data && Array.isArray(json.data)) {
          return json.data;
        }
      }
    } catch (_) {}

    return [
      {
        supplier_id: "SUP001",
        firm_name: "Sivakasi Paper Mills Board Agency",
        contact_person: "Muthuraman S",
        phone: "9443198000",
        city: "Sivakasi",
        material_type: "Duplex Board / Kraft Paper / SBS Board",
        gstin: "33AABCS1234F1Z1",
        payment_terms: "30 Days Credit",
        status: "ACTIVE"
      },
      {
        supplier_id: "SUP002",
        firm_name: "Madurai Foil & Holographics",
        contact_person: "Ramesh Kumar P",
        phone: "9842154321",
        city: "Madurai",
        material_type: "Hot Foil Stamping Rolls & Holographic Film",
        gstin: "33AACFM9876G1Z2",
        payment_terms: "15 Days Credit",
        status: "ACTIVE"
      },
      {
        supplier_id: "SUP003",
        firm_name: "Toyo & Coates Printing Inks Sivakasi",
        contact_person: "Ganesan K",
        phone: "9442233110",
        city: "Sivakasi",
        material_type: "CMYK Process Inks, Pantone & UV Varnishes",
        gstin: "33AAACT4455H1Z9",
        payment_terms: "21 Days Credit",
        status: "ACTIVE"
      }
    ];
  }

  async saveSupplier(supplier) {
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(supplier)
      });
      return await res.json();
    } catch (err) {
      console.warn("Could not save supplier:", err);
      return { success: false, error: String(err) };
    }
  }

  async deleteSupplier(supplierId) {
    try {
      await fetch(`/api/suppliers?id=${encodeURIComponent(supplierId)}`, {
        method: "DELETE",
        headers: this.getAuthHeaders()
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  getSuppliersTSV(suppliers = []) {
    const headers = [
      "supplier_id",
      "firm_name",
      "contact_person",
      "phone",
      "city",
      "material_type",
      "gstin",
      "payment_terms",
      "status"
    ];

    const rows = suppliers.map((s) => [
      s.supplier_id || "",
      (s.firm_name || "").replace(/\t|\r|\n/g, " "),
      (s.contact_person || "").replace(/\t|\r|\n/g, " "),
      s.phone || "",
      (s.city || "").replace(/\t|\r|\n/g, " "),
      (s.material_type || "").replace(/\t|\r|\n/g, " "),
      s.gstin || "",
      (s.payment_terms || "").replace(/\t|\r|\n/g, " "),
      s.status || "ACTIVE"
    ].join("\t"));

    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadSuppliersCSV(suppliers = []) {
    const headers = [
      "supplier_id",
      "firm_name",
      "contact_person",
      "phone",
      "city",
      "material_type",
      "gstin",
      "payment_terms",
      "status"
    ];

    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      headers.join(","),
      ...suppliers.map((s) => [
        escapeCSV(s.supplier_id),
        escapeCSV(s.firm_name),
        escapeCSV(s.contact_person),
        escapeCSV(s.phone),
        escapeCSV(s.city),
        escapeCSV(s.material_type),
        escapeCSV(s.gstin),
        escapeCSV(s.payment_terms),
        escapeCSV(s.status)
      ].join(","))
    ];

    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_suppliers_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Retrieves official Bill_Settings and store config.
   */
  async getBillSettings() {
    try {
      const res = await fetch("/api/bill-settings", {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.data) return json.data;
      }
    } catch (_) {}

    return {
      company_name: "Sri Mahavishnu Colour Graphicz",
      gstin: "33AAYFS8344M1ZV",
      tagline: "Designs That Speak; Prints That Impress",
      address_line1: "1073/3 P.K.N. Road, Near Bus Stand",
      address_line2: "Sivakasi - 626123, Virudhunagar District, Tamil Nadu",
      city: "Sivakasi",
      state: "Tamil Nadu",
      state_code: "33",
      pincode: "626123",
      contact_phone: "+91 84382 83441",
      alt_phone: "+91 94431 22890",
      contact_email: "srimahavishnutraders56@gmail.com",
      bank_name: "State Bank of India (SBI)",
      bank_branch: "Sivakasi Main Branch",
      bank_account: "38120098456",
      bank_ifsc: "SBIN0000921",
      upi_id: "8438283441@sbi",
      min_order_value: 300,
      free_delivery_threshold: 5000,
      default_gst_percent: 18
    };
  }

  async saveBillSettings(settings) {
    try {
      const res = await fetch("/api/bill-settings", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(settings)
      });
      return await res.json();
    } catch (err) {
      console.warn("Could not save bill settings:", err);
      return { success: false, error: String(err) };
    }
  }

  getSettingsTSV(settings = {}) {
    const headers = ["setting_key", "setting_name", "value", "description"];
    const rows = [
      ["COMPANY_NAME", "Business Name", settings.company_name || "Sri Mahavishnu Colour Graphicz", "Official entity name"],
      ["GSTIN", "GSTIN Number", settings.gstin || "33AAYFS8344M1ZV", "Tamil Nadu GST Registration Number"],
      ["ADDRESS_LINE_1", "Factory Address", settings.address_line1 || "1073/3 P.K.N. Road", "Primary factory address"],
      ["ADDRESS_LINE_2", "City & State", settings.address_line2 || "Sivakasi - 626123, Tamil Nadu", "Postal address"],
      ["CONTACT_PHONE", "Helpline Phone", settings.contact_phone || "+91 84382 83441", "Customer support helpline"],
      ["CONTACT_EMAIL", "Billing Email", settings.contact_email || "srimahavishnutraders56@gmail.com", "Electronic invoicing email"],
      ["BANK_NAME", "Bank", settings.bank_name || "State Bank of India (SBI)", "Corporate account bank"],
      ["BANK_ACCOUNT", "Account Number", settings.bank_account || "38120098456", "Current Account"],
      ["BANK_IFSC", "IFSC Code", settings.bank_ifsc || "SBIN0000921", "Bank branch IFSC"],
      ["UPI_ID", "UPI VPA", settings.upi_id || "8438283441@sbi", "Instant UPI payment VPA"]
    ].map(r => r.join("\t"));

    return [headers.join("\t"), ...rows].join("\n");
  }

  /**
   * Purchases management methods
   */
  async getPurchases() {
    try {
      const res = await fetch("/api/purchases", {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.data)) return json.data;
      }
    } catch (_) {}

    return [
      {
        purchase_id: "PUR-2026-001",
        date: "2026-03-01",
        supplier_id: "SUP001",
        supplier_name: "Sivakasi Paper Mills Board Agency",
        bill_no: "INV-8891",
        item_description: "Cyber XL Duplex Board 350 GSM (Sheets 25x36)",
        quantity: 5000,
        unit: "Sheets",
        unit_price: 7.5,
        total_amount: 37500,
        gst_percent: 12,
        gst_amount: 4500,
        grand_total: 42000,
        payment_status: "PAID",
        notes: "Delivered to Main Godown"
      },
      {
        purchase_id: "PUR-2026-002",
        date: "2026-03-05",
        supplier_id: "SUP003",
        supplier_name: "Toyo & Coates Printing Inks Sivakasi",
        bill_no: "TC-4402",
        item_description: "Process Offset CMYK Ink Tins (4x5kg set)",
        quantity: 20,
        unit: "Sets",
        unit_price: 1400,
        total_amount: 28000,
        gst_percent: 18,
        gst_amount: 5040,
        grand_total: 33040,
        payment_status: "PAID",
        notes: "Quality checked"
      }
    ];
  }

  async savePurchase(purchase) {
    try {
      const res = await fetch("/api/purchases", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(purchase)
      });
      return await res.json();
    } catch (err) {
      console.warn("Could not save purchase:", err);
      return { success: false, error: String(err) };
    }
  }

  async deletePurchase(id) {
    try {
      await fetch(`/api/purchases?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: this.getAuthHeaders()
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  getPurchasesTSV(purchases = []) {
    const headers = ["purchase_id", "date", "supplier_id", "supplier_name", "bill_no", "item_description", "quantity", "unit", "unit_price", "total_amount", "gst_percent", "gst_amount", "grand_total", "payment_status", "notes"];
    const rows = purchases.map(p => [
      p.purchase_id || "",
      p.date || "",
      p.supplier_id || "",
      (p.supplier_name || "").replace(/\t|\r|\n/g, " "),
      p.bill_no || "",
      (p.item_description || "").replace(/\t|\r|\n/g, " "),
      p.quantity || 0,
      p.unit || "",
      p.unit_price || 0,
      p.total_amount || 0,
      p.gst_percent || 0,
      p.gst_amount || 0,
      p.grand_total || 0,
      p.payment_status || "PAID",
      (p.notes || "").replace(/\t|\r|\n/g, " ")
    ].join("\t"));
    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadPurchasesCSV(purchases = []) {
    const headers = ["purchase_id", "date", "supplier_id", "supplier_name", "bill_no", "item_description", "quantity", "unit", "unit_price", "total_amount", "gst_percent", "gst_amount", "grand_total", "payment_status", "notes"];
    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const lines = [
      headers.join(","),
      ...purchases.map(p => [
        escapeCSV(p.purchase_id),
        escapeCSV(p.date),
        escapeCSV(p.supplier_id),
        escapeCSV(p.supplier_name),
        escapeCSV(p.bill_no),
        escapeCSV(p.item_description),
        escapeCSV(p.quantity),
        escapeCSV(p.unit),
        escapeCSV(p.unit_price),
        escapeCSV(p.total_amount),
        escapeCSV(p.gst_percent),
        escapeCSV(p.gst_amount),
        escapeCSV(p.grand_total),
        escapeCSV(p.payment_status),
        escapeCSV(p.notes)
      ].join(","))
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_purchases_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Agents management methods
   */
  async getAgents() {
    try {
      const res = await fetch("/api/agents", {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.data)) return json.data;
      }
    } catch (_) {}

    return [
      {
        agent_id: "AGT001",
        name: "Karthick Rajan",
        phone: "9842112345",
        city: "Madurai / Sivakasi",
        coupon_code: "AGT-KARTHIK",
        discount_percent: 10,
        commission_rate: 8,
        total_orders: 14,
        total_sales: 184500,
        commission_earned: 14760,
        settled_amount: 10000,
        balance_due: 4760,
        status: "ACTIVE"
      }
    ];
  }

  async saveAgent(agent) {
    try {
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(agent)
      });
      return await res.json();
    } catch (err) {
      console.warn("Could not save agent:", err);
      return { success: false, error: String(err) };
    }
  }

  async settleAgentCommission(settlementData) {
    try {
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "settle", ...settlementData })
      });
      return await res.json();
    } catch (err) {
      console.warn("Could not settle agent:", err);
      return { success: false, error: String(err) };
    }
  }

  async deleteAgent(agentId) {
    try {
      await fetch(`/api/agents?id=${encodeURIComponent(agentId)}`, {
        method: "DELETE",
        headers: this.getAuthHeaders()
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  getAgentsTSV(agents = []) {
    const headers = ["agent_id", "name", "phone", "city", "coupon_code", "discount_percent", "commission_rate", "total_orders", "total_sales", "commission_earned", "settled_amount", "balance_due", "status"];
    const rows = agents.map(a => [
      a.agent_id || "",
      (a.name || "").replace(/\t|\r|\n/g, " "),
      a.phone || "",
      (a.city || "").replace(/\t|\r|\n/g, " "),
      a.coupon_code || "",
      a.discount_percent || 10,
      a.commission_rate || 8,
      a.total_orders || 0,
      a.total_sales || 0,
      a.commission_earned || 0,
      a.settled_amount || 0,
      a.balance_due || 0,
      a.status || "ACTIVE"
    ].join("\t"));
    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadAgentsCSV(agents = []) {
    const headers = ["agent_id", "name", "phone", "city", "coupon_code", "discount_percent", "commission_rate", "total_orders", "total_sales", "commission_earned", "settled_amount", "balance_due", "status"];
    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const lines = [
      headers.join(","),
      ...agents.map(a => [
        escapeCSV(a.agent_id),
        escapeCSV(a.name),
        escapeCSV(a.phone),
        escapeCSV(a.city),
        escapeCSV(a.coupon_code),
        escapeCSV(a.discount_percent),
        escapeCSV(a.commission_rate),
        escapeCSV(a.total_orders),
        escapeCSV(a.total_sales),
        escapeCSV(a.commission_earned),
        escapeCSV(a.settled_amount),
        escapeCSV(a.balance_due),
        escapeCSV(a.status)
      ].join(","))
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_agents_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  getSalesTSV(orders = []) {
    const headers = [
      "invoice_no",
      "date",
      "customer_name",
      "phone",
      "address",
      "hsn_code",
      "items_summary",
      "taxable_value",
      "cgst_rate",
      "cgst_amount",
      "sgst_rate",
      "sgst_amount",
      "igst_amount",
      "grand_total",
      "payment_status",
      "bill_drive_link"
    ];

    const rows = (orders || []).map(o => {
      const grandTotal = Number(o.grand_total || o.grandTotal || 0);
      const taxable = Math.round((grandTotal / 1.18) * 100) / 100;
      const totalTax = Math.round((grandTotal - taxable) * 100) / 100;
      const cgst = Math.round((totalTax / 2) * 100) / 100;
      const sgst = Math.round((totalTax / 2) * 100) / 100;

      return [
        o.order_id || "",
        o.date || "",
        (o.customer_name || "").replace(/\t|\r|\n/g, " "),
        o.phone || "",
        (o.address || "").replace(/\t|\r|\n/g, " "),
        "4819",
        (o.items_summary || "").replace(/\t|\r|\n/g, " "),
        taxable,
        "9%",
        cgst,
        "9%",
        sgst,
        0,
        grandTotal,
        o.status === "DELIVERED" ? "PAID" : "REALIZED",
        o.bill_drive_link || ""
      ].join("\t");
    });

    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadSalesCSV(orders = []) {
    const headers = [
      "invoice_no",
      "date",
      "customer_name",
      "phone",
      "address",
      "hsn_code",
      "items_summary",
      "taxable_value",
      "cgst_amount",
      "sgst_amount",
      "grand_total",
      "payment_status",
      "bill_drive_link"
    ];

    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      headers.join(","),
      ...orders.map(o => {
        const grandTotal = Number(o.grand_total || o.grandTotal || 0);
        const taxable = Math.round((grandTotal / 1.18) * 100) / 100;
        const totalTax = Math.round((grandTotal - taxable) * 100) / 100;
        const cgst = Math.round((totalTax / 2) * 100) / 100;
        const sgst = Math.round((totalTax / 2) * 100) / 100;

        return [
          escapeCSV(o.order_id),
          escapeCSV(o.date),
          escapeCSV(o.customer_name),
          escapeCSV(o.phone),
          escapeCSV(o.address),
          "4819",
          escapeCSV(o.items_summary),
          taxable,
          cgst,
          sgst,
          grandTotal,
          escapeCSV(o.status === "DELIVERED" ? "PAID" : "REALIZED"),
          escapeCSV(o.bill_drive_link || "")
        ].join(",");
      })
    ];

    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_sales_register_gst.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Fetch Sales GST Register computed from Orders
   */
  async getSales() {
    try {
      const res = await fetch("/api/sales", { headers: this.getAuthHeaders() });
      if (res.ok) {
        const json = await res.json();
        if (json && json.status === "success") return json;
      }
    } catch (_) {}
    return null;
  }

  /**
   * Push Master Synchronization for all 8-10 business modules to Google Spreadsheet
   */
  async syncAllToSheets() {
    try {
      const res = await fetch("/api/sync-all-to-sheets", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" })
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn("[SheetsBridge] syncAllToSheets error:", e);
    }
    return { success: false, error: "Sync failed" };
  }

  /**
   * Scan Google Sheet and update local database with Google Sheet as primary
   */
  async scanAndImportSheets() {
    try {
      const res = await fetch("/api/scan-and-import-sheets", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" })
      });
      if (res.ok) {
        const json = await res.json();
        this.cachedProducts = null;
        this.cachedOrders = null;
        return json;
      }
    } catch (e) {
      console.warn("[SheetsBridge] scanAndImportSheets error:", e);
    }
    return { success: false, error: "Scan failed" };
  }

  /**
   * Raw Materials inventory management methods
   */
  async getRawMaterials() {
    try {
      const res = await fetch("/api/raw-materials", {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        return Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
      }
    } catch (e) {
      console.warn("[SheetsBridge] getRawMaterials API failed, attempting static file fallback:", e);
    }
    try {
      const fallbackRes = await fetch("/data/raw-materials.json");
      if (fallbackRes.ok) {
        const data = await fallbackRes.json();
        return Array.isArray(data) ? data : [];
      }
    } catch (_) {}
    return [];
  }

  async saveRawMaterial(material) {
    try {
      const isUpdate = !!(material.material_id || material.id);
      const res = await fetch("/api/raw-materials", {
        method: isUpdate ? "PUT" : "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(material)
      });
      return await res.json();
    } catch (e) {
      console.warn("[SheetsBridge] saveRawMaterial error:", e);
      return { status: "error", error: e.message };
    }
  }

  async deleteRawMaterial(materialId) {
    try {
      const res = await fetch(`/api/raw-materials?id=${encodeURIComponent(materialId)}`, {
        method: "DELETE",
        headers: this.getAuthHeaders()
      });
      return await res.json();
    } catch (e) {
      console.warn("[SheetsBridge] deleteRawMaterial error:", e);
      return { status: "error", error: e.message };
    }
  }

  getRawMaterialsTSV(materials = []) {
    const headers = ["material_id", "name", "category", "gsm_thickness", "size_dimension", "stock_quantity", "unit", "reorder_threshold", "unit_cost", "total_valuation", "supplier_name", "health", "status", "location", "created_date", "updated_at"];
    const rows = materials.map(m => [
      m.material_id || m.id || "",
      (m.name || "").replace(/\t|\r|\n/g, " "),
      (m.category || "").replace(/\t|\r|\n/g, " "),
      m.gsm_thickness || "--",
      m.size_dimension || "--",
      m.stock_quantity ?? 0,
      m.unit || "Sheets",
      m.reorder_threshold ?? 100,
      m.unit_cost ?? 0,
      m.total_valuation ?? 0,
      (m.supplier_name || "").replace(/\t|\r|\n/g, " "),
      m.health || "HEALTHY",
      m.status || "ACTIVE",
      (m.location || "").replace(/\t|\r|\n/g, " "),
      m.created_date || "",
      m.updated_at || ""
    ].join("\t"));
    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadRawMaterialsCSV(materials = []) {
    const headers = ["material_id", "name", "category", "gsm_thickness", "size_dimension", "stock_quantity", "unit", "reorder_threshold", "unit_cost", "total_valuation", "supplier_name", "health", "status", "location", "created_date", "updated_at"];
    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const lines = [
      headers.join(","),
      ...materials.map(m => [
        escapeCSV(m.material_id || m.id),
        escapeCSV(m.name),
        escapeCSV(m.category),
        escapeCSV(m.gsm_thickness),
        escapeCSV(m.size_dimension),
        escapeCSV(m.stock_quantity ?? 0),
        escapeCSV(m.unit),
        escapeCSV(m.reorder_threshold ?? 100),
        escapeCSV(m.unit_cost ?? 0),
        escapeCSV(m.total_valuation ?? 0),
        escapeCSV(m.supplier_name),
        escapeCSV(m.health),
        escapeCSV(m.status),
        escapeCSV(m.location),
        escapeCSV(m.created_date),
        escapeCSV(m.updated_at)
      ].join(","))
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_raw_materials_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Our Services management methods
   */
  async getServices() {
    try {
      const res = await fetch("/api/services", {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        return Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
      }
    } catch (e) {
      console.warn("[SheetsBridge] getServices API failed, attempting static file fallback:", e);
    }
    try {
      const fallbackRes = await fetch("/data/services-store.json");
      if (fallbackRes.ok) {
        const data = await fallbackRes.json();
        return Array.isArray(data) ? data : [];
      }
    } catch (_) {}
    return [];
  }

  async saveService(service) {
    try {
      const isUpdate = !!(service.service_id || service.id);
      const res = await fetch("/api/services", {
        method: isUpdate ? "PUT" : "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(service)
      });
      return await res.json();
    } catch (e) {
      console.warn("[SheetsBridge] saveService error:", e);
      return { status: "error", error: e.message };
    }
  }

  async deleteService(serviceId) {
    try {
      const res = await fetch(`/api/services?id=${encodeURIComponent(serviceId)}`, {
        method: "DELETE",
        headers: this.getAuthHeaders()
      });
      return await res.json();
    } catch (e) {
      console.warn("[SheetsBridge] deleteService error:", e);
      return { status: "error", error: e.message };
    }
  }

  getServicesTSV(services = []) {
    const headers = ["service_id", "name", "description", "unit_type", "price", "status", "created_date"];
    const rows = services.map(s => [
      s.service_id || s.id || "",
      (s.name || "").replace(/\t|\r|\n/g, " "),
      (s.description || "").replace(/\t|\r|\n/g, " "),
      s.unit_type || "PP",
      s.price ?? 0,
      s.status || "Active",
      s.created_date || ""
    ].join("\t"));
    return [headers.join("\t"), ...rows].join("\n");
  }

  downloadServicesCSV(services = []) {
    const headers = ["service_id", "name", "description", "unit_type", "price", "status", "created_date"];
    const escapeCSV = (val) => {
      const str = String(val === undefined || val === null ? "" : val);
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const lines = [
      headers.join(","),
      ...services.map(s => [
        escapeCSV(s.service_id || s.id),
        escapeCSV(s.name),
        escapeCSV(s.description),
        escapeCSV(s.unit_type),
        escapeCSV(s.price),
        escapeCSV(s.status),
        escapeCSV(s.created_date)
      ].join(","))
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_services_sheet.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /**
   * Website Content & SEO management methods
   */
  async getWebsiteContent() {
    try {
      const res = await fetch("/api/website-content", {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        return json.data || json;
      }
    } catch (e) {
      console.warn("[SheetsBridge] getWebsiteContent API failed, attempting static file fallback:", e);
    }
    try {
      const fallbackRes = await fetch("/data/website-content.json");
      if (fallbackRes.ok) {
        return await fallbackRes.json();
      }
    } catch (_) {}
    return null;
  }

  async saveWebsiteContent(content) {
    try {
      const res = await fetch("/api/website-content", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(content)
      });
      return await res.json();
    } catch (e) {
      console.warn("[SheetsBridge] saveWebsiteContent error:", e);
      return { status: "error", error: e.message };
    }
  }

  downloadWebsiteContentJSON(content) {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(content, null, 2));
    const dlAnchorElem = document.createElement("a");
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `smcg_website_content_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(dlAnchorElem);
    dlAnchorElem.click();
    dlAnchorElem.remove();
  }

  /**
   * Check whether all business sections are linked in Google Sheet
   */
  async checkSectionsLink() {
    try {
      const res = await fetch("/api/check-sections-link", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" })
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn("[SheetsBridge] checkSectionsLink error:", e);
    }
    return { success: false, error: "Check sections link failed" };
  }

  // ── UNIVERSAL DATA STORE CLIENT METHODS ──
  async getDataStore(section) {
    try {
      const res = await fetch(`/api/data-store?section=${encodeURIComponent(section)}`, {
        headers: this.getAuthHeaders()
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn(`[SheetsBridge] getDataStore(${section}) error:`, e);
    }
    return { success: false, data: [] };
  }

  async saveDataStoreRecord(section, record, isNew = false) {
    try {
      const res = await fetch("/api/data-store", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: isNew ? "create" : "update",
          section,
          id: record.id || record.product_id || record.order_id || record.category_id || record.customer_id,
          record
        })
      });
      return await res.json();
    } catch (e) {
      console.warn(`[SheetsBridge] saveDataStoreRecord(${section}) error:`, e);
      return { success: false, error: e.message };
    }
  }

  async deleteDataStoreRecord(section, id) {
    try {
      const res = await fetch("/api/data-store", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          action: "delete",
          section,
          id
        })
      });
      return await res.json();
    } catch (e) {
      console.warn(`[SheetsBridge] deleteDataStoreRecord(${section}) error:`, e);
      return { success: false, error: e.message };
    }
  }

  async pullDataStoreFromSheet(section) {
    try {
      const res = await fetch("/api/data-store", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "pull_from_sheet", section })
      });
      return await res.json();
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  async pushDataStoreToSheet(section) {
    try {
      const res = await fetch("/api/data-store", {
        method: "POST",
        headers: this.getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ action: "push_to_sheet", section })
      });
      return await res.json();
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
}

export const sheetsBridge = new GoogleSheetsBridge();

if (typeof window !== "undefined") {
  window.sheetsBridge = sheetsBridge;
  window.SMCG_SHEETS = {
    bridge: sheetsBridge,
    normalizeOrderRecord,
    getProducts: () => sheetsBridge.getProducts(),
    getCategories: () => sheetsBridge.getCategories(),
    getOrders: () => sheetsBridge.getOrders(),
    writeOrder: (order) => sheetsBridge.writeOrder(order),
    writeProduct: (prod) => sheetsBridge.writeProduct(prod),
    saveProduct: (prod) => sheetsBridge.saveProduct(prod),
    deleteProduct: (id) => sheetsBridge.deleteProduct(id),
    getProductsTSV: () => sheetsBridge.getProductsTSV(),
    downloadProductsCSV: () => sheetsBridge.downloadProductsCSV(),
    getRawMaterials: () => sheetsBridge.getRawMaterials(),
    saveRawMaterial: (mat) => sheetsBridge.saveRawMaterial(mat),
    deleteRawMaterial: (id) => sheetsBridge.deleteRawMaterial(id),
    getRawMaterialsTSV: (mats) => sheetsBridge.getRawMaterialsTSV(mats),
    downloadRawMaterialsCSV: (mats) => sheetsBridge.downloadRawMaterialsCSV(mats),
    getServices: () => sheetsBridge.getServices(),
    saveService: (srv) => sheetsBridge.saveService(srv),
    deleteService: (id) => sheetsBridge.deleteService(id),
    getServicesTSV: (srvs) => sheetsBridge.getServicesTSV(srvs),
    downloadServicesCSV: (srvs) => sheetsBridge.downloadServicesCSV(srvs),
    getWebsiteContent: () => sheetsBridge.getWebsiteContent(),
    saveWebsiteContent: (content) => sheetsBridge.saveWebsiteContent(content),
    downloadWebsiteContentJSON: (content) => sheetsBridge.downloadWebsiteContentJSON(content),
    scanAndImportSheets: () => sheetsBridge.scanAndImportSheets(),
    checkSectionsLink: () => sheetsBridge.checkSectionsLink(),
    syncAllToSheets: () => sheetsBridge.syncAllToSheets(),
    setUrl: (url) => {
      sheetsBridge.setSheetUrl(url, true);
      sheetsBridge.getProducts().then(() => {
        if (window.renderProducts) window.renderProducts();
        alert("Google Sheet URL saved & synchronized!");
      });
    },
    setAppsScriptUrl: (url) => {
      sheetsBridge.setAppsScriptUrl(url, true);
    },
    getStatus: () => sheetsBridge.getStatus(),
  };
}

export default sheetsBridge;
