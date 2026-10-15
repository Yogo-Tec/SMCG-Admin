# Master Architectural Plan & Technical Blueprint
## Merging `admin.html` and `orders-dashboard.html` into a Single Unified Orders & Operations Portal

**Document Version:** 1.0.0  
**Target Unified Route:** `/pages/orders-dashboard.html` (Canonical Alias: `/admin` and `/dashboard`)  
**Status:** Approved Architectural Blueprint  
**Organization:** Sri Mahavishnu Colour Graphicz - Sivakasi Print Hub  

---

## 1. Executive Summary & Problem Definition

### 1.1 The Current Dual-Portal Dilemma
Currently, the application codebase contains two separate administrative pages that create confusion, operational fragmentation, and data synchronization overhead:

1. **`pages/admin.html` ("Google Sheets Business Store Manager"):**
   - Built around classic tab navigation (`admin-tab-nav`).
   - Strong focus on raw material inventory (GSM paper stock, plate counters), raw material inward purchases, supplier directory, category CRUD, sales GST tax register, and Google Sheets 2-way synchronization (`#tabPaneSheetBridge`).
   - Weaknesses: Lacks visual Kanban production floor tracking, lacks custom print specifications calculation modal, has older styling, and lacks mobile-optimized responsive navigation.

2. **`pages/orders-dashboard.html` ("Ecommerce & Sales Dashboard / Orders Hub"):**
   - Built around modern responsive layout: collapsible desktop sidebar (`aside.dashboard-sidebar`), top capsule navigation (`#topCapsuleNav`), mobile bottom nav (`#mobileBottomNav`), executive metrics header, and real-time database production alert tray.
   - Strong focus on full order lifecycle (New → Confirmed → Proofing/Pre-Press → In Press → Post-Press QC → Dispatch → Delivered), custom print specification builder, courier LR tracking, customer CRM, and invoice generation.
   - Weaknesses: Currently lacks the deep Google Sheets 2-Way Sync Bridge interface, raw material purchase ledger, paper GSM inventory counters, supplier directory, category hierarchy manager, and agent/coupon discount manager from `admin.html`.

### 1.2 The Unified Vision: "Single Orders-Dashboard Portal"
Instead of forcing administrators and press operators to switch between two browser tabs:
- **`pages/orders-dashboard.html`** is established as the **Single Sovereign Operations Portal**.
- All essential operational capabilities from `admin.html` (Google Sheets Bridge, Inward Purchases, Paper Stock/GSM Inventory, Suppliers, Categories, Agents, and GST Registers) are consolidated directly into `orders-dashboard.html`.
- Legacy URL routes (`/pages/admin.html`, `/admin.html`, `/admin`) are redirected seamlessly with HTTP 301 to `/pages/orders-dashboard.html`.
- A unified controller architecture eliminates duplicate JavaScript event listeners, shared state inconsistencies, and double authentication checks.

---

## 2. Granular Feature Inventory & Consolidation Matrix

The table below maps every single administrative capability across both portals and defines its target implementation in the unified portal:

