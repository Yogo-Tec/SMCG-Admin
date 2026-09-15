# Security & Row Level Security (RLS) Specification
**Project:** Sri Mahavishnu Colour Graphicz  
**Security Model:** Supabase PostgreSQL Row Level Security (RLS) + Supabase Auth JWT  

---

## 1. Core Security Principles
1. **Zero Exposure of Secrets:**
   - The browser client MUST ONLY ever receive `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
   - The `SUPABASE_SERVICE_ROLE_KEY` is strictly reserved for Edge Functions and server migrations.
2. **Default Deny Policy:**
   - `ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;` is executed on **EVERY** table.
   - Without an explicit policy, no record can be selected, inserted, updated, or deleted.
3. **Role Authorization Helper:**
   A security definer function checks authenticated user roles:
   ```sql
   CREATE OR REPLACE FUNCTION auth.has_role(required_role text)
   RETURNS boolean AS $$
   BEGIN
     RETURN EXISTS (
       SELECT 1 FROM user_roles ur
       JOIN roles r ON ur.role_id = r.id
       WHERE ur.user_id = auth.uid()
       AND (r.code = required_role OR r.code = 'SUPER_ADMIN')
     );
   END;
   $$ LANGUAGE plpgsql SECURITY DEFINER;
   ```

---

## 2. Table-by-Table RLS Matrix

| Table | Policy Name | Command | Who | Condition / Expression |
|---|---|---|---|---|
| **products** | `Public can read active products` | `SELECT` | `public` | `is_active = true` |
| **products** | `Catalog staff manage products` | `ALL` | `authenticated` | `auth.has_role('ADMIN') OR auth.has_role('SUPER_ADMIN')` |
| **categories** | `Public can read active categories` | `SELECT` | `public` | `is_active = true` |
| **categories** | `Admin manage categories` | `ALL` | `authenticated` | `auth.has_role('ADMIN')` |
| **banners** | `Public can view active banners` | `SELECT` | `public` | `status = 'ACTIVE' AND (end_date IS NULL OR end_date >= now())` |
| **banners** | `Content manager manage banners` | `ALL` | `authenticated` | `auth.has_role('CONTENT_MANAGER')` |
| **orders** | `Public can place orders` | `INSERT` | `public` | `true` (Customer checkout) |
| **orders** | `Customers view own order` | `SELECT` | `public` | `id::text = (current_setting('request.jwt.claims', true)::jsonb->>'order_id')` or `auth.uid() = customer_id` |
| **orders** | `Sales & Admin manage orders` | `ALL` | `authenticated` | `auth.has_role('SALES')` |
| **inventory** | `Inventory staff access inventory` | `ALL` | `authenticated` | `auth.has_role('INVENTORY')` |
| **purchases** | `Purchase staff access purchases` | `ALL` | `authenticated` | `auth.has_role('PURCHASE')` |
| **sales** | `Sales & Accounts view sales` | `SELECT` | `authenticated` | `auth.has_role('SALES') OR auth.has_role('ACCOUNTS')` |
| **bills** | `Accounts manage billing` | `ALL` | `authenticated` | `auth.has_role('ACCOUNTS')` |
| **bills** | `Customer view own bill` | `SELECT` | `public` | By verified signed order token |
| **audit_logs** | `Read audit logs` | `SELECT` | `authenticated` | `auth.has_role('SUPER_ADMIN')` |
| **audit_logs** | `Append audit logs` | `INSERT` | `authenticated` | Via trigger or system procedure |

---

## 3. Supabase Storage Security Policies
- **`products` bucket (Public Read):**
  - Download: `true` (Public)
  - Upload/Delete: `auth.has_role('ADMIN') OR auth.has_role('CONTENT_MANAGER')`
- **`banners` bucket (Public Read):**
  - Download: `true` (Public)
  - Upload/Delete: `auth.has_role('CONTENT_MANAGER')`
- **`proofs` & `customer_uploads` bucket (Private Restricted):**
  - Download: Staff (`SALES`, `ADMIN`) or Owner
  - Upload: Storefront customer with order reference
