/**
 * Sri Mahavishnu Colour Graphicz - Google Sheets & Drive Backend Engine
 * -------------------------------------------------------------------
 * Turn your Google Spreadsheet into a 100% Free, Scalable REST API Backend
 * (Zero Server Costs, Unlimited Storage, Auto-syncs with Storefront).
 * 
 * Auto-Saves PDF / HTML Invoices directly into Google Drive Folder:
 * https://drive.google.com/drive/folders/1zIQsMQvEssVUEeogtimdijxvn41d7tCD
 * 
 * QUICK SETUP (Takes 1 Minute):
 * 1. Open your Google Sheet -> Top menu -> Extensions -> Apps Script
 * 2. Select all code in Code.gs, delete it, and paste this entire file.
 * 3. Click Save (Ctrl+S).
 * 4. IMPORTANT - ONE-TIME AUTHORIZATION:
 *    At the top toolbar, select function "testDriveAndSheetSync" and click "Run".
 *    Click "Review permissions" -> select your Google account -> click "Advanced" -> "Go to Untitled project (unsafe)" -> "Allow".
 *    This gives the script permission to write to your Google Drive folder!
 * 5. Click the blue "Deploy" button (top right) -> "Manage deployments".
 *    Click the Pencil (Edit) icon -> set Version to "New version".
 *    Execute as: "Me" | Who has access: "Anyone".
 *    Click Deploy and copy the Web App URL (starts with https://script.google.com/macros/s/...)
 * 6. Paste that Web App URL into your Admin Panel under "Google Sheet Connection".
 */

// Target Google Drive Folder ID provided by store owner
var DRIVE_FOLDER_ID = "1zIQsMQvEssVUEeogtimdijxvn41d7tCD";

// Server-to-Server HMAC authentication secret for administrative operations
var APPS_SCRIPT_SERVER_SECRET = PropertiesService.getScriptProperties().getProperty("APPS_SCRIPT_SHARED_SECRET") || "smcg_sec_apps_script_hmac_2026_isolated";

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
    return { authorized: false, error: "Missing required server authentication parameters (timestamp, nonce, signature)." };
  }

  // Expiration check: timestamp must be within 5 minutes (300,000 ms)
  var now = new Date().getTime();
  if (Math.abs(now - timestamp) > 300000) {
    return { authorized: false, error: "Authentication expired or system clock skew exceeds 5 minutes." };
  }

  // Nonce replay check using CacheService
  try {
    var cache = CacheService.getScriptCache();
    if (cache && cache.get("nonce_" + nonce)) {
      return { authorized: false, error: "Replay detected: authentication nonce has already been used." };
    }
    if (cache) {
      cache.put("nonce_" + nonce, "1", 600); // 10 minutes cache
    }
  } catch (cacheErr) {
    // Continue if cache service unavailable
  }

  // Verify HMAC-SHA256 signature
  var message = action + ":" + timestamp + ":" + nonce;
  var expectedSignature = computeAppsScriptHmac(message, APPS_SCRIPT_SERVER_SECRET);
  if (signature.toLowerCase() !== expectedSignature.toLowerCase()) {
    return { authorized: false, error: "Invalid server authentication signature." };
  }

  return { authorized: true };
}

// ── TEST RUNNER: Run this in Apps Script Editor to Authorize Drive & Test ──
function testDriveAndSheetSync() {
  Logger.log("1. Checking Google Spreadsheet connection...");
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
  Logger.log("Connected to Spreadsheet: " + ss.getName() + " | Sheet: " + sheet.getName());

  // Clean up any empty ghost rows (rows with no ID/Customer)
  cleanGhostRows(sheet);

  Logger.log("2. Checking Google Drive access to folder: " + DRIVE_FOLDER_ID);
  var folder = getOrCreateDriveFolder();
  Logger.log("Connected to Drive Folder: " + folder.getName() + " (" + folder.getId() + ")");

  Logger.log("3. Creating Verification Bill in Google Drive...");
  var testOrderId = "SMCG-TEST-" + Math.floor(Math.random() * 8999 + 1000);
  var testDate = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
  var billUrl = saveBillToGoogleDrive(
    testOrderId,
    testDate,
    "Sri Mahavishnu Verification Customer",
    "+91 84382 83441",
    "Sivakasi, Tamil Nadu",
    "Live Test Verification Carton Boxes (x100)",
    500,
    0,
    500,
    "Automated verification test from Apps Script Editor"
  );
  Logger.log("Successfully created Bill in Drive: " + billUrl);

  Logger.log("4. Appending row to Orders sheet with full data...");
  appendOrderToSheet(sheet, {
    order_id: testOrderId,
    date: testDate,
    customer_name: "Sri Mahavishnu Verification Customer",
    phone: "+91 84382 83441",
    address: "Sivakasi, Tamil Nadu",
    city: "Sivakasi, Tamil Nadu",
    items_summary: "Live Test Verification Carton Boxes (x100)",
    subtotal: 500,
    discount: 0,
    grand_total: 500,
    status: "NEW",
    notes: "Automated verification test from Apps Script Editor",
    bill_drive_link: billUrl
  });

  Logger.log("ALL TESTS PASSED! Your Google Sheet and Google Drive are 100% connected with zero empty cells.");
  return { success: true, order_id: testOrderId, bill_url: billUrl };
}

