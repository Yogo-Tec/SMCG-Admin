# CMS Multi-Section Synchronization & Google Sheets Data Engine

Resolve the empty state anomaly across CMS sections (**Homepage Sections**, **Banners & Sliders**, **Google Drive Media**, and **Pages & Content**) after publishing, restore full CRUD operations (**Add, Edit, Update, Delete, and Preview**), and establish a live two-way synchronization pipeline between the unified Orders Dashboard, public storefront, and the newly created Google Sheets tabs.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The following user preferences were confirmed during clarification and govern the implementation:
>
> - **Confirmed Decision 1 (Synchronization Model)**: Two-way live synchronization between the CMS management dashboard and Google Sheets, backed by resilient local storage (`data/*.json`, `public/data/*.json`, and browser `localStorage`). Any addition, modification, toggle, or deletion in the dashboard immediately updates Google Sheets, and data entered in Google Sheets loads smoothly into the dashboard and website.
> - **Confirmed Decision 2 (Published Website Persistence & Live Preview)**: Hybrid mode. The build process automatically bundles the latest CMS datasets into `dist/data/`, while the public storefront (`index.html`, `pages/custom-page.html`, etc.) uses a multi-tier loader (LocalStorage Cache -> Server API -> Direct Google Sheets Apps Script API -> Bundled static JSON) so sections never appear blank even if server APIs are unreachable.
> - **Confirmed Decision 3 (Google Apps Script Deployment)**: Update `google-apps-script-backend.js` with full schema and CRUD handlers for all 5 CMS sheets, and provide a dedicated one-click **"Copy Updated Apps Script Backend Code"** action in the Dashboard settings for seamless deployment into Google Sheets.

---

## 1. Root Cause Analysis

1. **Missing Apps Script Handlers for New Sheets**: The user created 5 new tabs in Google Sheets (`Homepage Section Builder`, `Banners & Slider Manager`, `Google Drive Media Library`, `Website Pages & Content`, and `Header, Announcement Bar & SEO`). However, `google-apps-script-backend.js` only had handlers for the original 10 business tabs (Products, Orders, Categories, etc.), ignoring the new sheets during scan and sync.
2. **Destructive Cache Invalidation in Dashboard**: In `js/orders-dashboard.js`, `refreshCmsData()` queried `/api/cms/*`. If the API returned a 404 or an empty array (common in published or preview states without backend server running), it defaulted to `[]` and immediately wrote `localStorage.setItem('smcg_cms_published_cache', ...)` with empty data. This wiped out existing previews and rendered all section tables empty.
3. **Missing Direct Apps Script Fallback for CMS Operations**: While `sheetsBridge` had Google Sheets sync for products and orders, the CMS controller relied purely on local `/api/cms/*` endpoints. In static or published builds where `/api/cms/*` is unavailable, Add, Edit, Update, Delete, and Toggle actions failed with unhandled network errors.
4. **Build Asset Mirroring Gap**: During `npm run build`, dynamic CMS edits written to `data/` were not automatically mirrored to `public/data/`, meaning newly published builds did not contain the latest CMS content.

---

## 2. Target Google Sheets Architecture & Schema Mapping

The 5 newly added Google Sheets tabs will be mapped directly to application data structures:

| Google Sheet Tab Name | Target Local Store | Primary Key | Key Columns / Headers |
|---|---|---|---|
| **Homepage Section Builder** | `data/cms-sections.json` | `section_id` | `section_id`, `order`, `type`, `title`, `headline`, `description`, `cta_text`, `cta_link`, `bg_style`, `active`, `updated_at` |
| **Banners & Slider Manager** | `data/cms-banners.json` | `banner_id` | `banner_id`, `order`, `title`, `headline`, `subtitle`, `desktop_img`, `mobile_img`, `btn_text`, `btn_link`, `bg_color`, `bg_style`, `badge_text`, `click_action`, `status`, `active`, `updated_at` |
| **Google Drive Media Library** | `data/cms-media.json` | `media_id` | `media_id`, `title`, `drive_url`, `direct_url`, `category`, `alt_text`, `created_at` |
| **Website Pages & Content** | `data/cms-pages.json` | `page_id` | `page_id`, `slug`, `title`, `meta_title`, `meta_description`, `content`, `status`, `created_at`, `updated_at` |
| **Header, Announcement Bar & SEO** | `data/cms-settings.json` | `setting_key` | `setting_key`, `category`, `setting_value`, `description`, `updated_at` |

---

## 3. User Experience & Visual Design

Following the **Universal Frontend Design Constitution** and **Anti-Slop Discipline**:

1. **Zero-Pill Typography**: Statuses and metadata will use clean, unboxed text with subtle typographic dot separators (`·`) and high-contrast indicators instead of bulky generic pill wrappers.
2. **Homepage Sections Builder View**:
   - Reorderable list with clear sequence indicators (`#1`, `#2`).
   - Clean toggle switch for instant On/Off visibility.
   - Edit modal with live preview card showing actual font sizes, typography, CTA buttons, and background themes.
   - Delete confirmation with non-destructive undo capability.
3. **Banners & Slider Manager View**:
   - Visual card grid displaying high-fidelity desktop and mobile previews using direct Google Drive thumbnails (`drive.google.com/thumbnail?id=...`).
   - In-place On/Off toggle (`Live On Site` vs `Draft (Off)`).
   - Modal with image URL auto-converter (turns shareable Drive links into fast embed URLs), CTA destination picker, and click-mode selector (`Entire Banner Clickable` vs `Button Only`).
4. **Google Drive Media Library View**:
   - Grid of thumbnails with instant **"Copy Direct Embed URL"** action.
   - Quick Add bar allowing instant paste of Google Drive share links with auto-categorization.
5. **Pages & Content View**:
   - Table of custom pages with live slug links (`/pages/custom-page.html?slug=...`).
   - Direct modal editor for Page Title, Slug, SEO Meta Title/Description, and Rich HTML content.
   - One-click Live Preview button.
6. **One-Click Apps Script Synchronizer**:
   - Modal and notification in Dashboard settings allowing the store owner to copy the updated Apps Script code with a single click and check connection status.

---

