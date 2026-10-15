# Unified Admin Panel Blueprint & Structural Specification
## Sri Mahavishnu Colour Graphicz - Sovereign Business & Production Portal

**Document Reference:** `docs/ADMIN_PANEL_STRUCTURED_BLUEPRINT.md`  
**Target Unified App Path:** `/pages/orders-dashboard.html`  
**System Title:** Single Unified Admin & Production Operations Portal  
**Status:** Canonical Visual & Technical Blueprint  

---

## 1. Visual Layout Blueprint (Wireframe Architecture)

The Unified Admin Panel is structured into a modern, 4-tier responsive enterprise layout:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 1. TOP COMMAND BAR (Persistent Header - Fixed 64px)                                                                   │
│ [☰ Toggle] [🖨️ Sri Mahavishnu Admin] | [🔍 Global Search: Orders / Clients / GSM / Bills...]                           │
│ Status: [🟢 Database: Supabase Live] [📊 Sheets: Auto-Sync On] | [🔔 Alerts (3)] [⚡ Quick Action] [👤 Super Admin ▾]    │
├──────────────────────────┬─────────────────────────────────────────────────────────────────────────────────────────────┤
│ 2. COLLAPSIBLE SIDEBAR   │ 3. MASTER SUMMARY KPI STRIP (Dynamic 4-Card Overview)                                       │
│ (260px Fixed / 72px Mini)│ ┌───────────────────┐ ┌───────────────────┐ ┌───────────────────┐ ┌───────────────────┐     │
│                          │ │ 💰 Today's Sales  │ │ 📦 Active Orders  │ │ 🏭 In Press Run   │ │ ⚠️ Low Stock Reams│     │
│ 📁 OPERATIONS            │ │ ₹1,24,500 (+18%)  │ │ 42 Jobs Queued    │ │ 18 Offset Runs    │ │ 3 GSM Alert Items │     │
│  ├ ⚡ Command Center     │ └───────────────────┘ └───────────────────┘ └───────────────────┘ └───────────────────┘     │
│  ├ 📦 Active Orders      │                                                                                             │
│  ├ 🏭 Kanban Floor       │ 4. ACTIVE WORKSPACE CONTAINER (Zero-Reload SPA View Panes)                                  │
│  ├ 🚚 Dispatch & Courier │ ┌─────────────────────────────────────────────────────────────────────────────────────────┐ │
│  └ 🕒 Orders History     │ │ [TAB CONTROLS & FILTER TOOLBAR]                                                         │ │
│                          │ │ [All] [Pending] [In Press] [Ready] | [🔍 Search] [📅 Date] [📋 Copy TSV] [📥 Export]     │ │
│ 📁 CATALOG & STOCK       │ │─────────────────────────────────────────────────────────────────────────────────────────│ │
│  ├ 🏷️ Products & Specs   │ │                                                                                         │ │
│  ├ 🗂️ Categories         │ │                     DYNAMIC ACTIVE PANE CONTENT RENDERING AREA                          │ │
│  ├ 📦 GSM Paper Stock    │ │                                                                                         │ │
│  └ ⚡ Ready Counter Stock│ │  (E.g., Kanban Columns, Split-Screen Orders Table, Paper Reams Ledger,                  │ │
│                          │ │   Google Sheets Sync Monitor, Monthly GST Tax Invoices, or System Settings)             │ │
│ 📁 PROCUREMENT & CRM     │ │                                                                                         │ │
│  ├ 📥 Inward Purchases   │ │                                                                                         │ │
│  ├ 🚛 Suppliers Register │ │                                                                                         │ │
│  ├ 👥 Customer Directory │ │                                                                                         │ │
│  └ 🤝 Agents & Discounts │ │                                                                                         │ │
│                          │ └─────────────────────────────────────────────────────────────────────────────────────────┘ │
│ 📁 FINANCE & INTEGRATION │                                                                                             │
│  ├ 📊 GST Sales & Tax    │                                                                                             │
│  ├ 🔄 Sheets 2-Way Sync  │                                                                                             │
│  └ ⚙️ Press Settings     │                                                                                             │
│ ──────────────────────── │                                                                                             │
│ [🔒 Lock Screen (PIN)]   │                                                                                             │
│ [🚪 Secure Sign Out]     │                                                                                             │
└──────────────────────────┴─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Structured Functional Hierarchy & Page/View Taxonomy

The single admin panel replaces both fragmented portals (`admin.html` + `orders-dashboard.html`) by organizing all features into **5 Operational Departments, 16 Workspaces, and 9 Interactive Modals**:

```
UNIFIED ADMIN PANEL
│
├── [DEPARTMENT 1: OPERATIONS & FULFILLMENT]
│   ├── View 01: Command Center (`#viewPane_dashboard`)
│   │   ├── Real-time Gross Revenue & Daily Net Turnaround
│   │   ├── Priority Rush Jobs Alert Ticker
│   │   ├── Machine Capacity & Offset Press Utilization Gauge
│   │   └── Low Paper Stock Reorder Warning Panel
│   ├── View 02: Active Orders Register (`#viewPane_orders`)
│   │   ├── Split-screen Drawer (Table on left, Job Specs & Artwork on right)
│   │   ├── 1-Click Status Advancement Pipeline (Pending → Proofed → Printing → Dispatch)
│   │   ├── WhatsApp Dispatch & Proof Notification Trigger
│   │   └── Fast Multi-Column Search (Client Name, Phone, Job Title, Token ID)
│   ├── View 03: Production Floor Kanban (`#viewPane_production`)
│   │   ├── Col 1: Pre-Press & Artwork Proof Verification
│   │   ├── Col 2: Offset Printing (Heidelberg / Komori 4-Color Runs)
│   │   ├── Col 3: Post-Press Finishing (Lamination, UV, Die-Cutting, Embossing)
│   │   ├── Col 4: Quality Check (QC Inspection & Bundling)
│   │   └── Col 5: Ready for Packaging & Dispatch Staging
│   ├── View 04: Logistics & Dispatch Hub (`#viewPane_dispatch`)
│   │   ├── Transporter Assignment (VRL Logistics, SRS, Professional Couriers, ST Couriers)
│   │   ├── Lorry Receipt (LR) & Consignment Tracking Number Logger
│   │   └── Automated Thermal Shipping Parcel Label Generator (with QR)
│   └── View 05: Delivered Orders History (`#viewPane_order_history`)
│       ├── Archived Completed Jobs & Financial Invoices
│       ├── 1-Click "Re-Order / Clone Job" with original specs
│       └── Custom Date Range CSV / TSV Audit Export
│
├── [DEPARTMENT 2: CATALOG & PRINTING INVENTORY]
│   ├── View 06: Products Catalog & Spec Calculator (`#viewPane_products`)
│   │   ├── Master Product Database (Sweet boxes, Wedding cards, Bags, Tags)
│   │   ├── Custom Spec Pricing Calculator (Paper GSM, Coating, Size, Quantity Slabs)
│   │   └── HSN Tax Code & GST Rate Assignment (12%, 18%)
│   ├── View 07: Product Categories Manager (`#viewPane_categories`)
│   │   ├── Category Hierarchy, URL Slugs, and Display Ordering
│   │   └── Storefront Visibility Toggles and Badge Uploads
│   ├── View 08: Raw Materials & Paper GSM Stock (`#viewPane_inventory`)
│   │   ├── Paper Ream Counts (130 GSM Art Paper, 170 GSM, 300 GSM Art Board, Kraft)
│   │   ├── Press Consumables Ledger (CTP Aluminum Plates, UV Inks, Varnish)
│   │   ├── Minimum Safety Threshold Warnings (Red Flag Alert)
│   │   └── Physical Stock Intake & Press Wastage Adjustment Modal
│   └── View 09: Ready Instock Cash Counter (`#viewPane_instock`)
│       ├── Pre-printed packaging boxes & retail stationery ready for direct pickup
│       └── 1-Click counter sale stock decrement with instant cash slip
│
├── [DEPARTMENT 3: PROCUREMENT & CRM]
│   ├── View 10: Inward Purchases Ledger (`#viewPane_purchases`)
│   │   ├── Inward Paper Ream & Mill Reel Purchase Orders
│   │   ├── Supplier Invoices, Payment Dues, and Balance Ledger
│   │   └── Auto-Stock Sync (Approving purchase instantly increments paper stock)
│   ├── View 11: Supplier & Mill Directory (`#viewPane_suppliers`)
│   │   ├── Paper Mills (ITC, TNPL, Bilt), Ink Manufacturers, and Die-Makers
│   │   ├── GSTIN Verification, Contact Numbers, and Credit Terms
│   │   └── Complete Inward Purchase History per Supplier
│   ├── View 12: Customer CRM & Client Accounts (`#viewPane_customers`)
│   │   ├── Corporate Clients, Print Brokers, and Walk-in Accounts
│   │   ├── Client GSTIN Directory for B2B Invoicing
│   │   ├── Outstanding Credit Balance & Payment Ledger
│   │   └── 1-Click WhatsApp, Direct Phone Call, and Past Order History
│   └── View 13: Sales Agents & Coupons Engine (`#viewPane_agents`)
│       ├── Sales Brokers & Commission Tracking (e.g., 5% referral payout)
│       └── Promotional Coupon Code Creator (e.g., `SIVAKASI10` with expiry & caps)
│
├── [DEPARTMENT 4: FINANCE & CLOUD SYNC]
│   ├── View 14: Monthly GST Sales Register (`#viewPane_sales`)
│   │   ├── B2B Tax Invoices vs B2C Retail Cash Receipts Segregation
│   │   ├── CGST (9%), SGST (9%), and IGST (18%) Breakdown
│   │   └── Export to GSTR-1 compliant Excel, CSV, and Tab-Separated TSV
│   ├── View 15: Google Sheets 2-Way Sync Bridge (`#viewPane_sheet_bridge`)
│   │   ├── Live Connection Health Monitor & Last Sync Timestamp
│   │   ├── 1-Click Manual "Pull from Google Sheet" & "Push to Google Sheet"
│   │   ├── Configurable Auto-Sync Timer (5 Min, 15 Min, 1 Hour, or Manual)
│   │   ├── Live Synchronization Event Console (Synched rows, error status)
│   │   └── Visual Field Mapping Grid (App Columns ⟷ Sheet Columns)
│   └── View 16: Press Business Profile & Settings (`#viewPane_settings`)
│       ├── Legal Entity Profile (Sri Mahavishnu Colour Graphicz, Sivakasi)
│       ├── Bank Details (Account, IFSC, Branch) & Dynamic UPI QR ID
│       ├── Custom Invoice Prefix Format (e.g., `SMCG-2026-XXXX`)
│       ├── Bill Footer Legal Terms & Jurisdiction
│       └── 1-Click Full System Backup (Encrypted JSON Export & Restore)
│
└── [GLOBAL INTERACTIVE MODALS]
    ├── Modal 1: `#orderFormModal` (Full Custom Job Order Intake)
    ├── Modal 2: `#orderDetailModal` (Deep Production Inspection & Artwork View)
    ├── Modal 3: `#customProductModal` (Dynamic Print Cost Calculator)
    ├── Modal 4: `#categoryFormModal` (Category Creator & Editor)
    ├── Modal 5: `#purchaseFormModal` (Inward Raw Material Bill Entry)
    ├── Modal 6: `#supplierFormModal` (Vendor Contact & Credit Manager)
    ├── Modal 7: `#agentFormModal` (Agent Commission & Coupon Creator)
    ├── Modal 8: `#courierReceiptModal` (Printable Shipping Label)
    └── Modal 9: `#printableInvoiceModal` (Government-Compliant A4 GST Tax Invoice)
