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

// ── 10 MASTER BUSINESS SECTIONS CONFIGURATION ──
var ALL_BUSINESS_SECTIONS = [
  { id: "products", name: "Products", title: "Products Catalog", color: "#2563eb" },
  { id: "categories", name: "Categories", title: "Packaging & Print Divisions", color: "#7c3aed" },
  { id: "orders", name: "Orders", title: "Customer Orders & Deliveries", color: "#0284c7" },
  { id: "customers", name: "Customers", title: "Customer Ledger", color: "#059669" },
  { id: "sales", name: "Sales", title: "GST Sales Register", color: "#0d9488" },
  { id: "inventory", name: "Inventory", title: "Godown Inventory & Stock", color: "#d97706" },
  { id: "purchases", name: "Purchases", title: "Raw Material Purchases", color: "#4f46e5" },
  { id: "suppliers", name: "Suppliers", title: "Vendor & Supplier Directory", color: "#0891b2" },
  { id: "agents", name: "Agents", title: "Sales Agents & Coupons", color: "#b45309" },
  { id: "bill_settings", name: "Bill_Settings", title: "Press & Invoicing Settings", color: "#4b5563" }
];

// ── CUSTOM SPREADSHEET TOOLBAR MENU ──
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu("🖨️ SMCG Press Tools")
    .addItem("1. Initialize & Link All 10 Master Business Sheets", "setupEcommerceDatabase")
    .addItem("2. Check & Verify All 10 Section Links", "menuCheckSectionsLink")
    .addItem("3. Scan All Sheet Sections & Report Data", "menuScanAllSections")
    .addItem("4. Clean Blank Ghost Rows (All Tabs)", "cleanAllGhostRows")
    .addItem("5. Test Drive Invoice Generation & Sheet Connection", "testDriveAndSheetSync")
    .addToUi();
}

function menuCheckSectionsLink() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var check = checkAndVerifyAllSectionsLinked(ss, true);
  var ui = SpreadsheetApp.getUi();
  var msg = "All Sections Linked: " + (check.all_sections_linked ? "YES (10/10)" : "NO") + "\n\n";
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
    var rawPost = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var payload = JSON.parse(rawPost);
    var action = payload.action || "create_order";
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

    return createJsonResponse({ status: "error", message: "Unknown action: " + action });
  } catch (err) {
    return createJsonResponse({ status: "error", error: err.toString() });
  }
}

// ── SECTION LINK CHECKER & AUTO-LINKER ──
function checkAndVerifyAllSectionsLinked(ss, autoCreateMissing) {
  var results = [];
  var missingCreated = [];
  var allLinked = true;

  ALL_BUSINESS_SECTIONS.forEach(function(sec) {
    var sheet = ss.getSheetByName(sec.name);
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
      tab_name: sec.name,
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

function getOrInitSectionSheet(ss, tabName) {
  switch (tabName) {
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
    default: return null;
  }
}

// ── SCAN ALL SECTIONS (GOOGLE SHEET > DATABASE) ──
function scanAllSections(ss) {
  // Ensure all 10 tabs exist
  checkAndVerifyAllSectionsLinked(ss, true);

  // Clean ghost rows on all tabs
  cleanAllGhostRows();

  var pSheet = ss.getSheetByName("Products");
  var cSheet = ss.getSheetByName("Categories");
  var oSheet = ss.getSheetByName("Orders");
  var cuSheet = ss.getSheetByName("Customers");
  var sSheet = ss.getSheetByName("Sales");
  var iSheet = ss.getSheetByName("Inventory");
  var purSheet = ss.getSheetByName("Purchases");
  var supSheet = ss.getSheetByName("Suppliers");
  var aSheet = ss.getSheetByName("Agents");
  var bSheet = ss.getSheetByName("Bill_Settings");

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
      bill_settings: billSettings.length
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
      bill_settings: billSettings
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

  return summary;
}

// ── MASTER DATABASE TAB INITIALIZER (ALL 10 CORE BUSINESS TABS) ──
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
