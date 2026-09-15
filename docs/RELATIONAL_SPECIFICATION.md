# Phase 4 — Relational Architecture & Referential Integrity Specification
**Project:** Sri Mahavishnu Colour Graphicz  
**Database Model:** Google Spreadsheet Relational Architecture (`Ecommerce_DB`)  
**Status:** Phase 4 Deliverable — Ready for Approval Gate  

---

## 1. Relational Map & Foreign Key Graph

In Google Sheets, tables (tabs) maintain referential integrity through deterministic primary and foreign key conventions:

```
                  ┌──────────────┐
                  │  Categories  │
                  │ (category_id)│
                  └──────┬───────┘
                         │ 1:N
                         ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  Suppliers   │  │   Products   │  │   Banners    │
│(supplier_id) │  │ (product_id) │  │  (banner_id) │
└──────┬───────┘  └──────┬───────┘  └──────────────┘
       │ 1:N             │ 1:N
       │                 ├───────────────────────────────┐
       ▼                 ▼                               ▼
┌──────────────┐  ┌──────────────┐                ┌──────────────┐
│  Purchases   │  │ Product_Image│                │  Inventory   │
│(purchase_id) │  │  (image_id)  │                │(inventory_id)│
└──────┬───────┘  └──────────────┘                └──────┬───────┘
       │ 1:N                                             │ 1:N
       ▼                                                 ▼
┌──────────────┐                          ┌──────────────────────┐
│Purchase_Items│                          │ Inventory_Movements  │
│  (item_id)   │                          │    (movement_id)     │
└──────────────┘                          └──────────────────────┘
                                                         ▲
                                                         │ 1:N
┌──────────────┐        ┌──────────────┐                 │
│  Customers   ├───────►│    Orders    ├─────────────────┘
│(customer_id) │ 1:N    │  (order_id)  │
└──────┬───────┘        └──────┬───────┘
       │ 1:N                   │ 1:N
       ▼                       ▼
┌──────────────┐        ┌──────────────┐        ┌──────────────┐
│Customer_Addrs│        │ Order_Items  │        │   Payments   │
│ (address_id) │        │  (item_id)   │        │ (payment_id) │
└──────────────┘        └──────────────┘        └──────────────┘
                               │                       ▲
                               ▼                       │ 1:1
                        ┌──────────────┐               │
                        │    Sales     ├───────────────┘
                        │  (sale_id)   │
                        └──────┬───────┘
                               │ 1:N
                               ▼
                        ┌──────────────┐
                        │  Sale_Items  │
                        │  (item_id)   │
                        └──────────────┘
```

---

## 2. Standardized ID Prefix Convention

To guarantee global uniqueness and instant entity classification, every ID follows a strict prefix formula:

| Entity Tab | ID Prefix | Sequence Pattern | Example | Description |
|---|---|---|---|---|
| **Products** | `P` | `P` + 5 digits | `P00001` | Unique master catalog item |
| **Categories** | `CAT` | `CAT` + 3 digits | `CAT001` | Product category classification |
| **Product Images** | `IMG` | `IMG` + 5 digits | `IMG00001` | Additional gallery image record |
| **Customers** | `C` | `C` + 5 digits | `C00001` | Registered or guest customer ledger |
| **Customer Addresses** | `ADDR` | `ADDR` + 5 digits | `ADDR00001` | Multi-shipping address |
| **Orders** | `ORD` | `ORD` + 5 digits | `ORD00001` | Online or quote checkout order |
| **Order Items** | `OITM` | `OITM` + 6 digits | `OITM000001`| Order line item with custom specs |
| **Sales** | `SAL` | `SAL` + 5 digits | `SAL00001` | Completed sale & billing transaction |
| **Sale Items** | `SITM` | `SITM` + 6 digits | `SITM000001`| Sales line item |
| **Purchases** | `PUR` | `PUR` + 5 digits | `PUR00001` | Supplier Purchase Order record |
| **Purchase Items** | `PITM` | `PITM` + 6 digits | `PITM000001`| Inward material stock item |
| **Suppliers** | `SUP` | `SUP` + 4 digits | `SUP0001` | Raw material mill / trade vendor |
| **Inventory** | `INV` | `INV` + 5 digits | `INV00001` | Warehouse stock record |
| **Inventory Movements**| `MOV` | `MOV` + 6 digits | `MOV000001`| Stock audit ledger entry |
| **Payments** | `PAY` | `PAY` + 5 digits | `PAY00001` | Financial transaction ledger |
| **Shipments** | `SHP` | `SHP` + 5 digits | `SHP00001` | Outward courier consignment |
| **Tracking** | `TRK` | `TRK` + 6 digits | `TRK000001`| Transit status checkpoint |
| **Banners** | `BAN` | `BAN` + 3 digits | `BAN001` | Homepage promo slider asset |

---

## 3. Referential Integrity Rules

Because Google Sheets does not enforce database constraints natively (such as `ON DELETE CASCADE` or `FOREIGN KEY REFERENCES`), the application enforces **Application-Level Referential Integrity** in the Edge Functions:

1. **Orphan Prevention**:
   - A `Product` cannot be deleted if referenced in `Order_Items`, `Sale_Items`, or `Inventory_Movements`. It is marked `status = INACTIVE` instead.
   - An `Order` must always resolve to an existing `customer_id`. If a guest checks out, a customer ledger entry is created first.
2. **Atomic Order Placement**:
   - Placing an order simultaneously creates:
     $$\text{Customer} \longrightarrow \text{Order} \longrightarrow \text{Order Items} \longrightarrow \text{Inventory Movement (-Qty)}$$
3. **Audit Trail Immutability**:
   - `Inventory_Movements` are insert-only. Stock levels in `Inventory` are always derived or verified against movement sum.
