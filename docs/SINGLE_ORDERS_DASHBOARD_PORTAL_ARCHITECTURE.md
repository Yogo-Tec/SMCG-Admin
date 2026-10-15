# Master Architectural Blueprint & Technical Specification
# Single Orders-Dashboard Portal: Manage Everything From One Dashboard

**Document Title:** Sri Mahavishnu Colour Graphicz - Unified Operations & Orders Dashboard Architecture  
**Document Version:** 2.0.0 (Production Master)  
**Target Canonical Route:** `/pages/orders-dashboard.html` (Canonical Aliases: `/admin`, `/dashboard`)  
**Status:** Approved Master Architecture  
**Audience:** System Architects, Software Engineers, Press Floor Managers, Business Owners  

---

## 1. Executive Summary & The "Single Dashboard" Vision

### 1.1 The Operational Problem: Dual Portal Fragmentation
Currently, the platform maintains two parallel administrative documents:
1. `pages/admin.html` ("Google Sheets Business Store Manager")
2. `pages/orders-dashboard.html` ("Orders Hub & Production Dashboard")

This dual structure creates significant operational friction:
* **Context Switching:** Business owners and press floor supervisors must keep two browser windows open—switching to `admin.html` to check paper stock reams, record supplier purchases, or trigger Google Sheet synchronization, and switching back to `orders-dashboard.html` to manage live print orders, update Kanban status, or generate courier dispatch slips.
* **Data State Divergence:** LocalStorage and SessionStorage caches get out of sync when orders are created or updated across different pages.
* **Duplicate Maintenance Overhead:** More than 2,800 lines of repetitive HTML, duplicate login overlays, duplicate customer tables, and duplicate order views clutter the repository.

### 1.2 The Sovereign Solution: Single Orders-Dashboard Portal
The goal is to consolidate **100% of administrative, production, procurement, catalog, logistics, finance, and cloud sync capabilities** into one unified, responsive workspace:
* **One Single URL / Entry Point:** `/pages/orders-dashboard.html` (with seamless HTTP 301 redirection from `/pages/admin.html` and clean aliases for `/admin` and `/dashboard`).
* **One Single Fortified Login Gateway:** Supabase Authentication + Google One-Tap + 4-Digit Quick PIN & Biometric WebAuthn Unlock.
* **One Cohesive Navigation System:** Collapsible desktop sidebar, mobile bottom capsule navigation, global search, and real-time alert tray.
* **Complete Operations from One Screen:** Live Orders, Kanban Production Floor, GSM Paper Stock, Supplier Procurement, Customer CRM, Courier Dispatch, GST Sales Register, and Google Sheets 2-Way Sync Bridge.

---

## 2. Granular Gap Analysis: What is Missing in `orders-dashboard.html` from `admin.html`?

While `orders-dashboard.html` provides modern visual styling and a Kanban workflow, it currently lacks several business-critical features that exist in `admin.html`. The following matrix outlines every missing feature, its operational impact, and how it is integrated into the single portal:

| Missing Feature / Module in `orders-dashboard.html` | Presence in `admin.html` | Operational Impact / Why It Must Be Ported | Target Destination in Unified Portal | Backend Data Layer |
| :--- | :---: | :--- | :--- | :--- |
| **1. Google Sheets 2-Way Sync Bridge Control Panel** | Full UI (`#tabPaneSheetBridge`) with push/pull buttons, live log, status indicators, and URL config. | **Critical:** Currently, `orders-dashboard.html` has no interactive UI to manage Google Sheets synchronization, view field mapping, or trigger manual two-way pull/push. | Ported to **`#viewPane_sheet_bridge`** under *Finance & Integration*. | `js/sheets-bridge.js` & `/api/sheets-sync` |
| **2. Raw Material & Paper GSM Stock Management** | Full UI (`#tabPaneInventory`) tracking reams, paper GSM weights (130 GSM, 170 GSM, 300 GSM Art Board), CTP plates, and ink cans. | **Critical:** `orders-dashboard.html` only shows a high-level product card grid without raw paper inventory, ream counts, plate counters, or minimum stock reorder warnings. | Ported to **`#viewPane_inventory`** under *Catalog & Press Stock*. | `/api/inventory` & `data/inventory.json` |
| **3. Inward Purchases & Procurement Ledger** | Full UI (`#tabPanePurchases`) with supplier POs, raw material inward bills, payment terms, and vendor bill totals. | **Critical:** Printing businesses cannot operate without recording incoming paper reel/ream purchases, vendor invoice numbers, and payment balances. | Ported to **`#viewPane_purchases`** under *Procurement & Vendors*. | `/api/purchases` & `data/purchases.json` |
| **4. Supplier & Vendor Directory** | Full UI (`#tabPaneSuppliers`) listing paper mills (ITC, TNPL), ink manufacturers, die-makers, chemical suppliers, GSTINs, and phone numbers. | **Critical:** Staff currently cannot look up paper vendors, credit terms, or vendor GST details inside `orders-dashboard.html`. | Ported to **`#viewPane_suppliers`** under *Procurement & Vendors*. | `/api/suppliers` & `data/suppliers.json` |
| **5. Product Category Hierarchy CRUD** | Full UI (`#tabPaneCategories`) managing category IDs, names, URL slugs, icons, and storefront display toggles. | **Moderate:** `orders-dashboard.html` allows creating products but has no interface to add or reorder product categories (e.g., Shopping Bags, Sweet Boxes, Visiting Cards). | Ported to **`#viewPane_categories`** under *Catalog & Press Stock*. | `/api/categories` & `data/categories.json` |
| **6. Ready Instock Counter Inventory** | Full UI (`#tabPaneInstock`) tracking pre-printed ready-to-dispatch packaging boxes, standard cash bills, and counter sales. | **Moderate:** Counter staff cannot record instant cash sales of standard pre-printed stock directly in the orders dashboard. | Ported to **`#viewPane_instock`** under *Catalog & Press Stock*. | `/api/inventory/instock` |
| **7. Sales & Monthly GST Tax Register** | Full UI (`#tabPaneSales`) with monthly tax registers (CGST 9%, SGST 9%, IGST 18%), B2B tax invoices, and B2C retail invoices. | **Critical:** Essential for CA/auditor tax filing and monthly GSTR-1 preparation. `orders-dashboard.html` only displays revenue charts. | Ported to **`#viewPane_sales`** under *Finance & Reports*. | `/api/orders/tax-summary` |
| **8. B2B Agents & Referral Commission Engine** | Full UI (`#tabPaneAgents`) tracking sales agent commission percentages, payout records, and promotional coupon codes. | **Moderate:** Commercial print brokers and referral agents cannot be managed within `orders-dashboard.html`. | Ported to **`#viewPane_agents`** under *Procurement & B2B*. | `/api/agents` & `/api/coupons` |
| **9. Press Business & Billing Configuration** | Full UI (`#tabPaneSettings`) with Press legal trading name, GSTIN, Bank NEFT IFSC, UPI QR ID, and bill footer terms. | **Critical:** Updating bank account details or UPI IDs for printed invoices currently requires going to `admin.html`. | Ported to **`#viewPane_settings`** under *System Settings*. | `/api/settings` & `DEFAULT_BILL_SETTINGS` |
| **10. 1-Click TSV / Google Sheets Clipboard Copy** | Dedicated buttons (`#btnProductsCopyTsv`, `#btnOrdersCopyTsv`) copying tab-delimited text for instant Sheet paste. | **Convenience:** Allows instant copy-paste into Google Sheets cell A1 without exporting/importing CSV files. | Ported to toolbar buttons on all primary data tables in the unified portal. | Client-side TSV serializer |

---

## 3. The Complete Unified Portal: Information Architecture & Pages/Views Taxonomy

In the Single Orders-Dashboard Portal, every operational task is organized into five logical departments accessible through a persistent, collapsible sidebar. The layout utilizes a single-page application (SPA) design pattern with instant zero-reload view transitions:

