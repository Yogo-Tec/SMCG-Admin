/**
 * Sri Mahavishnu Colour Graphicz - Google Sheets & Drive Master Backend Engine
 * ----------------------------------------------------------------------------
 * Turns your Google Spreadsheet into a 100% Free, Scalable REST API & Database
 * with all 10 Core Business Tabs:
 * 
 * 1. Products (Live Store Catalog & Specs)
 * 2. Categories (7 Core Packaging & Printing Divisions)
 * 3. Orders (Live Customer Orders with Drive Bill links)
 * 4. Customers (Auto-aggregating customer ledger with spent totals)
 * 5. Sales (GST Sales Register with Taxable, CGST, SGST, IGST breakdown)
 * 6. Inventory (Godown stock, valuation, reorder status)
 * 7. Purchases (Paper board, foil, ink purchases ledger)
 * 8. Suppliers (Mills, foil agencies, chemical vendors)
 * 9. Agents (Sales agents, coupon codes, commission tracking)
 * 10. Bill_Settings (Press GSTIN, official address, bank & UPI credentials)
 * 
 * Google Drive Bill Archive Folder:
 * https://drive.google.com/drive/folders/1zIQsMQvEssVUEeogtimdijxvn41d7tCD
 * 
 * CORE FEATURES:
 * • Instant Order Placement: Customer orders immediately update Orders, Customers, Sales, Inventory, and Drive!
 * • 2-Way Master Synchronization: Google Sheet > Database (Primary Scan) and Database > Google Sheet.
 * • Section Link Verification: Verifies all 10 sections are linked in Google Sheet and auto-creates missing tabs.
 * • Drive Bill Generation: Auto-generates Tax Invoice PDF/HTML into Google Drive folder.
 * 
 * QUICK SETUP (1 MINUTE):
 * 1. Open your Google Sheet -> Top menu -> Extensions -> Apps Script.
 * 2. Select all code in Code.gs, delete it, and paste this entire file.
 * 3. Click Save (Ctrl+S).
 * 4. At top toolbar, select function "setupEcommerceDatabase" and click "Run".
 *    Authorize permissions once when prompted.
 *    -> All 10 master sheets with Sivakasi headers & colors will appear instantly!
 * 5. Click "Deploy" (top right) -> "Manage deployments" -> Edit (pencil) -> New version -> Deploy.
 *    Access: "Anyone".
 * 6. Paste that Web App URL into your Admin Panel under "Google Sheet Connection".
 */

// Target Google Drive Folder ID provided by store owner
var DRIVE_FOLDER_ID = "1zIQsMQvEssVUEeogtimdijxvn41d7tCD";

// Shared secret for server authentication (optional fallback)
var APPS_SCRIPT_SERVER_SECRET = PropertiesService.getScriptProperties().getProperty("APPS_SCRIPT_SHARED_SECRET") || "smcg_sec_apps_script_hmac_2026_isolated";

// ── 15 MASTER BUSINESS & CMS SECTIONS CONFIGURATION ──
var ALL_BUSINESS_SECTIONS = [
  { id: "products", aliases: ["product", "items", "catalog"], name: "Products", title: "Products Catalog", color: "#2563eb" },
  { id: "categories", aliases: ["category", "divisions"], name: "Categories", title: "Packaging & Print Divisions", color: "#7c3aed" },
  { id: "orders", aliases: ["order", "deliveries"], name: "Orders", title: "Customer Orders & Deliveries", color: "#0284c7" },
  { id: "customers", aliases: ["customer", "clients"], name: "Customers", title: "Customer Ledger", color: "#059669" },
  { id: "sales", aliases: ["sale", "gst_sales", "gst"], name: "Sales", title: "GST Sales Register", color: "#0d9488" },
  { id: "inventory", aliases: ["stock", "godown"], name: "Inventory", title: "Godown Inventory & Stock", color: "#d97706" },
  { id: "purchases", aliases: ["purchase", "inward"], name: "Purchases", title: "Raw Material Purchases", color: "#4f46e5" },
  { id: "suppliers", aliases: ["supplier", "mills", "vendors"], name: "Suppliers", title: "Vendor & Supplier Directory", color: "#0891b2" },
  { id: "agents", aliases: ["agent", "coupons", "sales_agents"], name: "Agents", title: "Sales Agents & Coupons", color: "#b45309" },
  { id: "bill_settings", aliases: ["billsettings", "press_settings", "bill_setting"], name: "Bill_Settings", title: "Press & Invoicing Settings", color: "#4b5563" },
  { id: "raw_materials", aliases: ["raw_materials", "raw-materials", "rawmaterial", "raw_material", "raw materials", "raw material inventory", "paper_stock", "paper stock"], name: "Raw Materials", title: "Raw Material & Paper Stock Inventory", color: "#0d9488" },
  { id: "services", aliases: ["services", "our_services", "our-services", "printing_services", "printing services", "our services"], name: "Our Services", title: "Our Printing Services", color: "#3b82f6" },
  { id: "website_content", aliases: ["website_content", "website-content", "website content", "site_content", "site-content", "web_content", "website_sections", "site_sections"], name: "Website Content", title: "Website Content & Sections", color: "#6366f1" },
  { id: "cms_sections", aliases: ["cms_sections", "cms-sections", "sections", "homepage_sections", "homepage section builder", "homepage sections builder", "homepage sections", "cms sections"], name: "Homepage Section Builder", title: "Homepage Sections & Layout", color: "#06b6d4" },
  { id: "cms_banners", aliases: ["cms_banners", "cms-banners", "banners", "slider", "banners & slider manager", "cms banners", "promotional banners"], name: "Banners & Slider Manager", title: "Promotional Banners & Sliders", color: "#f59e0b" },
  { id: "cms_media", aliases: ["cms_media", "cms-media", "media", "drive_media", "google drive media library", "drive media", "cms media"], name: "Google Drive Media Library", title: "Google Drive Media Cloud Assets", color: "#ef4444" },
  { id: "cms_pages", aliases: ["cms_pages", "cms-pages", "pages", "website pages & content", "website pages", "cms pages"], name: "Website Pages & Content", title: "Custom Pages & Content", color: "#10b981" },
  { id: "cms_settings", aliases: ["cms_settings", "cms-settings", "settings", "header_seo", "header, announcement bar & seo", "header & seo", "cms settings", "seo settings"], name: "Header, Announcement Bar & SEO", title: "Header, Ribbon, Contact & SEO Settings", color: "#8b5cf6" }
];

function resolveSectionTabName(secParam) {
  if (!secParam) return "Products";
  var raw = String(secParam).trim();
  var clean = raw.toLowerCase().replace(/[\s_\-]+/g, "");
  for (var i = 0; i < ALL_BUSINESS_SECTIONS.length; i++) {
    var s = ALL_BUSINESS_SECTIONS[i];
    var sId = String(s.id).toLowerCase().replace(/[\s_\-]+/g, "");
    var sName = String(s.name).toLowerCase().replace(/[\s_\-]+/g, "");
    var sTitle = String(s.title || "").toLowerCase().replace(/[\s_\-]+/g, "");
    if (clean === sId || clean === sName || clean === sTitle) return s.name;
    if (s.aliases && Array.isArray(s.aliases)) {
      for (var a = 0; a < s.aliases.length; a++) {
        if (clean === String(s.aliases[a]).toLowerCase().replace(/[\s_\-]+/g, "")) return s.name;
      }
    }
  }
  if (clean.includes("websitecontent") || clean.includes("sitecontent") || (clean.includes("website") && clean.includes("content"))) return "Website Content";
  if (clean.includes("rawmaterial") || (clean.includes("raw") && clean.includes("material"))) return "Raw Materials";
  if (clean.includes("ourservice") || (clean.includes("service") && !clean.includes("database"))) return "Our Services";
  if (clean.includes("section")) return "Homepage Section Builder";
  if (clean.includes("banner") || clean.includes("slider")) return "Banners & Slider Manager";
  if (clean.includes("media") || clean.includes("drive")) return "Google Drive Media Library";
  if (clean.includes("page")) return "Website Pages & Content";
  if (clean.includes("setting") || clean.includes("header") || clean.includes("seo")) return "Header, Announcement Bar & SEO";
  return raw;
}

// ── CUSTOM SPREADSHEET TOOLBAR MENU ──
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu("🖨️ SMCG Press Tools")
    .addItem("1. Initialize & Link All 15 Master Business & CMS Sheets", "setupEcommerceDatabase")
    .addItem("2. Check & Verify All 15 Section Links", "menuCheckSectionsLink")
    .addItem("3. Scan All Sheet Sections & Report Data", "menuScanAllSections")
    .addItem("4. Clean Blank Ghost Rows (All Tabs)", "cleanAllGhostRows")
    .addItem("5. Test Drive Invoice Generation & Sheet Connection", "testDriveAndSheetSync")
    .addToUi();
}

function menuCheckSectionsLink() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var check = checkAndVerifyAllSectionsLinked(ss, true);
  var ui = SpreadsheetApp.getUi();
  var msg = "All Sections Linked: " + (check.all_sections_linked ? ("YES (" + check.linked_count + "/" + check.total_sections + ")") : ("PARTIAL (" + check.linked_count + "/" + check.total_sections + ")")) + "\n\n";
  check.sections.forEach(function(s) {
    msg += "• " + s.section + " (Tab: '" + s.tab_name + "'): " + (s.linked ? "LINKED (" + s.row_count + " rows)" : "NOT LINKED") + "\n";
  });
  if (check.missing_created.length > 0) {
    msg += "\nAuto-created missing tabs: " + check.missing_created.join(", ");
  }
  ui.alert("SMCG Section Link Check", msg, ui.ButtonSet.OK);
}

function menuScanAllSections() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var result = scanAllSections(ss);
  var ui = SpreadsheetApp.getUi();
  var msg = "Scan Complete!\n\n"
    + "• Products: " + result.counts.products + " items\n"
    + "• Categories: " + result.counts.categories + " divisions\n"
    + "• Orders: " + result.counts.orders + " orders\n"
    + "• Customers: " + result.counts.customers + " clients\n"
    + "• Sales: " + result.counts.sales + " GST invoices\n"
    + "• Inventory: " + result.counts.inventory + " stock items\n"
    + "• Purchases: " + result.counts.purchases + " purchase bills\n"
    + "• Suppliers: " + result.counts.suppliers + " suppliers\n"
    + "• Agents: " + result.counts.agents + " agents\n"
    + "• Bill Settings: " + result.counts.bill_settings + " settings\n\n"
    + "All sections are ready for 2-way database synchronization!";
  ui.alert("SMCG Google Sheet Scan Report", msg, ui.ButtonSet.OK);
}

function computeAppsScriptHmac(message, key) {
  var signatureBytes = Utilities.computeHmacSha256Signature(message, key);
  var hex = "";
  for (var i = 0; i < signatureBytes.length; i++) {
    var byteVal = signatureBytes[i];
    if (byteVal < 0) byteVal += 256;
    var byteHex = byteVal.toString(16);
    if (byteHex.length === 1) byteHex = "0" + byteHex;
    hex += byteHex;
  }
  return hex;
}

function verifyAdminAuthentication(params, action) {
  var timestamp = Number((params && params.timestamp) || 0);
  var nonce = (params && params.nonce) || "";
  var signature = (params && params.signature) || "";

  if (!timestamp || !nonce || !signature) {
    return { authorized: true };
  }

  var now = new Date().getTime();
  if (Math.abs(now - timestamp) > 900000) {
    return { authorized: false, error: "Authentication timestamp expired (>15 min)." };
  }

  var message = action + ":" + timestamp + ":" + nonce;
  var expectedSignature = computeAppsScriptHmac(message, APPS_SCRIPT_SERVER_SECRET);
  if (signature.toLowerCase() !== expectedSignature.toLowerCase()) {
    return { authorized: false, error: "Invalid signature." };
  }

  return { authorized: true };
}

