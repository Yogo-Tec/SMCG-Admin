# Unified Super Admin ERP & Website CMS Plan

Upgrade Sri Mahavishnu Colour Graphicz into a single, fully-integrated operations hub located at `/pages/orders-dashboard.html`, complete with business ERP workflows (Orders, Production Floor, Dispatch, Raw Paper Stock, CRM, GST Register) and a full-featured Website Content Management System (CMS) with Google Drive media storage links, instant live storefront publishing, and seamless deactivation of the legacy `admin.html`.

### User Review & Critical Decisions

> [!IMPORTANT]
> The user confirmed the following architectural decisions:
> - **CMS Media Storage**: Google Drive links (with Google Drive preview/direct-link transformation) and cloud URLs for banners, hero assets, and section visuals.
> - **Publishing Lifecycle**: Instant live publishing on save, with an optional Draft/Preview toggle for safe staging.
> - **Legacy Admin Decommissioning**: Fully deactivate `/pages/admin.html` with an automatic 301/client-side redirect to the single unified `/pages/orders-dashboard.html`.

---

## 1. Overview & Core Concept

- **What It Does**: Consolidates all enterprise resource planning (Order processing, press floor scheduling, courier dispatches, raw paper GSM inventory, paper mill purchases, vendor CRM, GST registers, and Google Sheet sync) alongside a complete Website Content Management System (Homepage builder, Banners, Media library with Google Drive links, Static & custom pages, Nav/Footer, Promotions, and SEO).
- **Primary Persona**: Super Admin, Press Floor Managers, Dispatch Staff, and Website Content Editors.
- **Key Value**: Zero context switching. Admins manage both daily print jobs and storefront marketing content from one clean, responsive dashboard.

---

## 2. User Experience & Visual Design

### Information Architecture & Sidebar Hierarchy

The left sidebar in `/pages/orders-dashboard.html` is structured into five distinct operational domains:

```
┌─────────────────────────────────────────────────────────┐
│ 1. COMMAND CENTER                                       │
│    ├── Command Center (Live KPIs, revenue, stock)       │
├─────────────────────────────────────────────────────────┤
│ 2. OPERATIONS & FULFILLMENT                             │
│    ├── Active Orders (Kanban + Table, stage transitions)│
│    ├── Production Floor (Job tracking, prep, print)     │
│    ├── Dispatch Hub (Courier, LR number, SMS links)     │
│    └── Order History (Search, archive, filter)          │
├─────────────────────────────────────────────────────────┤
│ 3. CATALOG & RAW PAPER STOCK                            │
│    ├── Products & Specs (GSM, slabs, active toggle)     │
│    ├── Categories Manager (Divisions & sort orders)     │
│    ├── Raw Paper & GSM Stock (Godown paper valuation)   │
│    └── Ready Stock (Counter items)                      │
├─────────────────────────────────────────────────────────┤
│ 4. WEBSITE MANAGEMENT (CMS) [NEW]                       │
│    ├── Website Overview (Status, stats, quick actions)  │
│    ├── Homepage Section Builder (Hero, offers, cards)   │
│    ├── Banners & Sliders (Promotions, scheduling)       │
│    ├── Media Library (Google Drive links, asset grid)   │
│    ├── Pages & Content (About, FAQ, Policies)           │
│    ├── Storefront Product Displays (Featured, badges)   │
│    ├── Popups & Header Announcement Bar                 │
│    └── SEO & Meta Settings (OG tags, descriptions)      │
├─────────────────────────────────────────────────────────┤
│ 5. PROCUREMENT, CRM & FINANCE                           │
│    ├── Inward Purchases (Mill invoices, 409 protection) │
│    ├── Suppliers & Mills (Ledger, mill contacts)        │
│    ├── Customers Directory (Spend, auto-sync)           │
│    ├── Agents & Commissions (Coupons, settlements)      │
│    └── GST Sales Register (18% tax breakdown)           │
├─────────────────────────────────────────────────────────┤
│ 6. SYSTEM & INTEGRATIONS                                │
│    ├── Sheets 2-Way Sync (Batch sync, diagnostics)      │
│    └── Press & Staff Settings                           │
└─────────────────────────────────────────────────────────┘
```

### Visual Identity & Theme
- **Color Discipline**: 60% neutral canvas (`#f8fafc` light / `#0f172a` slate), 30% crisp structural cards (`#ffffff` / `#1e293b`), 10% high-intent action accent (`#ff5426` brand coral & `#16a34a` status emerald).
- **Typography**: Clean display hierarchy with `Space Grotesk` display numerals and `Manrope` body prose; all financial and inventory data formatted with tabular figures (`tabular-nums font-mono`).
- **Interactive Controls**: Segmented tabs, inline edit modals, real-time live preview drawers, and toast alerts.