| Capability / Module | In `admin.html` | In `orders-dashboard.html` | Consolidation Decision & Target Destination in Unified Portal | Backend Data Layer & Endpoint |
| :--- | :---: | :---: | :--- | :--- |
| **Executive Overview / KPI Strip** | Basic KPI tiles | Modern Summary Header Card with Revenue, Volume, AOV & Live indicators | **Keep & Enhance Orders Dashboard Summary Header**. Add live stock alerts and pending proofs counter. | `/api/orders`, `/api/inventory` |
| **Active Orders Management** | Tabular list | Interactive filterable table + quick status action pills | **Adopt Orders Dashboard implementation** (`#viewPane_orders`) with search, filter by status, and batch actions. | `/api/orders` |
| **Kanban Production Floor** | ❌ None | 5-stage drag/move Kanban board | **Retain Orders Dashboard implementation** (`#viewPane_production`): Pre-Press, Offset Printing, Lamination/Die-Cut, QC, Ready. | `/api/orders` (status transitions) |
| **Completed Order History** | Tabular archive | Paginated historical log with date ranges | **Retain Orders Dashboard implementation** (`#viewPane_order_history`) with CSV export and printable invoice triggers. | `/api/orders?status=Delivered,Cancelled` |
| **Products & Custom Specs** | Standard CRUD table | Custom Specs Modal (GSM, Finish, Coating, Qty pricing) | **Merge into unified Products workspace** (`#viewPane_products`): Combines instant product catalog list with custom print job spec calculator. | `/api/products` |
| **Category Management** | Full category table & create modal | ❌ Missing | **Migrate from `admin.html`** into Catalog section (`#viewPane_categories`). Allows adding/editing print categories & banner images. | `/api/categories` |
| **Raw Material & GSM Paper Stock** | Ream counters, GSM weights, plate & ink alerts | Basic stock indicator | **Migrate from `admin.html`** into Inventory section (`#viewPane_inventory`). Tracks 130 GSM, 170 GSM, 300 GSM Art Board, plates, ink cans, reorder warnings. | `/api/inventory` |
| **Instant Ready Stock (Instock)** | Quick dispatch counter | ❌ Missing | **Migrate from `admin.html`** (`#viewPane_instock`). Immediate counter stock for pre-printed boxes, standard bills, and bags. | `/api/inventory/instock` |
| **Inward Purchases (Procurement)** | Full PO register with supplier bills & totals | ❌ Missing | **Migrate from `admin.html`** (`#viewPane_purchases`). Inward paper purchase orders, bill numbers, payment terms, and vendor balances. | `/api/purchases` |
| **Suppliers & Vendor Directory** | Vendor names, GSTIN, contacts, payment terms | ❌ Missing | **Migrate from `admin.html`** (`#viewPane_suppliers`). Manage paper mills, ink distributors, die-makers, plate suppliers. | `/api/suppliers` |
| **Customer CRM & B2B GST Registry** | Basic customer list | Advanced customer profiles with total spend and order counts | **Adopt Orders Dashboard implementation** (`#viewPane_customers`) with GSTIN validation and B2B credit ledger. | `/api/customers` |
| **Dispatch Hub & Courier Logistics** | ❌ Missing | LR number, transporter (VRL, SRS, Couriers), parcel weight | **Retain Orders Dashboard implementation** (`#viewPane_dispatch`). Real-time tracking of ready orders awaiting transport. | `/api/orders/dispatch` |
| **Sales & GST Tax Register** | Monthly GST tax register (CGST, SGST, IGST) | Basic sales revenue graphs | **Merge into Reports & Finance workspace** (`#viewPane_reports` / `#viewPane_sales`): GST-ready monthly report for auditor/CA. | `/api/orders/tax-summary` |
| **Agents & Coupon Discount Engine** | Agent commissions, referral codes, coupon discounts | ❌ Missing | **Migrate from `admin.html`** (`#viewPane_agents`). B2B agent referral commission tracking and coupon code generator. | `/api/agents`, `/api/coupons` |
| **Google Sheets 2-Way Sync Bridge** | Full UI with sync status, field mapping, pull/push | ❌ Backend script only | **Migrate full UI from `admin.html`** into Settings & Integrations (`#viewPane_sheet_bridge`). 1-click push/pull, webhook URL config, real-time sync log. | `/api/sheets-sync` & `sheets-bridge.js` |
| **Press & Bill Configuration** | GSTIN, bank details, QR UPI, invoice prefix | Partial billing settings | **Consolidate into unified Settings workspace** (`#viewPane_settings`): Press name, GSTIN, Bank NEFT, UPI ID, terms & conditions. | `DEFAULT_BILL_SETTINGS` & `/api/settings` |
| **Real-time Production Alerts** | Static counts | Dynamic database alerts for overdue jobs & stock shortages | **Adopt Orders Dashboard alert system** with real-time recalculation upon order status change. | Local reactive event bus |
| **Authentication & Access Security** | Supabase Auth + 2-step OTP overlay | Duplicate Auth overlay | **Consolidate into single shared `admin-auth.js` session guard**. Protects the single unified portal. | Supabase Auth & SessionStorage |