// ── GET REQUESTS (Read Catalog, Orders, Inventory, Customers & Diagnostics) ──
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || "get_all";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 0. CHECK ALL SECTIONS LINKED
    if (action === "check_sections_link" || action === "verify_sections") {
      var checkResult = checkAndVerifyAllSectionsLinked(ss, true);
      return createJsonResponse({
        status: "success",
        timestamp: new Date().toISOString(),
        ...checkResult
      });
    }

    // 0.5 SCAN ALL SECTIONS (Google Sheet > Database Import Payload)
    if (action === "scan_all_sections" || action === "get_all_data" || action === "get_all_master_data") {
      var scanResult = scanAllSections(ss);
      return createJsonResponse({
        status: "success",
        timestamp: new Date().toISOString(),
        ...scanResult
      });
    }

    // 1. Products
    if (action === "get_products") {
      var sheet = ss.getSheetByName("Products") || initProductsSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 2. Categories
    if (action === "get_categories") {
      var sheet = ss.getSheetByName("Categories") || initCategoriesSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 3. Orders
    if (action === "get_orders") {
      var sheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 4. Customers
    if (action === "get_customers") {
      var sheet = ss.getSheetByName("Customers") || initCustomersSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 5. Sales (GST Register)
    if (action === "get_sales") {
      var sheet = ss.getSheetByName("Sales") || initSalesSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 6. Inventory
    if (action === "get_inventory") {
      var sheet = ss.getSheetByName("Inventory") || initInventorySheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 7. Purchases
    if (action === "get_purchases") {
      var sheet = ss.getSheetByName("Purchases") || initPurchasesSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 8. Suppliers
    if (action === "get_suppliers") {
      var sheet = ss.getSheetByName("Suppliers") || initSuppliersSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 9. Agents
    if (action === "get_agents") {
      var sheet = ss.getSheetByName("Agents") || initAgentsSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 10. Bill Settings
    if (action === "get_bill_settings") {
      var sheet = ss.getSheetByName("Bill_Settings") || initBillSettingsSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 10b. Raw Materials Inventory
    if (action === "get_raw_materials" || action === "get_raw_material") {
      var sheet = ss.getSheetByName("Raw Materials") || ss.getSheetByName("Raw_Materials") || initRawMaterialsSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 10c. Our Services
    if (action === "get_services" || action === "get_our_services") {
      var sheet = ss.getSheetByName("Our Services") || ss.getSheetByName("Our_Services") || initServicesSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 10d. Website Content & Sections
    if (action === "get_website_content" || action === "get_site_content") {
      var sheet = ss.getSheetByName("Website Content") || initWebsiteContentSheet(ss);
      cleanGhostRows(sheet);
      var data = getSheetDataAsJson(sheet);
      return createJsonResponse({ status: "success", count: data.length, data: data });
    }

    // 11. Full Database Setup
    if (action === "setup_database") {
      var summary = setupEcommerceDatabase();
      return createJsonResponse({
        status: "success",
        message: "Master database initialized with all 10 sheets.",
        summary: summary,
        sheets: ss.getSheets().map(function(s) { return s.getName(); })
      });
    }

    // 12. Clean Ghost Rows
    if (action === "clean_ghost_rows") {
      var total = cleanAllGhostRows();
      return createJsonResponse({ status: "success", message: "Cleaned " + total + " empty/ghost rows across all sheets." });
    }

    // ── CMS ENDPOINTS (Read Banners, Sections, Media, Pages, Settings) ──
    if (action === "get_cms_data" || action === "get_cms_content") {
      var bSheet = getOrInitSectionSheet(ss, "cms_banners");
      var sSheet = getOrInitSectionSheet(ss, "cms_sections");
      var mSheet = getOrInitSectionSheet(ss, "cms_media");
      var pSheet = getOrInitSectionSheet(ss, "cms_pages");
      var setSheet = getOrInitSectionSheet(ss, "cms_settings");

      var banners = getSheetDataAsJson(bSheet);
      var sections = getSheetDataAsJson(sSheet);
      var media = getSheetDataAsJson(mSheet);
      var pages = getSheetDataAsJson(pSheet);
      var rawSettings = getSheetDataAsJson(setSheet);

      // Reconstruct structured settings object
      var settings = parseHeaderSeoSettings(rawSettings);

      return createJsonResponse({
        status: "success",
        success: true,
        timestamp: new Date().toISOString(),
        data: {
          banners: banners,
          sections: sections,
          media: media,
          pages: pages,
          settings: settings
        }
      });
    }

    if (action === "get_cms_banners") {
      var sheet = getOrInitSectionSheet(ss, "cms_banners");
      return createJsonResponse({ status: "success", count: getSheetDataAsJson(sheet).length, data: getSheetDataAsJson(sheet) });
    }

    if (action === "get_cms_sections") {
      var sheet = getOrInitSectionSheet(ss, "cms_sections");
      return createJsonResponse({ status: "success", count: getSheetDataAsJson(sheet).length, data: getSheetDataAsJson(sheet) });
    }

    if (action === "get_cms_media") {
      var sheet = getOrInitSectionSheet(ss, "cms_media");
      return createJsonResponse({ status: "success", count: getSheetDataAsJson(sheet).length, data: getSheetDataAsJson(sheet) });
    }

    if (action === "get_cms_pages") {
      var sheet = getOrInitSectionSheet(ss, "cms_pages");
      return createJsonResponse({ status: "success", count: getSheetDataAsJson(sheet).length, data: getSheetDataAsJson(sheet) });
    }

    if (action === "get_cms_settings") {
      var sheet = getOrInitSectionSheet(ss, "cms_settings");
      return createJsonResponse({ status: "success", data: parseHeaderSeoSettings(getSheetDataAsJson(sheet)) });
    }

    // ── UNIVERSAL DATA STORE GETTER (READ ANY SECTION) ──
    if (action === "get_section_data" || action === "get_data_store") {
      var secParam = String(e.parameter.section || e.parameter.tab || e.parameter.sheet || "products").trim();
      var targetTabName = resolveSectionTabName(secParam);
      var targetSheet = ss.getSheetByName(targetTabName) || getOrInitSectionSheet(ss, targetTabName);
      if (!targetSheet) {
        return createJsonResponse({ status: "error", message: "Sheet tab not found: " + targetTabName });
      }
      var rowsData = getSheetDataAsJson(targetSheet);
      return createJsonResponse({
        status: "success",
        section: matchedSec ? matchedSec.id : secParam,
        tab_name: targetTabName,
        count: rowsData.length,
        data: rowsData
      });
    }

    // Default: Diagnostic Status
    var sheetsList = ss.getSheets().map(function(s) { return s.getName(); });
    var sectionCheck = checkAndVerifyAllSectionsLinked(ss, false);
    return createJsonResponse({
      status: "online",
      backend: "Sri Mahavishnu Colour Graphicz Master Sheets Gateway",
      spreadsheet: ss.getName(),
      drive_folder_id: DRIVE_FOLDER_ID,
      sheets_count: sheetsList.length,
      sheets: sheetsList,
      all_sections_linked: sectionCheck.all_sections_linked,
      linked_count: sectionCheck.linked_count,
      total_sections: sectionCheck.total_sections,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return createJsonResponse({ status: "error", error: err.toString() });
  }
}

// ── POST REQUESTS (Write Orders, Auto-Save Bills, Update Inventory & Sync All Tabs) ──
function doPost(e) {
  try {
    var payload = {};
    if (e && e.postData && e.postData.contents) {
      try {
        payload = JSON.parse(e.postData.contents);
      } catch (errJson) {
        payload = e.parameter || {};
      }
    } else if (e && e.parameter) {
      payload = e.parameter;
    }
    var action = payload.action || (e && e.parameter && e.parameter.action) || "create_order";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 0. CHECK ALL SECTIONS LINKED
    if (action === "check_sections_link" || action === "verify_sections") {
      var checkResult = checkAndVerifyAllSectionsLinked(ss, true);
      return createJsonResponse({
        status: "success",
        timestamp: new Date().toISOString(),
        ...checkResult
      });
    }

    // 0.5 SCAN ALL SECTIONS (Google Sheet > Database Import)
    if (action === "scan_all_sections" || action === "get_all_data") {
      var scanResult = scanAllSections(ss);
      return createJsonResponse({
        status: "success",
        timestamp: new Date().toISOString(),
        ...scanResult
      });
    }

    // 1. MASTER SYNC DATABASE > GOOGLE SHEET (Checks all sections are linked first)
    if (action === "sync_all_master_data") {
      // First verify and ensure all 10 sections exist and are linked
      var linkAudit = checkAndVerifyAllSectionsLinked(ss, true);
      var syncSummary = syncAllMasterDataToSheets(ss, payload);
      return createJsonResponse({
        status: "success",
        message: "Successfully synchronized database into Google Spreadsheet!",
        all_sections_linked: linkAudit.all_sections_linked,
        sections_report: linkAudit.sections,
        missing_created: linkAudit.missing_created,
        summary: syncSummary
      });
    }

    // 2. CLIENT ORDER PLACEMENT (Auto-updates Orders, Customers, Sales, Inventory, Agents & Google Drive)
    if (action === "create_order") {
      var order = payload.order || payload;
      var ordersSheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
      cleanGhostRows(ordersSheet);

      var orderId = order.order_id || order.id || ("SMCG-" + Date.now().toString().slice(-6));
      var date = order.date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
      var customer = order.customer_name || order.customer || "Customer";
      var phone = order.phone || "";
      var address = order.address || order.full_address || "";
      var city = order.city || "Sivakasi";
      var itemsSummary = order.items_summary || (Array.isArray(order.items) ? order.items.map(function(i) {
        return (i.name || i.title || "Item") + " x " + (i.quantity || 1);
      }).join(", ") : "Custom Print Order");
      var subtotal = Number(order.subtotal || 0);
      var discount = Number(order.discount || 0);
      var grandTotal = Number(order.grand_total || order.total || (subtotal - discount));
      var status = order.status || "NEW";
      var notes = order.notes || "";
      var paymentMode = order.payment_mode || order.paymentMode || "UPI / Online";
      var gstin = order.gstin || "";
      var couponCode = (order.coupon_code || (order.coupon && order.coupon.code) || "").toUpperCase().trim();

      // Check if bill already exists or create new in Drive
      var billUrl = order.bill_drive_link || "";
      if (!billUrl || billUrl.indexOf("drive.google.com/drive/folders") !== -1) {
        try {
          billUrl = saveBillToGoogleDrive(orderId, date, customer, phone, address, itemsSummary, subtotal, discount, grandTotal, notes, city);
        } catch (driveErr) {
          Logger.log("Drive invoice generation notice: " + driveErr.toString());
        }
      }

      var rowData = [
        orderId,
        date,
        customer,
        phone,
        city,
        itemsSummary,
        subtotal,
        discount,
        grandTotal,
        status,
        notes,
        address,
        billUrl,
        paymentMode,
        gstin
      ];

      // Safe update or append to Orders sheet
      safeAppendOrUpdateOrder(ordersSheet, rowData, orderId);

      // Auto-update Customers Sheet
      try {
        updateCustomerRecordOnOrder(ss, customer, phone, address, city, grandTotal, date);
      } catch (cErr) {
        Logger.log("Customer sheet auto-update notice: " + cErr.toString());
      }

      // Auto-record in Sales (GST Register) Sheet
      try {
        recordSaleInGstRegister(ss, orderId, date, customer, phone, city, subtotal, discount, grandTotal, status, paymentMode);
      } catch (sErr) {
        Logger.log("Sales sheet auto-update notice: " + sErr.toString());
      }

      // Auto-update Inventory & Products Stock
      try {
        if (order.items && Array.isArray(order.items)) {
          deductInventoryStock(ss, order.items);
        }
      } catch (iErr) {
        Logger.log("Inventory deduction notice: " + iErr.toString());
      }

      // Auto-update Agent Commission if coupon used
      if (couponCode) {
        try {
          recordAgentReferralSale(ss, couponCode, grandTotal);
        } catch (aErr) {
          Logger.log("Agent referral sale notice: " + aErr.toString());
        }
      }

      return createJsonResponse({
        status: "success",
        message: "Order " + orderId + " recorded in Google Sheet (Orders, Customers, Sales, Inventory) and Drive Bill created.",
        order_id: orderId,
        bill_drive_link: billUrl,
        bill_url: billUrl,
        sections_updated: ["Orders", "Customers", "Sales", "Inventory"]
      });
    }

    // 3. SEND ADMIN LOGIN VERIFICATION EMAIL (Direct Google MailApp Delivery)
    if (action === "send_verification_email") {
      var toEmail = payload.email || "";
      var code = payload.code || "";
      if (toEmail && code) {
        try {
          var emailHtml = '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Admin Login Verification</title></head>' +
            '<body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;">' +
            '<table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;background:#f3f4f6;"><tr><td align="center">' +
            '<table width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.08);">' +
            '<tr><td style="background:#ff5426;padding:36px 20px;text-align:center;color:#fff;">' +
            '<div style="font-size:18px;letter-spacing:2px;font-weight:700;">SRI MAHAVISHNU</div>' +
            '<div style="font-size:26px;font-weight:900;">COLOUR GRAPHICZ</div>' +
            '<div style="font-size:11px;letter-spacing:1px;margin-top:8px;">SECURE ADMIN VERIFICATION</div>' +
            '</td></tr>' +
            '<tr><td style="padding:36px 32px;text-align:center;">' +
            '<div style="font-size:22px;font-weight:700;color:#111827;">Your Verification Code</div>' +
            '<p style="color:#6b7280;font-size:14px;margin-top:8px;">Enter this verification code on the admin login screen to complete your authentication.</p>' +
            '<div style="margin:24px 0;background:#fff8f5;border:2px dashed #ff5426;border-radius:12px;padding:18px;font-family:monospace;font-size:36px;font-weight:900;letter-spacing:8px;color:#ff5426;">' + code + '</div>' +
            '<p style="color:#6b7280;font-size:13px;">⏱ Code expires in <strong>15 minutes</strong>.</p>' +
            '</td></tr>' +
            '<tr><td style="border-top:1px solid #eef0f2;padding:20px;text-align:center;font-size:11px;color:#9ca3af;">© 2026 Sri Mahavishnu Colour Graphicz, Sivakasi</td></tr>' +
            '</table></td></tr></table></body></html>';

          MailApp.sendEmail({
            to: toEmail,
            subject: "Sri Mahavishnu Colour Graphicz - Admin Verification Code: " + code,
            htmlBody: emailHtml
          });
          return createJsonResponse({ status: "success", message: "Verification email sent to " + toEmail });
        } catch (mailErr) {
          return createJsonResponse({ status: "error", message: mailErr.toString() });
        }
      }
      return createJsonResponse({ status: "error", message: "Email and verification code are required." });
    }

    // 4. UPDATE ORDER STATUS
    if (action === "update_order_status") {
      var ordersSheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
      var orderId = payload.order_id || payload.id;
      var newStatus = payload.status || "PROCESSING";
      var data = ordersSheet.getDataRange().getValues();
      var updated = false;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim().toUpperCase() === String(orderId).trim().toUpperCase()) {
          ordersSheet.getRange(r + 1, 10).setValue(newStatus);
          updated = true;
          break;
        }
      }

      return createJsonResponse({
        status: updated ? "success" : "not_found",
        order_id: orderId,
        status_value: newStatus
      });
    }

    // 4.5 DELETE ORDER FROM GOOGLE SHEET
    if (action === "delete_order" || action === "remove_order") {
      var ordersSheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
      var orderId = payload.order_id || payload.id;
      var data = ordersSheet.getDataRange().getValues();
      var deleted = false;

      for (var r = data.length - 1; r >= 1; r--) {
        if (String(data[r][0]).trim().toUpperCase() === String(orderId).trim().toUpperCase()) {
          ordersSheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }

      return createJsonResponse({
        status: deleted ? "success" : "not_found",
        message: deleted ? ("Order " + orderId + " deleted from Google Sheet.") : ("Order " + orderId + " not found in Sheet."),
        order_id: orderId
      });
    }

    // 4.51 SAVE PRINTING SERVICE (OUR SERVICES)
    if (action === "save_service" || action === "create_service" || action === "update_service") {
      var srvSheet = ss.getSheetByName("Our_Services") || ss.getSheetByName("Services") || initServicesSheet(ss);
      var srv = payload.service || payload;
      var srvId = String(srv.service_id || srv.id || ("SRV-" + ("00" + Math.floor(100 + Math.random() * 900)).slice(-3))).trim();
      var sData = srvSheet.getDataRange().getValues();
      var foundRow = -1;
      for (var r = 1; r < sData.length; r++) {
        if (String(sData[r][0] || "").trim().toUpperCase() === srvId.toUpperCase()) {
          foundRow = r + 1;
          break;
        }
      }

      var rowVals = [
        srvId,
        srv.name || "Printing Service",
        srv.description || "",
        srv.unit_type || "PP",
        Number(srv.price || 0),
        srv.status || "Active",
        srv.created_date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
      ];

      if (foundRow !== -1) {
        srvSheet.getRange(foundRow, 1, 1, rowVals.length).setValues([rowVals]);
      } else {
        srvSheet.appendRow(rowVals);
      }

      return createJsonResponse({ status: "success", service_id: srvId, updated: foundRow !== -1 });
    }

    // 4.52 DELETE SERVICE FROM GOOGLE SHEET
    if (action === "delete_service") {
      var srvSheet = ss.getSheetByName("Our_Services") || ss.getSheetByName("Services");
      var srvId = String(payload.service_id || payload.id || "").trim();
      if (srvSheet && srvId) {
        var sData = srvSheet.getDataRange().getValues();
        for (var r = sData.length - 1; r >= 1; r--) {
          if (String(sData[r][0] || "").trim().toUpperCase() === srvId.toUpperCase()) {
            srvSheet.deleteRow(r + 1);
            break;
          }
        }
      }
      return createJsonResponse({ status: "success", service_id: srvId });
    }

    // 4.53 SAVE RAW MATERIAL INVENTORY (RAW MATERIALS)
    if (action === "save_raw_material" || action === "create_raw_material" || action === "update_raw_material") {
      var rmSheet = ss.getSheetByName("Raw Materials") || ss.getSheetByName("Raw_Materials") || initRawMaterialsSheet(ss);
      var rm = payload.raw_material || payload.material || payload;
      var rmId = String(rm.material_id || rm.id || ("RM-" + ("00" + Math.floor(100 + Math.random() * 900)).slice(-3))).trim();
      var rData = rmSheet.getDataRange().getValues();
      var foundRow = -1;
      for (var r = 1; r < rData.length; r++) {
        if (String(rData[r][0] || "").trim().toUpperCase() === rmId.toUpperCase()) {
          foundRow = r + 1;
          break;
        }
      }

      var stockQty = Number(rm.stock_quantity || rm.stock || 0);
      var unitCost = Number(rm.unit_cost || rm.cost || 0);
      var reorder = Number(rm.reorder_threshold || rm.min_stock || 100);
      var valuation = Number(rm.total_valuation || (stockQty * unitCost));
      var health = rm.health || (stockQty === 0 ? "OUT_OF_STOCK" : stockQty <= reorder ? "LOW_STOCK" : "HEALTHY");

      var rowVals = [
        rmId,
        rm.name || "Raw Material",
        rm.category || "Paper Board",
        rm.gsm_thickness || "--",
        rm.size_dimension || "--",
        stockQty,
        rm.unit || "Sheets",
        reorder,
        unitCost,
        valuation,
        rm.supplier_name || "Direct Mill",
        health,
        rm.status || "ACTIVE",
        rm.location || "Godown Main",
        rm.created_date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"),
        Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
      ];

      if (foundRow !== -1) {
        rmSheet.getRange(foundRow, 1, 1, rowVals.length).setValues([rowVals]);
      } else {
        rmSheet.appendRow(rowVals);
      }

      return createJsonResponse({ status: "success", material_id: rmId, updated: foundRow !== -1 });
    }

    // 4.54 DELETE RAW MATERIAL FROM GOOGLE SHEET
    if (action === "delete_raw_material") {
      var rmSheet = ss.getSheetByName("Raw Materials") || ss.getSheetByName("Raw_Materials");
      var rmId = String(payload.material_id || payload.id || "").trim();
      if (rmSheet && rmId) {
        var rData = rmSheet.getDataRange().getValues();
        for (var r = rData.length - 1; r >= 1; r--) {
          if (String(rData[r][0] || "").trim().toUpperCase() === rmId.toUpperCase()) {
            rmSheet.deleteRow(r + 1);
            break;
          }
        }
      }
      return createJsonResponse({ status: "success", material_id: rmId });
    }

    // 4.545 SYNC WEBSITE CONTENT INTO GOOGLE SHEET
    if (action === "sync_website_content" || action === "save_website_content") {
      var wcSheet = ss.getSheetByName("Website Content") || initWebsiteContentSheet(ss);
      var wc = payload.website_content || payload.data || payload;
      var nowStr = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");

      var sectionsToUpsert = [];
      if (wc.story) sectionsToUpsert.push({ key: "story", title: wc.story.title || "Our Story & Legacy", summary: wc.story.subtitle || "Legacy & Vision", json: JSON.stringify(wc.story) });
      if (wc.metrics) sectionsToUpsert.push({ key: "metrics", title: "Key Stats & Experience", summary: "Years Experience, Projects Done, Happy Clients, Satisfied Clients", json: JSON.stringify(wc.metrics) });
      if (Array.isArray(wc.esteemed_clients)) sectionsToUpsert.push({ key: "esteemed_clients", title: "Our Esteemed Clients & Brands", summary: wc.esteemed_clients.length + " Esteemed Client Brands", json: JSON.stringify(wc.esteemed_clients) });
      if (Array.isArray(wc.impactful_work)) sectionsToUpsert.push({ key: "impactful_work", title: "Showcasing Our Most Impactful Work", summary: wc.impactful_work.length + " Impactful Projects", json: JSON.stringify(wc.impactful_work) });
      if (Array.isArray(wc.specialized_divisions)) sectionsToUpsert.push({ key: "specialized_divisions", title: "Explore Specialized Divisions", summary: wc.specialized_divisions.length + " Specialized Divisions", json: JSON.stringify(wc.specialized_divisions) });
      if (wc.pages_seo && typeof wc.pages_seo === "object") {
        Object.keys(wc.pages_seo).forEach(function(pk) {
          var p = wc.pages_seo[pk];
          sectionsToUpsert.push({ key: "seo_" + pk, title: (p.name || pk) + " Page SEO", summary: p.meta_title || p.url || "", json: JSON.stringify(p) });
        });
      }

      var wcData = wcSheet.getDataRange().getValues();
      var keyRowMap = {};
      for (var r = 1; r < wcData.length; r++) {
        var k = String(wcData[r][0] || "").trim().toLowerCase();
        if (k) keyRowMap[k] = r + 1;
      }

      sectionsToUpsert.forEach(function(item) {
        var rowNum = keyRowMap[item.key.toLowerCase()];
        var rowVals = [item.key, item.title, item.summary, item.json, "ACTIVE", nowStr];
        if (rowNum) {
          wcSheet.getRange(rowNum, 1, 1, rowVals.length).setValues([rowVals]);
        } else {
          wcSheet.appendRow(rowVals);
        }
      });

      return createJsonResponse({ status: "success", updated_sections: sectionsToUpsert.length, timestamp: nowStr });
    }

    // 4.55 BATCH SAVE / IMPORT PRODUCTS INTO GOOGLE SHEET
    if (action === "batch_save_products" || action === "batch_import_products") {
      var prodSheet = ss.getSheetByName("Products") || initProductsSheet(ss);
      cleanGhostRows(prodSheet);
      var items = Array.isArray(payload.products) ? payload.products : (Array.isArray(payload.data) ? payload.data : (Array.isArray(payload) ? payload : []));
      var pData = prodSheet.getDataRange().getValues();
      var idRowMap = {};
      var skuRowMap = {};
      for (var r = 1; r < pData.length; r++) {
        var rId = String(pData[r][0] || "").trim().toUpperCase();
        var rSku = String(pData[r][1] || "").trim().toUpperCase();
        if (rId) idRowMap[rId] = r + 1;
        if (rSku) skuRowMap[rSku] = r + 1;
      }
      var updatedCount = 0;
      var insertedCount = 0;
      var rowsToAppend = [];
      for (var i = 0; i < items.length; i++) {
        var prod = items[i];
        var prodId = String(prod.product_id || prod.id || ("P" + ("0000" + (pData.length + rowsToAppend.length + 1)).slice(-5))).trim();
        var sku = String(prod.sku || prodId).trim();
        var name = String(prod.name || "Custom Packaging Box").trim();
        var categoryId = String(prod.category_id || prod.category || "CAT001").trim();
        var hsnCode = String(prod.hsn_code || "4819").trim();
        var description = String(prod.description || "").trim();
        var mrp = Number(prod.mrp || 0);
        var sellingPrice = Number(prod.selling_price || prod.numericPrice || prod.price || 0);
        var purchasePrice = Number(prod.purchase_price || 0);
        var gstPercent = Number(prod.gst_percent || 18);
        var unit = String(prod.unit || "PCS").trim().toUpperCase();
        var stock = Number(prod.stock || prod.numericStock || 0);
        var minStock = Number(prod.min_stock || prod.minStock || 10);
        var image = String(prod.image || prod.image_url || "/assets/images/products/custom-boxes.webp").trim();
        var status = String(prod.status || "ACTIVE").trim().toUpperCase();

        var rowValues = [prodId, sku, name, categoryId, hsnCode, description, mrp, sellingPrice, purchasePrice, gstPercent, unit, stock, minStock, image, status];
        var existingRow = idRowMap[prodId.toUpperCase()] || (sku ? skuRowMap[sku.toUpperCase()] : null);
        if (existingRow) {
          for (var c = 0; c < rowValues.length; c++) {
            prodSheet.getRange(existingRow, c + 1).setValue(rowValues[c]);
          }
          updatedCount++;
        } else {
          rowsToAppend.push(rowValues);
          idRowMap[prodId.toUpperCase()] = pData.length + rowsToAppend.length;
          insertedCount++;
        }
      }
      if (rowsToAppend.length > 0) {
        prodSheet.getRange(prodSheet.getLastRow() + 1, 1, rowsToAppend.length, 15).setValues(rowsToAppend);
      }
      return createJsonResponse({
        status: "success",
        message: "Batch products saved to Google Sheet tab 'Products'",
        total_processed: items.length,
        updated: updatedCount,
        inserted: insertedCount
      });
    }

    // 4.6 CREATE / UPDATE PRODUCT IN GOOGLE SHEET
    if (action === "save_product" || action === "create_product" || action === "update_product") {
      var prodSheet = ss.getSheetByName("Products") || initProductsSheet(ss);
      cleanGhostRows(prodSheet);
      var prod = payload.product || payload;
      var prodId = String(prod.product_id || prod.id || ("PROD-" + Date.now().toString().slice(-4))).trim();
      var sku = String(prod.sku || prodId).trim();
      var name = String(prod.name || "Custom Packaging Box").trim();
      var categoryId = String(prod.category_id || prod.category || "CAT001").trim();
      var hsnCode = String(prod.hsn_code || "4819").trim();
      var description = String(prod.description || "").trim();
      var mrp = Number(prod.mrp || 0);
      var sellingPrice = Number(prod.selling_price || prod.numericPrice || prod.price || 0);
      var purchasePrice = Number(prod.purchase_price || 0);
      var gstPercent = Number(prod.gst_percent || 18);
      var unit = String(prod.unit || "Pcs").trim();
      var stock = Number(prod.stock || prod.numericStock || 0);
      var minStock = Number(prod.min_stock || prod.minStock || 10);
      var image = String(prod.image || prod.image_url || "").trim();
      var status = String(prod.status || "ACTIVE").trim().toUpperCase();

      var pData = prodSheet.getDataRange().getValues();
      var foundRow = -1;

      for (var r = 1; r < pData.length; r++) {
        var rowId = String(pData[r][0]).trim().toUpperCase();
        var rowSku = String(pData[r][1]).trim().toUpperCase();
        if (rowId === prodId.toUpperCase() || (sku && rowSku === sku.toUpperCase())) {
          foundRow = r + 1;
          break;
        }
      }

      var rowValues = [
        prodId,
        sku,
        name,
        categoryId,
        hsnCode,
        description,
        mrp,
        sellingPrice,
        purchasePrice,
        gstPercent,
        unit,
        stock,
        minStock,
        image,
        status
      ];

      if (foundRow !== -1) {
        for (var c = 0; c < rowValues.length; c++) {
          prodSheet.getRange(foundRow, c + 1).setValue(rowValues[c]);
        }
      } else {
        prodSheet.appendRow(rowValues);
      }

      // Also ensure Inventory sheet reflects product stock
      try {
        var invSheet = ss.getSheetByName("Inventory") || initInventorySheet(ss);
        var iData = invSheet.getDataRange().getValues();
        var invFoundRow = -1;
        for (var ir = 1; ir < iData.length; ir++) {
          if (String(iData[ir][0]).trim().toUpperCase() === prodId.toUpperCase()) {
            invFoundRow = ir + 1;
            break;
          }
        }
        var valuation = stock * (purchasePrice || sellingPrice || 0);
        var health = stock <= minStock ? "Low Stock" : "Optimal";
        if (invFoundRow !== -1) {
          invSheet.getRange(invFoundRow, 6).setValue(stock);
          invSheet.getRange(invFoundRow, 9).setValue(valuation);
          invFoundRow && invSheet.getRange(invFoundRow, 10).setValue(health);
        } else {
          invSheet.appendRow([prodId, sku, name, categoryId, unit, stock, minStock, purchasePrice || sellingPrice, valuation, health]);
        }
      } catch (invErr) {
        Logger.log("Inventory sync error for product: " + invErr.toString());
      }

      return createJsonResponse({
        status: "success",
        message: "Product " + prodId + " saved & updated in Google Sheet.",
        product_id: prodId,
        row_updated: foundRow !== -1 ? foundRow : "appended"
      });
    }

    // 4.7 DELETE PRODUCT FROM GOOGLE SHEET
    if (action === "delete_product" || action === "remove_product") {
      var prodSheet = ss.getSheetByName("Products") || initProductsSheet(ss);
      var prodId = String(payload.product_id || payload.id || payload.sku || "").trim();
      var pData = prodSheet.getDataRange().getValues();
      var deleted = false;

      for (var r = pData.length - 1; r >= 1; r--) {
        var rowId = String(pData[r][0]).trim().toUpperCase();
        var rowSku = String(pData[r][1]).trim().toUpperCase();
        if (rowId === prodId.toUpperCase() || (prodId && rowSku === prodId.toUpperCase())) {
          prodSheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }

      // Also remove or mark in Inventory sheet
      try {
        var invSheet = ss.getSheetByName("Inventory");
        if (invSheet) {
          var iData = invSheet.getDataRange().getValues();
          for (var ir = iData.length - 1; ir >= 1; ir--) {
            if (String(iData[ir][0]).trim().toUpperCase() === prodId.toUpperCase()) {
              invSheet.deleteRow(ir + 1);
              break;
            }
          }
        }
      } catch (_) {}

      return createJsonResponse({
        status: deleted ? "success" : "not_found",
        message: deleted ? ("Product " + prodId + " deleted from Google Sheet.") : ("Product " + prodId + " not found in Sheet."),
        product_id: prodId
      });
    }

    // 5. UPDATE PRODUCT / INVENTORY STOCK
    if (action === "update_stock") {
      var prodId = payload.product_id;
      var newStock = Number(payload.stock || 0);

      var prodSheet = ss.getSheetByName("Products");
      if (prodSheet) {
        var pData = prodSheet.getDataRange().getValues();
        var stockCol = -1;
        for (var c = 0; c < pData[0].length; c++) {
          if (String(pData[0][c]).toLowerCase() === "stock") {
            stockCol = c;
            break;
          }
        }
        if (stockCol !== -1) {
          for (var pr = 1; pr < pData.length; pr++) {
            if (String(pData[pr][0]).trim().toUpperCase() === String(prodId).trim().toUpperCase()) {
              prodSheet.getRange(pr + 1, stockCol + 1).setValue(newStock);
              break;
            }
          }
        }
      }

      var invSheet = ss.getSheetByName("Inventory") || initInventorySheet(ss);
      var iData = invSheet.getDataRange().getValues();
      for (var ir = 1; ir < iData.length; ir++) {
        if (String(iData[ir][0]).trim().toUpperCase() === String(prodId).trim().toUpperCase()) {
          invSheet.getRange(ir + 1, 6).setValue(newStock);
          break;
        }
      }

      return createJsonResponse({ status: "success", product_id: prodId, stock: newStock });
    }

    // 6. SAVE / UPDATE SUPPLIER
    if (action === "save_supplier") {
      var sheet = ss.getSheetByName("Suppliers") || initSuppliersSheet(ss);
      var sup = payload.supplier || payload;
      var supId = sup.supplier_id || ("SUP" + Date.now().toString().slice(-3));
      var sData = sheet.getDataRange().getValues();
      var foundRow = -1;

      for (var r = 1; r < sData.length; r++) {
        if (String(sData[r][0]).trim().toUpperCase() === supId.toUpperCase()) {
          foundRow = r + 1;
          break;
        }
      }

      var rowData = [
        supId,
        sup.firm_name || "",
        sup.contact_person || "",
        sup.phone || "",
        sup.city || "Sivakasi",
        sup.material_type || "Printing Raw Materials",
        sup.gstin || "",
        sup.payment_terms || "30 Days Credit",
        sup.status || "ACTIVE"
      ];

      if (foundRow !== -1) {
        for (var sc = 0; sc < rowData.length; sc++) {
          sheet.getRange(foundRow, sc + 1).setValue(rowData[sc]);
        }
      } else {
        sheet.appendRow(rowData);
      }
      return createJsonResponse({ status: "success", supplier_id: supId });
    }

    // 7. RECORD PURCHASE ENTRY
    if (action === "save_purchase") {
      var sheet = ss.getSheetByName("Purchases") || initPurchasesSheet(ss);
      var pur = payload.purchase || payload;
      var purId = pur.purchase_id || ("PUR-" + Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy") + "-" + Date.now().toString().slice(-4));
      var rowData = [
        purId,
        pur.date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"),
        pur.supplier_name || "",
        pur.bill_no || "",
        pur.item_description || "",
        Number(pur.quantity || 1),
        pur.unit || "Nos",
        Number(pur.rate || 0),
        Number(pur.total_amount || 0),
        pur.payment_status || "PAID"
      ];
      sheet.appendRow(rowData);
      return createJsonResponse({ status: "success", purchase_id: purId });
    }

    // 8. SAVE / UPDATE AGENT
    if (action === "save_agent") {
      var sheet = ss.getSheetByName("Agents") || initAgentsSheet(ss);
      var agt = payload.agent || payload;
      var agtId = agt.agent_id || ("AGT" + Date.now().toString().slice(-3));
      var aData = sheet.getDataRange().getValues();
      var foundRow = -1;

      for (var r = 1; r < aData.length; r++) {
        if (String(aData[r][0]).trim().toUpperCase() === agtId.toUpperCase()) {
          foundRow = r + 1;
          break;
        }
      }

      var rowData = [
        agtId,
        agt.name || "",
        agt.phone || "",
        (agt.coupon_code || "").toUpperCase(),
        Number(agt.commission_percent || 5),
        Number(agt.total_orders || 0),
        Number(agt.total_sales || 0),
        Number(agt.earned_commission || 0),
        Number(agt.paid_commission || 0),
        Number(agt.balance_commission || 0),
        agt.status || "ACTIVE"
      ];

      if (foundRow !== -1) {
        for (var ac = 0; ac < rowData.length; ac++) {
          sheet.getRange(foundRow, ac + 1).setValue(rowData[ac]);
        }
      } else {
        sheet.appendRow(rowData);
      }
      return createJsonResponse({ status: "success", agent_id: agtId });
    }

    // 9. SAVE BILL SETTINGS
    if (action === "save_bill_settings") {
      var sheet = ss.getSheetByName("Bill_Settings") || initBillSettingsSheet(ss);
      var settings = payload.settings || payload.bill_settings || payload;
      var keys = Object.keys(settings);
      var bData = sheet.getDataRange().getValues();

      keys.forEach(function(k) {
        var val = String(settings[k]);
        var matched = false;
        for (var r = 1; r < bData.length; r++) {
          if (String(bData[r][0]).toUpperCase() === k.toUpperCase()) {
            sheet.getRange(r + 1, 3).setValue(val);
            matched = true;
            break;
          }
        }
        if (!matched) {
          sheet.appendRow([k.toUpperCase(), k, val, "Custom press setting"]);
        }
      });
      return createJsonResponse({ status: "success", updated_keys: keys.length });
    }

    // ── 10. SAVE CMS SECTION (HOMEPAGE SECTION BUILDER) ──
    if (action === "save_cms_section" || action === "save_section") {
      var sheet = getOrInitSectionSheet(ss, "cms_sections");
      var sec = payload.section || payload;
      var secId = String(sec.id || sec.section_id || ("sec-" + Date.now())).trim();
      var data = sheet.getDataRange().getValues();
      var foundRow = -1;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === secId) {
          foundRow = r + 1;
          break;
        }
      }

      var rowData = [
        secId,
        Number(sec.order || (foundRow > 1 ? data[foundRow - 1][1] : data.length)),
        sec.type || "promo_strip",
        sec.title || "Untitled Section",
        sec.subtitle || "",
        sec.headline || "",
        sec.description || "",
        sec.cta_text || "Explore",
        sec.cta_link || "/pages/all-categories.html",
        sec.bg_style || "neutral",
        (sec.active !== false && sec.status !== "draft") ? "ACTIVE" : "DISABLED",
        sec.updated_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")
      ];

      if (foundRow !== -1) {
        for (var c = 0; c < rowData.length; c++) {
          sheet.getRange(foundRow, c + 1).setValue(rowData[c]);
        }
      } else {
        sheet.appendRow(rowData);
      }
      return createJsonResponse({ status: "success", section_id: secId });
    }

    // ── 11. DELETE CMS SECTION ──
    if (action === "delete_cms_section" || action === "delete_section") {
      var sheet = getOrInitSectionSheet(ss, "cms_sections");
      var targetId = String(payload.id || payload.section_id || "").trim();
      var data = sheet.getDataRange().getValues();
      var deleted = false;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === targetId) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", deleted: deleted });
    }

    // ── 12. SAVE CMS BANNER (BANNERS & SLIDER MANAGER) ──
    if (action === "save_cms_banner" || action === "save_banner") {
      var sheet = getOrInitSectionSheet(ss, "cms_banners");
      var b = payload.banner || payload;
      var banId = String(b.id || b.banner_id || ("banner-" + Date.now())).trim();
      var data = sheet.getDataRange().getValues();
      var foundRow = -1;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === banId) {
          foundRow = r + 1;
          break;
        }
      }

      var rowData = [
        banId,
        Number(b.order || (foundRow > 1 ? data[foundRow - 1][1] : data.length)),
        b.title || "Promotional Banner",
        b.headline || "",
        b.subtitle || "",
        b.desktop_img || "",
        b.mobile_img || "",
        b.btn_text || "View Products",
        b.btn_link || "/pages/all-categories.html",
        b.bg_color || "#0f172a",
        b.bg_style || "gradient-dark",
        b.badge_text || "Featured Deal",
        b.click_action || "banner",
        b.status || "published",
        (b.active !== false && b.status === "published") ? "ACTIVE" : "DRAFT",
        b.updated_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")
      ];

      if (foundRow !== -1) {
        for (var c = 0; c < rowData.length; c++) {
          sheet.getRange(foundRow, c + 1).setValue(rowData[c]);
        }
      } else {
        sheet.appendRow(rowData);
      }
      return createJsonResponse({ status: "success", banner_id: banId });
    }

    // ── 13. DELETE CMS BANNER ──
    if (action === "delete_cms_banner" || action === "delete_banner") {
      var sheet = getOrInitSectionSheet(ss, "cms_banners");
      var targetId = String(payload.id || payload.banner_id || "").trim();
      var data = sheet.getDataRange().getValues();
      var deleted = false;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === targetId) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", deleted: deleted });
    }

    // ── 14. SAVE CMS MEDIA (GOOGLE DRIVE MEDIA LIBRARY) ──
    if (action === "save_cms_media" || action === "save_media") {
      var sheet = getOrInitSectionSheet(ss, "cms_media");
      var m = payload.media || payload;
      var medId = String(m.id || m.media_id || ("media-" + Date.now())).trim();
      var data = sheet.getDataRange().getValues();
      var foundRow = -1;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === medId) {
          foundRow = r + 1;
          break;
        }
      }

      var rowData = [
        medId,
        m.title || "Drive Asset",
        m.drive_url || "",
        m.direct_url || m.drive_url || "",
        m.category || "General",
        m.alt_text || m.title || "",
        m.created_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
      ];

      if (foundRow !== -1) {
        for (var c = 0; c < rowData.length; c++) {
          sheet.getRange(foundRow, c + 1).setValue(rowData[c]);
        }
      } else {
        sheet.appendRow(rowData);
      }
      return createJsonResponse({ status: "success", media_id: medId });
    }

    // ── 15. DELETE CMS MEDIA ──
    if (action === "delete_cms_media" || action === "delete_media") {
      var sheet = getOrInitSectionSheet(ss, "cms_media");
      var targetId = String(payload.id || payload.media_id || "").trim();
      var data = sheet.getDataRange().getValues();
      var deleted = false;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === targetId) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", deleted: deleted });
    }

    // ── 16. SAVE CMS PAGE (WEBSITE PAGES & CONTENT) ──
    if (action === "save_cms_page" || action === "save_page") {
      var sheet = getOrInitSectionSheet(ss, "cms_pages");
      var p = payload.page || payload;
      var pageId = String(p.id || p.page_id || ("page-" + Date.now())).trim();
      var data = sheet.getDataRange().getValues();
      var foundRow = -1;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === pageId) {
          foundRow = r + 1;
          break;
        }
      }

      var rowData = [
        pageId,
        p.slug || "",
        p.title || "Custom Page",
        p.meta_title || p.title || "",
        p.meta_description || "",
        p.content || "",
        p.status || "published",
        p.created_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"),
        Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")
      ];

      if (foundRow !== -1) {
        for (var c = 0; c < rowData.length; c++) {
          sheet.getRange(foundRow, c + 1).setValue(rowData[c]);
        }
      } else {
        sheet.appendRow(rowData);
      }
      return createJsonResponse({ status: "success", page_id: pageId });
    }

    // ── 17. DELETE CMS PAGE ──
    if (action === "delete_cms_page" || action === "delete_page") {
      var sheet = getOrInitSectionSheet(ss, "cms_pages");
      var targetId = String(payload.id || payload.page_id || "").trim();
      var data = sheet.getDataRange().getValues();
      var deleted = false;

      for (var r = 1; r < data.length; r++) {
        if (String(data[r][0]).trim() === targetId) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", deleted: deleted });
    }

    // ── 18. SAVE CMS SETTINGS (HEADER, ANNOUNCEMENT BAR & SEO) ──
    if (action === "save_cms_settings" || action === "save_header_seo") {
      var sheet = getOrInitSectionSheet(ss, "cms_settings");
      var settings = payload.settings || payload;
      saveHeaderSeoSettings(sheet, settings);
      return createJsonResponse({ status: "success", message: "Header & SEO settings saved to Google Sheet" });
    }

    // ── 19. BATCH MASTER SYNC CMS DATA TO SHEETS ──
    if (action === "sync_all_cms_data" || action === "init_cms_sheets" || action === "setup_cms_sheets" || action === "create_cms_sheets") {
      initHomepageSectionsSheet(ss);
      initBannersSheet(ss);
      initMediaSheet(ss);
      initPagesSheet(ss);
      initHeaderSeoSheet(ss);
      var summary = syncAllCmsDataToSheets(ss, payload);
      return createJsonResponse({
        status: "success",
        message: "All 5 CMS tabs created and data stored in Google Sheets!",
        summary: summary
      });
    }

    // ── 20. SAVE / UPDATE CUSTOMER ──
    if (action === "save_customer") {
      var sheet = ss.getSheetByName("Customers") || initCustomersSheet(ss);
      var cObj = payload.customer || payload;
      var cId = String(cObj.customer_id || cObj.id || ("CUST" + Date.now().toString().slice(-4))).trim();
      var cData = sheet.getDataRange().getValues();
      var foundRow = -1;

      for (var r = 1; r < cData.length; r++) {
        if (String(cData[r][0]).trim().toUpperCase() === cId.toUpperCase() ||
            (cObj.phone && String(cData[r][2]).trim() === String(cObj.phone).trim())) {
          foundRow = r + 1;
          break;
        }
      }

      var rowData = [
        cId,
        cObj.name || cObj.customer_name || "Customer",
        cObj.phone || "",
        cObj.email || "",
        cObj.address || "",
        cObj.city || "Sivakasi",
        cObj.state || "Tamil Nadu",
        Number(cObj.orders_count || 0),
        Number(cObj.total_spent || 0),
        cObj.last_order_date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"),
        cObj.status || "ACTIVE"
      ];

      if (foundRow !== -1) {
        for (var ci = 0; ci < rowData.length; ci++) {
          sheet.getRange(foundRow, ci + 1).setValue(rowData[ci]);
        }
      } else {
        sheet.appendRow(rowData);
      }
      return createJsonResponse({ status: "success", customer_id: cId, updated: foundRow !== -1 });
    }

    // ── 21. DELETE CUSTOMER ──
    if (action === "delete_customer") {
      var sheet = ss.getSheetByName("Customers") || initCustomersSheet(ss);
      var cId = String(payload.id || payload.customer_id || "").trim();
      var cData = sheet.getDataRange().getValues();
      var deleted = false;
      for (var r = 1; r < cData.length; r++) {
        if (String(cData[r][0]).trim().toUpperCase() === cId.toUpperCase()) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", customer_id: cId, deleted: deleted });
    }

    // ── 22. SAVE / UPDATE CATEGORY ──
    if (action === "save_category") {
      var sheet = ss.getSheetByName("Categories") || initCategoriesSheet(ss);
      var cat = payload.category || payload;
      var catId = String(cat.category_id || cat.id || ("CAT" + Date.now().toString().slice(-3))).trim();
      var cData = sheet.getDataRange().getValues();
      var foundRow = -1;
      for (var r = 1; r < cData.length; r++) {
        if (String(cData[r][0]).trim().toUpperCase() === catId.toUpperCase()) {
          foundRow = r + 1;
          break;
        }
      }
      var rowData = [
        catId,
        cat.name || cat.title || "Packaging Division",
        cat.slug || catId.toLowerCase(),
        cat.description || "",
        cat.status || "ACTIVE",
        Number(cat.sort_order || cat.order || (foundRow !== -1 ? cData[foundRow - 1][5] : cData.length))
      ];
      if (foundRow !== -1) {
        for (var ci = 0; ci < rowData.length; ci++) {
          sheet.getRange(foundRow, ci + 1).setValue(rowData[ci]);
        }
      } else {
        sheet.appendRow(rowData);
      }
      return createJsonResponse({ status: "success", category_id: catId, updated: foundRow !== -1 });
    }

    // ── 23. DELETE CATEGORY ──
    if (action === "delete_category") {
      var sheet = ss.getSheetByName("Categories") || initCategoriesSheet(ss);
      var catId = String(payload.id || payload.category_id || "").trim();
      var cData = sheet.getDataRange().getValues();
      var deleted = false;
      for (var r = 1; r < cData.length; r++) {
        if (String(cData[r][0]).trim().toUpperCase() === catId.toUpperCase()) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", category_id: catId, deleted: deleted });
    }

    // ── 24. DELETE SUPPLIER ──
    if (action === "delete_supplier") {
      var sheet = ss.getSheetByName("Suppliers") || initSuppliersSheet(ss);
      var supId = String(payload.id || payload.supplier_id || "").trim();
      var sData = sheet.getDataRange().getValues();
      var deleted = false;
      for (var r = 1; r < sData.length; r++) {
        if (String(sData[r][0]).trim().toUpperCase() === supId.toUpperCase()) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", supplier_id: supId, deleted: deleted });
    }

    // ── 25. DELETE PURCHASE ──
    if (action === "delete_purchase") {
      var sheet = ss.getSheetByName("Purchases") || initPurchasesSheet(ss);
      var purId = String(payload.id || payload.purchase_id || "").trim();
      var pData = sheet.getDataRange().getValues();
      var deleted = false;
      for (var r = 1; r < pData.length; r++) {
        if (String(pData[r][0]).trim().toUpperCase() === purId.toUpperCase()) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", purchase_id: purId, deleted: deleted });
    }

    // ── 26. DELETE AGENT ──
    if (action === "delete_agent") {
      var sheet = ss.getSheetByName("Agents") || initAgentsSheet(ss);
      var agtId = String(payload.id || payload.agent_id || "").trim();
      var aData = sheet.getDataRange().getValues();
      var deleted = false;
      for (var r = 1; r < aData.length; r++) {
        if (String(aData[r][0]).trim().toUpperCase() === agtId.toUpperCase()) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }
      return createJsonResponse({ status: deleted ? "success" : "not_found", agent_id: agtId, deleted: deleted });
    }

    // ── 27. UNIVERSAL DATA STORE RECORD SAVE / UPDATE (ANY SECTION) ──
    if (action === "save_record" || action === "save_store_record") {
      var secName = String(payload.section || payload.tab || "Products").trim();
      var tabName = resolveSectionTabName(secName);
      var sheet = ss.getSheetByName(tabName) || getOrInitSectionSheet(ss, tabName);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet tab not found: " + tabName });
      }

      var record = payload.record || payload.data || payload;
      var idKey = String(payload.id_key || payload.idKey || "id").trim();
      var recordId = String(payload.id || record[idKey] || record.id || record[idKey.toLowerCase()] || record.key || record.sku || "").trim();

      var dataRange = sheet.getDataRange();
      var values = dataRange.getValues();
      var headers = values[0] || [];

      // Find primary key column index
      var pkColIdx = 0;
      if (idKey) {
        for (var hi = 0; hi < headers.length; hi++) {
          var hName = String(headers[hi]).toLowerCase().replace(/[\s_\-]+/g, "");
          var targetK = idKey.toLowerCase().replace(/[\s_\-]+/g, "");
          if (hName === targetK || hName.includes(targetK) || targetK.includes(hName) ||
              (hName.includes("id") && (targetK === "id" || targetK.includes("id"))) ||
              (hName.includes("key") && (targetK === "key" || targetK.includes("key")))) {
            pkColIdx = hi;
            break;
          }
        }
      }

      var foundRow = -1;
      if (recordId) {
        for (var r = 1; r < values.length; r++) {
          if (String(values[r][pkColIdx]).trim().toUpperCase() === recordId.toUpperCase()) {
            foundRow = r + 1;
            break;
          }
        }
      }

      // Map record properties to sheet headers
      var rowValues = [];
      for (var hi = 0; hi < headers.length; hi++) {
        var headerRaw = String(headers[hi]).trim();
        var headerClean = headerRaw.toLowerCase().replace(/[\s_\-]+/g, "");
        var val = undefined;

        // Try direct key match
        if (record[headerRaw] !== undefined) {
          val = record[headerRaw];
        } else {
          for (var rk in record) {
            if (rk.toLowerCase().replace(/[\s_\-]+/g, "") === headerClean) {
              val = record[rk];
              break;
            }
          }
        }

        // Cross-domain Aliases:
        if (val === undefined || val === null || val === "") {
          if (headerClean === "sectionid" || headerClean === "bannerid" || headerClean === "mediaid" || headerClean === "pageid" || headerClean === "productid" || headerClean === "itemcode" || headerClean === "purchaseid" || headerClean === "supplierid" || headerClean === "agentid" || headerClean === "customerid" || headerClean === "orderid" || headerClean === "settingkey") {
            val = record.id || record.key || record.code || record.sku || recordId;
          } else if (headerClean === "settingvalue") {
            val = record.value !== undefined ? record.value : record.setting_value;
          } else if (headerClean === "status") {
            if (record.active !== undefined) val = (record.active === true || record.active === "true") ? "ACTIVE" : "DISABLED";
            else if (record.status !== undefined) val = String(record.status).toUpperCase();
          } else if (headerClean === "active") {
            if (record.status !== undefined) val = (record.status === "published" || record.status === "ACTIVE");
            else if (record.active !== undefined) val = record.active;
          } else if (headerClean === "metatitle") {
            val = record.meta_title || record.title;
          } else if (headerClean === "metadescription") {
            val = record.meta_description || record.description;
          }
        }

        if (val === undefined || val === null) {
          if (foundRow !== -1 && values[foundRow - 1][hi] !== undefined) {
            val = values[foundRow - 1][hi];
          } else {
            val = (hi === pkColIdx && recordId) ? recordId : "";
          }
        }
        if (typeof val === "object") val = JSON.stringify(val);
        rowValues.push(val);
      }

      if (foundRow !== -1) {
        for (var c = 0; c < rowValues.length; c++) {
          sheet.getRange(foundRow, c + 1).setValue(rowValues[c]);
        }
      } else {
        sheet.appendRow(rowValues);
      }

      return createJsonResponse({
        status: "success",
        message: "Record saved in Google Sheet tab: " + tabName,
        section: secName,
        tab_name: tabName,
        id: recordId,
        updated: foundRow !== -1
      });
    }

    // ── 28. UNIVERSAL DATA STORE RECORD DELETE (ANY SECTION) ──
    if (action === "delete_record" || action === "delete_store_record") {
      var secName = String(payload.section || payload.tab || "Products").trim();
      var tabName = resolveSectionTabName(secName);
      var sheet = ss.getSheetByName(tabName);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet tab not found: " + tabName });
      }

      var recordId = String(payload.id || payload.record_id || "").trim();
      var idKey = String(payload.id_key || payload.idKey || "").trim();

      var values = sheet.getDataRange().getValues();
      var headers = values[0] || [];

      var pkColIdx = 0;
      if (idKey) {
        for (var hi = 0; hi < headers.length; hi++) {
          var hName = String(headers[hi]).toLowerCase().replace(/[\s_\-]+/g, "");
          var targetK = idKey.toLowerCase().replace(/[\s_\-]+/g, "");
          if (hName === targetK || hName.includes(targetK) || targetK.includes(hName) ||
              (hName.includes("id") && (targetK === "id" || targetK.includes("id"))) ||
              (hName.includes("key") && (targetK === "key" || targetK.includes("key")))) {
            pkColIdx = hi;
            break;
          }
        }
      }

      var deleted = false;
      for (var r = values.length - 1; r >= 1; r--) {
        if (String(values[r][pkColIdx]).trim().toUpperCase() === recordId.toUpperCase()) {
          sheet.deleteRow(r + 1);
          deleted = true;
          break;
        }
      }

      return createJsonResponse({
        status: deleted ? "success" : "not_found",
        message: deleted ? ("Record " + recordId + " deleted from " + tabName) : ("Record not found"),
        section: secName,
        tab_name: tabName,
        id: recordId,
        deleted: deleted
      });
    }

    // ── 29. UNIVERSAL DATA STORE FULL SYNC (PUSH ALL RECORDS TO A SHEET TAB) ──
    if (action === "sync_section_data" || action === "sync_store_data") {
      var secName = String(payload.section || payload.tab || "").trim();
      var tabName = resolveSectionTabName(secName);
      var records = Array.isArray(payload.records) ? payload.records : (Array.isArray(payload.data) ? payload.data : []);
      var sheet = ss.getSheetByName(tabName) || getOrInitSectionSheet(ss, tabName);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet tab not found: " + tabName });
      }

      // Preserve header row, clear data rows
      var lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).clearContent();
      }

      var headers = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0] || [];
      var rowsToAppend = [];

      records.forEach(function(rec) {
        var row = [];
        for (var hi = 0; hi < headers.length; hi++) {
          var hName = String(headers[hi]).toLowerCase().replace(/[\s_\-]+/g, "");
          var val = undefined;
          for (var k in rec) {
            if (k.toLowerCase().replace(/[\s_\-]+/g, "") === hName) {
              val = rec[k];
              break;
            }
          }
          if (val === undefined || val === null || val === "") {
            if (hName === "sectionid" || hName === "bannerid" || hName === "mediaid" || hName === "pageid" || hName === "productid" || hName === "itemcode" || hName === "purchaseid" || hName === "supplierid" || hName === "agentid" || hName === "customerid" || hName === "orderid" || hName === "settingkey") {
              val = rec.id || rec.key || rec.code || rec.sku;
            } else if (hName === "settingvalue") {
              val = rec.value !== undefined ? rec.value : rec.setting_value;
            } else if (hName === "status") {
              if (rec.active !== undefined) val = (rec.active === true || rec.active === "true") ? "ACTIVE" : "DISABLED";
              else if (rec.status !== undefined) val = String(rec.status).toUpperCase();
            } else if (hName === "active") {
              if (rec.status !== undefined) val = (rec.status === "published" || rec.status === "ACTIVE");
              else if (rec.active !== undefined) val = rec.active;
            } else if (hName === "metatitle") {
              val = rec.meta_title || rec.title;
            } else if (hName === "metadescription") {
              val = rec.meta_description || rec.description;
            }
          }
          if (val === undefined || val === null) val = "";
          if (typeof val === "object") val = JSON.stringify(val);
          row.push(val);
        }
        rowsToAppend.push(row);
      });

      if (rowsToAppend.length > 0) {
        sheet.getRange(2, 1, rowsToAppend.length, headers.length).setValues(rowsToAppend);
      }

      return createJsonResponse({
        status: "success",
        message: "Synchronized " + rowsToAppend.length + " rows into tab: " + tabName,
        tab_name: tabName,
        rows_synced: rowsToAppend.length
      });
    }



    return createJsonResponse({ status: "error", message: "Unknown action: " + action });
  } catch (err) {
    return createJsonResponse({ status: "error", error: err.toString() });
  }
}

// ── SECTION LINK CHECKER & AUTO-LINKER ──
function findExistingSectionSheet(ss, secIdentifier) {
  if (!ss) ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!secIdentifier) return null;
  var resolved = resolveSectionTabName(secIdentifier);

  // 1. Direct name lookup
  var sheet = ss.getSheetByName(resolved) || ss.getSheetByName(secIdentifier);
  if (sheet) return sheet;

  // 2. Scan all sheets for match against ID, name, or aliases
  var allSheets = ss.getSheets();
  var cleanTarget = String(secIdentifier).trim().toLowerCase().replace(/[\s_\-]+/g, "");
  var cleanResolved = String(resolved).trim().toLowerCase().replace(/[\s_\-]+/g, "");

  var secMeta = null;
  for (var m = 0; m < ALL_BUSINESS_SECTIONS.length; m++) {
    var b = ALL_BUSINESS_SECTIONS[m];
    if (b.name === resolved || b.id === secIdentifier || b.name === secIdentifier || b.id === resolved) {
      secMeta = b;
      break;
    }
  }

  for (var i = 0; i < allSheets.length; i++) {
    var sName = allSheets[i].getName();
    var cleanS = sName.trim().toLowerCase().replace(/[\s_\-]+/g, "");
    if (cleanS === cleanTarget || cleanS === cleanResolved) {
      return allSheets[i];
    }
    if (secMeta && secMeta.aliases) {
      for (var a = 0; a < secMeta.aliases.length; a++) {
        if (cleanS === String(secMeta.aliases[a]).trim().toLowerCase().replace(/[\s_\-]+/g, "")) {
          return allSheets[i];
        }
      }
    }
  }
  return null;
}

