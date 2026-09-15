# Database Architecture & PostgreSQL Schema Specification
**Project:** Sri Mahavishnu Colour Graphicz  
**Database Engine:** PostgreSQL 15 (Supabase Hosted)  
**Encoding:** UTF-8 | **Collation:** default | **UUID:** `gen_random_uuid()`  

---

## 1. Entity-Relationship Model & Core Relationships

```
                      ┌───────────────┐
                      │  CATEGORIES   │
                      └───────┬───────┘
                              │ 1:N
                      ┌───────▼───────┐
                      │   PRODUCTS    │◄─────────────────┐
                      └──┬─────────┬──┘                  │
                         │ 1:N     │ 1:N                 │
             ┌───────────┘         └────────────┐        │
             ▼                                  ▼        │
  ┌──────────────────────┐          ┌────────────────────┤
  │   PRODUCT_VARIANTS   │          │   PRODUCT_IMAGES   │
  └──────────┬───────────┘          └────────────────────┘
             │ 1:N
             ▼
  ┌──────────────────────┐          ┌────────────────────┐
  │      INVENTORY       │◄─────────┤     WAREHOUSES     │
  └──────────┬───────────┘ 1:N      └────────────────────┘
             │
             ▼
  ┌──────────────────────┐          ┌────────────────────┐
  │ INVENTORY_MOVEMENTS  │          │     SUPPLIERS      │
  └──────────────────────┘          └─────────┬──────────┘
                                              │ 1:N
  ┌──────────────────────┐          ┌─────────▼──────────┐
  │      CUSTOMERS       │          │     PURCHASES      │
  └──────────┬───────────┘          └─────────┬──────────┘
             │ 1:N                            │ 1:N
             ▼                                ▼
  ┌──────────────────────┐          ┌────────────────────┐
  │        ORDERS        │          │   PURCHASE_ITEMS   │
  └──────────┬───────────┘          └────────────────────┘
             │ 1:N
             ▼
  ┌──────────────────────┐
  │     ORDER_ITEMS      │
  └──────────────────────┘
             │
             ▼ (Generates)
  ┌──────────────────────┐          ┌────────────────────┐
  │        SALES         ├─────────►│       BILLS        │
  └──────────────────────┘          └─────────┬──────────┘
                                              │ 1:N
                                    ┌─────────▼──────────┐
                                    │     BILL_ITEMS     │
                                    └────────────────────┘
```

---

## 2. Table Specifications & Constraints

### 2.1 Users, Profiles & RBAC
- **`profiles`**
  - `id` (UUID, PK, references `auth.users(id)` ON DELETE CASCADE)
  - `full_name` (VARCHAR(150) NOT NULL)
  - `phone` (VARCHAR(20))
  - `avatar_url` (TEXT)
  - `status` (VARCHAR(30) DEFAULT 'ACTIVE')
  - `created_at`, `updated_at` (TIMESTAMPTZ DEFAULT NOW())