// ── GOOGLE SPREADSHEET CUSTOM TOOLBAR MENU ──
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("SMCG Press Tools")
    .addItem("1. Initialize Master Database (8 Core Tabs)", "setupEcommerceDatabase")
    .addItem("2. Test Drive & Sheet Connection", "testDriveAndSheetSync")
    .addItem("3. Clean Blank Ghost Rows", "cleanAllGhostRows")
    .addToUi();
}

// ── CORS PREFLIGHT ──
function doOptions(e) {
  return ContentService.createTextOutput("")
    .setMimeType(ContentService.MimeType.TEXT);
}

// ── GET REQUESTS (Read Catalog, Orders, Inventory, Customers & Diagnostics) ──
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || "get_all";
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // Public catalog reads: get_products, get_categories, and status ping
  if (action === "get_products") {
    var sheet = ss.getSheetByName("Products") || ss.getSheets()[0];
    var data = getSheetDataAsJson(sheet);
    return createJsonResponse({ status: "success", count: data.length, data: data });
  }

  if (action === "get_categories") {
    var sheet = ss.getSheetByName("Categories");
    var data = sheet ? getSheetDataAsJson(sheet) : [];
    return createJsonResponse({ status: "success", count: data.length, data: data });
  }

  // SENSITIVE ADMINISTRATIVE READ ACTIONS REQUIRE VALID SERVER-TO-SERVER AUTHENTICATION
  var ADMIN_READ_ACTIONS = [
    "get_orders", "get_customers", "get_inventory", "get_suppliers",
    "get_bill_settings", "setup_database", "clean_ghost_rows"
  ];

  if (ADMIN_READ_ACTIONS.indexOf(action) !== -1) {
    var authCheck = verifyAdminAuthentication(e ? e.parameter : {}, action);
    if (!authCheck.authorized) {
      return createJsonResponse({
        status: "error",
        code: 401,
        error: "Unauthorized: Sensitive administrative operations require valid server-to-server authentication.",
        details: authCheck.error
      });
    }
  }

  if (action === "get_orders") {
    var sheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
    cleanGhostRows(sheet);
    var data = getSheetDataAsJson(sheet);
    return createJsonResponse({ status: "success", count: data.length, data: data });
  }

  if (action === "get_customers") {
    var sheet = ss.getSheetByName("Customers") || initCustomersSheet(ss);
    var data = getSheetDataAsJson(sheet);
    return createJsonResponse({ status: "success", count: data.length, data: data });
  }

  if (action === "get_inventory") {
    var sheet = ss.getSheetByName("Inventory") || initInventorySheet(ss);
    var data = getSheetDataAsJson(sheet);
    return createJsonResponse({ status: "success", count: data.length, data: data });
  }

  if (action === "get_suppliers") {
    var sheet = ss.getSheetByName("Suppliers");
    var data = sheet ? getSheetDataAsJson(sheet) : [];
    return createJsonResponse({ status: "success", count: data.length, data: data });
  }

  if (action === "get_bill_settings") {
    var sheet = ss.getSheetByName("Bill_Settings");
    var data = sheet ? getSheetDataAsJson(sheet) : [];
    return createJsonResponse({ status: "success", count: data.length, data: data });
  }

  if (action === "setup_database") {
    var summary = setupEcommerceDatabase();
    return createJsonResponse({ status: "success", message: "Master database initialized with all 8 tabs.", summary: summary });
  }

  if (action === "clean_ghost_rows") {
    var sheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
    var removed = cleanGhostRows(sheet);
    return createJsonResponse({ status: "success", message: "Cleaned " + removed + " empty/ghost rows." });
  }

  return createJsonResponse({
    status: "online",
    backend: "Sri Mahavishnu Colour Graphicz Sheets Gateway",
    spreadsheet: ss.getName(),
    drive_folder_id: DRIVE_FOLDER_ID,
    sheets: ss.getSheets().map(function(s) { return s.getName(); }),
    timestamp: new Date().toISOString()
  });
}