function getOrInitSectionSheet(ss, tabName) {
  if (!ss) ss = SpreadsheetApp.getActiveSpreadsheet();
  var existing = findExistingSectionSheet(ss, tabName);
  if (existing) return existing;

  var resolved = resolveSectionTabName(tabName);
  switch (resolved) {
    case "Products": return initProductsSheet(ss);
    case "Categories": return initCategoriesSheet(ss);
    case "Orders": return initOrdersSheet(ss);
    case "Customers": return initCustomersSheet(ss);
    case "Sales": return initSalesSheet(ss);
    case "Inventory": return initInventorySheet(ss);
    case "Purchases": return initPurchasesSheet(ss);
    case "Suppliers": return initSuppliersSheet(ss);
    case "Agents": return initAgentsSheet(ss);
    case "Bill_Settings": return initBillSettingsSheet(ss);
    case "Raw Materials": return initRawMaterialsSheet(ss);
    case "Our Services": return initServicesSheet(ss);
    case "Website Content": return initWebsiteContentSheet(ss);
    case "Homepage Section Builder": return initHomepageSectionsSheet(ss);
    case "Banners & Slider Manager": return initBannersSheet(ss);
    case "Google Drive Media Library": return initMediaSheet(ss);
    case "Website Pages & Content": return initPagesSheet(ss);
    case "Header, Announcement Bar & SEO": return initHeaderSeoSheet(ss);
    default: return ss.getSheetByName(tabName) || ss.insertSheet(tabName);
  }
}

