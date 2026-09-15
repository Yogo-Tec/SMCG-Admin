# Deployment & Configuration Specification
**Project:** Sri Mahavishnu Colour Graphicz  
**Target Environments:** Development (AI Studio Sandbox) & Production (Supabase Free Tier + Custom Domain)  

---

## 1. Environment Configurations

### Client-Side (Public Variables)
Declared in `.env.example` and accessible to frontend JavaScript:
```env
# Supabase Public API Configuration
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

### Server / Edge Functions (Protected Secrets)
Configured exclusively in Supabase Vault / Edge Secrets:
```env
SUPABASE_SERVICE_ROLE_KEY=your-secret-service-role-key
```

---

## 2. Directory Structure Blueprint

```
PROJECT_ROOT/
├── index.html                     # Customer Homepage (3D Showcase & Heritage)
├── pages/                         # Customer Storefront Subpages
│   ├── all-categories.html        # Dynamic Catalog
│   ├── products.html              # Filterable Product Grid
│   ├── services.html              # 9 Specialized Divisions
│   ├── quotation.html             # Quote Engine
│   ├── invoice.html               # Bill of Supply & GST Tax Invoice
│   ├── about.html                 # Sivakasi Printing Infrastructure
│   ├── contact.html               # Contact Details & Map
│   ├── portfolio.html             # Showcase
│   └── gallery.html               # Plant Machinery
│
├── admin/                         # Admin Dashboard (Protected UI)
│   ├── login.html                 # Supabase Auth Login
│   ├── index.html                 # Operational KPIs, Charts & Feeds
│   ├── products.html              # Product CRUD, Variants & HSN
│   ├── inventory.html             # Warehouse Stock & Movements
│   ├── purchases.html             # Supplier POs & Inward Stock
│   ├── orders.html                # Online & WhatsApp Orders
│   ├── sales.html                 # Sales Ledger & POS Counter Sales
│   ├── billing.html               # GST Invoices, Bill Sequences & PDF
│   ├── shipments.html             # Courier Tracking & Consignments
│   ├── banners.html               # 3D Hero & Promo Banner Manager
│   ├── media.html                 # Supabase Storage Explorer
│   ├── customers.html             # Customer Ledger & Balances
│   ├── reports.html               # Sales, Tax (GSTR-1), Inventory Reports
│   ├── users.html                 # Staff RBAC & Permissions
│   └── settings.html              # Company GSTIN, Sivakasi Address, Terms
│
├── docs/                          # Architecture & Compliance
│   ├── PROJECT_RECOVERY_AUDIT.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_ARCHITECTURE.md
│   ├── API_ARCHITECTURE.md
│   ├── SECURITY.md
│   └── DEPLOYMENT.md
│
├── supabase/                      # Database & Backend Logic
│   ├── migrations/                # Versioned SQL Migrations (001 - 016)
│   └── functions/                 # Deno Edge Functions
│
├── css/                           # Frontend Stylesheets
├── js/                            # Modular Frontend Controllers
└── assets/                        # Static Visual Assets
```

---

## 3. Production Deployment Checklist
1. Connect Supabase project via `supabase link --project-ref <id>`.
2. Push migrations via `supabase db push`.
3. Apply seed data for categories, Sivakasi company settings, and default admin account.
4. Configure CORS to allow storefront custom domain.
5. Point DNS A/CNAME records to custom domain with SSL auto-provisioning.