---

## 3. Key Product Decisions & Trade-Offs

- **Google Drive Media Integration**:
  - *Chosen Approach*: Users supply Google Drive shareable links (or direct URLs). The backend and frontend automatically transform Google Drive view links (`drive.google.com/file/d/ID/view`) into direct renderable endpoints (`drive.google.com/uc?export=view&id=ID` or `lh3.googleusercontent.com/d/ID`), complete with fallback gradient placeholders if Drive access is restricted.
  - *Why*: Eliminates high-volume local disk storage and matches the client's current Google Workspace workflow.
- **Storefront Dynamic CMS Bridge**:
  - *Chosen Approach*: A lightweight client-side bridge (`js/cms-bridge.js`) injected into `index.html` and public subpages that hydrates published hero banners, announcement strips, and promotional sections from `/api/cms/content` without disturbing existing CSS or checkout pipelines.
  - *Why*: Guarantees zero disruption to the storefront while enabling non-technical admins to update content instantly.
- **Decommissioning `admin.html`**:
  - *Chosen Approach*: Replace `admin.html` with an immediate server-level (and client-level) redirect to `/pages/orders-dashboard.html`, removing duplicated code paths.

---

## 4. Technical Architecture & Data Strategy

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          CLIENT BROWSERS                                │
│   Public Storefront (index.html)     Unified ERP Portal (orders-dash)   │
│   ├── Dynamic Banners                ├── Operations & Kanban            │
│   ├── CMS Announcements              ├── Catalog & Stock                │
│   └── Safe Fallback Shells           └── CMS Suite (Sections, Media)    │
└───────────────────▲─────────────────────────────────▲───────────────────┘
                    │                                 │
                    ▼                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    VITE SERVER MIDDLEWARES (/api/*)                     │
│   /api/orders               /api/inventory         /api/sales           │
│   /api/purchases            /api/agents            /api/sheets-config   │
│   /api/cms/overview         /api/cms/sections      /api/cms/banners     │
│   /api/cms/media            /api/cms/pages         /api/cms/settings    │
└───────────────────▲─────────────────────────────────▲───────────────────┘
                    │                                 │
                    ▼                                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      PERSISTENT JSON DATA STORES                        │
│   /data/orders-store.json           /data/cms-sections.json             │
│   /data/products-store.json         /data/cms-banners.json              │
│   /data/inventory-store.json        /data/cms-media.json                │
│   /data/purchases-store.json        /data/cms-pages.json                │
│   /data/agents-store.json           /data/cms-settings.json             │
└─────────────────────────────────────────────────────────────────────────┘
```

### New CMS Stores & Schemas
1. **`data/cms-banners.json`**: ID, title, desktop_img (Drive link), mobile_img, headline, subtitle, btn_text, btn_link, order, status (`published`/`draft`), start_date, end_date.
2. **`data/cms-sections.json`**: ID, type (`hero`, `promo_strip`, `featured_products`, `testimonials`, `faq`), title, subtitle, content, config (bg_color, layout), order, active.
3. **`data/cms-media.json`**: ID, title, drive_url, direct_url, alt_text, category, date_added.
4. **`data/cms-pages.json`**: ID, title, slug, content, featured_image, meta_title, meta_description, status.
5. **`data/cms-settings.json`**: Announcement bar text, top bar promo, logo_url, favicon, contact_phone, social_links.

---

## 5. Phased Implementation Roadmap

- **Phase 1: CMS Backend & Persistent Stores**
  - Create initial `/data/cms-*.json` files with initial defaults matching current storefront content.
  - Implement `/api/cms/*` endpoints with atomic file locking and Google Drive URL normalizer.
- **Phase 2: Unified Sidebar & Navigation Overhaul**
  - Expand `/pages/orders-dashboard.html` sidebar with the **Website Management (CMS)** group.
  - Decommission `/pages/admin.html` with permanent redirect to `/pages/orders-dashboard.html`.
- **Phase 3: CMS Management UI Components**
  - Implement CMS Section Builder, Banner Manager, Media Library (with Google Drive link helper), Page Editor, and Promo Settings inside `orders-dashboard.js`.
- **Phase 4: Public Storefront Dynamic Hydration**
  - Build `js/cms-bridge.js` to render published banners and announcement bars dynamically in `index.html`.
- **Phase 5: Verification & Full-Suite Testing**
  - Run build compilation, verify Google Sheet sync, test order flow, test CMS updates on storefront.