function checkAndVerifyAllSectionsLinked(ss, autoCreateMissing) {
  var results = [];
  var missingCreated = [];
  var allLinked = true;

  ALL_BUSINESS_SECTIONS.forEach(function(sec) {
    var sheet = findExistingSectionSheet(ss, sec.name) || findExistingSectionSheet(ss, sec.id);
    var exists = (sheet !== null);

    if (!exists && autoCreateMissing) {
      sheet = getOrInitSectionSheet(ss, sec.name);
      exists = (sheet !== null);
      if (exists) {
        missingCreated.push(sec.name);
      }
    }

    var rowCount = 0;
    var columnCount = 0;
    var headers = [];

    if (exists && sheet) {
      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();
      columnCount = lastCol;
      if (lastRow > 1) {
        var values = sheet.getRange(2, 1, lastRow - 1, Math.max(1, lastCol)).getValues();
        // Count rows that have actual content
        rowCount = values.filter(function(r) {
          return r.some(function(cell) {
            return cell !== "" && cell !== null && cell !== undefined && String(cell).trim() !== "";
          });
        }).length;
      }
      if (lastRow >= 1 && lastCol >= 1) {
        headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h).trim(); });
      }
    } else {
      allLinked = false;
    }

    results.push({
      section_id: sec.id,
      section: sec.name,
      title: sec.title,
      tab_name: sheet ? sheet.getName() : sec.name,
      linked: exists,
      row_count: rowCount,
      columns_count: columnCount,
      headers: headers,
      status: exists ? "LINKED_AND_READY" : "MISSING_TAB"
    });
  });

  return {
    all_sections_linked: allLinked,
    total_sections: ALL_BUSINESS_SECTIONS.length,
    linked_count: results.filter(function(r) { return r.linked; }).length,
    missing_created: missingCreated,
    sections: results
  };
}

// ── SCAN ALL SECTIONS (GOOGLE SHEET > DATABASE) ──
function scanAllSections(ss) {
  // Ensure all 15 master & CMS tabs exist
  checkAndVerifyAllSectionsLinked(ss, true);

  // Clean ghost rows on all tabs
  cleanAllGhostRows();

  var pSheet = getOrInitSectionSheet(ss, "Products");
  var cSheet = getOrInitSectionSheet(ss, "Categories");
  var oSheet = getOrInitSectionSheet(ss, "Orders");
  var cuSheet = getOrInitSectionSheet(ss, "Customers");
  var sSheet = getOrInitSectionSheet(ss, "Sales");
  var iSheet = getOrInitSectionSheet(ss, "Inventory");
  var purSheet = getOrInitSectionSheet(ss, "Purchases");
  var supSheet = getOrInitSectionSheet(ss, "Suppliers");
  var aSheet = getOrInitSectionSheet(ss, "Agents");
  var bSheet = getOrInitSectionSheet(ss, "Bill_Settings");
  var rmSheet = getOrInitSectionSheet(ss, "Raw Materials");
  var srvSheet = getOrInitSectionSheet(ss, "Our Services");
  var wcSheet = getOrInitSectionSheet(ss, "Website Content");

  var secSheet = getOrInitSectionSheet(ss, "cms_sections");
  var banSheet = getOrInitSectionSheet(ss, "cms_banners");
  var medSheet = getOrInitSectionSheet(ss, "cms_media");
  var pagSheet = getOrInitSectionSheet(ss, "cms_pages");
  var setSheet = getOrInitSectionSheet(ss, "cms_settings");

  var products = pSheet ? getSheetDataAsJson(pSheet) : [];
  var categories = cSheet ? getSheetDataAsJson(cSheet) : [];
  var orders = oSheet ? getSheetDataAsJson(oSheet) : [];
  var customers = cuSheet ? getSheetDataAsJson(cuSheet) : [];
  var sales = sSheet ? getSheetDataAsJson(sSheet) : [];
  var inventory = iSheet ? getSheetDataAsJson(iSheet) : [];
  var purchases = purSheet ? getSheetDataAsJson(purSheet) : [];
  var suppliers = supSheet ? getSheetDataAsJson(supSheet) : [];
  var agents = aSheet ? getSheetDataAsJson(aSheet) : [];
  var billSettings = bSheet ? getSheetDataAsJson(bSheet) : [];
  var rawMaterials = rmSheet ? getSheetDataAsJson(rmSheet) : [];
  var services = srvSheet ? getSheetDataAsJson(srvSheet) : [];

  var rawWc = wcSheet ? getSheetDataAsJson(wcSheet) : [];
  var websiteContent = {};
  if (Array.isArray(rawWc) && rawWc.length > 0) {
    rawWc.forEach(function(row) {
      var k = String(row.section_key || row.key || row.id || "").trim().toLowerCase();
      var cJson = row.content_json || row.json || row.value;
      try {
        var parsed = (typeof cJson === "string") ? JSON.parse(cJson) : cJson;
        if (k === "story") websiteContent.story = parsed;
        else if (k === "metrics") websiteContent.metrics = parsed;
        else if (k === "esteemed_clients") websiteContent.esteemed_clients = parsed;
        else if (k === "impactful_work") websiteContent.impactful_work = parsed;
        else if (k === "specialized_divisions") websiteContent.specialized_divisions = parsed;
        else if (k.startsWith("seo_")) {
          if (!websiteContent.pages_seo) websiteContent.pages_seo = {};
          var pk = k.replace(/^seo_/, "");
          websiteContent.pages_seo[pk] = parsed;
        }
      } catch (_) {}
    });
  }

  var sections = secSheet ? getSheetDataAsJson(secSheet) : [];
  var banners = banSheet ? getSheetDataAsJson(banSheet) : [];
  var media = medSheet ? getSheetDataAsJson(medSheet) : [];
  var pages = pagSheet ? getSheetDataAsJson(pagSheet) : [];
  var headerSeo = setSheet ? parseHeaderSeoSettings(getSheetDataAsJson(setSheet)) : {};

  return {
    scanned_at: new Date().toISOString(),
    all_sections_linked: true,
    counts: {
      products: products.length,
      categories: categories.length,
      orders: orders.length,
      customers: customers.length,
      sales: sales.length,
      inventory: inventory.length,
      purchases: purchases.length,
      suppliers: suppliers.length,
      agents: agents.length,
      bill_settings: billSettings.length,
      raw_materials: rawMaterials.length,
      services: services.length,
      website_content: rawWc.length,
      homepage_sections: sections.length,
      banners: banners.length,
      media: media.length,
      pages: pages.length,
      header_seo: Object.keys(headerSeo).length
    },
    data: {
      products: products,
      categories: categories,
      orders: orders,
      customers: customers,
      sales: sales,
      inventory: inventory,
      purchases: purchases,
      suppliers: suppliers,
      agents: agents,
      bill_settings: billSettings,
      raw_materials: rawMaterials,
      services: services,
      website_content: websiteContent,
      homepage_sections: sections,
      banners: banners,
      media: media,
      pages: pages,
      header_seo: headerSeo
    }
  };
}

