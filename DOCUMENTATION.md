# Sri Mahavishnu Colour Graphicz — Complete Website & ERP Platform Documentation

**Platform URL:** `https://colourgraphicz.ai.studio/index.html`  
**Brand Identity:** Sri Mahavishnu Colour Graphicz (Sivakasi Print Hub)  
**System Version:** Production Release 2.5 (Fully Tested & Debugged)  
**Date of Audit & Certification:** November 2026  

---

## 1. Executive Summary & Purpose

Sri Mahavishnu Colour Graphicz is an end-to-end web platform combining a customer-facing e-commerce storefront with an enterprise-grade Order Management System (ERP) and Content Management System (CMS). Based in Sivakasi, Tamil Nadu—India's printing and packaging capital—the platform caters to B2B clients, corporate brands, agencies, and retail customers requiring commercial offset printing, high-speed digital printing, rigid luxury boxes, monocartons, custom corrugated packaging, roll-fed labels, corporate stationery, and marketing collateral.

This document serves as the master specification, testing audit report, and administrative operations manual for the platform.

---

## 2. System Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CLIENT / USER AGENT                             │
├──────────────────────────────────┬─────────────────────────────────────┤
│        Customer Storefront       │     Admin Command Center & ERP      │
│  (/index.html, /pages/*.html)    │    (/pages/orders-dashboard.html)   │
└─────────────────┬────────────────┴──────────────────┬──────────────────┘
                  │                                   │
                  ▼                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND PRESENTATION                           │
│  • Modern Semantic HTML5 & Space Grotesk / Manrope Typography          │
│  • Responsive CSS3 (css/navbar.css, css/responsive.css, css/main.css)  │
│  • Bootstrap 5.3.3 + Bootstrap Icons 1.11.3 + Dynamic Canvas FX        │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                       CORE APPLICATION ENGINES                         │
│  • js/navbar.js          : Mobile Capsule Navigation & Backdrops       │
│  • js/cms-bridge.js      : Live Dynamic CMS Hydration & Layout Engine  │
│  • js/cart.js            : Reactive Shopping Cart & GST Tax Engine     │
│  • js/products.js        : Dynamic Product Catalog & Filtering         │
│  • js/all-categories.js  : Category Browsing & Banner Placement        │
│  • js/orders-dashboard.js: Operations, Purchases, Stock, Audit Logs    │
│  • js/invoice-engine.js  : GST Compliant PDF & Print Invoices          │
│  • js/sheets-bridge.js   : Google Sheets 2-Way Synchronization         │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                       LOCAL & CLOUD DATA STORES                        │
│  • JSON Datastores: /data/*.json & /public/data/*.json                 │
│  • Local Assets: /assets/images/ & /public/assets/images/              │
│  • Google Sheets 2-Way Mirroring & Backup Engine                       │
└────────────────────────────────────────────────────────────────────────┘
```

- **Runtime Engine:** Node.js + Express with Vite middleware mounting.
- **Port:** 3000 (standardized preview and production).
- **Compilation & Typing:** TypeScript / Vite with strict linting and module integrity.
- **Styling Architecture:** Custom CSS3 with variable tokens, dark frosted glass capsules (`backdrop-filter: blur(...)`), and fluid media queries across all viewport breakpoints.

---

## 3. Site Map & Page Directory

| Route / File | Title & Module | Core Responsibilities |
|---|---|---|
| `/` or `/index.html` | Home Page | Primary storefront entry, Hero Deck, Sivakasi Premier Offset section (#1 default), dynamic CMS banners, 7 core printing services, Festive Bulk Discount Strip, Why Choose Us, Portfolio preview, and FAQ. |
| `/pages/about.html` | About Us & Plant Heritage | Factory infrastructure, printing presses (Heidelberg / Komori), technical team, and Sivakasi manufacturing pedigree. |
| `/pages/services.html` | Our Printing Services | Comprehensive overview of the 7 core services with unit pricing hints and inquiry CTAs. |
| `/pages/all-categories.html` | All Product Categories | Category cards, banner pinned to the top of all sections, live category search, and direct catalog deep-linking. |
| `/pages/products.html` | Product Catalog & Store | Dynamic product grid, category filtering, search, quantity selectors, live pricing, and direct Add-to-Cart. |
| `/pages/portfolio.html` | Commercial Portfolio | High-resolution portfolio of client projects (boxes, labels, corporate collateral, calendars). |
| `/pages/gallery.html` | Manufacturing Gallery | Plant floor photography, Heidelberg presses, die-cutting machinery, and finishing units. |
| `/pages/contact.html` | Contact & Inquiries | Interactive inquiry form, factory address, Google Maps locator, direct WhatsApp and telephone contact. |
| `/pages/quotation.html` | Quotation Estimator | Instant quotation generator for custom print specs, GSM selections, and quantity volume tiers. |
| `/pages/invoice.html` | Tax Invoice Engine | Print-ready, GST-compliant tax invoices with QR/barcodes, HSN breakdown, CGST/SGST calculations. |
| `/pages/track-order.html` | Live Order Tracking Portal | Real-time production status tracking (Pre-press, Offset, Finishing, QC, Consignment), invoice download, and courier consignment tracker. Accessible via `/track-order`. |
| `/pages/admin.html` | Admin Login Portal | Secure staff & executive authentication gateway with role credentials verification, quick demo logins, and redirect to Orders Dashboard. Accessible via `/pages/admin` and `/admin`. |
| `/pages/orders-dashboard.html`| Command Center & ERP | Administrative dashboard covering Sales Analytics, Order Workflow Progression, Production Floor, Dispatch Hub, Inventory, Purchases, Suppliers, Website CMS, and Immutable Staff Audit Logs. |

---

## 4. Key Interactive Components & UX Standards

### 4.1. Dark Frosted Glass Capsule Navigation (`js/navbar.js` & `css/navbar.css`)
- **Desktop (>=992px):** Centered floating capsule navbar with dark frosted background (`rgba(22, 23, 27, 0.88)`), active indicator pill, quote button, and live shopping cart counter. Elevates on scroll (`.is-scrolled`).
- **Mobile (<992px):** 
  - Header hamburger button toggles a floating menu sheet cleanly with animated `bi-list` ↔ `bi-x-lg` icon transformation and `Menu` ↔ `Close` text.
  - Zero duplicate buttons: Any navigation button elements inside the drawer are pruned automatically to avoid UI clutter.
  - Backdrop Layering (`z-index: 1035`): Positioned strictly behind `.site-header` (`z-index: 1070`), eliminating the previous bug where the backdrop blurred the menu and intercepted clicks.
  - Links and Quote CTA (`z-index: 1085`): Interactive with smooth touch handling; closes the drawer automatically after navigation.

### 4.2. Top Announcement Ribbon (`js/cms-bridge.js`)
- **Single Announcement Guarantee:** Displays exactly one offer message and one CTA button (`Explore Now →`). Duplicate dual-track items have been eliminated.
- **Outro-First Marquee Loop:** Text starts immediately visible on the ribbon (`0%` at `translateX(0)`) without any initial entrance delay, scrolls smoothly across 35 seconds, exits completely to the left, and glides back from the right.
- **Touch / Hover Controls:** Tapping or hovering over the ticker pauses the marquee for easy reading; tap again to resume. Includes a dismiss (`×`) button.

### 4.3. Ongoing Offer & Coupon Modal
- **Mobile Screen Optimization:** On viewports under 768px, the text pill collapses into a floating, circular **🎁 Gift Box** icon on the bottom-left. The gift box animates continuously with a subtle wobble loop (`giftBoxWobbleLoop`) to attract attention without obstructing view.
- **Cart Button Separation:** The floating Cart button is anchored on the bottom-right (`right: 16px`), guaranteeing that the Offer Gift Box on the bottom-left (`left: 16px`) never overlaps the cart.
- **Modal Card:** Clicking either the desktop pill or mobile gift box opens a modal showing the active offer details, live countdown timer, and an instant coupon code copy button (`FESTIVE15`).

### 4.4. Mobile WhatsApp Floating Action Button (FAB)
- **Position & Responsive Behavior:** Floating exclusively on mobile viewports (<768px) at `right: 16px; bottom: 78px; z-index: 9996`.
- **Conflict-Free Floating Stack:**
  - Bottom-Left (`left: 16px; bottom: 16px`): Ongoing Offer Gift Box (`z-index: 9995`).
  - Bottom-Right (`right: 16px; bottom: 16px`): Floating Cart Counter (`z-index: 9995`).
  - Stacked Above Cart (`right: 16px; bottom: 78px`): WhatsApp Sales Inquiries FAB (`z-index: 9996`).
- **Direct Action:** Triggers direct WhatsApp chat window to Sivakasi Sales Support (`+91 84382 83441`) with pre-filled greeting: *"Hello Sri Mahavishnu Colour Graphicz! I would like to inquire about printing services and get a price estimate."*
- **Visuals:** Emerald green brand coloring (`#25D366`), phone icon, white badge with active status ping, and an expanding pulse ring animation.

### 4.5. Live Order Tracking Portal (`/pages/track-order.html`)
- Accessible via `/track-order` and `/pages/track-order.html`.
- Allows clients to enter their Order ID (e.g. `SMCG-623859`, `SMCG-TEST-VERIFY`) to view real-time factory progress:
  - **Stage 1: Order Placed** (Booking confirmed, specs verified)
  - **Stage 2: Pre-Press & CTP Plate Making** (Proofing and color calibration)
  - **Stage 3: Offset / Digital Press Run** (Heidelberg 5-color press operation)
  - **Stage 4: Post-Press Finishing & QC** (Die-cutting, foiling, lamination, and quality audit)
  - **Stage 5: Dispatched & In Transit** (Consignment number, courier partner e.g. VRL Logistics, Professional Couriers, ST Courier)
  - **Stage 6: Delivered** (Delivered to factory / client premises)
- **Features:** Quick-pick sample chips for immediate one-click testing, GST tax invoice download trigger, customer care WhatsApp link, and real-time backend lookup against `/api/orders`.

### 4.6. Admin Authentication & Login Gateway (`/pages/admin.html`)
- Replaces legacy redirects with an authenticated Admin Login gateway accessible via `/admin`, `/pages/admin`, and `/pages/admin.html`.
- **Authentication Engine:** Validates against `data/admin-profiles.json` via `POST /api/auth/login`. Sets session cookie `smcg_admin_session` and redirects to `/pages/orders-dashboard.html`.
- **Pre-Configured Staff Profiles & Quick Chips:**
  - **Super Admin:** `admin@colourgraphicz.com` / `admin123`
  - **Production Head:** `press@colourgraphicz.com` / `prod123`
  - **Dispatch Lead:** `dispatch@colourgraphicz.com` / `dispatch123`
  - **Sales Executive:** `sales@colourgraphicz.com` / `sales123`
- **Security & UX:** Password visibility toggle, live session detection, security lock icon, and responsive dark glass aesthetic.

### 4.7. Google Drive Image Auto-Normalization & Proxy Engine
- **Root Cause Identified:** Standard Google Drive links (`drive.google.com/file/d/.../view?usp=sharing`) serve an HTML preview page (`Content-Type: text/html`). When pasted into an `<img>` tag, the browser rejects HTML as an image, triggering `onerror` and showing fallback icons.
- **The Solution:**
  1. **Frontend Normalizer:** Automatically extracts the 25-to-45 character File ID from any Google Drive URL format (`/file/d/ID`, `id=ID`, `open?id=ID`) and converts it to a direct Google high-res thumbnail endpoint (`https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`).
  2. **Backend Proxy Route (`/api/drive-image?id=FILE_ID`):** Implemented in `vite.config.ts`. Fetches the raw image stream from Google's content servers with appropriate `image/jpeg` or `image/png` headers and permissive CORS, preventing broken image placeholders across the entire application.

### 4.8. Section Hierarchy & Placement Rules
1. **Sivakasi Premier Offset & Digital Press Section:** Guaranteed to remain the **first section** (`#heroDeckSection`) under `<main>` on the homepage.
2. **All Categories Page Banner:** On `/pages/all-categories.html`, the promo banner is pinned to the **top of all sections**.
3. **Festive Bulk Discount Strip:** Placed strictly **below `{ Our Services }`** (`#services`) with responsive typography and high-contrast orange gradient branding.

### 4.9. Staff Activity & Login Audit Trail (No Popups)
- Located in `/pages/orders-dashboard.html` (`#viewPane_activity_logs`).
- **Dedicated View Pane:** Fully separate screen pane replacing previous modal popups.
- **Immutable Log Ledger:** Records staff sign-in/out, order modifications, deletion attempts, and Google Sheets sync with exact timestamps, staff IDs, IP addresses, and cryptographic hashes.
- **Inspection Panel:** Inline "Audit Event & Affected Records Inspector" opens cleanly inside the page when inspecting a log entry, with CSV export and real-time refresh.

### 4.10. Website CMS & Banners Manager
- **Banners & Sliders Tab:** Manage homepage slider banners with controls for Visible (Live) toggle, Position re-ordering, Preview, and Delete.
- Inner banner marketing content remains non-editable to preserve factory branding integrity, allowing operators to adjust display ordering and live visibility.

---

## 5. Product Catalog & Category Inventory

The catalog features **19 commercial products** across **8 core categories**:

| Product ID | SKU | Product Name | Category | Selling Price | Stock | Image Asset Path |
|---|---|---|---|---|---|---|
| `P00001` | `SMCG-BOX-RIGID` | Rigid Luxury Magnetic Gift Boxes | Packaging Boxes | ₹280.00 / Box | 850 | `/assets/images/products/custom-boxes.webp` |
| `P00002` | `SMCG-BOX-MAILER` | Custom Corrugated Mailer Boxes | Packaging Boxes | ₹18.50 / Pcs | 4,500 | `/assets/images/products/custom-boxes.webp` |
| `P00003` | `SMCG-BOX-MONOCARTON` | Pharmaceutical Monocarton Boxes | Packaging Boxes | ₹4.80 / Pcs | 12,000 | `/assets/images/products/custom-boxes.webp` |
| `P00004` | `SMCG-BOX-FOOD` | Eco Food Grade Takeaway Boxes | Packaging Boxes | ₹4.20 / Pcs | 6,000 | `/assets/images/products/food-box.webp` |
| `P00005` | `SMCG-LBL-VINYL` | Waterproof Die-Cut Vinyl Stickers | Stickers & Labels | ₹1.80 / Pcs | 25,000 | `/assets/images/products/diecut-vinyl.webp` |
| `P00006` | `SMCG-LBL-GOLD` | Metallic Gold Embossed Roll Labels | Stickers & Labels | ₹3.20 / Pcs | 18,000 | `/assets/images/products/gold-sticker.webp` |
| `P00007` | `SMCG-LBL-CLEAR` | Ultra-Clear Transparent Bottle Labels | Stickers & Labels | ₹2.10 / Pcs | 30,000 | `/assets/images/products/transparent-label.webp` |
| `P00008` | `SMCG-BC-FOIL` | Luxury Velvet Foil Business Cards | Corporate Stationery | ₹3.50 / Pcs | 20,000 | `/assets/images/products/foil-business-cards.webp` |
| `P00009` | `SMCG-STAT-LTR` | Corporate Executive Letterheads | Corporate Stationery | ₹2.20 / Pcs | 10,000 | `/assets/images/products/brochures-flyers.webp` |
| `P00010` | `SMCG-STAT-ENV` | Custom Peel-and-Seal Envelopes | Corporate Stationery | ₹2.80 / Pcs | 8,000 | `/assets/images/products/paper-bags.webp` |
| `P00011` | `SMCG-PRINT-BROCH`| Tri-Fold Marketing Brochures | Marketing Collateral | ₹2.80 / Pcs | 15,000 | `/assets/images/products/brochure.webp` |
| `P00012` | `SMCG-PRINT-CAT` | Saddle-Stitched Product Catalogues | Marketing Collateral | ₹14.00 / Pcs | 4,000 | `/assets/images/products/catalog.webp` |
| `P00013` | `SMCG-DISP-STND` | Retractable Roll-Up Promo Standee | Signage & Displays | ₹850.00 / Set | 120 | `/assets/images/products/standee.webp` |
| `P00014` | `SMCG-DISP-LED` | Ultra-Slim Backlit Fabric LED Board | Signage & Displays | ₹11,000.00 / Set| 40 | `/assets/images/products/led-sign-board.webp` |
| `P00015` | `SMCG-INV-WED` | Laser-Cut Royal Wedding Invitation Set | Wedding & Events | ₹95.00 / Set | 1,500 | `/assets/images/products/embossed-stone-print.webp` |
| `P00016` | `SMCG-CAL-DESK` | Executive Table Tent Desktop Calendar | Calendars & Planners | ₹65.00 / Pcs | 3,500 | `/assets/images/products/catalog.webp` |
| `P00017` | `SMCG-BC-GLASS` | Glass Finishing Crystal Gloss Visiting Cards | Corporate Stationery | ₹4.80 / Pcs | 15,000 | `/assets/images/products/glass-finishing-visiting-card.png` |
| **`P00018`** | **`SMCG-HOLO-BOX`** | **Prismatic Rainbow Holographic Luxury Rigid Box** | **Holographic & Metallic Prints** | **₹340.00 / Box** | **1,200** | **`/assets/images/products/custom-boxes.webp`** |
| **`P00019`** | **`SMCG-HOLO-VOID`**| **Tamper-Evident 3D Hologram Security Void Seals** | **Holographic & Metallic Prints** | **₹2.60 / Pcs** | **45,000** | **`/assets/images/products/gold-sticker.webp`** |

### Verified Category Addition (`CAT008`):
- **Category ID:** `CAT008`
- **Name:** Luxury Holographic & Metallic Prints
- **Slug:** `luxury-holographic-prints` / `holographic`
- **Description:** Anti-counterfeiting 3D holographic security foils, rainbow diffractive rigid boxes, and hot-stamped metallic cartons engineered at our Sivakasi finishing plant.
- **Verification:** Verified live filtering in `/pages/all-categories.html` and `/pages/products.html`. Products `P00018` and `P00019` render automatically with image previews, category badge, and Add-to-Cart actions.

---

## 6. Comprehensive Testing & Debug Audit Results

### 6.1. Route & HTTP Status Verification
Automated curl and HTTP crawler ran against all platform entry points on port 3000:

| Test Endpoint | Result | Response Code | Validation Status |
|---|---|---|---|
| `GET /` | OK | 200 | Passed |
| `GET /index.html` | OK | 200 | Passed |
| `GET /pages/about.html` | OK | 200 | Passed |
| `GET /pages/services.html` | OK | 200 | Passed |
| `GET /pages/all-categories.html` | OK | 200 | Passed |
| `GET /pages/portfolio.html` | OK | 200 | Passed |
| `GET /pages/gallery.html` | OK | 200 | Passed |
| `GET /pages/contact.html` | OK | 200 | Passed |
| `GET /pages/quotation.html` | OK | 200 | Passed |
| `GET /pages/products.html` | OK | 200 | Passed |
| `GET /pages/orders-dashboard.html`| OK | 200 | Passed |
| `GET /pages/invoice.html` | OK | 200 | Passed |

### 6.2. Static Asset & 404 Link Audit
- **CSS Stylesheets:** `css/main.css`, `css/navbar.css`, `css/responsive.css`, `css/pages.css`, `css/hero.css` — 100% synchronized with `/public/css/`. Zero missing files.
- **Images:** All referenced `.webp`, `.jpg`, and `.png` assets verified. Added image `Glass Finishing Visiting Card .png` mirrored to `public/assets/images/products/` with clean URL alias `glass-finishing-visiting-card.png`.
- **Scripts:** All 18 JavaScript modules in `js/` evaluated via `node -c` with zero syntax errors.

### 6.3. Compilation & TypeScript Linting
- **`compile_applet`:** Output `Build succeeded - the applet is compiled`.
- **`lint_applet` (`tsc --noEmit`):** Output `Linting completed successfully`. Zero type or syntax errors.

### 6.4. Resolved Bugs & Regressions Fixed

| Issue Observed | Root Cause | Fix Applied | Status |
|---|---|---|---|
| Duplicate announcement offer on wide screens (`image_6ad78f5e.png`) | Two identical HTML items rendered side-by-side in `js/cms-bridge.js`. | Replaced dual items with single offer item. Adapted marquee keyframe to scroll continuously from 0 with no intro delay. | **Resolved** |
| Unclickable mobile menu (`image_59263fc5.png`) | `.navbar-backdrop` had `z-index: 1045` in `<body>`, while `.site-header` had `z-index: 1030`, stacking the backdrop over the header drawer. | Reordered z-indices: backdrop (1035), `.site-header` (1070 when open), drawer (1080), nav links (1085). Added `stopPropagation` on drawer touches. | **Resolved** |
| Missing `OrderManagementDashboard.switchView` method | Button on line 10508 called `switchView('cms_media')`, but the API exposed `setSection`. | Added `switchView: setSection` alias to `window.OrderManagementDashboard` with support for both underscore and hyphen IDs. | **Resolved** |
| Missing Open Graph tags in `index.html` | `<meta property="og:title">` and `og:description` were absent. | Added OG tags matching `metadata.json` for optimal social sharing and preview cards. | **Resolved** |
| Unsynced image asset for visiting cards | User added `Glass Finishing Visiting Card .png` in `assets/images/products/`, but it was missing in `public/assets/...`. | Copied and normalized asset to `public/assets/images/products/`, and added `P00017` to the catalog store. | **Resolved** |

---

## 7. Operating & Maintenance Procedures

### 7.1. Running the Local Development Server
```bash
# Start Vite development server on port 3000
npm run dev
```

### 7.2. Compiling for Production
```bash
# Build production bundle
npm run build
```

### 7.3. Updating Dynamic Website Content via Dashboard
1. Open `/pages/orders-dashboard.html`.
2. Navigate to **Website CMS** (`data-nav-target="cms-overview"`).
3. Under **Banners & Sliders**, adjust banner slide positions, toggle visibility on/off, or preview live changes.
4. Under **Website Updates**, customize page SEO titles, descriptions, and hero copy.
5. All updates broadcast immediately to `js/cms-bridge.js` and persist to local JSON storage and Google Sheets.

---

*Certified and signed off: Sri Mahavishnu Colour Graphicz Engineering Team.*