---

## 3. Unified Navigation & Information Hierarchy

### 3.1 Portal Layout Architecture
The unified portal will feature a modern, responsive layout that maintains high ergonomic productivity on both multi-monitor desktop production desks and mobile press-floor tablets:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ TOP APP BAR: Brand Logo | Global Search (Orders/Customers/SKUs) | Sheets Live Sync | Dynamic Alert Tray | Profile │
├────────────────────────┬───────────────────────────────────────────────────────────────────────────────┤
│ COLLAPSIBLE SIDEBAR    │ MAIN DYNAMIC WORKSPACE (Responsive Single Page Application)                   │
│                        │                                                                               │
│ [OPERATIONS]           │ ┌───────────────────────────────────────────────────────────────────────────┐ │
│ • ⚡ Dashboard         │ │ MASTER EXECUTIVE SUMMARY STRIP                                            │ │
│ • 📦 Active Orders     │ │ Total Sales Revenue | Current Orders Volume | Active Press Jobs | AOV     │ │
│ • 🏭 Production Floor  │ └───────────────────────────────────────────────────────────────────────────┘ │
│ • 🚚 Dispatch Hub      │                                                                               │
│ • 🕒 Order History     │ ┌───────────────────────────────────────────────────────────────────────────┐ │
│                        │ │ ACTIVE VIEW PANE (Smooth CSS fade-in transition, zero reload)             │ │
│ [CATALOG & INVENTORY]  │ │                                                                           │ │
│ • 🏷️ Products & Specs  │ │ Examples:                                                                 │ │
│ • 🗂️ Categories        │ │ - Interactive Order Kanban with drag-and-drop status stages              │ │
│ • 📦 Paper & GSM Stock │ │ - Paper Stock & Ream Inventory with low-stock reorder warnings            │ │
│ • ⚡ Instock Ready     │ │ - Google Sheets 2-Way Sync Bridge with real-time status log               │ │
│                        │ │ - Inward Purchase Orders & Raw Material Supplier Invoices                 │ │
│ [PROCUREMENT & B2B]    │ │                                                                           │ │
│ • 📥 Inward Purchases  │ └───────────────────────────────────────────────────────────────────────────┘ │
│ • 🚛 Suppliers         │                                                                               │
│ • 👥 Customers & B2B   │                                                                               │
│ • 🤝 Agents & Coupons  │                                                                               │
│                        │                                                                               │
│ [FINANCE & INTEGRATION]│                                                                               │
│ • 📊 GST Sales & Tax   │                                                                               │
│ • 🔄 Sheets Sync Bridge│                                                                               │
│ • ⚙️ Press & Invoice   │                                                                               │
│                        │                                                                               │
├────────────────────────┴───────────────────────────────────────────────────────────────────────────────┤
│ MOBILE BOTTOM CAPSULE: [Dashboard]  [Orders]  [Production]  [Inventory]  [More...]                     │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Departmental Workspace Grouping
The sidebar menu is categorized into four clear business operations departments:

1. **Operations & Fulfillment:**
   - `dashboard`: Quick executive command center with live sales, urgent press jobs, and stock alerts.
   - `orders`: Master order register with filter pills (All, Unpaid, In Press, Ready, Urgent) and batch updates.
   - `production`: 5-column Kanban board for press technicians (Pre-Press Proofing, Offset Press, Finishing, QC, Ready).
   - `dispatch`: Courier LR tracking, parcel weights, transporter selection, and delivery dispatch slips.
   - `order-history`: Archive of completed and delivered orders with invoice downloads.