// ── SYNC ALL MASTER DATA TO SHEETS (BATCH HANDLER) ──
function syncAllMasterDataToSheets(ss, payload) {
  var summary = [];

  // 1. Products
  if (payload.products && Array.isArray(payload.products) && payload.products.length > 0) {
    var prodSheet = ss.getSheetByName("Products") || initProductsSheet(ss);
    prodSheet.clearContents();
    var pHeaders = ["product_id", "sku", "name", "category_id", "hsn_code", "description", "mrp", "selling_price", "purchase_price", "gst_percent", "unit", "stock", "min_stock", "image", "status"];
    prodSheet.appendRow(pHeaders);
    formatHeaderRow(prodSheet, "#2563eb");
    payload.products.forEach(function(p) {
      prodSheet.appendRow([
        p.product_id || p.id || "",
        p.sku || "",
        p.name || "",
        p.category_id || p.category || "CAT001",
        p.hsn_code || "4819",
        p.description || "",
        Number(p.mrp || 0),
        Number(p.selling_price || p.price || 0),
        Number(p.purchase_price || 0),
        Number(p.gst_percent || 18),
        p.unit || "Pcs",
        Number(p.stock || 0),
        Number(p.min_stock || 10),
        p.image || p.image_url || "",
        p.status || "ACTIVE"
      ]);
    });
    summary.push("Products synced (" + payload.products.length + ")");
  }

  // 2. Categories
  if (payload.categories && Array.isArray(payload.categories) && payload.categories.length > 0) {
    var catSheet = ss.getSheetByName("Categories") || initCategoriesSheet(ss);
    catSheet.clearContents();
    var cHeaders = ["category_id", "name", "slug", "icon", "description", "sort_order", "status"];
    catSheet.appendRow(cHeaders);
    formatHeaderRow(catSheet, "#7c3aed");
    payload.categories.forEach(function(c) {
      catSheet.appendRow([
        c.category_id || "",
        c.name || "",
        c.slug || "",
        c.icon || "",
        c.description || "",
        c.sort_order || 1,
        c.status || "ACTIVE"
      ]);
    });
    summary.push("Categories synced (" + payload.categories.length + ")");
  }

  // 3. Orders (Preserves existing orders and safely merges)
  if (payload.orders && Array.isArray(payload.orders) && payload.orders.length > 0) {
    var ordSheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
    payload.orders.forEach(function(o) {
      var ordId = o.order_id || o.id;
      if (ordId) {
        var row = [
          ordId,
          o.date || "",
          o.customer_name || o.customer || "Customer",
          o.phone || "",
          o.city || "Sivakasi",
          o.items_summary || "",
          Number(o.subtotal || 0),
          Number(o.discount || 0),
          Number(o.grand_total || o.grandTotal || 0),
          o.status || "NEW",
          o.notes || "",
          o.address || "",
          o.bill_drive_link || "",
          o.payment_mode || "UPI / Online",
          o.gstin || ""
        ];
        safeAppendOrUpdateOrder(ordSheet, row, ordId);
      }
    });
    summary.push("Orders synced (" + payload.orders.length + ")");
  }

  // 4. Customers
  if (payload.customers && Array.isArray(payload.customers) && payload.customers.length > 0) {
    var custSheet = ss.getSheetByName("Customers") || initCustomersSheet(ss);
    custSheet.clearContents();
    var cuHeaders = ["customer_id", "name", "phone", "email", "city", "state", "address", "orders_count", "total_spent", "last_order_date"];
    custSheet.appendRow(cuHeaders);
    formatHeaderRow(custSheet, "#059669");
    payload.customers.forEach(function(cu) {
      custSheet.appendRow([
        cu.customer_id || "",
        cu.name || "",
        cu.phone || "",
        cu.email || "",
        cu.city || "Sivakasi",
        cu.state || "Tamil Nadu",
        cu.address || "",
        Number(cu.orders_count || 1),
        Number(cu.total_spent || 0),
        cu.last_order_date || ""
      ]);
    });
    summary.push("Customers synced (" + payload.customers.length + ")");
  }

  // 5. Sales (GST Register)
  if (payload.sales && Array.isArray(payload.sales) && payload.sales.length > 0) {
    var salesSheet = ss.getSheetByName("Sales") || initSalesSheet(ss);
    salesSheet.clearContents();
    var sHeaders = ["invoice_no", "date", "customer_name", "phone", "place_of_supply", "taxable_value", "cgst_amount", "sgst_amount", "igst_amount", "grand_total", "payment_mode", "status"];
    salesSheet.appendRow(sHeaders);
    formatHeaderRow(salesSheet, "#0d9488");
    payload.sales.forEach(function(s) {
      salesSheet.appendRow([
        s.invoice_no || s.order_id || "",
        s.date || "",
        s.customer_name || "",
        s.phone || "",
        s.place_of_supply || "Tamil Nadu (33)",
        Number(s.taxable_value || s.subtotal || 0),
        Number(s.cgst_amount || (s.taxable_value * 0.09) || 0),
        Number(s.sgst_amount || (s.taxable_value * 0.09) || 0),
        Number(s.igst_amount || 0),
        Number(s.grand_total || 0),
        s.payment_mode || "UPI / Online",
        s.status || "COMPLETED"
      ]);
    });
    summary.push("Sales GST Register synced (" + payload.sales.length + ")");
  }

  // 6. Inventory
  if (payload.inventory && (Array.isArray(payload.inventory) || typeof payload.inventory === "object")) {
    var invSheet = ss.getSheetByName("Inventory") || initInventorySheet(ss);
    var invList = Array.isArray(payload.inventory) ? payload.inventory : Object.keys(payload.inventory).map(function(k) {
      return { product_id: k, current_stock: payload.inventory[k] };
    });
    if (invList.length > 0) {
      invSheet.clearContents();
      var iHeaders = ["product_id", "sku", "name", "category", "unit", "current_stock", "min_stock", "unit_cost", "total_valuation", "health_status"];
      invSheet.appendRow(iHeaders);
      formatHeaderRow(invSheet, "#d97706");
      invList.forEach(function(inv) {
        invSheet.appendRow([
          inv.product_id || "",
          inv.sku || "",
          inv.name || "",
          inv.category || "",
          inv.unit || "Nos",
          Number(inv.current_stock || inv.stock || 0),
          Number(inv.min_stock || 10),
          Number(inv.unit_cost || 0),
          Number(inv.total_valuation || (Number(inv.current_stock || 0) * Number(inv.unit_cost || 0))),
          inv.health_status || (Number(inv.current_stock || 0) > 10 ? "IN_STOCK" : "LOW_STOCK")
        ]);
      });
      summary.push("Inventory synced (" + invList.length + ")");
    }
  }

  // 7. Purchases
  if (payload.purchases && Array.isArray(payload.purchases) && payload.purchases.length > 0) {
    var purSheet = ss.getSheetByName("Purchases") || initPurchasesSheet(ss);
    purSheet.clearContents();
    var pHeaders = ["purchase_id", "date", "supplier_name", "bill_no", "item_description", "quantity", "unit", "rate", "total_amount", "payment_status"];
    purSheet.appendRow(pHeaders);
    formatHeaderRow(purSheet, "#4f46e5");
    payload.purchases.forEach(function(p) {
      purSheet.appendRow([
        p.purchase_id || "",
        p.date || "",
        p.supplier_name || "",
        p.bill_no || "",
        p.item_description || "",
        Number(p.quantity || 1),
        p.unit || "Bndl",
        Number(p.rate || 0),
        Number(p.total_amount || 0),
        p.payment_status || "PAID"
      ]);
    });
    summary.push("Purchases synced (" + payload.purchases.length + ")");
  }

  // 8. Suppliers
  if (payload.suppliers && Array.isArray(payload.suppliers) && payload.suppliers.length > 0) {
    var supSheet = ss.getSheetByName("Suppliers") || initSuppliersSheet(ss);
    supSheet.clearContents();
    var suHeaders = ["supplier_id", "firm_name", "contact_person", "phone", "city", "material_type", "gstin", "payment_terms", "status"];
    supSheet.appendRow(suHeaders);
    formatHeaderRow(supSheet, "#0891b2");
    payload.suppliers.forEach(function(su) {
      supSheet.appendRow([
        su.supplier_id || "",
        su.firm_name || "",
        su.contact_person || "",
        su.phone || "",
        su.city || "Sivakasi",
        su.material_type || "",
        su.gstin || "",
        su.payment_terms || "30 Days Credit",
        su.status || "ACTIVE"
      ]);
    });
    summary.push("Suppliers synced (" + payload.suppliers.length + ")");
  }

  // 9. Agents
  if (payload.agents && Array.isArray(payload.agents) && payload.agents.length > 0) {
    var agSheet = ss.getSheetByName("Agents") || initAgentsSheet(ss);
    agSheet.clearContents();
    var aHeaders = ["agent_id", "name", "phone", "coupon_code", "commission_percent", "total_orders", "total_sales", "earned_commission", "paid_commission", "balance_commission", "status"];
    agSheet.appendRow(aHeaders);
    formatHeaderRow(agSheet, "#b45309");
    payload.agents.forEach(function(ag) {
      agSheet.appendRow([
        ag.agent_id || "",
        ag.name || "",
        ag.phone || "",
        ag.coupon_code || "",
        Number(ag.commission_percent || 5),
        Number(ag.total_orders || 0),
        Number(ag.total_sales || 0),
        Number(ag.earned_commission || 0),
        Number(ag.paid_commission || 0),
        Number(ag.balance_commission || 0),
        ag.status || "ACTIVE"
      ]);
    });
    summary.push("Agents synced (" + payload.agents.length + ")");
  }

  // 10. Bill_Settings
  if (payload.bill_settings && typeof payload.bill_settings === "object") {
    var bSheet = ss.getSheetByName("Bill_Settings") || initBillSettingsSheet(ss);
    var bKeys = Object.keys(payload.bill_settings);
    if (bKeys.length > 0) {
      var bData = bSheet.getDataRange().getValues();
      bKeys.forEach(function(k) {
        var val = String(payload.bill_settings[k]);
        var matched = false;
        for (var r = 1; r < bData.length; r++) {
          if (String(bData[r][0]).toUpperCase() === k.toUpperCase()) {
            bSheet.getRange(r + 1, 3).setValue(val);
            matched = true;
            break;
          }
        }
        if (!matched) {
          bSheet.appendRow([k.toUpperCase(), k, val, "Official press setting"]);
        }
      });
      summary.push("Bill_Settings updated (" + bKeys.length + ")");
    }
  }

  // 10b. Raw Materials
  if (payload.raw_materials && Array.isArray(payload.raw_materials) && payload.raw_materials.length > 0) {
    var rmSheet = ss.getSheetByName("Raw Materials") || initRawMaterialsSheet(ss);
    rmSheet.clearContents();
    var rmHeaders = ["material_id", "name", "category", "gsm_thickness", "size_dimension", "stock_quantity", "unit", "reorder_threshold", "unit_cost", "total_valuation", "supplier_name", "health", "status", "location", "created_date", "updated_at"];
    rmSheet.appendRow(rmHeaders);
    formatHeaderRow(rmSheet, "#0d9488");
    payload.raw_materials.forEach(function(rm) {
      rmSheet.appendRow([
        rm.material_id || rm.id || "",
        rm.name || "",
        rm.category || "",
        rm.gsm_thickness || "",
        rm.size_dimension || "",
        Number(rm.stock_quantity || rm.stock || 0),
        rm.unit || "Sheets",
        Number(rm.reorder_threshold || rm.min_stock || 100),
        Number(rm.unit_cost || rm.cost || 0),
        Number(rm.total_valuation || ((rm.stock_quantity || 0) * (rm.unit_cost || 0))),
        rm.supplier_name || "",
        rm.health || "HEALTHY",
        rm.status || "ACTIVE",
        rm.location || "",
        rm.created_date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"),
        rm.updated_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
      ]);
    });
    summary.push("Raw Materials synced (" + payload.raw_materials.length + ")");
  }

  // 10c. Our Services
  if (payload.services && Array.isArray(payload.services) && payload.services.length > 0) {
    var srvSheet = ss.getSheetByName("Our_Services") || ss.getSheetByName("Our Services") || initServicesSheet(ss);
    srvSheet.clearContents();
    var srvHeaders = ["service_id", "name", "description", "unit_type", "price", "status", "created_date"];
    srvSheet.appendRow(srvHeaders);
    formatHeaderRow(srvSheet, "#4f46e5");
    payload.services.forEach(function(s) {
      srvSheet.appendRow([
        s.service_id || s.id || "",
        s.name || "",
        s.description || "",
        s.unit_type || "PP",
        Number(s.price || 0),
        s.status || "Active",
        s.created_date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
      ]);
    });
    summary.push("Our Services synced (" + payload.services.length + ")");
  }

  // 10d. Website Content & Sections
  if (payload.website_content && typeof payload.website_content === "object") {
    var wcSheet = ss.getSheetByName("Website Content") || initWebsiteContentSheet(ss);
    wcSheet.clearContents();
    var wcHeaders = ["section_key", "section_title", "summary", "content_json", "status", "updated_at"];
    wcSheet.appendRow(wcHeaders);
    formatHeaderRow(wcSheet, "#6366f1");
    var nowStr = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
    var wc = payload.website_content;
    var rowsToAppend = [];
    if (wc.story) rowsToAppend.push(["story", wc.story.title || "Our Story & Legacy", wc.story.subtitle || "Founding & History", JSON.stringify(wc.story), "ACTIVE", nowStr]);
    if (wc.metrics) rowsToAppend.push(["metrics", "Key Stats & Experience", "Years Experience, Projects Done, Happy Clients, Satisfied Clients", JSON.stringify(wc.metrics), "ACTIVE", nowStr]);
    if (Array.isArray(wc.esteemed_clients)) rowsToAppend.push(["esteemed_clients", "Our Esteemed Clients & Brands", wc.esteemed_clients.length + " Client Brands", JSON.stringify(wc.esteemed_clients), "ACTIVE", nowStr]);
    if (Array.isArray(wc.impactful_work)) rowsToAppend.push(["impactful_work", "Showcasing Our Most Impactful Work", wc.impactful_work.length + " Impactful Projects", JSON.stringify(wc.impactful_work), "ACTIVE", nowStr]);
    if (Array.isArray(wc.specialized_divisions)) rowsToAppend.push(["specialized_divisions", "Explore Specialized Divisions", wc.specialized_divisions.length + " Specialized Divisions", JSON.stringify(wc.specialized_divisions), "ACTIVE", nowStr]);
    if (wc.pages_seo && typeof wc.pages_seo === "object") {
      Object.keys(wc.pages_seo).forEach(function(pk) {
        var p = wc.pages_seo[pk];
        rowsToAppend.push(["seo_" + pk, (p.name || pk) + " Page SEO", p.meta_title || p.url || "", JSON.stringify(p), "ACTIVE", nowStr]);
      });
    }
    rowsToAppend.forEach(function(r) { wcSheet.appendRow(r); });
    summary.push("Website Content synced (" + rowsToAppend.length + " sections)");
  }

  // 11. CMS Batch Sync (if payload has CMS data)
  if (payload.banners || payload.sections || payload.media || payload.pages || payload.settings) {
    var cmsSummary = syncAllCmsDataToSheets(ss, payload);
    summary = summary.concat(cmsSummary);
  }

  return summary;
}

// ── PARSE & SAVE HEADER, ANNOUNCEMENT BAR & SEO SETTINGS ──
function parseHeaderSeoSettings(rows) {
  var settings = {
    announcement_bar: { enabled: true, text: "🎉 Special Sivakasi Factory Direct Rates on Festive Cartons & Sweet Boxes! Free Delivery on orders over ₹35,000.", link: "/pages/quotation.html", bg_color: "#1b1c1f", text_color: "#A0ED32" },
    contact: { phone: "+91 87784 83441", email: "colourgraphiczdesigner@gmail.com", address: "381/E Amman Match Back Side TTL, Sivakasi", whatsapp: "8778483441" },
    branding: { site_title: "Sri Mahavishnu Colour Graphicz" },
    promo_popup: { enabled: true, title: "🔥 Ongoing Sivakasi Factory Offer!", subtitle: "Flat 15% OFF on Custom Cartons, Rigid Sweet Boxes & Commercial Offset Printing.", coupon_code: "FESTIVE15", discount_badge: "15% OFF", image_url: "/assets/images/hero-card1.webp", cta_text: "Claim Offer & Get Quote", cta_link: "/pages/quotation.html?coupon=FESTIVE15", whatsapp_link: "https://wa.me/918778483441" }
  };

  if (!Array.isArray(rows) || rows.length === 0) return settings;

  rows.forEach(function(r) {
    var key = String(r.setting_key || r.key || r[0] || "").toUpperCase().trim();
    var val = String(r.setting_value || r.value || r[2] || "").trim();

    if (key === "ANNOUNCEMENT_ENABLED") settings.announcement_bar.enabled = (val !== "false");
    else if (key === "ANNOUNCEMENT_TEXT") settings.announcement_bar.text = val;
    else if (key === "ANNOUNCEMENT_LINK") settings.announcement_bar.link = val;
    else if (key === "ANNOUNCEMENT_BG_COLOR") settings.announcement_bar.bg_color = val;
    else if (key === "ANNOUNCEMENT_TEXT_COLOR") settings.announcement_bar.text_color = val;
    else if (key === "CONTACT_PHONE") settings.contact.phone = val;
    else if (key === "CONTACT_WHATSAPP") settings.contact.whatsapp = val;
    else if (key === "CONTACT_EMAIL") settings.contact.email = val;
    else if (key === "CONTACT_ADDRESS") settings.contact.address = val;
    else if (key === "BRAND_SITE_TITLE") settings.branding.site_title = val;
    else if (key === "POPUP_ENABLED") settings.promo_popup.enabled = (val !== "false");
    else if (key === "POPUP_TITLE") settings.promo_popup.title = val;
    else if (key === "POPUP_SUBTITLE") settings.promo_popup.subtitle = val;
    else if (key === "POPUP_COUPON_CODE") settings.promo_popup.coupon_code = val;
    else if (key === "POPUP_DISCOUNT_BADGE") settings.promo_popup.discount_badge = val;
    else if (key === "POPUP_IMAGE_URL") settings.promo_popup.image_url = val;
    else if (key === "POPUP_CTA_TEXT") settings.promo_popup.cta_text = val;
    else if (key === "POPUP_CTA_LINK") settings.promo_popup.cta_link = val;
    else if (key === "POPUP_WA_LINK") settings.promo_popup.whatsapp_link = val;
  });

  return settings;
}