```
┌───────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ TOP COMMAND BAR: [Brand Logo] | [Global Search: Orders/Clients/SKUs] | [Sheets Sync: Live] | [Alerts (3)] | [User Profile] │
├────────────────────────┬──────────────────────────────────────────────────────────────────────────────────────┤
│ COLLAPSIBLE SIDEBAR    │ MAIN ACTIVE WORKSPACE (Responsive SPA Container)                                     │
│                        │                                                                                      │
│ [OPERATIONS]           │ ┌──────────────────────────────────────────────────────────────────────────────────┐ │
│ • ⚡ Command Center    │ │ MASTER EXECUTIVE SUMMARY METRICS STRIP                                           │ │
│ • 📦 Active Orders     │ │ Total Sales: ₹8,42,500 | Open Orders: 42 | In Press: 18 | Low Stock Warnings: 3  │ │
│ • 🏭 Production Floor  │ └──────────────────────────────────────────────────────────────────────────────────┘ │
│ • 🚚 Dispatch Hub      │                                                                                      │
│ • 🕒 Order History     │ ┌──────────────────────────────────────────────────────────────────────────────────┐ │
│                        │ │ ACTIVE VIEW PANE (Instant CSS transition, zero page reload)                     │ │
│ [CATALOG & INVENTORY]  │ │                                                                                  │ │
│ • 🏷️ Products & Specs  │ │  (Renders exactly ONE active operational view pane at a time, based on          │ │
│ • 🗂️ Categories        │ │   user selection or URL hash: e.g. #orders, #production, #inventory, etc.)       │ │
│ • 📦 Paper & GSM Stock │ │                                                                                  │ │
│ • ⚡ Ready Instock     │ └──────────────────────────────────────────────────────────────────────────────────┘ │
│                        │                                                                                      │
│ [PROCUREMENT & B2B]    │                                                                                      │
│ • 📥 Inward Purchases  │                                                                                      │
│ • 🚛 Suppliers         │                                                                                      │
│ • 👥 Customers CRM     │                                                                                      │
│ • 🤝 Agents & Coupons  │                                                                                      │
│                        │                                                                                      │
│ [FINANCE & SYNC]       │                                                                                      │
│ • 📊 GST Sales & Tax   │                                                                                      │
│ • 🔄 Sheets 2-Way Sync │                                                                                      │
│ • ⚙️ Press Settings    │                                                                                      │
└────────────────────────┴──────────────────────────────────────────────────────────────────────────────────────┘
```

---

### 3.1 Exhaustive Catalog of the 16 Unified View Panes

#### Department 1: Operations & Fulfillment
1. **View 1: `viewPane_dashboard` (Executive Command Center)**
   * **Purpose:** Real-time operational overview for business owners and general managers.
   * **Components:**
     * High-level KPI cards: Total Monthly Revenue, Open Order Count, Press Floor Utilization %, Average Order Value (AOV).
     * Urgent Job Ticker: Highlights print runs due today or delayed in pre-press proofing.
     * Raw Material Shortage Alert Card: Displays paper varieties below safety ream thresholds.
     * Quick Action Triggers: "Create New Print Order", "Add Stock Intake", "Sync Google Sheets".

2. **View 2: `viewPane_orders` (Active Orders & Split-View Processing)**
   * **Purpose:** Master order register for day-to-day fulfillment, status advancement, and customer inquiries.
   * **Components:**
     * Status Filter Badges: All (42), Payment Pending (8), Confirmed (12), In Pre-Press (6), In Press (10), Ready for Dispatch (6).
     * Master Search & Filter: Filter by Customer Name, Phone, Job Title, Delivery Date, Payment Status.
     * Desktop Split-View Drawer: Clicking any order reveals a right-hand inspection drawer with detailed job specs, paper requirements, proof thumbnails, and client billing info without navigating away.
     * Quick Status Advancement Buttons: Fast 1-click status transitions (e.g., Confirmed → In Press).
     * WhatsApp Dispatch Alert: 1-click button to send pre-formatted WhatsApp status updates to clients.

3. **View 3: `viewPane_production` (5-Stage Visual Kanban Production Floor)**
   * **Purpose:** Production floor scheduling and job tracking for press supervisors and technicians.
   * **Workflow Columns:**
     * **Column 1: Pre-Press & Artwork Proofing:** Customer file verification, CTP plate layout generation, client approval.
     * **Column 2: Offset Printing Press:** Active 4-color Heidelberg / Komori press runs, cylinder setup, ink mixing.
     * **Column 3: Post-Press Finishing:** Thermal velvet lamination, spot UV, 3D gold foil stamping, die-cutting, embossing.
     * **Column 4: Quality Check (QC) & Sorting:** Inspection for ink blemishes, register misalignment, counting, and bundling.
     * **Column 5: Ready for Packing & Dispatch:** Strapped carton packaging, weight verification, staged for logistics.
   * **Features:** Drag-and-drop card movement, priority badges (Urgent / Standard), and estimated machine completion timers.

4. **View 4: `viewPane_dispatch` (Courier & Transport Logistics Hub)**
   * **Purpose:** Manage shipments, parcel delivery, lorry bookings, and transport receipts.
   * **Components:**
     * Filterable table of all orders in "Ready for Dispatch" status.
     * Transporter Selector: VRL Logistics, SRS Travels, Professional Couriers, ST Couriers, Private Bus Cargo.
     * LR / Consignment Number Entry: Records Lorry Receipt (LR) tracking numbers and parcel weights.
     * Parcel Shipping Label Generator: 1-click generation of formatted thermal shipping labels with consignee address, sender address, and QR codes.
     * Dispatch Status Trigger: Advances order to "Dispatched" and sends an SMS/WhatsApp tracking link to the recipient.

