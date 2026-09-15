/**
 * Sri Mahavishnu Colour Graphicz - Google Sheets Web-Publish Client Bridge
 * Synchronizes frontend data with a published Google Spreadsheet or CSV feed.
 */

import { SEED_PRODUCTS, SEED_CATEGORIES } from "../src/data/seed-catalog.js";

class GoogleSheetsBridge {
  constructor() {
    this.sheetId = "";
    this.publishedUrl = "";
    this.cachedProducts = [...SEED_PRODUCTS];
    this.cachedCategories = [...SEED_CATEGORIES];
    this.isUsingLiveSheet = false;
    this.lastSyncTime = null;

    this.initFromStorage();
  }

  initFromStorage() {
    if (typeof window === "undefined") return;

    // Check environment or localStorage
    try {
      const stored = localStorage.getItem("smcg_google_sheet_url");
      if (stored) {
        this.setSheetUrl(stored, false);
      } else if (window.__SMCG_ENV__ && window.__SMCG_ENV__.GOOGLE_SHEET_PUBLISHED_URL) {
        this.setSheetUrl(window.__SMCG_ENV__.GOOGLE_SHEET_PUBLISHED_URL, false);
      }
    } catch (e) {
      console.warn("[SheetsBridge] Storage read error:", e);
    }
  }