2. **Catalog & Press Stock:**
   - `products`: Product catalog listing and dynamic custom specification pricing engine.
   - `categories`: Category hierarchy manager with image badges and visibility toggles.
   - `inventory`: Raw materials inventory (130 GSM Art Paper, 300 GSM Board, 100 GSM Sunlit Bond, plates, UV ink, varnish).
   - `instock`: Ready-made products available for immediate counter pickup.

3. **Procurement & Relationships:**
   - `purchases`: Inward raw material purchases ledger with bill attachments and vendor payment tracking.
   - `suppliers`: Vendor directory (Paper mills, ink suppliers, plate providers, transporters) with GSTIN and contacts.
   - `customers`: Customer CRM with purchase history, GSTIN, B2B credit limits, and WhatsApp dispatch trigger.
   - `agents`: Sales agents, commission calculations, and marketing discount coupons.

4. **Finance, Cloud Sync & Configuration:**
   - `sales`: Monthly GST tax report (B2B Tax Invoices, B2C Retail Invoices, CGST, SGST, IGST totals).
   - `sheet-bridge`: Google Sheets 2-Way Live Sync Bridge (credentials, push/pull actions, auto-sync intervals).
   - `settings`: Press configuration, bill headers, bank details, QR UPI code, terms and conditions.

---

## 4. Technical Migration & Implementation Blueprint

### Phase 1: DOM & Layout Consolidation (`pages/orders-dashboard.html`)
1. **Sidebar Navigation Update:**
   - Expand `dashboardSidebar` in `orders-dashboard.html` to include the complete set of departmental links with unique `data-section` attributes:
     - `dashboard`, `orders`, `production`, `dispatch`, `order-history`
     - `products`, `categories`, `inventory`, `instock`
     - `purchases`, `suppliers`, `customers`, `agents`
     - `sales`, `sheet-bridge`, `settings`
2. **Port Missing View Panes from `admin.html` into `orders-dashboard.html`:**
   - `#viewPane_categories`: Port categories table, category form modal, and image preview.
   - `#viewPane_inventory`: Port the GSM paper stock counters, raw material threshold alerts, and reorder triggers.
   - `#viewPane_instock`: Port the instant stock grid with quick deduction buttons.
   - `#viewPane_purchases`: Port inward purchase order table, supplier dropdown selector, and bill total calculation.
   - `#viewPane_suppliers`: Port supplier contact cards, GSTIN records, and phone links.
   - `#viewPane_agents`: Port sales agent commission ledger and discount coupon creation modal.
   - `#viewPane_sales`: Port the GST tax invoice register and monthly export table.
   - `#viewPane_sheet_bridge`: Port the entire interactive Google Sheets Connection panel (`#tabPaneSheetBridge`):
     - Active Google Sheet URL display & edit field.
     - 1-Click "Pull Data from Google Sheet" button.
     - 1-Click "Push Local Database to Google Sheet" button.
     - Auto-Sync interval toggle (5m, 15m, 1h, Manual).
     - Field synchronization mapping matrix.
     - Real-time sync log console.
3. **Modal Consolidation:**
   - Ensure all necessary administration modals are present in `orders-dashboard.html`:
     - `#orderFormModal` & `#orderDetailModal` (Existing in orders-dashboard).
     - `#customProductModal` (Existing in orders-dashboard).
     - `#categoryFormModal` (Ported from admin.html).
     - `#purchaseFormModal` (Ported from admin.html).
     - `#supplierFormModal` (Ported from admin.html).
     - `#agentFormModal` (Ported from admin.html).
     - `#printableInvoiceModal` (Already shared via `printable-invoice-modal.js`).

### Phase 2: JavaScript Controller Architecture Convergence
1. **Unify `js/admin-controller.js` and `js/orders-dashboard.js`:**
   - Create a consolidated controller module or integrate the `sheetsBridge` methods directly into `js/orders-dashboard.js`.
   - Implement a unified state store:
     ```javascript
     const UnifiedOperationsStore = {
       orders: [],
       products: [],
       categories: [],
       inventory: [],
       purchases: [],
       suppliers: [],
       customers: [],
       agents: [],
       settings: {},
       syncStatus: { lastSynced: null, inProgress: false }
     };
     ```