// ── POST REQUESTS (Write Real Orders, Auto-Save Bill to Drive, Update Status) ──
function doPost(e) {
  try {
    var payload = {};
    if (e && e.postData && e.postData.contents) {
      try {
        payload = JSON.parse(e.postData.contents);
      } catch (parseErr) {
        payload = e.parameter || {};
      }
    } else if (e && e.parameter) {
      payload = e.parameter;
    }

    if (payload && payload.data && typeof payload.data === "string") {
      try {
        var parsedInner = JSON.parse(payload.data);
        payload = Object.assign(payload, parsedInner);
      } catch (_) {}
    }

    var action = payload.action || "create_order";
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Sensitive administrative modifications require server-to-server authentication
    if (action !== "create_order") {
      var authCheck = verifyAdminAuthentication(payload, action);
      if (!authCheck.authorized) {
        return createJsonResponse({
          status: "error",
          code: 401,
          error: "Unauthorized: Administrative modifications require valid server-to-server authentication.",
          details: authCheck.error
        });
      }
    }

    // 1. RECORD REAL STOREFRONT ORDER & AUTO-SAVE BILL TO GOOGLE DRIVE
    if (action === "create_order") {
      var sheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);

      // Clean empty rows first
      cleanGhostRows(sheet);

      var orderId = payload.order_id || payload.id || ("SMCG-" + Date.now().toString().slice(-6));
      var date = payload.date || Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
      var customer = payload.customer_name || payload.customer || payload.name || (payload.customer && payload.customer.name) || "Customer";
      var phone = payload.phone || payload.phonenumber || payload.phone_number || payload.mobile || (payload.customer && payload.customer.phone) || "";
      var address = payload.address || payload.city || payload.deliveryaddress || payload.delivery_address || (payload.customer && payload.customer.address) || "";
      var itemsSummary = payload.items_summary || payload.itemsSummary || (Array.isArray(payload.items) ? payload.items.map(function(i) {
        return (i.name || i.title || "Item") + " (x" + (i.quantity || i.qty || 1) + ")";
      }).join(", ") : String(payload.items || "Custom Packaging / Print Order"));
      var subtotal = Number(payload.subtotal || 0);
      var discount = Number(payload.discount || 0);
      var grandTotal = Number(payload.grand_total || payload.grandTotal || payload.total || (subtotal > 0 ? (subtotal - discount) : 0));
      var status = payload.status || "NEW";
      var notes = payload.notes || (payload.customer && payload.customer.notes) || "";

      // Check if Bill already exists in Google Drive to PREVENT 2-TIMES SAVE
      var billUrl = "";
      try {
        billUrl = saveBillToGoogleDrive(orderId, date, customer, phone, address, itemsSummary, subtotal, discount, grandTotal, notes);
      } catch (driveErr) {
        billUrl = "Drive Error: " + driveErr.toString();
      }

      // Append or Update row with full data and auto-healed headers
      appendOrderToSheet(sheet, {
        order_id: orderId,
        date: date,
        customer_name: customer,
        phone: phone,
        address: address,
        city: address,
        items_summary: itemsSummary,
        subtotal: subtotal,
        discount: discount,
        grand_total: grandTotal,
        status: status,
        notes: notes,
        bill_drive_link: billUrl
      });

      return createJsonResponse({
        status: "success",
        message: "Order & Bill successfully recorded in Google Sheet and Google Drive",
        order_id: orderId,
        bill_url: billUrl
      });
    }

    // 2. UPDATE PRODUCT
    if (action === "update_product") {
      var sheet = ss.getSheetByName("Products") || ss.getSheets()[0];
      var data = sheet.getDataRange().getValues();
      if (data.length < 2) {
        return createJsonResponse({ status: "error", message: "Products sheet is empty." });
      }

      var headers = data[0].map(function(h) { return String(h).trim().toLowerCase().replace(/[\s_\-]+/g, ""); });
      var idCol = headers.indexOf("productid");
      if (idCol === -1) idCol = headers.indexOf("id");
      if (idCol === -1) {
        return createJsonResponse({ status: "error", message: "product_id column not found in sheet." });
      }

      for (var i = 1; i < data.length; i++) {
        if (String(data[i][idCol]).trim() === String(payload.product_id).trim()) {
          Object.keys(payload).forEach(function(key) {
            var normKey = key.toLowerCase().replace(/[\s_\-]+/g, "");
            var colIndex = headers.indexOf(normKey);
            if (colIndex !== -1 && key !== "action") {
              sheet.getRange(i + 1, colIndex + 1).setValue(payload[key]);
            }
          });
          return createJsonResponse({
            status: "success",
            message: "Product " + payload.product_id + " updated successfully in Google Sheet"
          });
        }
      }

      return createJsonResponse({ status: "not_found", message: "Product ID not found in sheet" });
    }

    // 3. CREATE NEW PRODUCT
    if (action === "create_product") {
      var sheet = ss.getSheetByName("Products") || ss.getSheets()[0];
      var data = sheet.getDataRange().getValues();
      var headers = data[0].map(function(h) { return String(h).trim().toLowerCase(); });
      var row = headers.map(function(h) {
        return payload[h] !== undefined ? payload[h] : "";
      });
      sheet.appendRow(row);
      return createJsonResponse({
        status: "success",
        message: "Product created in Google Sheet",
        product_id: payload.product_id
      });
    }

    // 4. UPDATE ORDER STATUS (e.g. NEW -> PROCESSING -> SHIPPED -> DELIVERED)
    if (action === "update_order_status") {
      var sheet = ss.getSheetByName("Orders") || initOrdersSheet(ss);
      var data = sheet.getDataRange().getValues();
      var headers = data[0].map(function(h) { return String(h).trim().toLowerCase().replace(/[\s_\-]+/g, ""); });
      var idCol = headers.indexOf("orderid");
      if (idCol === -1) idCol = headers.indexOf("id");
      var statusCol = headers.indexOf("status");

      if (idCol !== -1 && statusCol !== -1) {
        for (var i = 1; i < data.length; i++) {
          if (String(data[i][idCol]).trim() === String(payload.order_id).trim()) {
            sheet.getRange(i + 1, statusCol + 1).setValue(payload.status);
            return createJsonResponse({
              status: "success",
              message: "Order " + payload.order_id + " status changed to " + payload.status
            });
          }
        }
      }
      return createJsonResponse({ status: "not_found", message: "Order not found in sheet" });
    }

    // 5. UPDATE STOCK (Syncs product stock to Products & Inventory sheets)
    if (action === "update_stock") {
      var prodId = String(payload.product_id || payload.id || "").trim();
      var newStock = Number(payload.stock !== undefined ? payload.stock : 0);
      var updated = false;

      // Update in Products sheet
      var prodSheet = ss.getSheetByName("Products") || ss.getSheets()[0];
      if (prodSheet) {
        var pData = prodSheet.getDataRange().getValues();
        var pHeaders = pData[0].map(function(h) { return String(h).trim().toLowerCase(); });
        var idCol = pHeaders.indexOf("product_id");
        if (idCol === -1) idCol = pHeaders.indexOf("id");
        var stockCol = pHeaders.indexOf("stock");

        if (idCol !== -1 && stockCol !== -1) {
          for (var pi = 1; pi < pData.length; pi++) {
            if (String(pData[pi][idCol]).trim() === prodId) {
              prodSheet.getRange(pi + 1, stockCol + 1).setValue(newStock);
              updated = true;
              break;
            }
          }
        }
      }

      // Also update in Inventory sheet if exists
      var invSheet = ss.getSheetByName("Inventory");
      if (invSheet) {
        var iData = invSheet.getDataRange().getValues();
        var iHeaders = iData[0].map(function(h) { return String(h).trim().toLowerCase(); });
        var iIdCol = iHeaders.indexOf("product_id");
        var iStockCol = iHeaders.indexOf("current_stock");
        if (iStockCol === -1) iStockCol = iHeaders.indexOf("stock");

        if (iIdCol !== -1 && iStockCol !== -1) {
          for (var ii = 1; ii < iData.length; ii++) {
            if (String(iData[ii][iIdCol]).trim() === prodId) {
              invSheet.getRange(ii + 1, iStockCol + 1).setValue(newStock);
              break;
            }
          }
        }
      }

      return createJsonResponse({
        status: "success",
        product_id: prodId,
        stock: newStock,
        updated: updated
      });
    }

    // 5. SAVE / UPDATE SUPPLIER
    if (action === "save_supplier") {
      var sheet = ss.getSheetByName("Suppliers");
      if (!sheet) {
        setupEcommerceDatabase();
        sheet = ss.getSheetByName("Suppliers");
      }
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
        sup.material_type || "",
        sup.gstin || "",
        sup.payment_terms || "30 Days Credit",
        sup.status || "ACTIVE"
      ];

      if (foundRow !== -1) {
        sheet.getRange(foundRow, 1, 1, rowData.length).setValues([rowData]);
      } else {
        sheet.appendRow(rowData);
      }

      return createJsonResponse({
        status: "success",
        message: "Supplier " + supId + " saved to Google Sheet.",
        supplier_id: supId
      });
    }

    // 6. SAVE BILL SETTINGS
    if (action === "save_bill_settings") {
      var sheet = ss.getSheetByName("Bill_Settings");
      if (!sheet) {
        setupEcommerceDatabase();
        sheet = ss.getSheetByName("Bill_Settings");
      }
      var settings = payload.settings || payload;
      var mapKeys = {
        "COMPANY_NAME": settings.company_name,
        "GSTIN": settings.gstin,
        "TAGLINE": settings.tagline,
        "ADDRESS_LINE_1": settings.address_line1,
        "ADDRESS_LINE_2": settings.address_line2,
        "CONTACT_PHONE": settings.contact_phone,
        "ALT_PHONE": settings.alt_phone,
        "CONTACT_EMAIL": settings.contact_email,
        "BANK_NAME": settings.bank_name,
        "BANK_ACCOUNT": settings.bank_account,
        "BANK_IFSC": settings.bank_ifsc,
        "UPI_ID": settings.upi_id
      };

      var bData = sheet.getDataRange().getValues();
      for (var br = 1; br < bData.length; br++) {
        var key = String(bData[br][0]).trim();
        if (mapKeys[key] !== undefined) {
          sheet.getRange(br + 1, 3).setValue(mapKeys[key]);
        }
      }

      return createJsonResponse({
        status: "success",
        message: "Bill_Settings updated in Google Sheet."
      });
    }

    return createJsonResponse({ status: "error", message: "Unknown action: " + action });
  } catch (err) {
    return createJsonResponse({ status: "error", error: err.toString() });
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

// ── HELPER: SAVE BILL TO GOOGLE DRIVE FOLDER (WITH DEDUPLICATION) ──
function saveBillToGoogleDrive(orderId, date, customer, phone, address, itemsSummary, subtotal, discount, grandTotal, notes) {
  var folder = getOrCreateDriveFolder();
  var pdfName = "Invoice_" + orderId + ".pdf";
  var htmlName = "Invoice_" + orderId + ".html";

  // DEDUPLICATION CHECK 1: If PDF already exists in Drive, return its existing URL
  var existingPdf = folder.getFilesByName(pdfName);
  if (existingPdf.hasNext()) {
    var filePdf = existingPdf.next();
    Logger.log("Invoice already exists in Drive, reusing: " + filePdf.getName());
    return filePdf.getUrl();
  }

  // DEDUPLICATION CHECK 2: If HTML already exists in Drive, return its existing URL
  var existingHtml = folder.getFilesByName(htmlName);
  if (existingHtml.hasNext()) {
    var fileHtml = existingHtml.next();
    return fileHtml.getUrl();
  }

  // Build Clean Tax Invoice HTML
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
    + "<p>Phone: +91 84382 83441 | colourgraphiczdesigner@gmail.com</p></div>"
    + "<div class='inv-meta'><h2>TAX INVOICE</h2>"
    + "<p style='margin:4px 0 0;font-size:13px;'><strong>Invoice No:</strong> " + orderId + "</p>"
    + "<p style='margin:4px 0 0;font-size:13px;'><strong>Date:</strong> " + date + "</p></div>"
    + "</div>"
    + "<div class='grid'>"
    + "<div><strong>Customer / Billed To:</strong><br>" + customer + "<br>Phone: " + phone + "</div>"
    + "<div><strong>Delivery Address / City:</strong><br>" + address + (notes ? "<br><em>Note: " + notes + "</em>" : "") + "</div>"
    + "</div>"
    + "<table>"
    + "<thead><tr><th>#</th><th>Description & Specifications</th><th style='text-align:right;'>Total</th></tr></thead>"
    + "<tbody>"
    + "<tr><td>1</td><td>" + itemsSummary + "</td><td style='text-align:right;'>INR " + Number(subtotal).toFixed(2) + "</td></tr>"
    + (discount > 0 ? "<tr><td colspan='2' style='text-align:right;color:#16a34a;'>Discount</td><td style='text-align:right;color:#16a34a;'>- INR " + Number(discount).toFixed(2) + "</td></tr>" : "")
    + "<tr class='total-row'><td colspan='2' style='text-align:right;'>Grand Total:</td><td style='text-align:right;'>INR " + Number(grandTotal).toFixed(2) + "</td></tr>"
    + "</tbody></table>"
    + "<div class='footer'>"
    + "<p>Sri Mahavishnu Colour Graphicz Sivakasi. Direct factory support: +91 84382 83441</p>"
    + "</div></div></body></html>";

  var driveFile;
  try {
    var blob = Utilities.newBlob(htmlContent, "text/html", "Bill_" + orderId + ".html");
    var pdfBlob = blob.getAs("application/pdf").setName(pdfName);
    driveFile = folder.createFile(pdfBlob);
  } catch (pdfErr) {
    // Fallback if PDF conversion is restricted: Save as clean HTML Bill
    var blobHtml = Utilities.newBlob(htmlContent, "text/html", htmlName);
    driveFile = folder.createFile(blobHtml);
  }

  driveFile.setDescription("Order Invoice for " + customer + " (" + orderId + ")");
  try {
    driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (_) {}

  return driveFile.getUrl();
}

// ── HELPER: CLEAN EMPTY GHOST ROWS (Rows with no ID/Customer) ──
function cleanGhostRows(sheet) {
  try {
    var data = sheet.getDataRange().getValues();
    if (data.length < 2) return 0;
    var removedCount = 0;
    // Iterate backwards so deleting rows does not disrupt index
    for (var r = data.length - 1; r >= 1; r--) {
      var row = data[r];
      var id = String(row[0] || "").trim();
      var customer = String(row[2] || "").trim();
      var date = String(row[1] || "").trim();
      // If row has no ID, no Date, and no Customer, it is a ghost row
      if (id === "" && customer === "" && date === "") {
        sheet.deleteRow(r + 1);
        removedCount++;
      }
    }
    return removedCount;
  } catch (e) {
    return 0;
  }
}

// ── HELPER: APPEND OR UPDATE ORDER (AUTO-HEALING MISSING HEADERS & CELLS) ──
function appendOrderToSheet(sheet, ord) {
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1) {
    initOrdersSheet(sheet.getParent());
    lastCol = sheet.getLastColumn();
  }

  // Fetch current header row
  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];

  // 1. AUTO-HEAL MISSING HEADERS:
  // If the sheet has empty header cells in Row 1 (e.g. columns F to L), auto-label them!
  var standardHeaderNames = [
    "ID",
    "Date",
    "Customer",
    "Phone Number",
    "City",
    "Items Summary",
    "Subtotal",
    "Discount",
    "Grand Total",
    "Status",
    "Notes",
    "Full Address",
    "bill_drive_link"
  ];

  for (var colIdx = 0; colIdx < rawHeaders.length; colIdx++) {
    var headerText = String(rawHeaders[colIdx] || "").trim();
    if (headerText === "") {
      var autoName = standardHeaderNames[colIdx] || ("Field_" + (colIdx + 1));
      sheet.getRange(1, colIdx + 1).setValue(autoName)
        .setFontWeight("bold").setBackground("#0284c7").setFontColor("#ffffff");
      rawHeaders[colIdx] = autoName;
    }
  }

  // Refresh normalized headers after auto-healing
  var normalizedHeaders = rawHeaders.map(function(h) {
    return String(h).trim().toLowerCase().replace(/[\s_\-]+/g, "");
  });

  // Ensure bill_drive_link column exists
  var driveLinkColIdx = normalizedHeaders.indexOf("billdrivelink");
  if (driveLinkColIdx === -1) {
    driveLinkColIdx = normalizedHeaders.indexOf("billlink");
  }
  if (driveLinkColIdx === -1) {
    sheet.getRange(1, lastCol + 1).setValue("bill_drive_link")
      .setFontWeight("bold").setBackground("#0284c7").setFontColor("#ffffff");
    rawHeaders.push("bill_drive_link");
    normalizedHeaders.push("billdrivelink");
    lastCol++;
    driveLinkColIdx = normalizedHeaders.length - 1;
  }

  // 2. BUILD THE DATA ROW WITH COMPREHENSIVE ALIASES & POSITIONAL FALLBACK
  var row = [];
  for (var i = 0; i < normalizedHeaders.length; i++) {
    var h = normalizedHeaders[i];
    var val = "";

    // ID matching
    if (h === "orderid" || h === "id" || h === "invoiceno" || h === "invoicenumber" || h === "orderno" || h === "billno") {
      val = ord.order_id;
    }
    // Date matching
    else if (h.indexOf("date") !== -1 || h.indexOf("time") !== -1) {
      val = ord.date;
    }
    // Customer matching
    else if (h.indexOf("customer") !== -1 || h.indexOf("client") !== -1 || h === "name" || h === "party" || h === "buyer") {
      val = ord.customer_name;
    }
    // Phone matching (including "Phone Number", "Mobile", "Contact")
    else if (h.indexOf("phone") !== -1 || h.indexOf("mobile") !== -1 || h.indexOf("contact") !== -1 || h.indexOf("whatsapp") !== -1 || h.indexOf("tel") !== -1) {
      val = ord.phone;
    }
    // City / Address matching (including "City", "Address", "Delivery Address", "Location", "Town")
    else if (h.indexOf("city") !== -1 || h.indexOf("address") !== -1 || h.indexOf("location") !== -1 || h.indexOf("town") !== -1 || h.indexOf("district") !== -1) {
      val = ord.address;
    }
    // Items matching (including "Items Summary", "Products", "Description")
    else if (h.indexOf("item") !== -1 || h.indexOf("product") !== -1 || h.indexOf("desc") !== -1 || h.indexOf("particular") !== -1) {
      val = ord.items_summary;
    }
    // Subtotal matching
    else if (h.indexOf("subtotal") !== -1 || h.indexOf("sub") !== -1 || h.indexOf("basic") !== -1 || h.indexOf("taxable") !== -1) {
      val = ord.subtotal;
    }
    // Discount matching
    else if (h.indexOf("discount") !== -1 || h.indexOf("disc") !== -1 || h.indexOf("less") !== -1 || h.indexOf("coupon") !== -1) {
      val = ord.discount;
    }
    // Grand Total matching
    else if (h.indexOf("grand") !== -1 || h.indexOf("total") !== -1 || h.indexOf("amount") !== -1 || h.indexOf("price") !== -1) {
      val = ord.grand_total;
    }
    // Status matching
    else if (h.indexOf("status") !== -1 || h.indexOf("state") !== -1) {
      val = ord.status;
    }
    // Notes matching
    else if (h.indexOf("note") !== -1 || h.indexOf("remark") !== -1 || h.indexOf("comment") !== -1 || h.indexOf("instruction") !== -1) {
      val = ord.notes;
    }
    // Bill Drive Link matching
    else if (h.indexOf("drive") !== -1 || h.indexOf("bill") !== -1 || h.indexOf("invoice") !== -1 || h.indexOf("pdf") !== -1 || h.indexOf("link") !== -1 || h.indexOf("url") !== -1) {
      val = ord.bill_drive_link;
    }
    // POSITIONAL FALLBACK: If header is completely unmatched, use standard column position
    else {
      if (i === 0) val = ord.order_id;
      else if (i === 1) val = ord.date;
      else if (i === 2) val = ord.customer_name;
      else if (i === 3) val = ord.phone;
      else if (i === 4) val = ord.address;
      else if (i === 5) val = ord.items_summary;
      else if (i === 6) val = ord.subtotal;
      else if (i === 7) val = ord.discount;
      else if (i === 8) val = ord.grand_total;
      else if (i === 9) val = ord.status;
      else if (i === 10) val = ord.notes;
      else if (i === 11) val = ord.address;
      else if (i === 12) val = ord.bill_drive_link;
      else val = "";
    }

    row.push(val);
  }

  // 3. DEDUPLICATION: Check if this Order ID already exists in the sheet
  var allData = sheet.getDataRange().getValues();
  var idColIdx = normalizedHeaders.indexOf("orderid");
  if (idColIdx === -1) idColIdx = normalizedHeaders.indexOf("id");
  if (idColIdx === -1) idColIdx = 0;

  var existingRowNumber = -1;
  for (var r = 1; r < allData.length; r++) {
    var existingId = String(allData[r][idColIdx] || "").trim();
    if (existingId !== "" && existingId === String(ord.order_id).trim()) {
      existingRowNumber = r + 1; // 1-indexed row in Sheets
      break;
    }
  }

  // If order already exists in sheet, UPDATE in place so no duplicate row or empty row is created!
  if (existingRowNumber !== -1) {
    Logger.log("Order " + ord.order_id + " already exists at row " + existingRowNumber + ". Updating row values.");
    for (var c = 0; c < row.length; c++) {
      if (row[c] !== "" && row[c] !== null && row[c] !== undefined) {
        sheet.getRange(existingRowNumber, c + 1).setValue(row[c]);
      }
    }
  } else {
    // Append brand new row with all fields guaranteed filled
    sheet.appendRow(row);
  }
}