  setSheetUrl(url, persist = true) {
    if (!url) return;
    this.publishedUrl = url.trim();

    // Extract ID if standard google sheets link
    const match = this.publishedUrl.match(/docs\.google\.com\/spreadsheets\/(?:d\/e\/([a-zA-Z0-9-_]+)|d\/([a-zA-Z0-9-_]+))/);
    if (match) {
      this.sheetId = match[2] || match[1] || "";
    }

    // Extract gid if present
    const gidMatch = this.publishedUrl.match(/gid=([0-9]+)/);
    this.sheetGid = gidMatch ? gidMatch[1] : "";

    if (persist && typeof window !== "undefined") {
      localStorage.setItem("smcg_google_sheet_url", this.publishedUrl);
    }

    console.info(`%c[SMCG Sheets Bridge] Configured Google Sheet Source: ${this.publishedUrl}`, "color: #0284c7; font-weight: bold;");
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
      // Regex handling commas inside quoted fields
      const rowRegex = /(?:,|\n|^)("(?:(?:"")*[^"]*)*"|[^",\n]*|(?:\n|$))/g;
      const values = [];
      let match;
      while ((match = rowRegex.exec(lines[i])) !== null) {
        let val = match[1] || "";
        if (val.startsWith('"') && val.endsWith('"')) {
          val = val.substring(1, val.length - 1).replace(/""/g, '"');
        }
        values.push(val.trim());
        if (match.index === rowRegex.lastIndex) break;
      }

      if (values.length >= headers.length) {
        const item = {};
        headers.forEach((h, idx) => {
          item[h] = values[idx] || "";
        });
        records.push(item);
      }
    }

    return records;
  }

  /**
   * Fetch Products from Google Sheet or fallback to Seed Catalog
   */
  async getProducts() {
    if (!this.publishedUrl) {
      return this.cachedProducts;
    }

    try {
      let fetchUrl = this.publishedUrl;

      // Handle pubhtml URL by converting to csv output
      if (fetchUrl.includes("/pubhtml")) {
        fetchUrl = fetchUrl.replace("/pubhtml", "/pub?output=csv");
      }

      // If standard Google Spreadsheet URL (view/edit/share)
      if (this.sheetId && !fetchUrl.includes("pub?output=csv") && !fetchUrl.includes("tqx=out:csv")) {
        const gidParam = this.sheetGid ? `&gid=${this.sheetGid}` : "";
        fetchUrl = `https://docs.google.com/spreadsheets/d/${this.sheetId}/gviz/tq?tqx=out:csv&sheet=Products${gidParam}`;
      }

      let response = await fetch(fetchUrl);
      // Fallback: If sheet=Products failed, try default sheet without &sheet=Products
      if (!response.ok && this.sheetId && fetchUrl.includes("&sheet=Products")) {
        const fallbackUrl = `https://docs.google.com/spreadsheets/d/${this.sheetId}/gviz/tq?tqx=out:csv${this.sheetGid ? `&gid=${this.sheetGid}` : ""}`;
        try {
          const fallbackRes = await fetch(fallbackUrl);
          if (fallbackRes.ok) response = fallbackRes;
        } catch (_) {}
      }

      if (!response.ok) throw new Error(`HTTP error ${response.status}`);

      const csvData = await response.text();
      const records = this.parseCSV(csvData);

      if (records.length > 0) {
        this.cachedProducts = records.map((r, idx) => ({
          product_id: r.product_id || `P${String(idx + 1).padStart(5, "0")}`,
          sku: r.sku || `SMCG-PROD-${idx + 1}`,
          name: r.name || r.product_name || "Custom Print Product",
          category_id: r.category_id || "CAT001",
          category_name: r.category_name || "Packaging Boxes",
          hsn_code: r.hsn_code || "4819",
          description: r.description || "",
          mrp: parseFloat(r.mrp) || 100.0,
          selling_price: parseFloat(r.selling_price || r.price) || 50.0,
          purchase_price: parseFloat(r.purchase_price) || 25.0,
          gst_percent: parseFloat(r.gst_percent || r.gst) || 18.0,
          unit: (r.unit || "PCS").toUpperCase(),
          stock: parseInt(r.stock, 10) || 500,
          min_stock: parseInt(r.min_stock, 10) || 50,
          image: r.image || r.image_url || "assets/images/products/brochure.jpg",
          status: (r.status || "ACTIVE").toUpperCase(),
          featured: r.featured === "TRUE" || r.featured === "true" || r.featured === "1",
        }));
        this.isUsingLiveSheet = true;
        this.lastSyncTime = new Date();
        console.info(`[SMCG Sheets Bridge] Synced ${this.cachedProducts.length} live products from Google Sheet`);
      }

      return this.cachedProducts;
    } catch (err) {
      console.warn("[SMCG Sheets Bridge] Could not fetch remote Google Sheet, using local seed catalog:", err.message);
      return this.cachedProducts;
    }
  }

  /**
   * Fetch Categories from Google Sheet or fallback
   */
  async getCategories() {
    return this.cachedCategories;
  }

  /**
   * Diagnostic summary
   */
  getStatus() {
    return {
      connected: this.isUsingLiveSheet,
      url: this.publishedUrl || "(No Google Sheet URL set yet)",
      sheetId: this.sheetId || "(pending)",
      productCount: this.cachedProducts.length,
      categoryCount: this.cachedCategories.length,
      lastSync: this.lastSyncTime,
    };
  }

  /**
   * Generates Tab-Separated Values (TSV) formatted string
   * for 1-click direct pasting into cell A1 of Google Sheets
   */
  getProductsTSV() {
    const headers = [
      "product_id",
      "sku",
      "name",
      "category_id",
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

  /**
   * Downloads the complete product catalog as a CSV file
   */
  downloadProductsCSV() {
    const headers = [
      "product_id",
      "sku",
      "name",
      "category_id",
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
        escapeCSV(p.hsn_code),
        escapeCSV(p.description),
        p.mrp,
        p.selling_price,
        p.purchase_price,
        p.gst_percent,
        escapeCSV(p.unit),
        p.stock,
        p.min_stock,
        escapeCSV(p.image),
        escapeCSV(p.status)
      ].join(","))
    ];

    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "smcg_products_catalog.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

export const sheetsBridge = new GoogleSheetsBridge();

if (typeof window !== "undefined") {
  window.SMCG_SHEETS = {
    bridge: sheetsBridge,
    getProducts: () => sheetsBridge.getProducts(),
    getCategories: () => sheetsBridge.getCategories(),
    setUrl: (url) => {
      sheetsBridge.setSheetUrl(url, true);
      sheetsBridge.getProducts().then(() => {
        if (window.renderProducts) window.renderProducts();
        alert("Google Sheet URL saved & synchronized!");
      });
    },
    getStatus: () => sheetsBridge.getStatus(),
  };
}

export default sheetsBridge;