2. **Unified Navigation Switcher:**
   - Update `switchSection(sectionId)` in `js/orders-dashboard.js` to handle all 15 view sections smoothly:
     - Toggles `active` class on corresponding sidebar link and mobile capsule link.
     - Removes `d-none` from targeted `#viewPane_${sectionId}` and adds `d-none` to all other view panes.
     - Updates browser URL hash (`#sectionId`) without page reloading so refresh stays on the same tab.
     - Triggers lazy-loading or data refresh for that specific tab (e.g. refreshing sheet sync status or inventory alerts).
3. **Unified Real-time Event Bus:**
   - When an order changes status to "Production", automatically deduct the corresponding paper stock from `#viewPane_inventory`.
   - When an inward purchase is marked "Received", automatically increment the raw material stock.
   - When Google Sheets sync completes, update all view panes simultaneously.

### Phase 3: Backend API & Data Persistence Unification
1. **Centralize API Endpoints in `vite.config.ts`:**
   - `/api/orders`: Unified order CRUD, status changes, and Kanban position updates.
   - `/api/products`: Full product catalog CRUD with custom print spec pricing.
   - `/api/categories`: Category CRUD with slug and banner image management.
   - `/api/inventory`: Paper stock GSM reams, plates, and ink counters with low-stock warnings.
   - `/api/purchases`: Raw material inward purchase orders and vendor billing records.
   - `/api/suppliers`: Vendor database with GSTIN, address, and contact numbers.
   - `/api/customers`: Customer profiles, B2B GSTIN records, and order histories.
   - `/api/agents`: Referral agent commissions and discount coupon codes.
   - `/api/sheets-sync`: 2-way Google Apps Script webhook integration for bidirectional sync.
   - `/api/settings`: Business profile, GSTIN, UPI ID, bank details, and invoice serial formatting.
2. **Storage Synchronization Hierarchy:**
   - **Primary:** Supabase PostgreSQL database tables (or local persistent JSON store during local testing).
   - **Secondary / Backup:** Google Sheets 2-way sync bridge (for accounting and spreadsheet view).
   - **Client Cache:** Browser SessionStorage & LocalStorage for instant UI responsiveness.

### Phase 4: URL Redirection & Routing Clean-Up
1. **Canonical Administrative URL:**
   - `/pages/orders-dashboard.html` is the canonical administrative document.
   - Configure clean route aliases in `vite.config.ts`:
     - Requests to `/admin`, `/admin/`, or `/pages/admin.html` receive an instant HTTP 301 permanent redirect to `/pages/orders-dashboard.html`.
     - Requests to `/dashboard` or `/orders-dashboard` serve `/pages/orders-dashboard.html`.
2. **Update Internal Links:**
   - Replace any lingering `<a href="/pages/admin.html">` links throughout the app to point to `/pages/orders-dashboard.html`.
   - Update `rollupOptions.input` in `vite.config.ts` to retire `admin.html` as a separate build input once redirected.
3. **Deprecate & Remove `pages/admin.html`:**
   - Once all panes, modals, and scripts are fully merged and tested in `orders-dashboard.html`, replace `pages/admin.html` with a clean HTML redirect stub or remove it entirely in favor of server-level 301 redirection.

---

## 5. Security & Role-Based Access Control (RBAC)

In the unified portal, security is enforced through a single, fortified authentication gateway:
1. **Single Entry Authentication (`js/admin-auth.js`):**
   - Eliminates duplicate login overlays.
   - Verifies credentials directly against Supabase Auth (or authorized environment administrator credentials).
   - Generates and verifies time-limited 4-digit cryptographic session OTPs.
   - Stores authenticated session securely in `sessionStorage` with automatic expiry timeout.