## 4. Technical Architecture & Multi-Tier Data Strategy

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   STORAGE TIERS                                        │
│  ┌───────────────────────────────┐           ┌──────────────────────────────────────┐  │
│  │   Google Sheets (19 Tabs)     │◄─2-Way───►│  Local Storage & Bundled JSONs       │  │
│  │   - Homepage Section Builder  │   Live    │  - data/cms-*.json                   │  │
│  │   - Banners & Slider Manager  │   Sync    │  - public/data/cms-*.json            │  │
│  │   - Google Drive Media Library│           │  - localStorage / BroadcastChannel   │  │
│  │   - Website Pages & Content   │           └──────────────────┬───────────────────┘  │
│  │   - Header, Announcement & SEO│                              │                      │
│  └───────────────┬───────────────┘                              │                      │
└──────────────────┼──────────────────────────────────────────────┼──────────────────────┘
                   │                                              │                       
                   ▼                                              ▼                       
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        API & DIRECT FALLBACK ROUTING LAYER                             │
│  Tier 1: Server Endpoints (/api/cms/*) -> Atomic File Write + Apps Script Push         │
│  Tier 2: Direct Client -> Google Apps Script Web App (action=get_cms_data / save_*)    │
│  Tier 3: Bundled Static JSONs (/data/cms-*.json) in dist/                              │
│  Tier 4: Resilient LocalStorage Cache with Non-Destructive Fallback Protection        │
└──────────────────────────────────────────┬─────────────────────────────────────────────┘
                                           │                                              
                                           ▼                                              
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                CONSUMING CLIENTS                                       │
│  1. Orders Dashboard (Full CRUD, Instant Previews, Live Reordering, Version Snapshots)  │
│  2. Public Storefront (index.html, custom-page.html, etc., Real-Time Broadcast Sync)  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### Safety Rules for Cache & Data Resilience
- **Non-Destructive Hydration**: If an API or Sheet call returns empty or fails, the system will **NEVER** overwrite existing cached banners, sections, or pages with empty arrays. It will preserve existing data and display a graceful offline indicator.
- **Atomic Mirroring**: Every time a write occurs in the backend, it writes atomically to both `data/` and `public/data/` so that production builds always package fresh data.

---

## 5. Step-by-Step Implementation Plan

### Step 1: Upgrade Google Apps Script Backend (`google-apps-script-backend.js`)
- Add the 5 new CMS tabs to `ALL_BUSINESS_SECTIONS`.
- Implement table initializers with pre-styled Sivakasi packaging headers and default rows:
  - `initHomepageSectionsSheet(ss)`
  - `initBannersSheet(ss)`
  - `initMediaSheet(ss)`
  - `initPagesSheet(ss)`
  - `initHeaderSeoSheet(ss)`
- Add `doGet` handlers: `get_cms_data`, `get_cms_banners`, `get_cms_sections`, `get_cms_media`, `get_cms_pages`, `get_cms_settings`.
- Add `doPost` handlers: `save_cms_section`, `delete_cms_section`, `save_cms_banner`, `delete_cms_banner`, `save_cms_media`, `delete_cms_media`, `save_cms_page`, `delete_cms_page`, `save_cms_settings`, and `sync_all_cms_data`.
- Update `scanAllSections` and `checkAndVerifyAllSectionsLinked` to include all 19 sheets (10 core business + 5 CMS + 4 auxiliary).

### Step 2: Enhance Server Middleware in `vite.config.ts`
- Ensure `/api/cms/*` routes support both local atomic file writes and background push to Google Apps Script Web App.
- Auto-sync all writes from `data/*.json` to `public/data/*.json`.
- Ensure routes are bound in both `configureServer` and `configurePreviewServer`.

### Step 3: Upgrade CMS Controller in `js/orders-dashboard.js`
- **Multi-Source Fetcher**:
  1. Try `/api/cms/*`.
  2. If unavailable, fetch directly from Google Apps Script Web App (`?action=get_cms_data`).
  3. If unavailable, fetch static `/data/cms-*.json`.
  4. Use `localStorage` cache as zero-latency baseline.
  5. Never overwrite state with empty data if network fails.
- **Two-Way Action Handlers (Add, Edit, Update, Delete, Toggle)**:
  - Update local state immediately for instant optimistic UI.
  - Send POST request to `/api/cms/*`.
  - Fallback: If on published/static domain, post directly to Google Apps Script Web App via URL-encoded form / beacon / JSONP.
  - Broadcast update via `BroadcastChannel('smcg_cms_sync')` and `localStorage` so storefront updates in real-time.
- **Copy Apps Script Code Action**:
  - Add a dedicated "Copy Updated Apps Script Code" modal with copy button and deployment instructions in the Dashboard.

### Step 4: Verify Storefront Hydration (`js/cms-bridge.js`)
- Ensure `applyHomepageSections`, `renderHeroBannerSlider`, `renderAnnouncementRibbon`, `renderOfferPopup`, and dynamic contact info work seamlessly on the live storefront (`index.html`) using the multi-tier loader.
- Verify `pages/custom-page.html` fetches and renders CMS pages properly.

### Step 5: Verification & Build Validation [COMPLETED]
- Run `npm run build` to verify clean compilation and check that `dist/data/` contains all synchronized JSON files.
- Test CRUD operations: Add new banner, edit section headline, delete media asset, toggle page status, and verify live preview updates without layout breakage.

### Step 6: Database Services & Separate Data Store Tables [COMPLETED]
- Built dedicated **Database Services & Master Data Stores** command center (`#viewPane_database_service`) accessible from both top capsule nav and sidebar.
- Implemented **Separate Data Store Tables** with interactive 15-section selector for:
  1. Products Catalog (`Products`)
  2. Categories & Divisions (`Categories`)
  3. Customer Orders (`Orders`)
  4. Customers Directory (`Customers`)
  5. GST Sales Register (`Sales`)
  6. Godown Inventory & Stock (`Inventory`)
  7. Inward Purchases (`Purchases`)
  8. Suppliers & Paper Mills (`Suppliers`)
  9. Sales Agents & Coupons (`Agents`)
  10. Press & Bill Settings (`Bill_Settings`)
  11. Homepage Sections Builder (`Homepage Section Builder`)
  12. Banners & Slider Manager (`Banners & Slider Manager`)
  13. Google Drive Media Library (`Google Drive Media Library`)
  14. Website Pages & Content (`Website Pages & Content`)
  15. Header, Announcement Bar & SEO (`Header, Announcement Bar & SEO`)
- Fully enabled **Read, Write (Create), Update (Edit), and Delete** operations for every separate section table, with instant optimistic UI, atomic file mirroring, and direct two-way Google Sheets push/pull.
- Created Universal Schema Record Inspector (`modalDataStoreInspector`), Dynamic Field Editor (`modalDataStoreEditor`), and Deletion Confirmation dialog (`modalDataStoreDeleteConfirm`).
- Added `/api/data-store` REST engine in `vite.config.ts` supporting individual store queries, matrix summaries, CRUD actions, live sheet ping, and 2-way sync.
- Enhanced `google-apps-script-backend.js` with universal `get_section_data`, `save_record`, `delete_record`, and `sync_section_data` handlers.

### Step 7: Order Bill Links & Automated Customer Invoice PDF Download [COMPLETED]
- **Replaced External Google Drive Redirects with Native Invoice PDF Engine**:
  - In `js/orders-dashboard.js`, all Order Bill links in the Master Orders table, Split View Inspector, Mobile Order Cards, and Order Inspector Modal now directly trigger `OrderManagementDashboard.openOrderBill(orderId)`.
  - Opens the official, high-resolution GST Tax Invoice with dedicated **"Download Invoice PDF"** and **"Print Invoice"** buttons.
  - Retained Google Drive links as an optional, secondary cloud backup button rather than a dead-end redirect.
- **Automated Customer Order Invoice PDF Download**:
  - In `js/cart.js`, upon customer placing an order via `handlePlaceOrderWhatsApp()`, an automated **Order Confirmed & Invoice PDF Modal** (`#smcgOrderInvoiceSuccessModal`) appears immediately on screen.
  - Includes a full, live preview of the generated GST Tax Invoice, customer details, and items summary.
  - Features an **Automated Instant Download**: Automatically generates and saves `SMCG_Invoice_${invoiceId}.pdf` to the customer's device downloads after 1.2 seconds.
  - Prominent manual **"📥 Download Invoice PDF"** action buttons allow re-downloading at any time.
  - Provides a direct **"💬 Open WhatsApp Chat"** fallback so the customer can send their job specs to the factory hotline (+91 84382 83441) even if pop-ups were blocked by the browser.
- **Dynamic html2pdf.js Loader & Enhanced URL Resolution**:
  - In `js/printable-invoice-modal.js`, dynamically loads `html2pdf.bundle.min.js` on demand across any page, producing crisp, vectorized A4 PDF bills.
  - In `pages/invoice.html`, added resilient multi-tier order lookup by `id` from `smcg_sheet_orders`, `smcg_last_order`, and `/api/orders`, and automated PDF export when accessed with `?download=1` or `?download=pdf`.

### Step 8: Website CMS, Staff System & Super Admin Activity Monitoring [COMPLETED]
- **{ Trusted Partners } Equal Spacing**:
  - Configured uniform `gap: 40px` and aligned keyframes (`translateX(calc(-100% - 40px))`) on `.marquee-track` and `.marquee-wrapper` in `css/main.css`.
  - Infinite dual-track marquee runs with equal logo card spacing from start to finish without gaps.
- **Banners & Slides – Page Selection**:
  - Added "Select Pages to Display Banner" checklist in the banner modal with 9 pages (`all`, `home`, `about`, `services`, `all-categories`, `portfolio`, `gallery`, `contact`, `quotation`) and Select All / Clear buttons.
  - Saved `pages` array in `data/cms-banners.json` and synchronized with Google Apps Script.
  - In `js/cms-bridge.js`, `renderHeroBannerSlider` filters banners using `getCurrentPageKey()` so promotional banners appear exclusively on selected pages.
- **Homepage Section Builder & Alignment**:
  - Added interactive Move Up and Move Down alignment controls in the CMS Section Builder table.
  - Implemented `moveCmsSection(id, direction)` which updates order indexes, saves to `cms-sections.json` and `website-content.json`, and syncs with Google Apps Script.
  - Storefront `<main>` automatically reorders DOM sections in the exact order configured in the dashboard.
- **Company Branding & Invoice Logo**:
  - Added company logo file upload and image URL inputs in Press Invoicing settings.
  - Real-time preview updates in `#companyLogoPreview` and `#previewInvoiceLogo`.
  - Saved logo to `data/bill-settings.json`, `public/data/bill-settings.json`, and Google Sheets `Bill_Settings`.
  - Updated `js/printable-invoice-modal.js` to render the company logo in all printed invoices and generated PDF documents.
- **Staff Permissions & Profile Editing**:
  - Fixed `#staffMemberForm` submission handling in `pages/orders-dashboard.html`.
  - Full support for adding new staff members and editing existing profiles and granular permission matrices.
  - Synchronizes seamlessly to `data/admin-profiles.json` and Google Apps Script `Our Staffs`.
- **Dedicated Staff Login System**:
  - Dedicated portal launched at `/pages/officestaffs` with Staff ID, Mobile Number, and Password/PIN authentication.
  - Secure credential verification via `POST /api/staff-login`, generating HMAC-signed session tokens and enforcing RBAC.
- **Super Admin Activity & Login Monitoring**:
  - Created centralized "Staff Login & Audit Trail" dashboard (`#activity-logs`) tracking logins, logouts, creates, updates, and deletes.
  - Displays KPI counters (Total Actions, Staff Logins, Data Modifications, Active Staff) and tamper-proof audit trail table.
  - Integrated "Sync to Sheet" (`sync_staff_activity_logs`) and "Export CSV" functionality.