5. **View 5: `viewPane_order_history` (Delivered Orders & Invoice Archive)**
   * **Purpose:** Historical log of all fulfilled, delivered, or cancelled jobs.
   * **Components:**
     * Date-range filtering (Today, Last 7 Days, This Month, Custom Date Range).
     * Printable Tax Invoice button for any historical order.
     * Repeat Order / Clone Job button (duplicates all customer specs and artwork references into a fresh order).
     * Export History as CSV or TSV.

---

#### Department 2: Catalog & Printing Inventory
6. **View 6: `viewPane_products` (Products Catalog & Custom Spec Price Calculator)**
   * **Purpose:** Product catalog management and on-the-fly custom job cost estimation.
   * **Components:**
     * Catalog Grid: Displays active products (e.g., Sweet Boxes, Apparel Hang Tags, Business Cards, Food Cartons).
     * Custom Print Specification Calculator Modal:
       * Paper Board Selection: 250 GSM ITC Cyber XLP, 300 GSM Food Grade Board, 350 GSM Duplex Board.
       * Finishing Selection: Thermal Velvet Matte Lamination, Gloss Lamination, Spot UV, Gold Foil Stamping.
       * Quantity Slabs: 500, 1000, 2000, 5000, 10,000 units with automated unit pricing curves.
     * Edit Product Modal: Allows editing base rates, HSN codes, and GST tax percentages (12%, 18%).

7. **View 7: `viewPane_categories` (Product Category Hierarchy Manager)**
   * **Purpose:** Manage product grouping and taxonomy displayed on the customer storefront.
   * **Components:**
     * Categories Table: Category ID, Name, Slug, FontAwesome/Bootstrap Icon, Active Status.
     * Add/Edit Category Modal: Upload category banner image, set sort order, toggle storefront visibility.

8. **View 8: `viewPane_inventory` (Raw Materials & GSM Paper Stock Ledger)**
   * **Purpose:** Track bulk raw materials, paper reams, printing plates, and chemical supplies.
   * **Components:**
     * Paper Ream Counters:
       * 130 GSM Art Paper (Current Reams, Safety Minimum, Unit Cost)
       * 170 GSM Gloss Art Paper (Current Reams, Safety Minimum, Unit Cost)
       * 300 GSM Art Board (Current Sheets, Safety Minimum, Unit Cost)
       * 100 GSM Sunlit Bond (Current Reams, Safety Minimum, Unit Cost)
     * Press Consumables: CTP Aluminum Plates, Cyan/Magenta/Yellow/Black UV inks, Varnish barrels.
     * Low-Stock Automated Warning: Red warning pills appear when reams fall below threshold.
     * Material Adjustment Modal: Allows recording physical stock intake or manual wastage deductions.

9. **View 9: `viewPane_instock` (Instant Ready Stock Counter)**
   * **Purpose:** Over-the-counter sales management for ready-made packaging products.
   * **Components:**
     * Ready Stock Grid: Standard sweets packaging boxes, plain delivery bags, stock cash receipt books.
     * Instant Sale Decrement: 1-click counter sale deduction with instant receipt generation.

---

#### Department 3: Procurement & Vendor Relations
10. **View 10: `viewPane_purchases` (Inward Purchases & Procurement Ledger)**
    * **Purpose:** Inward raw material purchase register for accounting and inventory synchronization.
    * **Components:**
      * Purchase Orders Table: PO Number, Purchase Date, Supplier Name, Bill Invoice No., Raw Material Items, Total Amount (₹), Payment Status (Paid, Partial, Unpaid).
      * Create Inward Purchase Modal: Select supplier from dropdown, enter paper varieties purchased, quantities (reams/kg), tax invoice total, and upload vendor bill PDF/image.
      * Automated Stock Increment: Approving an inward purchase order automatically adds the received paper reams to `viewPane_inventory`.

11. **View 11: `viewPane_suppliers` (Vendor & Paper Mill Directory)**
    * **Purpose:** Maintain records of paper suppliers, ink manufacturers, and equipment providers.
    * **Components:**
      * Supplier Directory Table: Vendor Name, Contact Person, Phone, Email, GSTIN, Address, Payment Terms (30-day credit, Advance, Net 15).
      * Add/Edit Supplier Modal: Contact details and preferred transport carrier.
      * Purchase History Tab per Supplier: Shows all historical purchase orders linked to the selected vendor.

