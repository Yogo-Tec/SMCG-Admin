# Google Sheets Business Data Store — Schema & Tab Specification
**Project:** Sri Mahavishnu Colour Graphicz  
**Database Model:** Google Spreadsheet as Master Business Data Store  
**Access Model:** Web-Published CSV/TSV/JSON + Supabase Edge Gateway (Read/Write)  
**Status:** Phase 3 Specification & Seed Catalog Deliverable  

---

## 1. Master Spreadsheet Structure (`Ecommerce_DB`)

The single Google Spreadsheet `Ecommerce_DB` comprises 20 relational-modeled sheet tabs:

```
Ecommerce_DB
│
├── 1.  Products               (Master product catalog & base specifications)
├── 2.  Product_Images         (Media URLs, primary flags, and sort orders)
├── 3.  Categories             (Product groupings, banners, and icons)
├── 4.  Customers              (Customer master ledger, phone, GSTIN)
├── 5.  Customer_Addresses     (Billing & multi-shipping addresses)
├── 6.  Orders                 (Customer orders, status, totals, source)
├── 7.  Order_Items            (Line items with finishes, quantities, unit prices)
├── 8.  Sales                  (Direct POS walk-in & online sales ledger)
├── 9.  Sale_Items             (Sales ledger line items)
├── 10. Purchases              (Supplier purchase orders & inward bills)
├── 11. Purchase_Items         (Purchase line items & cost prices)
├── 12. Suppliers              (Raw paper mills, foil vendors, ink suppliers)
├── 13. Inventory              (Warehouse stock balance & reorder levels)
├── 14. Inventory_Movements    (Audited stock ledger: +Purchase, -Sale, Adj)
├── 15. Payments               (Cash, UPI, NEFT, GPay transaction logs)
├── 16. Shipments              (Courier consignments: ST, VRL, Professional)
├── 17. Tracking               (Checkpoint timestamps and delivery status)
├── 18. Banners                (3D Hero cards, promo carousel image links)
├── 19. Bill_Settings          (Sivakasi factory address, GSTIN, bank info)
└── 20. Settings               (Coupons, discount rules, system flags)
```

---

## 2. Detailed Tab Schemas & Column Definitions

### Tab 1: `Products`
| Column Header | Data Type | Sample Value | Description |
|---|---|---|---|
| `product_id` | TEXT (PK) | `P00001` | Unique alphanumeric product ID |
| `sku` | TEXT (Unique) | `SMCG-BOX-001` | Stock Keeping Unit |
| `name` | TEXT | `Rigid Luxury Gift Boxes` | Display title |
| `category_id` | TEXT (FK) | `CAT001` | Foreign Key -> `Categories.category_id` |
| `hsn_code` | TEXT | `4819` | Indian GST HSN Code for paper packaging |
| `description` | TEXT | `Handmade rigid gift box with magnetic lid` | Full description |
| `mrp` | NUMERIC | `450.00` | Maximum Retail Price |
| `selling_price` | NUMERIC | `280.00` | Standard selling price per unit/box |
| `purchase_price`| NUMERIC | `140.00` | Unit material cost price |
| `gst_percent` | NUMERIC | `18.0` | Applicable GST rate percentage |
| `unit` | TEXT | `PCS` | PCS, BOX, SET, SQFT |
| `stock` | NUMERIC | `500` | Current available warehouse stock |
| `min_stock` | NUMERIC | `50` | Low stock alert threshold |
| `image` | TEXT | `assets/images/products/rigid-box.jpg` | Primary image URL or Drive link |
| `status` | TEXT | `ACTIVE` | `ACTIVE` or `INACTIVE` |
| `created_at` | ISO DATE | `2026-09-15T00:00:00Z` | Creation timestamp |
| `updated_at` | ISO DATE | `2026-09-15T00:00:00Z` | Last updated timestamp |

### Tab 2: `Categories`
| Column Header | Data Type | Sample Value | Description |
|---|---|---|---|
| `category_id` | TEXT (PK) | `CAT001` | Category Unique Identifier |
| `name` | TEXT | `Packaging Boxes` | Category display name |
| `slug` | TEXT | `packaging-boxes` | URL-safe slug |
| `icon` | TEXT | `bi-box-seam` | Bootstrap / Lucide icon class |
| `image_url` | TEXT | `assets/images/categories/packaging.jpg` | Header banner image |
| `sort_order` | NUMBER | `1` | Menu ordering position |
| `status` | TEXT | `ACTIVE` | Active status |

