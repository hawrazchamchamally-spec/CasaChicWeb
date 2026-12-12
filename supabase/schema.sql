-- =============================================================================
-- Zojajiyat POS Cloud Database Schema (Supabase PostgreSQL)
-- Run this script once in Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Suppliers (الموردين)
CREATE TABLE IF NOT EXISTS public.suppliers (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  contact_person TEXT DEFAULT '',
  address TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Customers (العملاء)
CREATE TABLE IF NOT EXISTS public.customers (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Products / Inventory (المخزون والمواد)
CREATE TABLE IF NOT EXISTS public.products (
  id BIGSERIAL PRIMARY KEY,
  barcode TEXT DEFAULT '',
  name TEXT NOT NULL,
  category TEXT DEFAULT 'عام',
  items_per_set INTEGER DEFAULT 1,
  quantity NUMERIC DEFAULT 0,
  purchase_price NUMERIC DEFAULT 0,
  selling_price NUMERIC DEFAULT 0,
  partner_ratio NUMERIC DEFAULT 0,
  partner_amount NUMERIC DEFAULT 0,
  partner_amount_type TEXT DEFAULT 'per_piece',
  partner_share_per_piece NUMERIC DEFAULT 0,
  total_cost NUMERIC DEFAULT 0,
  supplier_id BIGINT,
  supplier_name TEXT DEFAULT 'غير محدد',
  min_stock NUMERIC DEFAULT 5,
  unit TEXT DEFAULT 'قطعة',
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON public.products (barcode);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products (category);
CREATE INDEX IF NOT EXISTS idx_products_supplier_id ON public.products (supplier_id);

-- 4. Invoices (فواتير المبيعات)
CREATE TABLE IF NOT EXISTS public.invoices (
  id BIGSERIAL PRIMARY KEY,
  invoice_number TEXT DEFAULT '',
  invoice_date TEXT DEFAULT '',
  timestamp BIGINT DEFAULT 0,
  total_amount NUMERIC DEFAULT 0,
  subtotal NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  tax NUMERIC DEFAULT 0,
  delivery_fee NUMERIC DEFAULT 0,
  final_amount NUMERIC DEFAULT 0,
  total_cost NUMERIC DEFAULT 0,
  total_profit NUMERIC DEFAULT 0,
  total_partner_dues NUMERIC DEFAULT 0,
  customer_id BIGINT,
  customer_name TEXT DEFAULT 'زبون نقدي',
  payment_type TEXT DEFAULT 'cash',
  paid_amount NUMERIC DEFAULT 0,
  remaining_debt NUMERIC DEFAULT 0,
  is_edited BOOLEAN DEFAULT FALSE,
  edited_at TEXT DEFAULT '',
  edit_reason TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_invoices_date ON public.invoices (invoice_date);
CREATE INDEX IF NOT EXISTS idx_invoices_timestamp ON public.invoices (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON public.invoices (customer_id);

-- 5. Invoice Items (بنود فواتير المبيعات وحصص الشركاء)
CREATE TABLE IF NOT EXISTS public.invoice_items (
  id BIGSERIAL PRIMARY KEY,
  invoice_id BIGINT REFERENCES public.invoices(id) ON DELETE CASCADE,
  product_id BIGINT,
  barcode TEXT DEFAULT '',
  item_name TEXT DEFAULT '',
  unit_type TEXT DEFAULT 'piece',
  items_per_set INTEGER DEFAULT 1,
  quantity NUMERIC DEFAULT 1,
  actual_pieces_deducted NUMERIC DEFAULT 1,
  buy_price NUMERIC DEFAULT 0,
  partner_ratio NUMERIC DEFAULT 0,
  partner_amount NUMERIC DEFAULT 0,
  partner_amount_type TEXT DEFAULT 'per_piece',
  total_partner_amount NUMERIC DEFAULT 0,
  cost_per_unit NUMERIC DEFAULT 0,
  sell_price NUMERIC DEFAULT 0,
  total NUMERIC DEFAULT 0,
  item_profit NUMERIC DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON public.invoice_items (invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_barcode ON public.invoice_items (barcode);

-- 6. Sales (سجل المبيعات المرافق للفواتير)
CREATE TABLE IF NOT EXISTS public.sales (
  id BIGINT PRIMARY KEY,
  invoice_number TEXT DEFAULT '',
  date TEXT DEFAULT '',
  invoice_date TEXT DEFAULT '',
  timestamp BIGINT DEFAULT 0,
  customer_id BIGINT,
  customer_name TEXT DEFAULT 'زبون نقدي',
  payment_type TEXT DEFAULT 'cash',
  items JSONB DEFAULT '[]'::jsonb,
  subtotal NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  tax NUMERIC DEFAULT 0,
  delivery_fee NUMERIC DEFAULT 0,
  total_amount NUMERIC DEFAULT 0,
  final_amount NUMERIC DEFAULT 0,
  total_cost NUMERIC DEFAULT 0,
  net_profit NUMERIC DEFAULT 0,
  total_profit NUMERIC DEFAULT 0,
  total_partner_dues NUMERIC DEFAULT 0,
  paid_amount NUMERIC DEFAULT 0,
  remaining_debt NUMERIC DEFAULT 0,
  is_edited BOOLEAN DEFAULT FALSE,
  edited_at TEXT DEFAULT '',
  edit_reason TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_sales_timestamp ON public.sales (timestamp DESC);

-- 7. Debt Payments (سجل الديون والتسديدات للعملاء والموردين)
CREATE TABLE IF NOT EXISTS public.debt_payments (
  id BIGSERIAL PRIMARY KEY,
  party_type TEXT NOT NULL, -- 'customer' | 'supplier'
  party_id BIGINT,
  party_name TEXT DEFAULT '',
  transaction_type TEXT DEFAULT 'payment', -- 'add_debt' | 'payment'
  amount NUMERIC DEFAULT 0,
  date TEXT DEFAULT '',
  receipt_number TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  timestamp BIGINT DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_debt_payments_party ON public.debt_payments (party_type, party_id);

-- 8. Purchase Invoices (فواتير الشراء والتوريد)
CREATE TABLE IF NOT EXISTS public.purchase_invoices (
  id BIGSERIAL PRIMARY KEY,
  invoice_number TEXT DEFAULT '',
  supplier_id BIGINT,
  supplier_name TEXT DEFAULT '',
  invoice_date TEXT DEFAULT '',
  currency TEXT DEFAULT 'IQD',
  exchange_rate NUMERIC DEFAULT 1500,
  payment_status TEXT DEFAULT 'cash',
  subtotal NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  total_amount NUMERIC DEFAULT 0,
  paid_amount NUMERIC DEFAULT 0,
  remaining_debt NUMERIC DEFAULT 0,
  total_amount_iqd NUMERIC DEFAULT 0,
  paid_amount_iqd NUMERIC DEFAULT 0,
  remaining_debt_iqd NUMERIC DEFAULT 0,
  items_count INTEGER DEFAULT 0,
  notes TEXT DEFAULT '',
  timestamp BIGINT DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_purchase_invoices_timestamp ON public.purchase_invoices (timestamp DESC);

-- 9. Purchase Invoice Items (بنود فواتير الشراء)
CREATE TABLE IF NOT EXISTS public.purchase_invoice_items (
  id BIGSERIAL PRIMARY KEY,
  purchase_invoice_id BIGINT REFERENCES public.purchase_invoices(id) ON DELETE CASCADE,
  product_id BIGINT,
  barcode TEXT DEFAULT '',
  item_name TEXT DEFAULT '',
  category TEXT DEFAULT 'أدوات منزلية',
  unit_type TEXT DEFAULT 'piece',
  items_per_set INTEGER DEFAULT 1,
  quantity NUMERIC DEFAULT 1,
  actual_pieces_added NUMERIC DEFAULT 1,
  buy_price NUMERIC DEFAULT 0,
  buy_price_iqd NUMERIC DEFAULT 0,
  sell_price NUMERIC DEFAULT 0,
  sell_price_iqd NUMERIC DEFAULT 0,
  partner_ratio NUMERIC DEFAULT 0,
  partner_amount NUMERIC DEFAULT 0,
  partner_amount_iqd NUMERIC DEFAULT 0,
  partner_amount_type TEXT DEFAULT 'per_piece',
  cost_per_unit NUMERIC DEFAULT 0,
  cost_per_unit_iqd NUMERIC DEFAULT 0,
  total_line_price NUMERIC DEFAULT 0,
  total_line_price_iqd NUMERIC DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_purchase_items_invoice_id ON public.purchase_invoice_items (purchase_invoice_id);

-- 10. Expenses (المصاريف والنفقات)
CREATE TABLE IF NOT EXISTS public.expenses (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'أخرى',
  amount NUMERIC DEFAULT 0,
  expense_date TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT '',
  timestamp BIGINT DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_expenses_timestamp ON public.expenses (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses (expense_date);

-- 11. Settings (إعدادات المحل والطباعة)
CREATE TABLE IF NOT EXISTS public.settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  store_name TEXT DEFAULT 'زجاجيات السفير - للتجهيزات المنزلية والمطبخ',
  store_phone TEXT DEFAULT '',
  store_address TEXT DEFAULT '',
  tax_rate NUMERIC DEFAULT 0,
  currency TEXT DEFAULT 'د.ع',
  receipt_footer TEXT DEFAULT '',
  default_printer_type TEXT DEFAULT 'thermal-80',
  low_stock_threshold INTEGER DEFAULT 5
);

-- =============================================================================
-- Row Level Security (RLS) & Data API Grants
-- Only genuine authenticated users (non-anonymous) can access system data
-- =============================================================================
GRANT USAGE ON SCHEMA public TO authenticated;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'suppliers',
    'customers',
    'products',
    'invoices',
    'invoice_items',
    'sales',
    'debt_payments',
    'purchase_invoices',
    'purchase_invoice_items',
    'expenses',
    'settings'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon;', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', tbl);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Authenticated users full access" ON public.%I;', tbl);
    EXECUTE format(
      'CREATE POLICY "Authenticated users full access" ON public.%I FOR ALL TO authenticated USING ((select auth.uid()) IS NOT NULL AND coalesce(((select auth.jwt()) ->> ''is_anonymous'')::boolean, false) = false) WITH CHECK ((select auth.uid()) IS NOT NULL AND coalesce(((select auth.jwt()) ->> ''is_anonymous'')::boolean, false) = false);',
      tbl
    );
  END LOOP;
END $$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