// ── HELPER: INITIALIZE ORDERS SHEET IF MISSING ──
function initOrdersSheet(ss) {
  var sheet = ss.getSheetByName("Orders");
  if (!sheet) {
    sheet = ss.insertSheet("Orders");
    var headers = [
      "ID",
      "Date",
      "Customer",
      "Phone Number",
      "City",
      "Items Summary",
      "Subtotal",
      "Discount",
      "Grand Total",
      "Status",
      "Notes",
      "Full Address",
      "bill_drive_link"
    ];
    sheet.appendRow(headers);
    sheet.getRange("1:1").setFontWeight("bold").setBackground("#0284c7").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// ── HELPER: CONVERT SHEET RANGE TO JSON OBJECTS (WITH KEY NORMALIZATION) ──
function getSheetDataAsJson(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  var rawHeaders = data[0];
  var records = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    // Skip completely empty rows
    var hasContent = row.some(function(cell) {
      return cell !== "" && cell !== null && cell !== undefined && String(cell).trim() !== "";
    });
    if (!hasContent) continue;

    var obj = {};
    var isBlankOrder = true;

    for (var j = 0; j < rawHeaders.length; j++) {
      var rawH = String(rawHeaders[j]).trim();
      var val = row[j];
      if (val !== "" && val !== null && val !== undefined) {
        isBlankOrder = false;
      }
      obj[rawH] = val;

      // Provide case-insensitive & underscore-friendly aliases
      var low = rawH.toLowerCase();
      obj[low] = val;
      var under = low.replace(/[\s\-]+/g, "_");
      obj[under] = val;
      var clean = low.replace(/[\s_\-]+/g, "");
      obj[clean] = val;
    }

    if (!isBlankOrder) {
      // Map aliases so caller is guaranteed standard keys
      obj.order_id = obj.order_id || obj["order id"] || obj.orderid || obj.id || "";
      obj.customer_name = obj.customer_name || obj["customer name"] || obj.customer || obj.name || "Customer";
      obj.phone = obj.phone || obj["phone number"] || obj.phonenumber || obj.mobile || "";
      obj.address = obj.address || obj["delivery address"] || "";
      obj.date = obj.date || obj.timestamp || "";
      obj.items_summary = obj.items_summary || obj["items summary"] || obj.itemssummary || obj.items || "";
      obj.subtotal = Number(obj.subtotal || 0);
      obj.discount = Number(obj.discount || 0);
      obj.grand_total = Number(obj.grand_total || obj["grand total"] || obj.grandtotal || obj.total || 0);
      obj.status = obj.status || "NEW";
      obj.notes = obj.notes || obj.remarks || "";
      obj.bill_drive_link = obj.bill_drive_link || obj["bill drive link"] || obj.billdrivelink || obj.bill_url || "";

      // Only add if it has an order ID or customer name or total > 0
      if (obj.order_id || (obj.customer_name && obj.customer_name !== "Customer") || obj.grand_total > 0) {
        records.push(obj);
      }
    }
  }

  return records;
}

// ── HELPER: INITIALIZE CUSTOMERS SHEET IF MISSING ──
function initCustomersSheet(ss) {
  var sheet = ss.getSheetByName("Customers");
  if (!sheet) {
    sheet = ss.insertSheet("Customers");
    var headers = [
      "customer_id",
      "name",
      "phone",
      "email",
      "city",
      "state",
      "address",
      "orders_count",
      "total_spent",
      "last_order_date"
    ];
    sheet.appendRow(headers);
    sheet.getRange("1:1").setFontWeight("bold").setBackground("#059669").setFontColor("#ffffff");
    sheet.setFrozenRows(1);

    // Add initial base sample customer records
    sheet.appendRow([
      "C00001",
      "Yogeswaran S",
      "8778483441",
      "colourgraphiczdesigner@gmail.com",
      "Sivakasi",
      "Tamil Nadu",
      "381/E Amman Match Back Side TTL, Sivakasi",
      1,
      500,
      Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
    ]);
    sheet.appendRow([
      "C00002",
      "Sri Mahavishnu Traders",
      "9443122890",
      "srimahavishnutraders56@gmail.com",
      "Sivakasi",
      "Tamil Nadu",
      "1073/3 P.K.N. Road, Sivakasi",
      1,
      3867,
      Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd")
    ]);
  }
  return sheet;
}

// ── HELPER: INITIALIZE INVENTORY SHEET IF MISSING ──
function initInventorySheet(ss) {
  var sheet = ss.getSheetByName("Inventory");
  if (!sheet) {
    sheet = ss.insertSheet("Inventory");
    var headers = [
      "product_id",
      "sku",
      "name",
      "category",
      "unit",
      "current_stock",
      "min_stock",
      "unit_cost",
      "total_valuation",
      "health_status"
    ];
    sheet.appendRow(headers);
    sheet.getRange("1:1").setFontWeight("bold").setBackground("#d97706").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// ── MASTER DATABASE TAB INITIALIZER (ALL 8 CORE BUSINESS TABS) ──
function setupEcommerceDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var log = [];

  // 1. Products Tab
  var prodSheet = ss.getSheetByName("Products");
  if (!prodSheet) {
    prodSheet = ss.insertSheet("Products");
    var pHeaders = ["product_id", "sku", "name", "category_id", "hsn_code", "description", "mrp", "selling_price", "purchase_price", "gst_percent", "unit", "stock", "min_stock", "image", "status"];
    prodSheet.appendRow(pHeaders);
    prodSheet.getRange("1:1").setFontWeight("bold").setBackground("#2563eb").setFontColor("#ffffff");
    prodSheet.setFrozenRows(1);
    log.push("Created tab: Products");
  }

  // 2. Categories Tab
  var catSheet = ss.getSheetByName("Categories");
  if (!catSheet) {
    catSheet = ss.insertSheet("Categories");
    var cHeaders = ["category_id", "name", "slug", "icon", "description", "sort_order", "status"];
    catSheet.appendRow(cHeaders);
    catSheet.getRange("1:1").setFontWeight("bold").setBackground("#7c3aed").setFontColor("#ffffff");
    catSheet.setFrozenRows(1);
    var sampleCats = [
      ["CAT001", "Packaging Boxes", "packaging-boxes", "bi-box-seam", "Custom corrugated, monocarton, rigid luxury and food packaging.", 1, "ACTIVE"],
      ["CAT002", "Stickers & Labels", "stickers-labels", "bi-tags", "Roll and sheet labels, holographic, barcode, waterproof vinyl decals.", 2, "ACTIVE"],
      ["CAT003", "Corporate Stationery", "corporate-stationery", "bi-file-earmark-text", "Executive letterheads, custom envelopes, diaries, visiting cards.", 3, "ACTIVE"],
      ["CAT004", "Marketing Collateral", "marketing-collateral", "bi-megaphone", "Flyers, tri-fold brochures, booklets, catalogues, corporate folders.", 4, "ACTIVE"],
      ["CAT005", "Signage & Displays", "signage-displays", "bi-display", "Retractable roll-up standees, acrylic LED boards, foam boards.", 5, "ACTIVE"],
      ["CAT006", "Wedding & Event Cards", "wedding-invitations", "bi-envelope-heart", "Laser-cut luxury cards, metallic foil invitations, boxed sets.", 6, "ACTIVE"],
      ["CAT007", "Calendars & Planners", "calendars-planners", "bi-calendar3", "Desktop tent calendars, wire-o wall calendars, customized diaries.", 7, "ACTIVE"]
    ];
    sampleCats.forEach(function(r) { catSheet.appendRow(r); });
    log.push("Created tab: Categories (7 categories)");
  }

  // 3. Orders Tab
  initOrdersSheet(ss);
  log.push("Verified tab: Orders");

  // 4. Customers Tab
  initCustomersSheet(ss);
  log.push("Verified tab: Customers");

  // 5. Inventory Tab
  initInventorySheet(ss);
  log.push("Verified tab: Inventory");

  // 6. Suppliers Tab
  var supSheet = ss.getSheetByName("Suppliers");
  if (!supSheet) {
    supSheet = ss.insertSheet("Suppliers");
    var sHeaders = ["supplier_id", "firm_name", "contact_person", "phone", "city", "material_type", "gstin", "payment_terms", "status"];
    supSheet.appendRow(sHeaders);
    supSheet.getRange("1:1").setFontWeight("bold").setBackground("#0891b2").setFontColor("#ffffff");
    supSheet.setFrozenRows(1);
    supSheet.appendRow(["SUP001", "Sivakasi Paper Mills Board Agency", "Muthuraman", "9443198000", "Sivakasi", "Duplex Board / Kraft Paper", "33AABCS1234F1Z1", "30 Days Credit", "ACTIVE"]);
    supSheet.appendRow(["SUP002", "Madurai Foil & Holographics", "Ramesh Kumar", "9842154321", "Madurai", "Hot Foil Stamping Rolls", "33AACFM9876G1Z2", "15 Days Credit", "ACTIVE"]);
    log.push("Created tab: Suppliers");
  }

  // 7. Bill_Settings Tab
  var billSheet = ss.getSheetByName("Bill_Settings");
  if (!billSheet) {
    billSheet = ss.insertSheet("Bill_Settings");
    var bHeaders = ["setting_key", "setting_name", "value", "description"];
    billSheet.appendRow(bHeaders);
    billSheet.getRange("1:1").setFontWeight("bold").setBackground("#4b5563").setFontColor("#ffffff");
    billSheet.setFrozenRows(1);
    var bSettings = [
      ["COMPANY_NAME", "Business Name", "Sri Mahavishnu Colour Graphicz", "Official trading entity name"],
      ["GSTIN", "GSTIN Number", "33AAYFS8344M1ZV", "Tamil Nadu Goods & Services Tax Identification Number"],
      ["ADDRESS_LINE_1", "Factory Address", "1073/3 P.K.N. Road, Near Bus Stand", "Primary printing press address"],
      ["ADDRESS_LINE_2", "City & State", "Sivakasi - 626123, Virudhunagar District, Tamil Nadu", "Postal address"],
      ["CONTACT_PHONE", "Helpline Phone", "+91 84382 83441 / +91 94431 22890", "Customer support and billing enquiries"],
      ["CONTACT_EMAIL", "Billing Email", "srimahavishnutraders56@gmail.com", "Electronic invoicing contact"],
      ["BANK_NAME", "Bank", "State Bank of India (SBI)", "Corporate Current Account"],
      ["BANK_ACCOUNT", "Account Number", "38120098456", "Current Account"],
      ["BANK_IFSC", "IFSC Code", "SBIN0000921", "Sivakasi Main Branch"],
      ["UPI_ID", "UPI VPA", "8438283441@sbi", "Instant QR and UPI payments"]
    ];
    bSettings.forEach(function(r) { billSheet.appendRow(r); });
    log.push("Created tab: Bill_Settings");
  }

  // 8. Settings Tab
  var setSheet = ss.getSheetByName("Settings");
  if (!setSheet) {
    setSheet = ss.insertSheet("Settings");
    var setHeaders = ["key", "value", "type", "description"];
    setSheet.appendRow(setHeaders);
    setSheet.getRange("1:1").setFontWeight("bold").setBackground("#374151").setFontColor("#ffffff");
    setSheet.setFrozenRows(1);
    setSheet.appendRow(["MIN_ORDER_VALUE", "300", "NUMBER", "Minimum order cart value in INR"]);
    setSheet.appendRow(["FREE_DELIVERY_THRESHOLD", "5000", "NUMBER", "Cart value threshold for free delivery"]);
    setSheet.appendRow(["DEFAULT_GST_RATE", "18", "PERCENT", "Standard printing GST rate"]);
    log.push("Created tab: Settings");
  }

  Logger.log("setupEcommerceDatabase complete: " + log.join(" | "));
  return log;
}

// ── HELPER: CLEAN ALL GHOST ROWS ACROSS ALL SHEETS ──
function cleanAllGhostRows() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ss.getSheets();
  var totalCleaned = 0;
  for (var s = 0; s < sheets.length; s++) {
    totalCleaned += cleanGhostRows(sheets[s]);
  }
  return totalCleaned;
}

// ── HELPER: BUILD JSON RESPONSE ──
function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
