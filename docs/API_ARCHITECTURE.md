# API Architecture & PostgREST / Edge Functions Specification
**Project:** Sri Mahavishnu Colour Graphicz  
**API Protocols:** RESTful (Supabase PostgREST v11) + WebSockets (Realtime) + HTTPS Edge Functions (Deno)  

---

## 1. RESTful Endpoints Mapping (PostgREST)

All PostgREST endpoints inherit table names under `https://<PROJECT_ID>.supabase.co/rest/v1/`.

| Resource | Method | Path | Auth / Permission | Description |
|---|---|---|---|---|
| **Products** | `GET` | `/products?select=*,categories(*),product_images(*)` | `anon` / `authenticated` | Fetch public catalogue with active filters |
| **Products** | `POST` | `/products` | `catalog.create` | Add new product with SKU & HSN |
| **Categories** | `GET` | `/categories?is_active=eq.true` | `anon` / `authenticated` | Active category listing |
| **Banners** | `GET` | `/banners?status=eq.ACTIVE&order=sort_order.asc` | `anon` / `authenticated` | Active hero & promo banners |
| **Orders** | `POST` | `/orders` | `anon` (checkout) or `orders.create` | Submit storefront cart order |
| **Orders** | `GET` | `/orders?id=eq.{id}&select=*,order_items(*)` | Customer (own) or `orders.view` | Order status & line items |
| **Inventory** | `GET` | `/inventory?select=*,products(name,sku)` | `inventory.view` | Stock balance and alerts |
| **Purchases** | `GET` | `/purchases?select=*,suppliers(*)` | `purchase.view` | Inward vendor purchase orders |
| **Sales** | `GET` | `/sales?select=*,customers(*)` | `sales.view` | Master sales ledger |
| **Bills** | `GET` | `/bills?order=bill_date.desc` | `billing.view` | GST Tax Invoices and Bill of Supply |
| **Shipments** | `GET` | `/shipments?order_id=eq.{id}` | `shipping.view` or Customer | Consignment dispatch & events |

---

## 2. Supabase Edge Functions (Atomic Backend Logic)

For complex multi-table transactional workflows, security validation, and computation, Supabase Edge Functions execute in Deno without needing an Express server:

### 2.1 `/functions/v1/create-sale`
- **Method:** `POST`
- **Trigger:** Storefront order confirmation or Manual POS sale
- **Payload:**
  ```json
  {
    "order_id": "optional-uuid",
    "customer_id": "uuid",
    "sale_type": "ONLINE_ORDER",
    "items": [
      { "product_id": "uuid", "variant_id": "uuid", "quantity": 500, "unit_rate": 3.20 }
    ],
    "payment_method": "UPI",
    "generate_tax_invoice": true
  }
  ```
- **Execution Flow:**
  1. Validates inventory availability (`stock_quantity >= requested_quantity`).
  2. Creates atomic `sales` and `sale_items` rows.
  3. Deducts inventory and logs `inventory_movements` (Type: `SALE`).
  4. Calls `next_bill_number('2026-27', 'TAX_INVOICE')`.
  5. Computes CGST/SGST (intra-state) or IGST (inter-state) based on customer state code.
  6. Inserts immutable `bills` and `bill_items` record.
  7. Returns `{ "sale_id": "...", "bill_number": "SMCG/2026-27/0001", "invoice_url": "..." }`.

### 2.2 `/functions/v1/generate-bill`
- **Method:** `POST`
- **Payload:** `{ "bill_id": "uuid", "format": "A4" | "THERMAL_80MM" }`
- **Logic:** Resolves placeholders, formats currency to INR (Indian numbering standard e.g. ₹1,25,000.00), converts numbers to words (*"Rupees One Lakh Twenty-Five Thousand Only"*), and produces clean printable HTML or PDF stream.

### 2.3 `/functions/v1/stock-adjustment`
- **Method:** `POST`
- **Permission:** `INVENTORY` or `SUPER_ADMIN` role required
- **Payload:** `{ "inventory_id": "uuid", "adjustment_qty": -5, "reason": "Water damage in Sivakasi godown" }`
- **Logic:** Records movement, prevents negative balance (unless explicitly enabled), updates current stock, logs user audit trail.

---

## 3. Realtime WebSockets Channels
- **`orders-feed`**: Broadcasts `INSERT` on `orders` to Admin Dashboard in real-time with instant audio ding.
- **`inventory-alerts`**: Broadcasts when `stock_quantity <= minimum_stock_alert`.