---

#### Department 4: Sales, CRM & B2B Partnerships
12. **View 12: `viewPane_customers` (Customer CRM & B2B GST Registry)**
    * **Purpose:** Client relationship management and corporate account records.
    * **Components:**
      * Customers Directory: Business Legal Name, Contact Person, Phone, Email, Delivery City, GSTIN, Lifetime Orders Count, Total Lifetime Spend (₹).
      * B2B Credit Ledger: Displays outstanding payment balances for commercial accounts.
      * Client Order History: 1-click popup showing all past orders placed by this customer.
      * Quick Communication: Direct buttons to call, email, or initiate a WhatsApp chat with pre-filled message text.

13. **View 13: `viewPane_agents` (Sales Agents & Promotional Coupon Engine)**
    * **Purpose:** Manage commission payouts for print brokers and generate promotional discounts.
    * **Components:**
      * Sales Agents Table: Agent Name, Referral Code, Phone, Commission % (e.g., 5%), Total Sales Generated (₹), Pending Payout (₹).
      * Coupon Code Manager: Create promotional coupon codes (e.g., `SIVAKASI10`), discount type (flat ₹ or %), minimum order value, and expiration date.

---

#### Department 5: Finance, Cloud Sync & Business Configuration
14. **View 14: `viewPane_sales` (Monthly GST Tax Register & Audit Reports)**
    * **Purpose:** Tax accounting and financial reporting for auditor/CA compliance.
    * **Components:**
      * Monthly Tax Overview: Total Taxable Turnover, Total CGST (9%), Total SGST (9%), Total IGST (18%), Total Gross Revenue.
      * B2B vs. B2C Sales Register: Segregates GST registered clients (B2B Tax Invoices) from retail walk-ins (B2C Retail Bills).
      * Export to Excel / CSV / TSV: Formatted specifically for direct upload or reference in GSTR-1 filings.

15. **View 15: `viewPane_sheet_bridge` (Google Sheets 2-Way Sync Bridge)**
    * **Purpose:** Direct two-way cloud synchronization between the application and Google Sheets.
    * **Components:**
      * Live Connection Status Card: Shows current Google Sheet URL, last synchronization timestamp, and connection health.
      * 1-Click "Pull Data from Google Sheet": Fetches latest rows from Google Sheets (tabs: `Products`, `Orders`, `Inventory`) and updates the local application state.
      * 1-Click "Push Local Database to Google Sheet": Uploads all new local orders and inventory changes to the connected Google Spreadsheet.
      * Auto-Sync Interval Selector: Off (Manual Only), Every 5 Minutes, Every 15 Minutes, Every 1 Hour.
      * Real-Time Synchronization Event Console: Live scrolling log displaying synced row counts, payload hashes, and HTTP response statuses.
      * Field Mapping Matrix: Visual display showing how local data fields map to Google Sheet columns (e.g., `order.id` → Column A, `customer.name` → Column B).

16. **View 16: `viewPane_settings` (Press & System Configuration)**
    * **Purpose:** Manage company legal profile, invoice formatting, payment details, and system backups.
    * **Components:**
      * Press Legal Profile: Sri Mahavishnu Colour Graphicz, Factory Address (Sivakasi, Tamil Nadu), Primary Phone, Business Email, GSTIN.
      * Payment Information: Bank Name, Account Number, IFSC Code, Branch, UPI ID string, UPI QR Code preview.
      * Invoice Serial Prefix: Custom invoice formatting (e.g., `SMCG-2026-XXXX`).
      * Bill Footer & Legal Terms: Custom text printed at the bottom of customer invoices.
      * Database Backup & Restore: 1-click button to download full database as encrypted JSON; file picker to restore database state.

---

### 3.2 Master Modals Catalog
All interactive dialogs are consolidated into the single portal DOM:
1. `#orderFormModal`: Create or modify an order with line items, finishing options, customer information, GST rate, and advance payment.
2. `#orderDetailModal`: Full inspection modal displaying production milestones, timeline, artwork download links, and internal production notes.
3. `#customProductModal`: Custom print specification builder (GSM, finish, dimension, quantity slab pricing).
4. `#categoryFormModal`: Add/edit category with slug, icon, and banner image.
5. `#purchaseFormModal`: Record inward paper purchase order, vendor selection, ream quantities, and bill total.
6. `#supplierFormModal`: Add/edit vendor profile, GSTIN, payment terms, and phone numbers.
7. `#agentFormModal`: Add/edit sales agent, commission rate, and referral code.
8. `#courierReceiptModal`: Printable shipping parcel label with recipient address, sender details, and parcel weight.
9. `#printableInvoiceModal`: Full-page A4 GST Tax Invoice formatted for thermal or laser printing, with 1-click PDF download via `html2pdf.js`.