```

---

## 3. Comprehensive Login Authentication Blueprint

Security is structured around a **Zero-Trust Multi-Layered Authentication Gateway** implemented directly via `js/admin-auth.js`:

```
                       ┌───────────────────────────────┐
                       │   ADMIN ENTERS /DASHBOARD     │
                       └───────────────┬───────────────┘
                                       │
                      Has Valid JWT in sessionStorage?
                                       │
                      ┌────────────────┴────────────────┐
                      │ YES                             │ NO
                      ▼                                 ▼
         ┌─────────────────────────┐       ┌─────────────────────────────┐
         │ Background API Token    │       │ RENDER AUTH OVERLAY GATEWAY │
         │ Verification (/session) │       │ (Full screen shield locks   │
         └────────────┬────────────┘       │  all interaction & DOM)     │
                      │                    └──────────────┬──────────────┘
               Token Valid?                               │
               ┌──────┴──────┐             Choose Authentication Method:
               │ YES         │ NO                         │
               ▼             ▼             ┌──────────────┼──────────────┐
        ┌─────────────┐ ┌─────────────┐    ▼              ▼              ▼
        │ Enter App   │ │ Expired:    │ ┌────────────┐ ┌────────────┐ ┌────────────┐
        │ Dashboard   │ │ Show Login  │ │ Supabase   │ │ Google     │ │ 4-Digit    │
        │ Workspace   │ │ Overlay     │ │ Cloud Auth │ │ One-Tap    │ │ Floor PIN  │
        └──────┬──────┘ └─────────────┘ │ (Email &   │ │ (Verified  │ │ / Biometric│
               │                        │  Password) │ │  OAuth ID) │ │ WebAuthn   │
               │                        └─────┬──────┘ └─────┬──────┘ └─────┬──────┘
               │                              │              │              │
               │                              └──────────────┼──────────────┘
               │                                             │
               │                                  Verified Against Whitelist?
               │                                  (colourgraphiczdesigner@ /
               │                                   srimahavishnutraders56@)
               │                                             │
               │                                             ▼
               │                                 [Generate Session JWT]
               │                                 [Save in sessionStorage]
               │                                 [Dismiss Auth Shield]
               │                                             │
               ▼                                             ▼
        ┌─────────────────────────────────────────────────────────────────┐
        │ INACTIVITY SECURITY DAEMON (Tracks Mouse / Keyboard Idle)       │
        │ • After 15 minutes of inactivity: Screen automatically locks    │
        │ • Requires Quick 4-Digit Floor PIN or Biometrics to unlock      │
        │ • Clicking "Logout" flushes all tokens & resets to storefront   │
        └─────────────────────────────────────────────────────────────────┘