- **`roles`**
  - `id` (SERIAL, PK)
  - `code` (VARCHAR(50) UNIQUE NOT NULL) — e.g. `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `SALES`, `PURCHASE`, `INVENTORY`, `ACCOUNTS`, `SHIPPING`, `CONTENT_MANAGER`
  - `name` (VARCHAR(100) NOT NULL)
  - `description` (TEXT)
- **`user_roles`**
  - `user_id` (UUID, FK -> `profiles(id)`)
  - `role_id` (INT, FK -> `roles(id)`)
  - PRIMARY KEY (`user_id`, `role_id`)
- **`permissions`**
  - `id` (SERIAL, PK)
  - `code` (VARCHAR(100) UNIQUE NOT NULL) — e.g. `catalog.create`, `orders.edit`, `billing.view`
- **`role_permissions`**
  - `role_id` (INT, FK -> `roles(id)`)
  - `permission_id` (INT, FK -> `permissions(id)`)
  - PRIMARY KEY (`role_id`, `permission_id`)

### 2.2 Customers & Addresses
- **`customers`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `name` (VARCHAR(150) NOT NULL)
  - `phone` (VARCHAR(20) NOT NULL, INDEXED)
  - `email` (VARCHAR(150), INDEXED)
  - `company_name` (VARCHAR(150))
  - `gstin` (VARCHAR(15)) — 15-character GSTIN format
  - `state_code` (VARCHAR(2) NOT NULL DEFAULT '33') — Tamil Nadu: 33
  - `balance_amount` (NUMERIC(12,2) DEFAULT 0.00)
  - `created_at` (TIMESTAMPTZ DEFAULT NOW())
- **`customer_addresses`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `customer_id` (UUID FK -> `customers(id)` ON DELETE CASCADE)
  - `address_line1`, `address_line2` (TEXT NOT NULL)
  - `city` (VARCHAR(100) NOT NULL)
  - `state` (VARCHAR(100) NOT NULL DEFAULT 'Tamil Nadu')
  - `pincode` (VARCHAR(10) NOT NULL)
  - `is_default` (BOOLEAN DEFAULT FALSE)

### 2.3 Catalog (Categories, Products, Variants, Images)
- **`categories`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `name` (VARCHAR(100) NOT NULL)
  - `slug` (VARCHAR(120) UNIQUE NOT NULL)
  - `description` (TEXT)
  - `image_url` (TEXT)
  - `sort_order` (INT DEFAULT 0)
  - `is_active` (BOOLEAN DEFAULT TRUE)
- **`products`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `category_id` (UUID FK -> `categories(id)`)
  - `name` (VARCHAR(200) NOT NULL)
  - `slug` (VARCHAR(220) UNIQUE NOT NULL)
  - `sku` (VARCHAR(50) UNIQUE NOT NULL)
  - `hsn_code` (VARCHAR(15) NOT NULL DEFAULT '4819') — Printing & Packaging HSN
  - `description` (TEXT)
  - `specifications` (JSONB DEFAULT '{}'::jsonb) — paper GSM, finish, dimensions
  - `mrp` (NUMERIC(12,2) NOT NULL DEFAULT 0.00)
  - `selling_price` (NUMERIC(12,2) NOT NULL DEFAULT 0.00)
  - `cost_price` (NUMERIC(12,2) NOT NULL DEFAULT 0.00)
  - `gst_rate` (NUMERIC(5,2) NOT NULL DEFAULT 18.00) — Standard 18%
  - `unit` (VARCHAR(20) DEFAULT 'PCS') — PCS, SET, BOX, SQFT
  - `min_order_qty` (INT DEFAULT 1)
  - `is_featured` (BOOLEAN DEFAULT FALSE)
  - `is_active` (BOOLEAN DEFAULT TRUE)
  - `created_at`, `updated_at` (TIMESTAMPTZ DEFAULT NOW())
- **`product_variants`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `product_id` (UUID FK -> `products(id)` ON DELETE CASCADE)
  - `variant_sku` (VARCHAR(60) UNIQUE NOT NULL)
  - `name` (VARCHAR(150) NOT NULL) — e.g. "350 GSM Velvet Matte - 500 Pcs"
  - `additional_price` (NUMERIC(12,2) DEFAULT 0.00)
  - `cost_price` (NUMERIC(12,2) DEFAULT 0.00)
  - `attributes` (JSONB) — `{ "gsm": "350", "finish": "matte", "qty_tier": 500 }`
- **`product_images`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `product_id` (UUID FK -> `products(id)` ON DELETE CASCADE)
  - `image_url` (TEXT NOT NULL)
  - `alt_text` (VARCHAR(150))
  - `is_primary` (BOOLEAN DEFAULT FALSE)
  - `sort_order` (INT DEFAULT 0)

### 2.4 Inventory & Movement Control
- **`warehouses`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `name` (VARCHAR(100) NOT NULL DEFAULT 'Main Sivakasi Unit')
  - `code` (VARCHAR(20) UNIQUE NOT NULL DEFAULT 'WH-SVK-01')
  - `location` (TEXT DEFAULT '1073/3 P.K.N. Road, Sivakasi')
- **`inventory`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `warehouse_id` (UUID FK -> `warehouses(id)`)
  - `product_id` (UUID FK -> `products(id)`)
  - `variant_id` (UUID FK -> `product_variants(id)` NULLABLE)
  - `stock_quantity` (NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (stock_quantity >= 0))
  - `reserved_quantity` (NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (reserved_quantity >= 0))
  - `minimum_stock_alert` (NUMERIC(12,2) NOT NULL DEFAULT 10.00)
  - UNIQUE (`warehouse_id`, `product_id`, `variant_id`)
- **`inventory_movements`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `inventory_id` (UUID FK -> `inventory(id)`)
  - `movement_type` (VARCHAR(30) NOT NULL) — `PURCHASE`, `SALE`, `RETURN`, `DAMAGE`, `ADJUSTMENT`
  - `quantity` (NUMERIC(12,2) NOT NULL) — Signed or unsigned with direction
  - `balance_before` (NUMERIC(12,2) NOT NULL)
  - `balance_after` (NUMERIC(12,2) NOT NULL)
  - `reference_id` (UUID) — order_id, purchase_id, or adjustment note
  - `reason` (TEXT)
  - `created_by` (UUID FK -> `profiles(id)`)
  - `created_at` (TIMESTAMPTZ DEFAULT NOW())

### 2.5 Purchases & Suppliers
- **`suppliers`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `company_name` (VARCHAR(150) NOT NULL)
  - `contact_person` (VARCHAR(100))
  - `phone` (VARCHAR(20) NOT NULL)
  - `email` (VARCHAR(150))
  - `gstin` (VARCHAR(15))
  - `state_code` (VARCHAR(2) DEFAULT '33')
  - `address` (TEXT)
- **`purchases`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `purchase_number` (VARCHAR(50) UNIQUE NOT NULL)
  - `supplier_id` (UUID FK -> `suppliers(id)`)
  - `status` (VARCHAR(30) NOT NULL DEFAULT 'DRAFT') — `DRAFT`, `ORDERED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CANCELLED`
  - `subtotal` (NUMERIC(12,2) NOT NULL DEFAULT 0.00)
  - `tax_total` (NUMERIC(12,2) NOT NULL DEFAULT 0.00)
  - `grand_total` (NUMERIC(12,2) NOT NULL DEFAULT 0.00)
  - `paid_amount` (NUMERIC(12,2) NOT NULL DEFAULT 0.00)
  - `payment_status` (VARCHAR(30) DEFAULT 'PENDING')
  - `received_date` (TIMESTAMPTZ)
  - `created_at` (TIMESTAMPTZ DEFAULT NOW())
- **`purchase_items`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `purchase_id` (UUID FK -> `purchases(id)` ON DELETE CASCADE)
  - `product_id` (UUID FK -> `products(id)`)
  - `variant_id` (UUID FK -> `product_variants(id)` NULLABLE)
  - `quantity_ordered` (NUMERIC(12,2) NOT NULL)
  - `quantity_received` (NUMERIC(12,2) NOT NULL DEFAULT 0.00)
  - `unit_cost` (NUMERIC(12,2) NOT NULL)
  - `tax_rate` (NUMERIC(5,2) DEFAULT 18.00)
  - `total_cost` (NUMERIC(12,2) NOT NULL)

### 2.6 Orders & Sales (Online & Manual Counter)
- **`orders`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `order_number` (VARCHAR(50) UNIQUE NOT NULL) — e.g. `ORD-2026-0001`
  - `customer_id` (UUID FK -> `customers(id)`)
  - `source` (VARCHAR(30) NOT NULL DEFAULT 'STOREFRONT') — `STOREFRONT`, `WHATSAPP`, `MANUAL_ADMIN`, `PHONE`
  - `status` (VARCHAR(30) NOT NULL DEFAULT 'PENDING') — `PENDING`, `CONFIRMED`, `PROCESSING`, `PRINTING`, `PACKED`, `SHIPPED`, `DELIVERED`, `CANCELLED`
  - `subtotal` (NUMERIC(12,2) NOT NULL)
  - `discount_amount` (NUMERIC(12,2) DEFAULT 0.00)
  - `tax_amount` (NUMERIC(12,2) NOT NULL)
  - `shipping_fee` (NUMERIC(12,2) DEFAULT 0.00)
  - `grand_total` (NUMERIC(12,2) NOT NULL)
  - `payment_method` (VARCHAR(50) DEFAULT 'WHATSAPP_CONFIRMED')
  - `payment_status` (VARCHAR(30) DEFAULT 'UNPAID')
  - `notes` (TEXT)
  - `created_at` (TIMESTAMPTZ DEFAULT NOW())
- **`order_items`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `order_id` (UUID FK -> `orders(id)` ON DELETE CASCADE)
  - `product_id` (UUID FK -> `products(id)`)
  - `variant_id` (UUID FK -> `product_variants(id)` NULLABLE)
  - `product_name` (VARCHAR(200) NOT NULL)
  - `specifications` (JSONB)
  - `unit_price` (NUMERIC(12,2) NOT NULL)
  - `quantity` (NUMERIC(12,2) NOT NULL)
  - `total_price` (NUMERIC(12,2) NOT NULL)
- **`sales`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `sale_number` (VARCHAR(50) UNIQUE NOT NULL)
  - `order_id` (UUID FK -> `orders(id)` NULLABLE)
  - `customer_id` (UUID FK -> `customers(id)`)
  - `sale_type` (VARCHAR(30) NOT NULL) — `ONLINE_ORDER`, `MANUAL_COUNTER`
  - `subtotal` (NUMERIC(12,2) NOT NULL)
  - `tax_amount` (NUMERIC(12,2) NOT NULL)
  - `grand_total` (NUMERIC(12,2) NOT NULL)
  - `created_by` (UUID FK -> `profiles(id)`)
  - `created_at` (TIMESTAMPTZ DEFAULT NOW())
- **`sale_items`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `sale_id` (UUID FK -> `sales(id)` ON DELETE CASCADE)
  - `product_id` (UUID FK -> `products(id)`)
  - `variant_id` (UUID FK -> `product_variants(id)` NULLABLE)
  - `quantity` (NUMERIC(12,2) NOT NULL)
  - `unit_rate` (NUMERIC(12,2) NOT NULL)
  - `line_total` (NUMERIC(12,2) NOT NULL)

### 2.7 Billing & Compliant GST Sequences
- **`bill_sequences`**
  - `id` (SERIAL PK)
  - `financial_year` (VARCHAR(10) NOT NULL) — e.g. `2026-27`
  - `bill_type` (VARCHAR(30) NOT NULL) — `TAX_INVOICE`, `PURCHASE_BILL`, `ESTIMATE`, `CREDIT_NOTE`
  - `prefix` (VARCHAR(15) NOT NULL DEFAULT 'SMCG/')
  - `current_number` (INT NOT NULL DEFAULT 0)
  - UNIQUE (`financial_year`, `bill_type`)
- **`bills`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `bill_number` (VARCHAR(60) UNIQUE NOT NULL) — e.g. `SMCG/2026-27/0001`
  - `bill_type` (VARCHAR(30) NOT NULL DEFAULT 'TAX_INVOICE')
  - `bill_date` (DATE NOT NULL DEFAULT CURRENT_DATE)
  - `sale_id` (UUID FK -> `sales(id)` NULLABLE)
  - `order_id` (UUID FK -> `orders(id)` NULLABLE)
  - `customer_id` (UUID FK -> `customers(id)`)
  - `customer_gstin` (VARCHAR(15))
  - `customer_name` (VARCHAR(150) NOT NULL)
  - `place_of_supply` (VARCHAR(50) NOT NULL DEFAULT '33-Tamil Nadu')
  - `is_interstate` (BOOLEAN NOT NULL DEFAULT FALSE)
  - `subtotal` (NUMERIC(12,2) NOT NULL)
  - `discount` (NUMERIC(12,2) DEFAULT 0.00)
  - `cgst` (NUMERIC(12,2) DEFAULT 0.00)
  - `sgst` (NUMERIC(12,2) DEFAULT 0.00)
  - `igst` (NUMERIC(12,2) DEFAULT 0.00)
  - `round_off` (NUMERIC(6,2) DEFAULT 0.00)
  - `grand_total` (NUMERIC(12,2) NOT NULL)
  - `amount_in_words` (TEXT NOT NULL)
  - `status` (VARCHAR(30) DEFAULT 'ISSUED') — `DRAFT`, `ISSUED`, `PAID`, `CANCELLED`
  - `created_at` (TIMESTAMPTZ DEFAULT NOW())
- **`bill_items`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `bill_id` (UUID FK -> `bills(id)` ON DELETE CASCADE)
  - `item_description` (TEXT NOT NULL)
  - `hsn_code` (VARCHAR(15) NOT NULL DEFAULT '4819')
  - `quantity` (NUMERIC(12,2) NOT NULL)
  - `unit` (VARCHAR(20) DEFAULT 'PCS')
  - `rate` (NUMERIC(12,2) NOT NULL)
  - `taxable_value` (NUMERIC(12,2) NOT NULL)
  - `gst_rate` (NUMERIC(5,2) DEFAULT 18.00)
  - `cgst_amount` (NUMERIC(12,2) DEFAULT 0.00)
  - `sgst_amount` (NUMERIC(12,2) DEFAULT 0.00)
  - `igst_amount` (NUMERIC(12,2) DEFAULT 0.00)
  - `total` (NUMERIC(12,2) NOT NULL)

### 2.8 Shipping & Consignment Tracking
- **`shipments`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `order_id` (UUID FK -> `orders(id)`)
  - `courier_name` (VARCHAR(100) NOT NULL) — e.g. ST Courier, Professional, DTDC, VRL Logistics
  - `tracking_number` (VARCHAR(100) NOT NULL, INDEXED)
  - `tracking_url` (TEXT)
  - `shipping_cost` (NUMERIC(12,2) DEFAULT 0.00)
  - `weight_kg` (NUMERIC(8,2))
  - `dispatch_date` (TIMESTAMPTZ DEFAULT NOW())
  - `expected_delivery` (DATE)
  - `current_status` (VARCHAR(40) DEFAULT 'SHIPPED')
- **`tracking_events`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `shipment_id` (UUID FK -> `shipments(id)` ON DELETE CASCADE)
  - `status` (VARCHAR(40) NOT NULL)
  - `location` (VARCHAR(150))
  - `remarks` (TEXT)
  - `recorded_at` (TIMESTAMPTZ DEFAULT NOW())

### 2.9 Marketing Banners & Media Storage
- **`banners`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `title` (VARCHAR(150) NOT NULL)
  - `subtitle` (TEXT)
  - `desktop_image_url` (TEXT NOT NULL)
  - `mobile_image_url` (TEXT)
  - `target_link` (VARCHAR(255))
  - `badge_text` (VARCHAR(50))
  - `start_date` (TIMESTAMPTZ DEFAULT NOW())
  - `end_date` (TIMESTAMPTZ)
  - `sort_order` (INT DEFAULT 0)
  - `status` (VARCHAR(20) DEFAULT 'ACTIVE') — `ACTIVE`, `INACTIVE`
- **`media`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `bucket_name` (VARCHAR(50) NOT NULL)
  - `file_path` (TEXT NOT NULL)
  - `file_name` (VARCHAR(200) NOT NULL)
  - `mime_type` (VARCHAR(50) NOT NULL)
  - `file_size_bytes` (BIGINT NOT NULL)
  - `uploaded_by` (UUID FK -> `profiles(id)`)
  - `created_at` (TIMESTAMPTZ DEFAULT NOW())

### 2.10 Audit Logs & Notifications
- **`audit_logs`**
  - `id` (BIGSERIAL PK)
  - `user_id` (UUID)
  - `action` (VARCHAR(50) NOT NULL) — `LOGIN`, `CREATE`, `UPDATE`, `DELETE`, `STOCK_ADJUSTMENT`, `ORDER_STATUS`, `BILL_ISSUED`
  - `entity_name` (VARCHAR(50) NOT NULL)
  - `entity_id` (TEXT)
  - `before_values` (JSONB)
  - `after_values` (JSONB)
  - `ip_address` (INET)
  - `timestamp` (TIMESTAMPTZ DEFAULT NOW())
- **`notifications`**
  - `id` (UUID PK DEFAULT gen_random_uuid())
  - `type` (VARCHAR(40) NOT NULL) — `LOW_STOCK`, `NEW_ORDER`, `PURCHASE_RECEIVED`, `PAYMENT_DUE`
  - `title` (VARCHAR(200) NOT NULL)
  - `message` (TEXT NOT NULL)
  - `is_read` (BOOLEAN DEFAULT FALSE)
  - `link` (VARCHAR(255))
  - `created_at` (TIMESTAMPTZ DEFAULT NOW())