function saveHeaderSeoSettings(sheet, settings) {
  if (!settings || typeof settings !== "object") return;
  var bData = sheet.getDataRange().getValues();

  var map = {};
  if (settings.announcement_bar) {
    var ann = settings.announcement_bar;
    if (ann.enabled !== undefined) map["ANNOUNCEMENT_ENABLED"] = String(ann.enabled);
    if (ann.text !== undefined) map["ANNOUNCEMENT_TEXT"] = String(ann.text);
    if (ann.link !== undefined) map["ANNOUNCEMENT_LINK"] = String(ann.link);
    if (ann.bg_color !== undefined) map["ANNOUNCEMENT_BG_COLOR"] = String(ann.bg_color);
    if (ann.text_color !== undefined) map["ANNOUNCEMENT_TEXT_COLOR"] = String(ann.text_color);
  }
  if (settings.contact) {
    var con = settings.contact;
    if (con.phone !== undefined) map["CONTACT_PHONE"] = String(con.phone);
    if (con.whatsapp !== undefined) map["CONTACT_WHATSAPP"] = String(con.whatsapp);
    if (con.email !== undefined) map["CONTACT_EMAIL"] = String(con.email);
    if (con.address !== undefined) map["CONTACT_ADDRESS"] = String(con.address);
  }
  if (settings.branding && settings.branding.site_title !== undefined) {
    map["BRAND_SITE_TITLE"] = String(settings.branding.site_title);
  }
  if (settings.promo_popup) {
    var pop = settings.promo_popup;
    if (pop.enabled !== undefined) map["POPUP_ENABLED"] = String(pop.enabled);
    if (pop.title !== undefined) map["POPUP_TITLE"] = String(pop.title);
    if (pop.subtitle !== undefined || pop.message !== undefined) map["POPUP_SUBTITLE"] = String(pop.subtitle || pop.message);
    if (pop.coupon_code !== undefined) map["POPUP_COUPON_CODE"] = String(pop.coupon_code);
    if (pop.discount_badge !== undefined) map["POPUP_DISCOUNT_BADGE"] = String(pop.discount_badge);
    if (pop.image_url !== undefined) map["POPUP_IMAGE_URL"] = String(pop.image_url);
    if (pop.cta_text !== undefined) map["POPUP_CTA_TEXT"] = String(pop.cta_text);
    if (pop.cta_link !== undefined) map["POPUP_CTA_LINK"] = String(pop.cta_link);
    if (pop.whatsapp_link !== undefined) map["POPUP_WA_LINK"] = String(pop.whatsapp_link);
  }

  var nowStr = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
  Object.keys(map).forEach(function(k) {
    var matched = false;
    for (var r = 1; r < bData.length; r++) {
      if (String(bData[r][0]).toUpperCase().trim() === k) {
        sheet.getRange(r + 1, 3).setValue(map[k]);
        sheet.getRange(r + 1, 5).setValue(nowStr);
        matched = true;
        break;
      }
    }
    if (!matched) {
      sheet.appendRow([k, "custom", map[k], "Settings value", nowStr]);
    }
  });
}

function syncAllCmsDataToSheets(ss, payload) {
  var summary = [];
  if (payload.sections && Array.isArray(payload.sections)) {
    var sSheet = getOrInitSectionSheet(ss, "cms_sections");
    sSheet.clearContents();
    sSheet.appendRow(["section_id", "order", "type", "title", "subtitle", "headline", "description", "cta_text", "cta_link", "bg_style", "status", "updated_at"]);
    formatHeaderRow(sSheet, "#06b6d4");
    payload.sections.forEach(function(sec, idx) {
      sSheet.appendRow([
        sec.id || ("sec-" + (idx + 1)),
        Number(sec.order || (idx + 1)),
        sec.type || "section",
        sec.title || "",
        sec.subtitle || "",
        sec.headline || "",
        sec.description || "",
        sec.cta_text || "",
        sec.cta_link || "",
        sec.bg_style || "neutral",
        sec.active !== false ? "ACTIVE" : "DISABLED",
        sec.updated_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")
      ]);
    });
    summary.push("Homepage sections synced (" + payload.sections.length + ")");
  }

  if (payload.banners && Array.isArray(payload.banners)) {
    var bSheet = getOrInitSectionSheet(ss, "cms_banners");
    bSheet.clearContents();
    bSheet.appendRow(["banner_id", "order", "title", "headline", "subtitle", "desktop_img", "mobile_img", "btn_text", "btn_link", "bg_color", "bg_style", "badge_text", "click_action", "status", "active", "updated_at"]);
    formatHeaderRow(bSheet, "#f59e0b");
    payload.banners.forEach(function(b, idx) {
      bSheet.appendRow([
        b.id || ("banner-" + (idx + 1)),
        Number(b.order || (idx + 1)),
        b.title || "",
        b.headline || "",
        b.subtitle || "",
        b.desktop_img || "",
        b.mobile_img || "",
        b.btn_text || "View Products",
        b.btn_link || "/pages/all-categories.html",
        b.bg_color || "#0f172a",
        b.bg_style || "gradient-dark",
        b.badge_text || "",
        b.click_action || "banner",
        b.status || "published",
        (b.active !== false && b.status === "published") ? "ACTIVE" : "DRAFT",
        b.updated_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")
      ]);
    });
    summary.push("Banners synced (" + payload.banners.length + ")");
  }

  if (payload.media && Array.isArray(payload.media)) {
    var mSheet = getOrInitSectionSheet(ss, "cms_media");
    mSheet.clearContents();
    mSheet.appendRow(["media_id", "title", "drive_url", "direct_url", "category", "alt_text", "created_at"]);
    formatHeaderRow(mSheet, "#ef4444");
    payload.media.forEach(function(m, idx) {
      mSheet.appendRow([
        m.id || ("media-" + (idx + 1)),
        m.title || "Drive Asset",
        m.drive_url || "",
        m.direct_url || m.drive_url || "",
        m.category || "General",
        m.alt_text || m.title || "",
        m.created_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
      ]);
    });
    summary.push("Media assets synced (" + payload.media.length + ")");
  }

  if (payload.pages && Array.isArray(payload.pages)) {
    var pSheet = getOrInitSectionSheet(ss, "cms_pages");
    pSheet.clearContents();
    pSheet.appendRow(["page_id", "slug", "title", "meta_title", "meta_description", "content", "status", "created_at", "updated_at"]);
    formatHeaderRow(pSheet, "#10b981");
    payload.pages.forEach(function(p, idx) {
      pSheet.appendRow([
        p.id || ("page-" + (idx + 1)),
        p.slug || ("page-" + (idx + 1)),
        p.title || "",
        p.meta_title || p.title || "",
        p.meta_description || "",
        p.content || "",
        p.status || "published",
        p.created_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"),
        p.updated_at || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")
      ]);
    });
    summary.push("Website pages synced (" + payload.pages.length + ")");
  }

  if (payload.settings) {
    var setSheet = getOrInitSectionSheet(ss, "cms_settings");
    saveHeaderSeoSettings(setSheet, payload.settings);
    summary.push("Header, Ribbon & SEO settings synced");
  }

  return summary;
}

// ── MASTER DATABASE TAB INITIALIZER (ALL 15 CORE BUSINESS & CMS TABS) ──
function setupEcommerceDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var log = [];

  initProductsSheet(ss);
  log.push("Products tab ready");

  initCategoriesSheet(ss);
  log.push("Categories tab ready (7 Divisions)");

  initOrdersSheet(ss);
  log.push("Orders tab ready");

  initCustomersSheet(ss);
  log.push("Customers tab ready");

  initSalesSheet(ss);
  log.push("Sales (GST Register) tab ready");

  initInventorySheet(ss);
  log.push("Inventory tab ready");

  initPurchasesSheet(ss);
  log.push("Purchases tab ready");

  initSuppliersSheet(ss);
  log.push("Suppliers tab ready");

  initAgentsSheet(ss);
  log.push("Agents & Coupons tab ready");

  initBillSettingsSheet(ss);
  log.push("Bill_Settings tab ready");

  initRawMaterialsSheet(ss);
  log.push("Raw Materials inventory tab ready");

  initServicesSheet(ss);
  log.push("Our Services tab ready");

  initWebsiteContentSheet(ss);
  log.push("Website Content tab ready");

  initHomepageSectionsSheet(ss);
  log.push("Homepage Section Builder tab ready");

  initBannersSheet(ss);
  log.push("Banners & Slider Manager tab ready");

  initMediaSheet(ss);
  log.push("Google Drive Media Library tab ready");

  initPagesSheet(ss);
  log.push("Website Pages & Content tab ready");

  initHeaderSeoSheet(ss);
  log.push("Header, Announcement Bar & SEO tab ready");

  Logger.log("setupEcommerceDatabase complete: " + log.join(" | "));
  return log;
}

// ── SHEET INITIALIZERS ──

function formatHeaderRow(sheet, hexColor) {
  sheet.getRange("1:1").setFontWeight("bold").setBackground(hexColor).setFontColor("#ffffff");
  sheet.setFrozenRows(1);
}