### Tab 3: `Customers`
| Column Header | Data Type | Sample Value | Description |
|---|---|---|---|
| `customer_id` | TEXT (PK) | `C00001` | Unique Customer ID |
| `name` | TEXT | `Karthik Sundaram` | Contact Name / Firm Name |
| `mobile` | TEXT (Index)| `9876543210` | 10-digit mobile number |
| `email` | TEXT | `karthik@example.com`| Email address |
| `gstin` | TEXT | `33AAAAA0000A1Z5` | 15-digit GSTIN (optional B2B) |
| `address` | TEXT | `12/4 Cross Street, Bypass Road` | Street address |
| `city` | TEXT | `Sivakasi` | City |
| `state` | TEXT | `Tamil Nadu` | State (Defaults to Tamil Nadu) |
| `state_code` | TEXT | `33` | GST State Code (33 for TN) |
| `pincode` | TEXT | `626123` | 6-digit postal code |
| `created_at` | ISO DATE | `2026-09-15T00:00:00Z` | Customer created date |

### Tab 4: `Orders`
| Column Header | Data Type | Sample Value | Description |
|---|---|---|---|
| `order_id` | TEXT (PK) | `ORD00001` | Unique internal order ID |
| `order_number` | TEXT | `SMCG-ORD-2026-0001` | Public customer order number |
| `customer_id` | TEXT (FK) | `C00001` | FK -> `Customers.customer_id` |
| `order_date` | ISO DATE | `2026-09-15T10:30:00Z` | Date and time order placed |
| `source` | TEXT | `STOREFRONT` | `STOREFRONT`, `WHATSAPP`, `WALK_IN` |
| `subtotal` | NUMERIC | `3500.00` | Items gross amount |
| `discount` | NUMERIC | `350.00` | Coupon / promotional discount |
| `taxable_value` | NUMERIC | `3150.00` | Net taxable value |
| `cgst` | NUMERIC | `283.50` | Central GST (9% for intra-state) |
| `sgst` | NUMERIC | `283.50` | State GST (9% for intra-state) |
| `igst` | NUMERIC | `0.00` | Integrated GST (18% for inter-state)|
| `shipping` | NUMERIC | `150.00` | Delivery / courier charge |
| `grand_total` | NUMERIC | `3867.00` | Final rounded payable amount |
| `payment_status`| TEXT | `PAID` | `PENDING`, `PAID`, `PARTIAL` |
| `order_status` | TEXT | `PROCESSING` | `NEW`, `PROCESSING`, `PRINTING`, `SHIPPED`, `DELIVERED` |
| `drive_file_id` | TEXT | `1A2b3C4d5E...` | Permanent Bill Google Drive File ID |
| `drive_url` | TEXT | `https://drive.google.com/...` | Viewable bill link |

### Tab 5: `Order_Items`
| Column Header | Data Type | Sample Value | Description |
|---|---|---|---|
| `item_id` | TEXT (PK) | `ITEM00001` | Unique item line ID |
| `order_id` | TEXT (FK) | `ORD00001` | FK -> `Orders.order_id` |
| `product_id` | TEXT (FK) | `P00001` | FK -> `Products.product_id` |
| `product_name` | TEXT | `Luxury Foil Visiting Cards` | Snapshot title |
| `specs` | TEXT | `350 GSM, Velvet Matte, Gold Foil` | Selected production finishes |
| `quantity` | NUMERIC | `1000` | Quantity ordered |
| `unit_price` | NUMERIC | `3.50` | Unit selling price applied |
| `total_price` | NUMERIC | `3500.00` | Line total |

### Tab 6: `Inventory` & `Inventory_Movements`
- `Inventory`: `inventory_id`, `product_id`, `warehouse_name`, `stock_quantity`, `reserved_quantity`, `min_alert_level`, `last_updated`.
- `Inventory_Movements`: `movement_id`, `product_id`, `type` (`PURCHASE`, `SALE`, `DAMAGE`, `ADJUSTMENT`), `quantity` (`+` or `-`), `balance_before`, `balance_after`, `reference_id` (Order/PO), `remarks`, `created_at`.

### Tab 7: `Bill_Settings` (Sivakasi Agency Config)
- `company_name`: `Sri Mahavishnu Colour Graphicz`
- `address`: `1073/3, P.K.N. Road, Sivakasi - 626123, Tamil Nadu, India`
- `phone`: `+91 84382 83441`
- `email`: `colourgraphiczdesigner@gmail.com`
- `gstin`: `33AAAAA0000A1Z5`
- `bank_name`: `State Bank of India - Sivakasi Branch`
- `account_number`: `30001234567`
- `ifsc_code`: `SBIN0000918`
- `upi_id`: `8438283441@upi`