---

## 4. Comprehensive Login Authentication & Security Architecture

Managing an entire enterprise print hub from a single portal requires a robust, defense-in-depth authentication system. The unified portal consolidates all security into a unified authentication gateway (`js/admin-auth.js`) that protects against unauthorized access while providing ergonomic, fast-floor access for production personnel.

### 4.1 Multi-Layered Authentication Mechanisms

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ UNIFIED LOGIN SECURITY GATEWAY (js/admin-auth.js)                                      │
├────────────────────────────────┬───────────────────────────────────────────────────────┤
│ PRIMARY AUTHENTICATION         │ FAST FLOOR ACCESS & 2-STEP VERIFICATION               │
│                                │                                                       │
│ 1. Supabase Cloud Auth         │ 3. 4-Digit Quick PIN Unlock                           │
│    • Email + Cryptographic     │    • Encrypted floor PIN for rapid machine-side       │
│      Password (Bcrypt/Argon2)  │      access between press runs.                       │
│    • Real-time JWT issuance    │    • Auto-lock after 5 incorrect attempts.           │
│                                │                                                       │
│ 2. Google Identity Services    │ 4. WebAuthn Biometric Authentication                  │
│    (GIS) One-Tap OAuth         │    • TouchID / FaceID / Fingerprint sensor support    │
│    • Instant verified login    │      via browser WebAuthn API.                        │
│      for authorized Google IDs │                                                       │
│      (srimahavishnutraders56@) │ 5. Session Inactivity Auto-Lock                       │
│                                │    • Automatically locks screen after 15 min of idle  │
└────────────────────────────────┴───────────────────────────────────────────────────────┘
```

#### Layer 1: Supabase Cloud Authentication (Primary)
* **Zero Hardcoded Passwords:** The old hardcoded passwords have been completely eradicated.
* **Cryptographic Verification:** User credentials are submitted directly to the Supabase Auth API endpoint over HTTPS.
* **Token Issuance:** Upon successful verification, Supabase issues a time-bounded JSON Web Token (JWT) stored securely in `sessionStorage`.
* **Authorized Whitelist:** Only pre-approved administrative emails are granted access:
  * `colourgraphiczdesigner@gmail.com` (Super Admin / Design Studio)
  * `srimahavishnutraders56@gmail.com` (Owner / Director)

#### Layer 2: Google Identity Services (GIS) One-Tap OAuth
* Embedded GIS library (`https://accounts.google.com/gsi/client`) initializes automatically.
* When an authorized user visits the portal on a verified browser, Google One-Tap renders a prompt allowing instant, 1-click authentication without manually typing credentials.
* The returned Google ID Token (JWT) is verified to match the authorized administrator email whitelist before granting access.

#### Layer 3: 4-Digit Quick PIN & WebAuthn Biometric Fast Unlock
* On physical press floor workstations or tablets, typing long email passwords repeatedly is inefficient.
* Once the primary session is authenticated, the user can configure a local **4-Digit Floor PIN** or enable **WebAuthn Biometrics** (Touch ID, Face ID, Windows Hello, or Android Fingerprint).
* If the user steps away from the terminal, the screen locks; returning staff can unlock the dashboard in under two seconds using their fingerprint or 4-digit PIN.

#### Layer 4: Inactivity Auto-Lock & Session Termination
* An idle event timer tracks mouse movement, keypresses, and touch interactions.
* If no activity is detected for **15 minutes**, the dashboard automatically dims and displays the security lock overlay.
* Clicking "Logout" immediately purges all tokens from `localStorage`, `sessionStorage`, and memory, terminating the Supabase session and redirecting to the storefront.

---

### 4.2 Role-Based Access Control (RBAC) Permissions Matrix

The unified dashboard dynamically adapts its sidebar and view panes based on the logged-in user's role:

| Feature / Workspace Pane | Super Admin (Owner / Director) | Production Manager (Press Supervisor) | Dispatch & Logistics Officer | Accountant / Billing Cashier | Sales Agent / Front Desk |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **⚡ Command Center (`dashboard`)** | Full Access | Full Access | Summary Only | Summary Only | Summary Only |
| **📦 Active Orders (`orders`)** | Full Access | Status Update Only | View Only | View & Bill | Create & View |
| **🏭 Kanban Production (`production`)**| Full Access | Full Access | Read-Only | Hidden | Hidden |
| **🚚 Dispatch Hub (`dispatch`)** | Full Access | View Only | Full Access | Read-Only | Hidden |
| **🕒 Order History (`order-history`)** | Full Access | View Only | View Only | Full Access | View Own Clients |
| **🏷️ Products & Specs (`products`)** | Full Access | View Specs Only | Hidden | View Pricing | Calculate Specs |
| **🗂️ Categories (`categories`)** | Full Access | Hidden | Hidden | Hidden | Hidden |
| **📦 Paper & GSM Stock (`inventory`)** | Full Access | Full Access (Deduct) | Hidden | View Costs | Hidden |
| **⚡ Ready Instock (`instock`)** | Full Access | Full Access | View Only | Sell / Counter | Sell / Counter |
| **📥 Inward Purchases (`purchases`)** | Full Access | Inward Receive Only | Hidden | Full Access | Hidden |
| **🚛 Suppliers Directory (`suppliers`)**| Full Access | View Contact Only | View Transport | Full Access | Hidden |
| **👥 Customer CRM (`customers`)** | Full Access | View Contact Only | View Address | Full Access | View / Add Client |
| **🤝 Agents & Coupons (`agents`)** | Full Access | Hidden | Hidden | Commission Payout | View Own Code |
| **📊 GST Sales & Tax (`sales`)** | Full Access | Hidden | Hidden | Full Access | Hidden |
| **🔄 Sheets 2-Way Sync (`sheet-bridge`)**| Full Access | Hidden | Hidden | Sync Only | Hidden |
| **⚙️ Press Settings (`settings`)** | Full Access | Hidden | Hidden | Hidden | Hidden |

---

### 4.3 API Request Authorization & Security Guard Flow

All backend API communication (`/api/*`) is secured using Bearer token verification:
1. **Initial Page Load:** The page checks for an active session token in `sessionStorage`.
2. **If No Token Exists:** The `.admin-auth-overlay` is locked in place, preventing any DOM interaction or inspect-element tampering.
3. **If Token Exists:** A background heartbeat request is made to `/api/auth/session` with `Authorization: Bearer <token>`.
4. **Backend Verification:** The server validates the token signature and expiration. If valid, the overlay slides away with a smooth fade, and the dashboard initializes.
5. **Request Headers:** Every subsequent AJAX request (`fetch` / `axios`) automatically appends:
   ```javascript
   headers: {
     'Authorization': `Bearer ${adminToken}`,
     'Content-Type': 'application/json'
   }
   ```
6. **Token Expiry (401 Unauthorized):** If the backend returns HTTP 401, the client immediately clears session storage, halts background auto-polling, and redisplays the login overlay.

---

## 5. Technical Migration & Step-by-Step Execution Plan

```
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│ PHASED MIGRATION TIMELINE                                                                      │
├───────────────────┬───────────────────┬───────────────────┬───────────────────┬────────────────┤
│ PHASE 1: MARKUP   │ PHASE 2: JS LOGIC │ PHASE 3: ROUTING  │ PHASE 4: SECURITY │ PHASE 5: QA    │
│ Port missing HTML │ Unify state store │ Set 301 redirects │ Enforce single    │ End-to-end     │
│ panes & modals    │ & event handlers  │ for /pages/admin  │ auth gateway      │ testing of all │
│ into orders-dash  │ into single file  │ in vite.config.ts │ & RBAC filtering  │ 16 view panes  │
└───────────────────┴───────────────────┴───────────────────┴───────────────────┴────────────────┘
```

### Phase 1: DOM Markup Consolidation (`pages/orders-dashboard.html`)
1. **Update Collapsible Sidebar (`#dashboardSidebar`):**
   * Add grouped navigation headers: *OPERATIONS*, *CATALOG & INVENTORY*, *PROCUREMENT & B2B*, *FINANCE & INTEGRATION*.
   * Ensure all 16 navigation items have corresponding `data-section` attributes matching the view IDs.
2. **Port Missing View Panes from `admin.html`:**
   * Extract `#tabPaneSheetBridge` → Inject into `orders-dashboard.html` as `#viewPane_sheet_bridge`.
   * Extract `#tabPaneInventory` → Inject as `#viewPane_inventory`.
   * Extract `#tabPanePurchases` → Inject as `#viewPane_purchases`.
   * Extract `#tabPaneSuppliers` → Inject as `#viewPane_suppliers`.
   * Extract `#tabPaneCategories` → Inject as `#viewPane_categories`.
   * Extract `#tabPaneInstock` → Inject as `#viewPane_instock`.
   * Extract `#tabPaneSales` → Inject as `#viewPane_sales`.
   * Extract `#tabPaneAgents` → Inject as `#viewPane_agents`.
   * Extract `#tabPaneSettings` → Inject as `#viewPane_settings`.