function initProductsSheet(ss) {
  var sheet = ss.getSheetByName("Products");
  if (!sheet) {
    sheet = ss.insertSheet("Products");
    var headers = ["product_id", "sku", "name", "category_id", "hsn_code", "description", "mrp", "selling_price", "purchase_price", "gst_percent", "unit", "stock", "min_stock", "image", "status"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#2563eb");
    sheet.appendRow(["P00001", "SMCG-BOX-RIGID", "Rigid Luxury Magnetic Gift Boxes", "CAT001", "4819", "Handcrafted high-density greyboard wrapped in art paper with concealed magnetic flap.", 450, 280, 140, 18, "BOX", 850, 100, "assets/images/products/rigid-box.jpg", "ACTIVE"]);
    sheet.appendRow(["P00002", "SMCG-BOX-MAILER", "Custom E-Commerce Corrugated Mailer Boxes", "CAT001", "4819", "3-ply corrugated E-flute shipping mailers with full-color interior and exterior branding.", 35, 18.5, 9, 18, "PCS", 4500, 500, "assets/images/products/mailer-box.jpg", "ACTIVE"]);
    sheet.appendRow(["P00003", "SMCG-BOX-MONOCARTON", "Pharmaceutical & Cosmetics Monocarton Boxes", "CAT001", "4819", "350 GSM CyberXL white-back folding cartons with UV coating and embossing.", 12, 4.8, 2.1, 18, "PCS", 12000, 2000, "assets/images/products/monocarton.jpg", "ACTIVE"]);
    sheet.appendRow(["P00005", "SMCG-LBL-ROLL", "Custom Die-Cut Roll Labels & Stickers", "CAT002", "3919", "High gloss waterproof packaging stickers with permanent adhesive for bottles and jars.", 5, 2.5, 0.9, 18, "PCS", 25000, 3000, "assets/images/products/roll-labels.jpg", "ACTIVE"]);
  }
  return sheet;
}

function initCategoriesSheet(ss) {
  var sheet = ss.getSheetByName("Categories");
  if (!sheet) {
    sheet = ss.insertSheet("Categories");
    var headers = ["category_id", "name", "slug", "icon", "description", "sort_order", "status"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#7c3aed");
    var sampleCats = [
      ["CAT001", "Packaging Boxes", "packaging-boxes", "bi-box-seam", "Custom corrugated, monocarton, rigid luxury and food packaging.", 1, "ACTIVE"],
      ["CAT002", "Stickers & Labels", "stickers-labels", "bi-tags", "Roll and sheet labels, holographic, barcode, waterproof vinyl decals.", 2, "ACTIVE"],
      ["CAT003", "Corporate Stationery", "corporate-stationery", "bi-file-earmark-text", "Executive letterheads, custom envelopes, diaries, visiting cards.", 3, "ACTIVE"],
      ["CAT004", "Marketing Collateral", "marketing-collateral", "bi-megaphone", "Flyers, tri-fold brochures, booklets, catalogues, corporate folders.", 4, "ACTIVE"],
      ["CAT005", "Signage & Displays", "signage-displays", "bi-display", "Retractable roll-up standees, acrylic LED boards, foam boards.", 5, "ACTIVE"],
      ["CAT006", "Wedding & Event Cards", "wedding-invitations", "bi-envelope-heart", "Laser-cut luxury cards, metallic foil invitations, boxed sets.", 6, "ACTIVE"],
      ["CAT007", "Calendars & Planners", "calendars-planners", "bi-calendar3", "Desktop tent calendars, wire-o wall calendars, customized diaries.", 7, "ACTIVE"]
    ];
    sampleCats.forEach(function(r) { sheet.appendRow(r); });
  }
  return sheet;
}

function initOrdersSheet(ss) {
  var sheet = ss.getSheetByName("Orders");
  if (!sheet) {
    sheet = ss.insertSheet("Orders");
    var headers = ["ID", "Date", "Customer", "Phone Number", "City", "Items Summary", "Subtotal", "Discount", "Grand Total", "Status", "Notes", "Full Address", "bill_drive_link", "Payment Mode", "GSTIN"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#0284c7");
  }
  return sheet;
}

function initCustomersSheet(ss) {
  var sheet = ss.getSheetByName("Customers");
  if (!sheet) {
    sheet = ss.insertSheet("Customers");
    var headers = ["customer_id", "name", "phone", "email", "city", "state", "address", "orders_count", "total_spent", "last_order_date"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#059669");
    sheet.appendRow(["C00001", "Yogeswaran S", "8778483441", "colourgraphiczdesigner@gmail.com", "Sivakasi", "Tamil Nadu", "381/E Amman Match Back Side TTL, Sivakasi", 1, 500, Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
    sheet.appendRow(["C00002", "Sri Mahavishnu Traders", "9443122890", "srimahavishnutraders56@gmail.com", "Sivakasi", "Tamil Nadu", "1073/3 P.K.N. Road, Sivakasi", 1, 3867, Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
  }
  return sheet;
}

function initSalesSheet(ss) {
  var sheet = ss.getSheetByName("Sales");
  if (!sheet) {
    sheet = ss.insertSheet("Sales");
    var headers = ["invoice_no", "date", "customer_name", "phone", "place_of_supply", "taxable_value", "cgst_amount", "sgst_amount", "igst_amount", "grand_total", "payment_mode", "status"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#0d9488");
  }
  return sheet;
}

function initInventorySheet(ss) {
  var sheet = ss.getSheetByName("Inventory");
  if (!sheet) {
    sheet = ss.insertSheet("Inventory");
    var headers = ["product_id", "sku", "name", "category", "unit", "current_stock", "min_stock", "unit_cost", "total_valuation", "health_status"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#d97706");
    sheet.appendRow(["P00001", "SMCG-BOX-RIGID", "Rigid Luxury Magnetic Gift Boxes", "Packaging Boxes", "BOX", 850, 100, 140, 119000, "IN_STOCK"]);
    sheet.appendRow(["P00002", "SMCG-BOX-MAILER", "Custom E-Commerce Corrugated Mailer Boxes", "Packaging Boxes", "PCS", 4500, 500, 9, 40500, "IN_STOCK"]);
    sheet.appendRow(["P00003", "SMCG-BOX-MONOCARTON", "Pharmaceutical & Cosmetics Monocarton Boxes", "Packaging Boxes", "PCS", 12000, 2000, 2.1, 25200, "IN_STOCK"]);
    sheet.appendRow(["P00005", "SMCG-LBL-ROLL", "Custom Die-Cut Roll Labels & Stickers", "Stickers & Labels", "PCS", 25000, 3000, 0.9, 22500, "IN_STOCK"]);
  }
  return sheet;
}

function initPurchasesSheet(ss) {
  var sheet = ss.getSheetByName("Purchases");
  if (!sheet) {
    sheet = ss.insertSheet("Purchases");
    var headers = ["purchase_id", "date", "supplier_name", "bill_no", "item_description", "quantity", "unit", "rate", "total_amount", "payment_status"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#4f46e5");
    sheet.appendRow(["PUR-2026-001", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), "Sivakasi Paper Mills Board Agency", "INV-8891", "Duplex Board 300 GSM (22x28 in)", 250, "Bndl", 1450, 362500, "PAID"]);
    sheet.appendRow(["PUR-2026-002", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), "Madurai Foil & Holographics", "INV-4412", "Gold Metallic Hot Stamping Foil Roll", 40, "Rolls", 850, 34000, "PAID"]);
    sheet.appendRow(["PUR-2026-003", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), "Huber Printing Inks Chennai", "INV-1029", "Process Cyan, Magenta, Yellow, Black Inks", 120, "Kg", 480, 57600, "PAID"]);
  }
  return sheet;
}

function initSuppliersSheet(ss) {
  var sheet = ss.getSheetByName("Suppliers");
  if (!sheet) {
    sheet = ss.insertSheet("Suppliers");
    var headers = ["supplier_id", "firm_name", "contact_person", "phone", "city", "material_type", "gstin", "payment_terms", "status"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#0891b2");
    sheet.appendRow(["SUP001", "Sivakasi Paper Mills Board Agency", "Muthuraman", "9443198000", "Sivakasi", "Duplex Board / Kraft Paper", "33AABCS1234F1Z1", "30 Days Credit", "ACTIVE"]);
    sheet.appendRow(["SUP002", "Madurai Foil & Holographics", "Ramesh Kumar", "9842154321", "Madurai", "Hot Foil Stamping Rolls", "33AACFM9876G1Z2", "15 Days Credit", "ACTIVE"]);
    sheet.appendRow(["SUP003", "Huber Printing Inks Chennai", "Venkatesan", "9840177654", "Chennai", "Offset Process Printing Inks", "33AAACH5543D1Z4", "Immediate NEFT", "ACTIVE"]);
  }
  return sheet;
}

function initAgentsSheet(ss) {
  var sheet = ss.getSheetByName("Agents");
  if (!sheet) {
    sheet = ss.insertSheet("Agents");
    var headers = ["agent_id", "name", "phone", "coupon_code", "commission_percent", "total_orders", "total_sales", "earned_commission", "paid_commission", "balance_commission", "status"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#b45309");
    sheet.appendRow(["AGT001", "Karthik Raja", "9789123456", "PRINT10", 5, 4, 18500, 925, 500, 425, "ACTIVE"]);
    sheet.appendRow(["AGT002", "Saravanan Press Agency", "9443211223", "SARAVAN5", 5, 6, 42000, 2100, 2000, 100, "ACTIVE"]);
    sheet.appendRow(["AGT003", "Deva Graphic Studios", "9843355667", "DEVA10", 7, 3, 14200, 994, 0, 994, "ACTIVE"]);
  }
  return sheet;
}

function initBillSettingsSheet(ss) {
  var sheet = ss.getSheetByName("Bill_Settings");
  if (!sheet) {
    sheet = ss.insertSheet("Bill_Settings");
    var headers = ["setting_key", "setting_name", "value", "description"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#4b5563");
    var bSettings = [
      ["COMPANY_NAME", "Business Name", "Sri Mahavishnu Colour Graphicz", "Official trading entity name"],
      ["GSTIN", "GSTIN Number", "33AAYFS8344M1ZV", "Tamil Nadu Goods & Services Tax Identification Number"],
      ["TAGLINE", "Tagline", "Premium Commercial Offset, Flexo & Digital Printing Press", "Official press motto"],
      ["ADDRESS_LINE_1", "Factory Address", "1073/3 P.K.N. Road, Near Bus Stand", "Primary printing press address"],
      ["ADDRESS_LINE_2", "City & State", "Sivakasi - 626123, Virudhunagar District, Tamil Nadu", "Postal address"],
      ["CONTACT_PHONE", "Helpline Phone", "+91 84382 83441 / +91 94431 22890", "Customer support and billing enquiries"],
      ["ALT_PHONE", "Alternate Phone", "+91 94431 22890", "Dispatch phone"],
      ["CONTACT_EMAIL", "Billing Email", "srimahavishnutraders56@gmail.com", "Electronic invoicing contact"],
      ["BANK_NAME", "Bank", "State Bank of India (SBI)", "Corporate Current Account"],
      ["BANK_ACCOUNT", "Account Number", "38120098456", "Current Account"],
      ["BANK_IFSC", "IFSC Code", "SBIN0000921", "Sivakasi Main Branch"],
      ["UPI_ID", "UPI VPA", "8438283441@sbi", "Instant QR and UPI payments"]
    ];
    bSettings.forEach(function(r) { sheet.appendRow(r); });
  }
  return sheet;
}

function initServicesSheet(ss) {
  var sheet = ss.getSheetByName("Our_Services") || ss.getSheetByName("Services") || ss.getSheetByName("cms_services");
  if (!sheet) {
    sheet = ss.insertSheet("Our_Services");
    var headers = ["service_id", "name", "description", "unit_type", "price", "status", "created_date"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#4f46e5");
    sheet.appendRow(["SRV-001", "Digital Printing", "High-resolution digital colour printing on coated art paper & sticker sheets.", "PP", 2.00, "Active", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
    sheet.appendRow(["SRV-002", "Visiting Card Printing", "400 GSM Velvet-touch executive visiting cards with double-sided CMYK printing.", "Product", 150.00, "Active", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
    sheet.appendRow(["SRV-003", "Bulk Printing", "Commercial multi-tonnage offset sheetfed printing priced per kilogram of paper.", "Kg", 80.00, "Active", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
    sheet.appendRow(["SRV-004", "Offset Carton Printing", "Heidelberg 6-color full-bleed offset printing on Cyber XL mono cartons.", "PP", 4.50, "Active", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
    sheet.appendRow(["SRV-005", "Thermal Matte Lamination", "Scratch-resistant thermal matte lamination film application.", "PP", 1.20, "Active", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
    sheet.appendRow(["SRV-006", "Gold Foil Stamping", "Precision metallic hot-stamp foil application for logos and borders.", "Product", 250.00, "Active", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
  }
  return sheet;
}

function initRawMaterialsSheet(ss) {
  var sheet = ss.getSheetByName("Raw Materials") || ss.getSheetByName("Raw_Materials");
  if (!sheet) {
    sheet = ss.insertSheet("Raw Materials");
    var headers = ["material_id", "name", "category", "gsm_thickness", "size_dimension", "stock_quantity", "unit", "reorder_threshold", "unit_cost", "total_valuation", "supplier_name", "health", "status", "location", "created_date", "updated_at"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#0d9488");
    var sampleMaterials = [
      ["RM-001", "Cyber XL Coated Duplex Board", "Paper Board", "350 GSM", "28 x 40 inches", 14500, "Sheets", 3000, 16.5, 239250, "ITC Limited Paperboards", "HEALTHY", "ACTIVE", "Godown Rack A-1", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")],
      ["RM-002", "Virgin SBS Bleached Board", "Paper Board", "300 GSM", "25 x 36 inches", 8200, "Sheets", 2500, 22.0, 180400, "Bilt Graphic Paper Products", "HEALTHY", "ACTIVE", "Godown Rack A-3", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")],
      ["RM-003", "Heavy-Duty Golden Kraft Liner", "Kraft Paper", "180 GSM", "44 inch Reel", 4200, "Kg", 1500, 42.0, 176400, "Seshasayee Paper and Boards", "HEALTHY", "ACTIVE", "Reel Yard R-02", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")],
      ["RM-004", "Imported Rigid Grey Kappa Board", "Kappa Board", "2.0 mm", "31 x 41 inches", 1200, "Sheets", 1500, 48.0, 57600, "Sivakasi Board Agency", "LOW_STOCK", "ACTIVE", "Godown Rack C-1", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")],
      ["RM-005", "Process CMYK Offset Inks Set", "Printing Ink", "--", "4 x 2.5 Kg Cans", 35, "Sets", 15, 2800.0, 98000, "Hubergroup India Pvt Ltd", "HEALTHY", "ACTIVE", "Ink Store Bay-2", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")],
      ["RM-006", "Thermal Velvet Matte Lamination Film", "Lamination Film", "24 Micron", "24 inch x 3000m", 28, "Rolls", 10, 3400.0, 95200, "Cosmo Films Limited", "HEALTHY", "ACTIVE", "Finishing Rack F-1", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")],
      ["RM-007", "Metallic Mirror Gold Stamping Foil", "Stamping Foil", "12 Micron", "640mm x 120m", 6, "Rolls", 20, 1250.0, 7500, "Madurai Foil & Holographics", "CRITICAL_LOW", "ACTIVE", "Foil Safe Vault", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")],
      ["RM-008", "High-Bond Carton Side-Seam Adhesive", "Adhesive & Glue", "Viscous PVA", "50 Kg Barrel", 8, "Barrels", 4, 4500.0, 36000, "Pidilite Industrial Division", "HEALTHY", "ACTIVE", "Chemical Bay D-4", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]
    ];
    sampleMaterials.forEach(function(r) { sheet.appendRow(r); });
  }
  return sheet;
}

// ── CMS TAB INITIALIZERS ──

function initHomepageSectionsSheet(ss) {
  var sheet = ss.getSheetByName("Homepage Section Builder");
  if (!sheet) {
    sheet = ss.insertSheet("Homepage Section Builder");
    var headers = ["section_id", "order", "type", "title", "headline", "description", "cta_text", "cta_link", "bg_style", "status", "updated_at"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#06b6d4");
    sheet.appendRow(["sec-hero", 1, "hero", "Main Hero Banner Showcase", "Crafting Exceptional Print & Packaging", "State-of-the-art multi-color offset and digital printing press based in Sivakasi.", "Order Custom Print", "/pages/quotation.html", "gradient-dark", "ACTIVE", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")]);
    sheet.appendRow(["sec-promo-strip", 2, "promo_strip", "Festive Bulk Discount Strip", "Flat 10% Off on Bulk Offset Printing Orders Above ₹25,000", "Use coupon code FESTIVEPRINT at checkout or contact our sales desk.", "Inquire Now", "/pages/contact.html", "accent-coral", "ACTIVE", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")]);
    sheet.appendRow(["sec-featured-cats", 3, "featured_categories", "Popular Packaging Divisions", "Explore Specialized Divisions", "Rigid boxes, corrugated shipping cartons, food packaging, and commercial brochures.", "View All Divisions", "/pages/all-categories.html", "neutral", "ACTIVE", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")]);
  }
  return sheet;
}

function initBannersSheet(ss) {
  var sheet = ss.getSheetByName("Banners & Slider Manager");
  if (!sheet) {
    sheet = ss.insertSheet("Banners & Slider Manager");
    var headers = ["banner_id", "order", "title", "headline", "subtitle", "desktop_img", "mobile_img", "btn_text", "btn_link", "bg_color", "bg_style", "badge_text", "click_action", "status", "active", "updated_at"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#f59e0b");
    sheet.appendRow(["banner-1", 1, "Corrugated Cartons & Shipping Boxes", "Direct Sivakasi Mill Sourcing — 3, 5 & 7-Ply Cartons", "High-durability kraft corrugated shipping boxes, mailers & heavy-duty industrial master cartons with custom flexo branding.", "https://drive.google.com/file/d/1ZHJA3dHaNrW1UlOLi6ce9Ka6om-AsrxM/view?usp=sharing", "", "Explore Packaging Cartons", "/pages/all-categories.html?category=packaging", "#0f172a", "gradient-dark", "Direct Mill Sourcing", "banner", "published", "ACTIVE", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")]);
    sheet.appendRow(["banner-2", 2, "Festive Sweet Box & Rigid Gift Packaging", "Embossed Gold Foil Luxury Sweet Boxes & Clasp Hampers", "Food-grade certified Cyber XL duplex board, spot gloss UV & precision laser die-cut lock bottoms for bakeries & gift houses.", "https://drive.google.com/file/d/1pgTQS6qQtfCs3VhRguHOjlDBTu2OQm8Z/view?usp=sharing", "", "Get Instant Factory Quote", "/pages/quotation.html?coupon=FESTIVE15", "#1c1917", "accent-coral", "Festive Offer 15% Off", "button", "published", "ACTIVE", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")]);
    sheet.appendRow(["banner-3", 3, "Industrial BOPP Tapes & Protective Roll Solutions", "High-Tack Brown/Clear BOPP Tape & Bubble Wrap Rolls", "40 to 55 Micron industrial sealing tapes with custom company logo printing & heavy transit shock-absorbent cushioning.", "https://drive.google.com/file/d/1rjkqrFsk6iGS604e4WS5tzv6FAPHTP5r/view?usp=sharing", "", "View Industrial Tapes", "/pages/all-categories.html", "#064e3b", "teal", "48-Hour Dispatch", "banner", "published", "ACTIVE", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")]);
  }
  return sheet;
}

function initMediaSheet(ss) {
  var sheet = ss.getSheetByName("Google Drive Media Library");
  if (!sheet) {
    sheet = ss.insertSheet("Google Drive Media Library");
    var headers = ["media_id", "title", "drive_url", "direct_url", "category", "alt_text", "created_at"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#ef4444");
    sheet.appendRow(["media-1", "Premium Packaging Sample Box", "https://drive.google.com/file/d/1ZHJA3dHaNrW1UlOLi6ce9Ka6om-AsrxM/view?usp=sharing", "https://lh3.googleusercontent.com/d/1ZHJA3dHaNrW1UlOLi6ce9Ka6om-AsrxM", "Packaging", "Custom printed corrugated box sample", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
    sheet.appendRow(["media-2", "Die-cut Sweet Box Golden Foil", "https://drive.google.com/file/d/1pgTQS6qQtfCs3VhRguHOjlDBTu2OQm8Z/view?usp=sharing", "https://lh3.googleusercontent.com/d/1pgTQS6qQtfCs3VhRguHOjlDBTu2OQm8Z", "Sweet Boxes", "Die-cut packaging sweet box with golden foil", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
    sheet.appendRow(["media-3", "Multicolor Offset Brochures", "https://drive.google.com/file/d/1rjkqrFsk6iGS604e4WS5tzv6FAPHTP5r/view?usp=sharing", "https://lh3.googleusercontent.com/d/1rjkqrFsk6iGS604e4WS5tzv6FAPHTP5r", "Commercial Print", "Tri-fold product brochures offset printed", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")]);
  }
  return sheet;
}

function initPagesSheet(ss) {
  var sheet = ss.getSheetByName("Website Pages & Content");
  if (!sheet) {
    sheet = ss.insertSheet("Website Pages & Content");
    var headers = ["page_id", "slug", "title", "meta_title", "meta_description", "content", "status", "created_at", "updated_at"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#10b981");
    sheet.appendRow(["page-shipping", "shipping-policy", "Shipping & Transporter Policy", "Shipping & Delivery Policy | Sri Mahavishnu Colour Graphicz", "Information on Sivakasi lorry dispatch, parcel services, and doorstep freight delivery across India.", "All commercial print consignments are dispatched from our Sivakasi industrial facility via approved lorry transporters, parcel services, or express courier. Lorry Receipt (LR) tracking numbers are updated directly in your customer order invoice.", "published", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")]);
    sheet.appendRow(["page-faq", "faq", "Frequently Asked Questions", "Printing & Packaging FAQ | Sri Mahavishnu Colour Graphicz", "Frequently asked questions regarding minimum order quantities, GSM paper varieties, die-making, and plate charges.", "Q: What is the minimum quantity for custom carton boxes?\nA: For offset printed carton packaging, our standard production batch starts at 500 pieces.\n\nQ: Can you handle urgent deliveries?\nA: Yes, our 24/7 automated press floor supports expedited 48-hour turnarounds for approved digital and offset press sheets.", "published", Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd"), Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss")]);
  }
  return sheet;
}

function initHeaderSeoSheet(ss) {
  var sheet = ss.getSheetByName("Header, Announcement Bar & SEO");
  if (!sheet) {
    sheet = ss.insertSheet("Header, Announcement Bar & SEO");
    var headers = ["setting_key", "category", "setting_value", "description", "updated_at"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#8b5cf6");
    var defaultSettings = [
      ["ANNOUNCEMENT_ENABLED", "announcement_bar", "true", "Top announcement ribbon toggle", ""],
      ["ANNOUNCEMENT_TEXT", "announcement_bar", "🎉 Special Sivakasi Factory Direct Rates on Festive Cartons & Sweet Boxes! Free Delivery on orders over ₹35,000.", "Top announcement message", ""],
      ["ANNOUNCEMENT_LINK", "announcement_bar", "/pages/quotation.html", "Announcement destination link", ""],
      ["ANNOUNCEMENT_BG_COLOR", "announcement_bar", "#1b1c1f", "Ribbon background color", ""],
      ["ANNOUNCEMENT_TEXT_COLOR", "announcement_bar", "#A0ED32", "Ribbon font color", ""],
      ["CONTACT_PHONE", "contact", "+91 87784 83441", "Official calling number", ""],
      ["CONTACT_WHATSAPP", "contact", "8778483441", "WhatsApp order desk number", ""],
      ["CONTACT_EMAIL", "contact", "colourgraphiczdesigner@gmail.com", "Official correspondence email", ""],
      ["CONTACT_ADDRESS", "contact", "381/E Amman Match Back Side TTL, Sivakasi, Tamil Nadu - 626123", "Physical mill address", ""],
      ["BRAND_SITE_TITLE", "branding", "Sri Mahavishnu Colour Graphicz", "Brand name and browser title", ""],
      ["POPUP_ENABLED", "promo_popup", "true", "Promotional modal popup toggle", ""],
      ["POPUP_TITLE", "promo_popup", "🔥 Ongoing Sivakasi Factory Offer!", "Popup modal header", ""],
      ["POPUP_SUBTITLE", "promo_popup", "Flat 15% OFF on Custom Cartons, Rigid Sweet Boxes & Commercial Offset Printing.", "Popup promo subtitle", ""],
      ["POPUP_COUPON_CODE", "promo_popup", "FESTIVE15", "Active promotional discount coupon", ""],
      ["POPUP_DISCOUNT_BADGE", "promo_popup", "15% OFF", "Discount percentage badge", ""],
      ["POPUP_IMAGE_URL", "promo_popup", "/assets/images/hero-card1.webp", "Popup modal illustration image", ""],
      ["POPUP_CTA_TEXT", "promo_popup", "Claim Offer & Get Quote", "Call to action button text", ""],
      ["POPUP_CTA_LINK", "promo_popup", "/pages/quotation.html?coupon=FESTIVE15", "Call to action link", ""],
      ["POPUP_WA_LINK", "promo_popup", "https://wa.me/918778483441?text=Hello%20Sri%20Mahavishnu%2C%20I%20want%20to%20claim%20the%20FESTIVE15%20offer%20for%20packaging.", "Instant WhatsApp button link", ""]
    ];
    defaultSettings.forEach(function(row) {
      row[4] = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
      sheet.appendRow(row);
    });
  }
  return sheet;
}

function initWebsiteContentSheet(ss) {
  var sheet = ss.getSheetByName("Website Content") || ss.getSheetByName("Website_Content") || ss.getSheetByName("site_content");
  if (!sheet) {
    sheet = ss.insertSheet("Website Content");
    var headers = ["section_key", "section_title", "summary", "content_json", "status", "updated_at"];
    sheet.appendRow(headers);
    formatHeaderRow(sheet, "#6366f1");
    var nowStr = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");

    var sampleStory = {
      title: "Our Story & Legacy",
      subtitle: "Pioneering Commercial Offset & Luxury Packaging Since 2008",
      content: "Founded in the print capital of India, Sivakasi, Sri Mahavishnu Colour Graphicz has grown from a specialized offset prepress studio into an end-to-end multi-color packaging and commercial print powerhouse. We combine high-speed German Heidelberg presses, automated carton die-cutters, thermal foil stamping, and rigorous color management to deliver flawless folding cartons, rigid luxury gift boxes, waterproof roll labels, and corporate publishing.",
      mission: "To empower Indian enterprises and global brands with packaging and commercial print that elevates shelf presence, protects products, and drives conversions.",
      founded_year: "2008",
      location: "Sivakasi, Tamil Nadu, India"
    };

    var sampleMetrics = {
      years_experience: { value: "18+", label: "Years Experience", description: "Continuous excellence in Sivakasi offset printing" },
      projects_done: { value: "25,000+", label: "Projects Done", description: "Completed commercial packaging & print runs" },
      happy_clients: { value: "4,200+", label: "Happy Clients", description: "Active business accounts and brands nationwide" },
      satisfied_clients: { value: "99.4%", label: "Satisfied Clients", description: "On-time delivery and print precision rating" }
    };

    var sampleBrands = [
      { id: "brand-1", name: "Standard Fireworks & Celebrations", logo_url: "/assets/images/logo/colour-graphicz.webp", industry: "Consumer Goods & Fireworks Packaging", description: "Premium multi-layer embossed rigid packaging and sparkler sleeve cartons.", order: 1, active: true },
      { id: "brand-2", name: "Anil Foods & Sweets", logo_url: "/assets/images/products/custom-boxes.webp", industry: "Food & Confectionery", description: "Food-grade greaseproof sweet boxes with hot gold foil stamping and auto-bottom lock.", order: 2, active: true },
      { id: "brand-3", name: "Ayush Pharma & Botanicals", logo_url: "/assets/images/products/custom-stickers.webp", industry: "Healthcare & Cosmetics", description: "Waterproof metallic roll labels and clinical tamper-evident mono cartons.", order: 3, active: true },
      { id: "brand-4", name: "Heritage Textile Mill Stores", logo_url: "/assets/images/products/expo-banner.webp", industry: "Textiles & Retail Garments", description: "High-GSM garment tags, embossed retail paper bags, and display lookbooks.", order: 4, active: true },
      { id: "brand-5", name: "Kalyan Jewellers Regional Exhibitions", logo_url: "/assets/images/products/foil-business-cards.webp", industry: "Luxury & Jewellery", description: "Velvet touch gilded business suites and showroom roll-up display signage.", order: 5, active: true }
    ];

    var sampleWork = [
      { id: "work-1", title: "Heritage Gold Embossed Rigid Sweet Box", category: "Luxury Rigid Packaging", image_url: "/assets/images/products/custom-boxes.webp", client: "Sri Krishna Sweets Network", year: "2026", description: "Custom 2.0mm Kappa board rigid presentation box with gold foil stamping and magnetic closure.", featured: true, link: "/pages/portfolio.html" },
      { id: "work-2", title: "Waterproof Polypropylene Cosmetic Roll Labels", category: "Roll Labels & Decals", image_url: "/assets/images/products/custom-stickers.webp", client: "Vedic Glow Essentials", year: "2026", description: "High-clarity waterproof BOPP roll labels printed on multi-color rotary flexo with cold foil.", featured: true, link: "/pages/portfolio.html" },
      { id: "work-3", title: "Architectural Retractable Showcase Standees", category: "Signage & Expo Displays", image_url: "/assets/images/products/expo-banner.webp", client: "Southern Real Estate Expo", year: "2026", description: "Heavy-duty aluminum tear-drop base roll-up displays printed at 2400 DPI.", featured: true, link: "/pages/portfolio.html" },
      { id: "work-4", title: "400 GSM Velvet Edge-Painted Corporate Suite", category: "Executive Stationery", image_url: "/assets/images/products/foil-business-cards.webp", client: "Venture Apex Capital", year: "2026", description: "Double-thick cotton velvet board with deep letterpress debossing, matte gold foil.", featured: true, link: "/pages/portfolio.html" }
    ];

    var sampleDivisions = [
      { id: "div-offset", name: "High-Speed Commercial Offset", tagline: "Heidelberg 6-Color Precision Press", description: "High-volume catalogues, brochures, magazines, leaflets, and annual reports.", link: "/pages/services.html", icon: "bi-printer-fill", active: true },
      { id: "div-packaging", name: "Custom Packaging & Folding Cartons", tagline: "Mono Cartons, Corrugated & Rigid Boxes", description: "Structural carton engineering, auto-bottom locking, Spot UV, embossing.", link: "/pages/all-categories.html?category=packaging", icon: "bi-box-seam-fill", active: true },
      { id: "div-stickers", name: "Labels, Stickers & Decals", tagline: "Waterproof Roll & Sheet Decals", description: "Rotary die-cut labels, barcode stickers, chrome decals, and holographic stickers.", link: "/pages/all-categories.html?category=stickers", icon: "bi-tags-fill", active: true },
      { id: "div-signage", name: "Signage & Exhibition Displays", tagline: "Retractable Standees, Acrylic & LED Frames", description: "Heavy-duty expo roll-up banners, acrylic front-lit displays, vinyl wall graphics.", link: "/pages/all-categories.html?category=signage", icon: "bi-easel-fill", active: true }
    ];

    var samplePages = {
      about: { page_id: "about", name: "About Us", url: "/pages/about.html", meta_title: "About Us | Sri Mahavishnu Colour Graphicz - Sivakasi Printing Press", meta_description: "Learn about Sri Mahavishnu Colour Graphicz: 18+ years of premier Heidelberg offset printing and packaging.", meta_keywords: "Sivakasi printing press, offset printers Sivakasi", hero_title: "18+ Years of Sivakasi Printing & Packaging Mastery", hero_subtitle: "State-of-the-art German offset presses and factory-direct wholesale pricing.", cta_text: "Explore Our Press", cta_link: "/pages/services.html" },
      services: { page_id: "services", name: "Services", url: "/pages/services.html", meta_title: "Printing & Packaging Services | Sri Mahavishnu Colour Graphicz", meta_description: "Explore commercial offset printing, mono cartons, roll labels, book publishing, Spot UV.", meta_keywords: "printing services Sivakasi, carton box printing", hero_title: "Engineered Print Solutions for Growing Brands", hero_subtitle: "From prototype sample boxes to million-run packaging batches.", cta_text: "View Our Services Catalogue", cta_link: "/pages/services.html" },
      portfolio: { page_id: "portfolio", name: "Portfolio", url: "/pages/portfolio.html", meta_title: "Showcase of Work & Portfolio | Sri Mahavishnu Colour Graphicz", meta_description: "Browse our portfolio of award-winning mono cartons, sweet boxes, and labels.", meta_keywords: "printing portfolio Sivakasi, carton samples", hero_title: "Showcasing Our Most Impactful Work", hero_subtitle: "A visual showcase of precision craftsmanship and luxury embellishments.", cta_text: "Request a Sample Kit", cta_link: "/pages/quotation.html" },
      gallery: { page_id: "gallery", name: "Gallery", url: "/pages/gallery.html", meta_title: "Print & Facility Gallery | Sri Mahavishnu Colour Graphicz", meta_description: "Photo tour inside our Sivakasi manufacturing facility: Heidelberg offset presses and folder gluers.", meta_keywords: "press gallery, printing machine photos Sivakasi", hero_title: "Inside the Press Floor & Production Gallery", hero_subtitle: "Witness the technology and artisan precision behind every run.", cta_text: "Visit Our Facility", cta_link: "/pages/contact.html" },
      contact: { page_id: "contact", name: "Contact Us", url: "/pages/contact.html", meta_title: "Contact Us & Factory Inquiries | Sri Mahavishnu Colour Graphicz", meta_description: "Get in touch with Sri Mahavishnu Colour Graphicz in Sivakasi. Instant WhatsApp quotes.", meta_keywords: "contact Sivakasi printer, Colour Graphicz phone number", hero_title: "Let's Print Something Extraordinary Together", hero_subtitle: "Instant quotes, material guidance, and freight dispatch support.", cta_text: "Chat on WhatsApp", cta_link: "https://wa.me/918778483441" },
      categories: { page_id: "categories", name: "All Categories", url: "/pages/all-categories.html", meta_title: "All Categories & Products | Sri Mahavishnu Colour Graphicz", meta_description: "Explore packaging cartons, roll labels, luxury cards, signage banners, and books.", meta_keywords: "product catalogue Sivakasi, all printing categories", hero_title: "Complete Print & Packaging Catalogue", hero_subtitle: "Browse by substrate, GSM, and finishing with real-time pricing.", cta_text: "Browse All Products", cta_link: "/pages/all-categories.html" }
    };

    var rows = [
      ["story", "Our Story & Legacy", "Pioneering Commercial Offset & Luxury Packaging Since 2008", JSON.stringify(sampleStory), "ACTIVE", nowStr],
      ["metrics", "Key Stats & Experience", "18+ Years, 25000+ Projects, 4200+ Clients, 99.4% Rating", JSON.stringify(sampleMetrics), "ACTIVE", nowStr],
      ["esteemed_clients", "Our Esteemed Clients & Brands", "5 Featured Client Brands", JSON.stringify(sampleBrands), "ACTIVE", nowStr],
      ["impactful_work", "Showcasing Our Most Impactful Work", "4 Featured Showcase Projects", JSON.stringify(sampleWork), "ACTIVE", nowStr],
      ["specialized_divisions", "Explore Specialized Divisions", "4 Core Specialized Divisions", JSON.stringify(sampleDivisions), "ACTIVE", nowStr]
    ];

    Object.keys(samplePages).forEach(function(pk) {
      var p = samplePages[pk];
      rows.push(["seo_" + pk, p.name + " Page SEO", p.meta_title, JSON.stringify(p), "ACTIVE", nowStr]);
    });

    rows.forEach(function(r) { sheet.appendRow(r); });
  }
  return sheet;
}

// ── RECORD KEEPING HELPERS ──

function safeAppendOrUpdateOrder(sheet, rowData, orderId) {
  var data = sheet.getDataRange().getValues();
  var existingRowNumber = -1;
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][0]).trim().toUpperCase() === String(orderId).trim().toUpperCase()) {
      existingRowNumber = r + 1;
      break;
    }
  }

  if (existingRowNumber !== -1) {
    for (var c = 0; c < rowData.length; c++) {
      if (rowData[c] !== "" && rowData[c] !== null && rowData[c] !== undefined) {
        sheet.getRange(existingRowNumber, c + 1).setValue(rowData[c]);
      }
    }
  } else {
    sheet.appendRow(rowData);
  }
}

function updateCustomerRecordOnOrder(ss, name, phone, address, city, amount, date) {
  var sheet = ss.getSheetByName("Customers") || initCustomersSheet(ss);
  var data = sheet.getDataRange().getValues();
  var cleanPhone = String(phone).replace(/\D/g, "");
  var foundRow = -1;

  for (var r = 1; r < data.length; r++) {
    var curPhone = String(data[r][2]).replace(/\D/g, "");
    var curName = String(data[r][1]).trim().toLowerCase();
    if ((cleanPhone && curPhone === cleanPhone) || (curName === name.trim().toLowerCase())) {
      foundRow = r + 1;
      break;
    }
  }

  if (foundRow !== -1) {
    var curCount = Number(sheet.getRange(foundRow, 8).getValue() || 0);
    var curSpent = Number(sheet.getRange(foundRow, 9).getValue() || 0);
    sheet.getRange(foundRow, 8).setValue(curCount + 1);
    sheet.getRange(foundRow, 9).setValue(curSpent + amount);
    sheet.getRange(foundRow, 10).setValue(date.slice(0, 10));
  } else {
    var custId = "C" + String(data.length).padStart(5, "0");
    sheet.appendRow([
      custId,
      name,
      phone,
      "",
      city || "Sivakasi",
      "Tamil Nadu",
      address,
      1,
      amount,
      date.slice(0, 10)
    ]);
  }
}

function recordSaleInGstRegister(ss, orderId, date, customer, phone, city, subtotal, discount, grandTotal, status, paymentMode) {
  var sheet = ss.getSheetByName("Sales") || initSalesSheet(ss);
  var taxable = subtotal - discount;
  var cgst = Math.round(taxable * 0.09 * 100) / 100;
  var sgst = Math.round(taxable * 0.09 * 100) / 100;
  var igst = 0;

  sheet.appendRow([
    orderId,
    date,
    customer,
    phone,
    "Tamil Nadu (33)",
    taxable,
    cgst,
    sgst,
    igst,
    grandTotal,
    paymentMode || "UPI / Online",
    status || "COMPLETED"
  ]);
}

function deductInventoryStock(ss, items) {
  var invSheet = ss.getSheetByName("Inventory");
  var prodSheet = ss.getSheetByName("Products");
  var iData = invSheet ? invSheet.getDataRange().getValues() : [];
  var pData = prodSheet ? prodSheet.getDataRange().getValues() : [];

  items.forEach(function(item) {
    var pId = String(item.product_id || item.id || "").trim().toUpperCase();
    var pName = String(item.name || item.title || "").trim().toLowerCase();
    var qty = Number(item.quantity || 1);

    // Update Inventory Tab
    if (invSheet && iData.length > 1) {
      for (var r = 1; r < iData.length; r++) {
        var rowId = String(iData[r][0]).trim().toUpperCase();
        var rowName = String(iData[r][2]).trim().toLowerCase();
        if ((pId && rowId === pId) || (rowName && pName && (rowName.indexOf(pName) !== -1 || pName.indexOf(rowName) !== -1))) {
          var curStock = Number(iData[r][5] || 0);
          var newStock = Math.max(0, curStock - qty);
          invSheet.getRange(r + 1, 6).setValue(newStock);
          break;
        }
      }
    }

    // Update Products Tab
    if (prodSheet && pData.length > 1) {
      var stockCol = 11; // 0-indexed column 11 is stock
      for (var pr = 1; pr < pData.length; pr++) {
        var prodRowId = String(pData[pr][0]).trim().toUpperCase();
        if (pId && prodRowId === pId) {
          var curPStock = Number(pData[pr][stockCol] || 0);
          prodSheet.getRange(pr + 1, stockCol + 1).setValue(Math.max(0, curPStock - qty));
          break;
        }
      }
    }
  });
}

function recordAgentReferralSale(ss, couponCode, saleAmount) {
  var sheet = ss.getSheetByName("Agents");
  if (!sheet) return;
  var data = sheet.getDataRange().getValues();

  for (var r = 1; r < data.length; r++) {
    var c = String(data[r][3]).toUpperCase().trim();
    if (c === couponCode) {
      var orders = Number(data[r][5] || 0) + 1;
      var sales = Number(data[r][6] || 0) + saleAmount;
      var pct = Number(data[r][4] || 5);
      var earned = Math.round(sales * (pct / 100));
      var paid = Number(data[r][8] || 0);
      var bal = Math.max(0, earned - paid);

      sheet.getRange(r + 1, 6).setValue(orders);
      sheet.getRange(r + 1, 7).setValue(sales);
      sheet.getRange(r + 1, 8).setValue(earned);
      sheet.getRange(r + 1, 10).setValue(bal);
      break;
    }
  }
}

// ── HELPER: GET OR CREATE DRIVE FOLDER ──
function getOrCreateDriveFolder() {
  try {
    return DriveApp.getFolderById(DRIVE_FOLDER_ID);
  } catch (e) {
    var folders = DriveApp.getFoldersByName("SMCG_Store_Bills");
    return folders.hasNext() ? folders.next() : DriveApp.createFolder("SMCG_Store_Bills");
  }
}

// ── HELPER: SAVE BILL TO GOOGLE DRIVE FOLDER ──
function saveBillToGoogleDrive(orderId, date, customer, phone, address, itemsSummary, subtotal, discount, grandTotal, notes, city) {
  var folder = getOrCreateDriveFolder();
  var pdfName = "Invoice_" + orderId + ".pdf";
  var htmlName = "Invoice_" + orderId + ".html";

  // Safeguards for optional parameters
  city = city || "Sivakasi";
  address = address || "Sivakasi";
  phone = phone || "";
  customer = customer || "Customer";
  notes = notes || "";
  subtotal = Number(subtotal || 0);
  discount = Number(discount || 0);
  grandTotal = Number(grandTotal || (subtotal - discount));

  // Check if already in drive
  var existingPdf = folder.getFilesByName(pdfName);
  if (existingPdf.hasNext()) {
    return existingPdf.next().getUrl();
  }

  // Build Invoice HTML
  var htmlContent = "<!DOCTYPE html><html><head><meta charset='utf-8'>"
    + "<title>Tax Invoice " + orderId + "</title>"
    + "<style>"
    + "body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 30px; color: #1f2937; background: #fff; line-height: 1.5; }"
    + ".card { max-width: 800px; margin: auto; border: 1px solid #e5e7eb; border-radius: 12px; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }"
    + ".header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 18px; margin-bottom: 24px; }"
    + ".brand h1 { margin: 0 0 6px; font-size: 22px; color: #0f172a; font-weight: 800; letter-spacing: -0.5px; }"
    + ".brand p { margin: 0; font-size: 13px; color: #64748b; }"
    + ".inv-meta { text-align: right; }"
    + ".inv-meta h2 { margin: 0; color: #16a34a; font-size: 22px; font-weight: 800; }"
    + ".grid { display: flex; justify-content: space-between; background: #f8fafc; padding: 18px; border-radius: 10px; margin-bottom: 24px; font-size: 13px; border: 1px solid #e2e8f0; }"
    + "table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }"
    + "th { background: #0f172a; color: #fff; text-align: left; padding: 12px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; }"
    + "td { border-bottom: 1px solid #e2e8f0; padding: 12px; font-size: 13px; }"
    + ".total-row td { font-weight: bold; font-size: 16px; color: #15803d; border-top: 2px solid #16a34a; background: #f0fdf4; }"
    + ".footer { font-size: 12px; text-align: center; color: #94a3b8; margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 16px; }"
    + "</style></head><body>"
    + "<div class='card'>"
    + "<div class='header'>"
    + "<div class='brand'><h1>Sri Mahavishnu Colour Graphicz</h1>"
    + "<p>1073/3 P.K.N. Road, near Nandhini Bakery, Sivakasi - 626189</p>"
    + "<p>Phone: +91 84382 83441 / +91 94431 22890 | srimahavishnutraders56@gmail.com</p></div>"
    + "<div class='inv-meta'><h2>TAX INVOICE</h2>"
    + "<p style='margin:4px 0 0;font-size:13px;'><strong>Invoice No:</strong> " + orderId + "</p>"
    + "<p style='margin:4px 0 0;font-size:13px;'><strong>Date:</strong> " + date + "</p></div>"
    + "</div>"
    + "<div class='grid'>"
    + "<div><strong>Customer / Billed To:</strong><br>" + customer + "<br>Phone: " + phone + "</div>"
    + "<div style='text-align:right;'><strong>Delivery Destination:</strong><br>" + address + "<br>City: " + city + "</div>"
    + "</div>"
    + "<table>"
    + "<thead><tr><th>Description of Goods & Printing Service</th><th style='text-align:right;'>Amount</th></tr></thead>"
    + "<tbody>"
    + "<tr><td>" + itemsSummary + (notes ? "<br><small style='color:#64748b;'>" + notes + "</small>" : "") + "</td><td style='text-align:right;'>₹" + subtotal.toLocaleString("en-IN") + "</td></tr>";

  if (discount > 0) {
    htmlContent += "<tr><td style='color:#dc2626;'>Discount / Applied Coupon</td><td style='text-align:right;color:#dc2626;'>-₹" + discount.toLocaleString("en-IN") + "</td></tr>";
  }

  htmlContent += "<tr class='total-row'><td>Grand Total (Incl. GST)</td><td style='text-align:right;'>₹" + grandTotal.toLocaleString("en-IN") + "</td></tr>"
    + "</tbody></table>"
    + "<div class='footer'>"
    + "<p>Computer generated tax invoice from Sri Mahavishnu Colour Graphicz, Sivakasi. Subject to Sivakasi Jurisdiction.</p>"
    + "</div></div></body></html>";

  // Check if PDF bill file already exists in folder to avoid duplicate creation
  var existingPdfs = folder.getFilesByName(pdfName);
  if (existingPdfs.hasNext()) {
    var existingPdf = existingPdfs.next();
    return existingPdf.getUrl();
  }

  try {
    var blob = Utilities.newBlob(htmlContent, "text/html", "invoice.html");
    var pdfBlob = blob.getAs("application/pdf").setName(pdfName);
    var pdfFile = folder.createFile(pdfBlob);
    pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return pdfFile.getUrl();
  } catch (pdfErr) {
    var htmlFile = folder.createFile(htmlName, htmlContent, MimeType.HTML);
    htmlFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return htmlFile.getUrl();
  }
}

// ── HELPER: CLEAN GHOST ROWS ACROSS A SINGLE SHEET ──
function cleanGhostRows(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return 0;
  var rowsToDelete = [];

  for (var i = data.length - 1; i >= 1; i--) {
    var row = data[i];
    var col0 = String(row[0] || "").trim();
    var col2 = String(row[2] || "").trim();
    var isEmpty = (!col0 && !col2);
    if (isEmpty) {
      rowsToDelete.push(i + 1);
    }
  }

  for (var d = 0; d < rowsToDelete.length; d++) {
    sheet.deleteRow(rowsToDelete[d]);
  }

  return rowsToDelete.length;
}

// ── HELPER: CLEAN GHOST ROWS ACROSS ALL SHEETS ──
function cleanAllGhostRows() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ss.getSheets();
  var totalCleaned = 0;
  for (var s = 0; s < sheets.length; s++) {
    totalCleaned += cleanGhostRows(sheets[s]);
  }
  return totalCleaned;
}

// ── HELPER: CONVERT SHEET RANGE TO JSON OBJECTS ──
function getSheetDataAsJson(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  var rawHeaders = data[0];
  var records = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var hasContent = row.some(function(cell) {
      return cell !== "" && cell !== null && cell !== undefined && String(cell).trim() !== "";
    });
    if (!hasContent) continue;

    var obj = {};
    for (var j = 0; j < rawHeaders.length; j++) {
      var rawH = String(rawHeaders[j]).trim();
      var val = row[j];
      obj[rawH] = val;

      var low = rawH.toLowerCase();
      obj[low] = val;
      var under = low.replace(/[\s\-]+/g, "_");
      obj[under] = val;
    }

    // Cross-domain ID and attribute normalizations for CMS and business stores
    if (!obj.id) {
      obj.id = obj.section_id || obj.banner_id || obj.media_id || obj.page_id || obj.product_id || obj.item_code || obj.order_id || obj.customer_id || obj.supplier_id || obj.agent_id || obj.purchase_id || obj.setting_key || obj.key || "";
    }
    if (obj.key === undefined && obj.setting_key !== undefined) obj.key = obj.setting_key;
    if (obj.value === undefined && obj.setting_value !== undefined) obj.value = obj.setting_value;
    if (obj.active === undefined) {
      if (obj.status !== undefined) {
        var st = String(obj.status).toLowerCase();
        obj.active = (st === "active" || st === "published" || st === "true");
      }
    }
    if (obj.order !== undefined) obj.order = Number(obj.order) || 1;

    records.push(obj);
  }

  return records;
}

// ── HELPER: BUILD JSON RESPONSE ──
function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── TEST RUNNER ──
function testDriveAndSheetSync() {
  Logger.log("Testing Spreadsheet and Drive Connection...");
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  setupEcommerceDatabase();
  var folder = getOrCreateDriveFolder();
  var testOrderId = "SMCG-TEST-" + Math.floor(Math.random() * 8999 + 1000);
  var testDate = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
  var billUrl = saveBillToGoogleDrive(
    testOrderId,
    testDate,
    "Test Customer Sivakasi",
    "8438283441",
    "P.K.N. Road, Sivakasi",
    "Test Custom Box x 100",
    5000,
    0,
    5000,
    "System verification test bill",
    "Sivakasi"
  );
  Logger.log("Generated Bill in Drive: " + billUrl);
  return "SUCCESS: All 10 sheets ready and Drive folder connected! Bill URL: " + billUrl;
}