```

### 3.1 Authentication Features & Specifications
1. **Supabase Cloud Authentication:**
   * Uses cryptographically hashed passwords (Bcrypt/Argon2) handled exclusively by Supabase Auth APIs.
   * Eliminates old hardcoded JavaScript passwords completely.
2. **Google Identity Services (GIS) One-Tap OAuth:**
   * Embedded Google One-Tap renders automatically on certified browsers for authorized directors.
   * Instant single-click authentication without entering manual credentials.
3. **4-Digit Press Floor Quick PIN & WebAuthn Biometrics:**
   * Configured per terminal for fast floor unlocking between printing runs.
   * Supports device fingerprint scanners, Face ID, and Windows Hello via WebAuthn API.
   * Auto-lock activates after 5 consecutive incorrect attempts.
4. **Session Inactivity Guard:**
   * Background daemon monitors user activity. After 15 minutes without interaction, the screen automatically obscures all operational data and prompts for PIN unlock.
5. **Role-Based Access Control (RBAC):**
   * Dynamically filters sidebar tabs and actions based on user role (Super Admin, Press Supervisor, Dispatch Officer, Billing Cashier, Sales Desk).

---

## 4. Architectural Data Flow & Unified State Store

The dashboard operates on a reactive single-source-of-truth state container inside `js/orders-dashboard.js`:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│ REACTIVE CLIENT STORE: window.UnifiedOperationsStore                                           │
│ ├─ orders: []              ├─ inventory: { reams, plates, inks } ├─ customers: []              │
│ ├─ products: []            ├─ purchases: []                       ├─ agents: []                 │
│ ├─ categories: []          ├─ suppliers: []                       ├─ settings: {}               │
└─────────────────────────────────┬──────────────────────────────────┬───────────────────────────┘
                                  │                                  │
                   ┌──────────────┴──────────────┐    ┌──────────────┴──────────────┐
                   ▼                             ▼    ▼                             ▼
        ┌─────────────────────┐       ┌────────────────────┐       ┌────────────────────┐
        │ Express REST API    │       │ Supabase Cloud     │       │ Google Sheets      │
        │ (/api/* Endpoints)  │       │ PostgreSQL Tables  │       │ 2-Way Sync Bridge  │
        │ Orders, Purchases,  │       │ Real-time Sync &   │       │ Automated & Manual │
        │ Inventory, Settings │       │ Backup Cloud State │       │ Push & Pull Rows   │
        └─────────────────────┘       └────────────────────┘       └────────────────────┘
```

### Automatic Cross-Module Event Hooks:
* **Order Status ➔ Paper Stock:** When an order transitions to *"In Press"*, the required paper reams are automatically deducted from `#viewPane_inventory`.
* **Inward Purchase ➔ Paper Stock:** When a raw material purchase order is logged in `#viewPane_purchases`, the corresponding paper inventory count is immediately credited.
* **Sheets Sync ➔ Reactive UI Refresh:** Whenever Google Sheets sync completes, all active tables and KPI counters re-render simultaneously without requiring a page reload.

---

## 5. Technical Unification Roadmap (From 2 Files to 1 Master Portal)

1. **Routing Redirection:** Configure canonical HTTP 301 redirection in `vite.config.ts` so any request to `/pages/admin.html`, `/admin`, or `/dashboard` lands on `/pages/orders-dashboard.html`.
2. **DOM Injection:** Ensure all 9 missing view panes from `admin.html` (Inventory, Purchases, Suppliers, Categories, Instock, Sales, Agents, Sheets Sync, Settings) and their associated modals reside within `pages/orders-dashboard.html`.
3. **Engine Integration:** Consolidate `js/sheets-bridge.js`, `js/admin-auth.js`, and `js/orders-dashboard.js` under the unified event bus.
4. **Validation:** Execute automated compilation and end-to-end verification across all 16 views.