3. **Port Missing Modals:**
   * Extract `#categoryFormModal`, `#purchaseFormModal`, `#supplierFormModal`, and `#agentFormModal` from `admin.html` and append them before the closing `</body>` tag of `orders-dashboard.html`.

### Phase 2: JavaScript Logic & State Convergence (`js/orders-dashboard.js`)
1. **Import Shared Engines:**
   * Import `sheetsBridge` from `js/sheets-bridge.js`.
   * Import `adminAuth`, `wireAdminAuthOverlay` from `js/admin-auth.js`.
   * Import `printableInvoiceModal` from `js/printable-invoice-modal.js`.
2. **Implement Unified State Store:**
   ```javascript
   const UnifiedOperationsStore = {
     orders: [],
     products: [],
     categories: [],
     inventory: { reams: {}, plates: 0, inkCans: {} },
     purchases: [],
     suppliers: [],
     customers: [],
     agents: [],
     settings: {},
     sheetsSync: { lastSyncTime: null, isSyncing: false }
   };
   ```
3. **Enhance Navigation Switcher (`switchSection(sectionId)`):**
   * Support all 16 section IDs.
   * Update browser URL hash (`window.location.hash = sectionId`) so bookmarking and page refreshes maintain the current tab.
   * Trigger lazy loading and auto-refresh for the selected tab (e.g., re-verifying Google Sheets connection status when opening `#sheet-bridge`).
4. **Wire Reactive Event Bus:**
   * When an order enters "In Press", automatically deduct corresponding paper reams from `#viewPane_inventory`.
   * When a purchase order is created in `#viewPane_purchases`, automatically increment the paper stock in `#viewPane_inventory`.
   * When Google Sheets 2-way sync completes, invoke `renderAllPanes()` to refresh every table simultaneously.

### Phase 3: Route Canonicalization & HTTP 301 Redirection (`vite.config.ts`)
1. **Configure Middleware Redirection:**
   * Add middleware to `vite.config.ts`:
     ```typescript
     server.middlewares.use((req, res, next) => {
       const url = req.url?.split('?')[0];
       if (url === '/admin' || url === '/admin/' || url === '/pages/admin.html') {
         res.writeHead(301, { Location: '/pages/orders-dashboard.html' });
         res.end();
         return;
       }
       next();
     });
     ```
2. **Update Build Rollup Options:**
   * Point `/admin` and `/dashboard` aliases to `pages/orders-dashboard.html`.
   * Remove `admin.html` from build bundle once redirected.
3. **Update Storefront Internal Navigation:**
   * Update any administrative links in header/footer to point to `/pages/orders-dashboard.html`.

### Phase 4: Quality Assurance & Verification Checklist
* [ ] Verify single login modal authenticates via Supabase Auth.
* [ ] Verify 4-Digit Quick PIN locks and unlocks the screen properly.
* [ ] Verify all 16 view panes render cleanly without console errors.
* [ ] Verify Google Sheets 2-Way Sync Bridge executes Pull and Push actions with live status feedback.
* [ ] Verify creating an Inward Purchase increments the Paper GSM stock ledger.
* [ ] Verify advancing an Order through Kanban stages updates status and triggers courier dispatch.
* [ ] Verify Printable Invoice generates compliant GST Tax Invoice with correct QR UPI code.
* [ ] Verify visiting `/pages/admin.html` in browser automatically redirects to `/pages/orders-dashboard.html`.

---

## 6. Business Value & Operational ROI

By executing this single-dashboard architectural plan:
1. **100% Elimination of Redundant Work:** Press managers never have to enter data twice or cross-reference two browser windows.
2. **Instant Team Alignment:** Front desk staff, offset press technicians, and dispatch handlers all operate on the exact same live database state.
3. **Bulletproof Data Integrity:** Real-time synchronization between local storage, Supabase PostgreSQL, and Google Sheets ensures zero missing order rows.
4. **Faster Turnaround Times:** Integrated custom print spec calculations and 1-click courier label printing reduce pre-press and dispatch latency by an estimated 35%.
5. **Modern Security Standard:** Strict cryptographic tokens and multi-factor floor PINs protect company sales data, customer GSTIN records, and bank information.