2. **Role-Based Tab Visibility:**
   - **Super Admin (Business Owner / Sri Mahavishnu):** Full access to all 15 workspaces, settings, Google Sheets bridge, financial tax reports, and purchase ledgers.
   - **Production Manager (Press Floor Operator):** Access restricted to:
     - Dashboard Overview, Active Orders, Kanban Production Floor, Inventory (GSM Stock), and Ready Instock.
     - Financial settings, Sheets sync URL configuration, and agent commissions hidden.
   - **Dispatch & Logistics Officer:** Access restricted to:
     - Orders Hub, Dispatch Hub (Courier LR tracking), and Order History.
   - **Front Desk / Billing Cashier:** Access restricted to:
     - New Orders, Custom Spec Pricing Calculator, Invoicing, and Customer CRM.

---

## 6. Implementation Checklist & Phased Execution

```
[ ] Phase 1: Structure & Markup (pages/orders-dashboard.html)
    [x] Verify existing orders-dashboard.html layout and sidebar
    [ ] Add departmental section headers and navigation links to dashboardSidebar
    [ ] Port tabPaneCategories from admin.html -> viewPane_categories
    [ ] Port tabPaneInventory from admin.html -> viewPane_inventory
    [ ] Port tabPaneInstock from admin.html -> viewPane_instock
    [ ] Port tabPanePurchases from admin.html -> viewPane_purchases
    [ ] Port tabPaneSuppliers from admin.html -> viewPane_suppliers
    [ ] Port tabPaneAgents from admin.html -> viewPane_agents
    [ ] Port tabPaneSales from admin.html -> viewPane_sales
    [ ] Port tabPaneSheetBridge from admin.html -> viewPane_sheet_bridge
    [ ] Port missing modal dialogs (Category, Purchase, Supplier, Agent)

[ ] Phase 2: Controller & Logic Consolidation (js/orders-dashboard.js)
    [ ] Import sheetsBridge & normalizeOrderRecord from sheets-bridge.js
    [ ] Implement unified state store for orders, products, inventory, purchases, suppliers, sheets
    [ ] Extend switchSection() handler to support all 15 view sections with smooth tabs and URL hashes
    [ ] Wire Google Sheets 2-way sync bridge controls (Pull, Push, Auto-Sync)
    [ ] Wire Inward Purchase creation, calculation, and stock increment
    [ ] Wire Raw Material & GSM Paper Stock deduction and reorder alerts
    [ ] Wire Category CRUD and Supplier management handlers

[ ] Phase 3: Server & Route Convergence (vite.config.ts)
    [ ] Verify all backend endpoints (/api/purchases, /api/suppliers, /api/inventory, /api/sheets-sync)
    [ ] Add 301 HTTP redirection from /pages/admin.html and /admin to /pages/orders-dashboard.html
    [ ] Update rollupOptions.input to prioritize orders-dashboard.html

[ ] Phase 4: Validation & Quality Assurance
    [ ] Test complete order lifecycle: New -> Production -> Dispatch -> Delivered
    [ ] Test Google Sheets 2-way synchronization from the unified dashboard
    [ ] Test Inward Purchase creation and paper stock level updates
    [ ] Test responsive layout on desktop (1920x1080), tablet (768px), and mobile (375px)
    [ ] Verify zero console errors, zero duplicate scripts, and clean compilation
```

---

## 7. Summary of Expected Business & Operational Benefits

1. **Zero Context Switching:** Press operators no longer need to jump between two different web pages to check paper stock, verify proofing, and dispatch finished parcels.
2. **Single Source of Truth:** Orders, raw material inventory, and Google Sheets remain 100% in sync without conflicting state or divergent local storage caches.
3. **Clean Codebase:** Retires over 2,800 lines of duplicated HTML and controller code, reducing bundle size and speeding up page load times.
4. **Enhanced Security:** Single fortified authentication gateway with Supabase and secure 2-step verification, eliminating orphan login routes.
