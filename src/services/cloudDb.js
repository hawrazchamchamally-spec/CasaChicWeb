import { supabase, isSupabaseConfigured } from './supabaseClient';

/**
 * Schema definition mapping each JS store name to its PostgreSQL table name,
 * camelCase <-> snake_case column map, and numeric columns for clean Number casting.
 */
const TABLE_CONFIG = {
  suppliers: {
    pgTable: 'suppliers',
    columns: {
      id: 'id',
      name: 'name',
      phone: 'phone',
      contactPerson: 'contact_person',
      address: 'address',
      notes: 'notes',
      createdAt: 'created_at',
    },
    numeric: ['id'],
  },
  customers: {
    pgTable: 'customers',
    columns: {
      id: 'id',
      name: 'name',
      phone: 'phone',
      address: 'address',
      notes: 'notes',
      createdAt: 'created_at',
    },
    numeric: ['id'],
  },
  products: {
    pgTable: 'products',
    columns: {
      id: 'id',
      barcode: 'barcode',
      name: 'name',
      category: 'category',
      itemsPerSet: 'items_per_set',
      quantity: 'quantity',
      purchasePrice: 'purchase_price',
      sellingPrice: 'selling_price',
      partnerRatio: 'partner_ratio',
      partnerAmount: 'partner_amount',
      partnerAmountType: 'partner_amount_type',
      partnerSharePerPiece: 'partner_share_per_piece',
      totalCost: 'total_cost',
      supplierId: 'supplier_id',
      supplierName: 'supplier_name',
      minStock: 'min_stock',
      unit: 'unit',
      description: 'description',
      createdAt: 'created_at',
    },
    numeric: [
      'id',
      'itemsPerSet',
      'quantity',
      'purchasePrice',
      'sellingPrice',
      'partnerRatio',
      'partnerAmount',
      'partnerSharePerPiece',
      'totalCost',
      'supplierId',
      'minStock',
    ],
  },
  invoices: {
    pgTable: 'invoices',
    columns: {
      id: 'id',
      invoiceNumber: 'invoice_number',
      invoiceDate: 'invoice_date',
      timestamp: 'timestamp',
      totalAmount: 'total_amount',
      subtotal: 'subtotal',
      discount: 'discount',
      tax: 'tax',
      deliveryFee: 'delivery_fee',
      finalAmount: 'final_amount',
      totalCost: 'total_cost',
      totalProfit: 'total_profit',
      totalPartnerDues: 'total_partner_dues',
      customerId: 'customer_id',
      customerName: 'customer_name',
      paymentType: 'payment_type',
      paidAmount: 'paid_amount',
      remainingDebt: 'remaining_debt',
      is_edited: 'is_edited',
      editedAt: 'edited_at',
      editReason: 'edit_reason',
      createdAt: 'created_at',
    },
    numeric: [
      'id',
      'timestamp',
      'totalAmount',
      'subtotal',
      'discount',
      'tax',
      'deliveryFee',
      'finalAmount',
      'totalCost',
      'totalProfit',
      'totalPartnerDues',
      'customerId',
      'paidAmount',
      'remainingDebt',
    ],
  },
  invoiceItems: {
    pgTable: 'invoice_items',
    columns: {
      id: 'id',
      invoiceId: 'invoice_id',
      productId: 'product_id',
      barcode: 'barcode',
      itemName: 'item_name',
      unitType: 'unit_type',
      itemsPerSet: 'items_per_set',
      quantity: 'quantity',
      actualPiecesDeducted: 'actual_pieces_deducted',
      buyPrice: 'buy_price',
      partnerRatio: 'partner_ratio',
      partnerAmount: 'partner_amount',
      partnerAmountType: 'partner_amount_type',
      totalPartnerAmount: 'total_partner_amount',
      costPerUnit: 'cost_per_unit',
      sellPrice: 'sell_price',
      total: 'total',
      itemProfit: 'item_profit',
    },
    numeric: [
      'id',
      'invoiceId',
      'productId',
      'itemsPerSet',
      'quantity',
      'actualPiecesDeducted',
      'buyPrice',
      'partnerRatio',
      'partnerAmount',
      'totalPartnerAmount',
      'costPerUnit',
      'sellPrice',
      'total',
      'itemProfit',
    ],
  },
  sales: {
    pgTable: 'sales',
    columns: {
      id: 'id',
      invoiceNumber: 'invoice_number',
      date: 'date',
      invoiceDate: 'invoice_date',
      timestamp: 'timestamp',
      customerId: 'customer_id',
      customerName: 'customer_name',
      paymentType: 'payment_type',
      items: 'items',
      subtotal: 'subtotal',
      discount: 'discount',
      tax: 'tax',
      deliveryFee: 'delivery_fee',
      totalAmount: 'total_amount',
      finalAmount: 'final_amount',
      totalCost: 'total_cost',
      netProfit: 'net_profit',
      totalProfit: 'total_profit',
      totalPartnerDues: 'total_partner_dues',
      paidAmount: 'paid_amount',
      remainingDebt: 'remaining_debt',
      is_edited: 'is_edited',
      editedAt: 'edited_at',
      editReason: 'edit_reason',
    },
    numeric: [
      'id',
      'timestamp',
      'customerId',
      'subtotal',
      'discount',
      'tax',
      'deliveryFee',
      'totalAmount',
      'finalAmount',
      'totalCost',
      'netProfit',
      'totalProfit',
      'totalPartnerDues',
      'paidAmount',
      'remainingDebt',
    ],
  },
  debtPayments: {
    pgTable: 'debt_payments',
    columns: {
      id: 'id',
      partyType: 'party_type',
      partyId: 'party_id',
      partyName: 'party_name',
      transactionType: 'transaction_type',
      amount: 'amount',
      date: 'date',
      receiptNumber: 'receipt_number',
      notes: 'notes',
      timestamp: 'timestamp',
    },
    numeric: ['id', 'partyId', 'amount', 'timestamp'],
  },
  purchaseInvoices: {
    pgTable: 'purchase_invoices',
    columns: {
      id: 'id',
      invoiceNumber: 'invoice_number',
      supplierId: 'supplier_id',
      supplierName: 'supplier_name',
      invoiceDate: 'invoice_date',
      currency: 'currency',
      exchangeRate: 'exchange_rate',
      paymentStatus: 'payment_status',
      subtotal: 'subtotal',
      discount: 'discount',
      totalAmount: 'total_amount',
      paidAmount: 'paid_amount',
      remainingDebt: 'remaining_debt',
      totalAmountIQD: 'total_amount_iqd',
      paidAmountIQD: 'paid_amount_iqd',
      remainingDebtIQD: 'remaining_debt_iqd',
      itemsCount: 'items_count',
      notes: 'notes',
      timestamp: 'timestamp',
    },
    numeric: [
      'id',
      'supplierId',
      'exchangeRate',
      'subtotal',
      'discount',
      'totalAmount',
      'paidAmount',
      'remainingDebt',
      'totalAmountIQD',
      'paidAmountIQD',
      'remainingDebtIQD',
      'itemsCount',
      'timestamp',
    ],
  },
  purchaseInvoiceItems: {
    pgTable: 'purchase_invoice_items',
    columns: {
      id: 'id',
      purchaseInvoiceId: 'purchase_invoice_id',
      productId: 'product_id',
      barcode: 'barcode',
      itemName: 'item_name',
      category: 'category',
      unitType: 'unit_type',
      itemsPerSet: 'items_per_set',
      quantity: 'quantity',
      actualPiecesAdded: 'actual_pieces_added',
      buyPrice: 'buy_price',
      buyPriceIQD: 'buy_price_iqd',
      sellPrice: 'sell_price',
      sellPriceIQD: 'sell_price_iqd',
      partnerRatio: 'partner_ratio',
      partnerAmount: 'partner_amount',
      partnerAmountIQD: 'partner_amount_iqd',
      partnerAmountType: 'partner_amount_type',
      costPerUnit: 'cost_per_unit',
      costPerUnitIQD: 'cost_per_unit_iqd',
      totalLinePrice: 'total_line_price',
      totalLinePriceIQD: 'total_line_price_iqd',
    },
    numeric: [
      'id',
      'purchaseInvoiceId',
      'productId',
      'itemsPerSet',
      'quantity',
      'actualPiecesAdded',
      'buyPrice',
      'buyPriceIQD',
      'sellPrice',
      'sellPriceIQD',
      'partnerRatio',
      'partnerAmount',
      'partnerAmountIQD',
      'costPerUnit',
      'costPerUnitIQD',
      'totalLinePrice',
      'totalLinePriceIQD',
    ],
  },
  expenses: {
    pgTable: 'expenses',
    columns: {
      id: 'id',
      title: 'title',
      category: 'category',
      amount: 'amount',
      expenseDate: 'expense_date',
      notes: 'notes',
      createdAt: 'created_at',
      timestamp: 'timestamp',
    },
    numeric: ['id', 'amount', 'timestamp'],
  },
  settings: {
    pgTable: 'settings',
    columns: {
      id: 'id',
      storeName: 'store_name',
      storePhone: 'store_phone',
      storeAddress: 'store_address',
      taxRate: 'tax_rate',
      currency: 'currency',
      receiptFooter: 'receipt_footer',
      defaultPrinterType: 'default_printer_type',
      lowStockThreshold: 'low_stock_threshold',
    },
    numeric: ['id', 'taxRate', 'lowStockThreshold'],
  },
};

// Build reverse maps (pg_column -> jsKey)
const REVERSE_COLUMNS = {};
for (const [storeName, cfg] of Object.entries(TABLE_CONFIG)) {
  const rev = {};
  for (const [jsKey, pgCol] of Object.entries(cfg.columns)) {
    rev[pgCol] = jsKey;
  }
  REVERSE_COLUMNS[storeName] = rev;
}

function toDbRow(storeName, record = {}, { includeId = false } = {}) {
  const cfg = TABLE_CONFIG[storeName];
  if (!cfg || !record) return {};

  const out = {};
  for (const [jsKey, pgCol] of Object.entries(cfg.columns)) {
    if (jsKey === 'id' && !includeId) {
      if (record.id !== undefined && record.id !== null && record.id !== '') {
        out[pgCol] = Number(record.id);
      }
      continue;
    }

    if (record[jsKey] !== undefined) {
      let val = record[jsKey];
      if (cfg.numeric.includes(jsKey)) {
        if (val === null || val === '') {
          val = null;
        } else {
          const n = Number(val);
          val = Number.isNaN(n) ? 0 : n;
        }
      }
      out[pgCol] = val;
    }
  }
  return out;
}

function fromDbRow(storeName, pgRow) {
  if (!pgRow) return undefined;
  const cfg = TABLE_CONFIG[storeName];
  const rev = REVERSE_COLUMNS[storeName];
  const out = {};

  for (const [pgCol, val] of Object.entries(pgRow)) {
    const jsKey = rev[pgCol] || pgCol;
    if (val !== null && val !== undefined && cfg.numeric.includes(jsKey)) {
      const n = Number(val);
      out[jsKey] = Number.isNaN(n) ? 0 : n;
    } else {
      out[jsKey] = val;
    }
  }
  return out;
}

// =============================================================================
// Reactive Event Bus + Supabase Realtime Sync
// =============================================================================
const listeners = new Set();
let batchDepth = 0;
let pendingChanged = false;

export function subscribeToDbChanges(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function notifyDbChange() {
  if (batchDepth > 0) {
    pendingChanged = true;
    return;
  }
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (err) {
      console.error('DB change listener error:', err);
    }
  });
}

let realtimeChannel = null;
export function startRealtimeSync() {
  if (!isSupabaseConfigured || !supabase || realtimeChannel) return;

  realtimeChannel = supabase
    .channel('zojajiyat-db-changes')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public' },
      () => {
        notifyDbChange();
      }
    )
    .subscribe();
}

export function stopRealtimeSync() {
  if (realtimeChannel && supabase) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
}

function assertClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('لم يتم ضبط إعدادات قاعدة البيانات السحابية (Supabase) في ملف البيئة (.env).');
  }
  return supabase;
}

// =============================================================================
// Cloud Table Proxy (Dexie-compatible async API backed by Supabase PostgreSQL)
// =============================================================================
function createCloudTable(storeName) {
  const cfg = TABLE_CONFIG[storeName];
  const pgTable = cfg.pgTable;

  const mapField = (field) => cfg.columns[field] || field;

  return {
    name: storeName,

    async toArray() {
      const client = assertClient();
      const { data, error } = await client
        .from(pgTable)
        .select('*')
        .order('id', { ascending: true });
      if (error) throw new Error(`[${pgTable}] ${error.message}`);
      return (data || []).map((row) => fromDbRow(storeName, row));
    },

    async get(id) {
      if (id === undefined || id === null) return undefined;
      const client = assertClient();
      const { data, error } = await client
        .from(pgTable)
        .select('*')
        .eq('id', Number(id))
        .maybeSingle();
      if (error) throw new Error(`[${pgTable}] ${error.message}`);
      return fromDbRow(storeName, data);
    },

    async count() {
      const client = assertClient();
      const { count, error } = await client
        .from(pgTable)
        .select('*', { count: 'exact', head: true });
      if (error) throw new Error(`[${pgTable}] ${error.message}`);
      return Number(count || 0);
    },

    async add(record) {
      const client = assertClient();
      const row = toDbRow(storeName, record, { includeId: false });
      const { data, error } = await client
        .from(pgTable)
        .insert(row)
        .select('id')
        .single();
      if (error) throw new Error(`[${pgTable}] ${error.message}`);
      notifyDbChange();
      return Number(data.id);
    },

    async bulkAdd(records = []) {
      if (!Array.isArray(records) || records.length === 0) return [];
      const client = assertClient();
      const rows = records.map((r) => toDbRow(storeName, r, { includeId: false }));
      const batchSize = 200;
      const insertedIds = [];
      for (let i = 0; i < rows.length; i += batchSize) {
        const chunk = rows.slice(i, i + batchSize);
        const { data, error } = await client
          .from(pgTable)
          .insert(chunk)
          .select('id');
        if (error) throw new Error(`[${pgTable}] ${error.message}`);
        (data || []).forEach((d) => insertedIds.push(Number(d.id)));
      }
      notifyDbChange();
      return insertedIds;
    },

    async put(record) {
      const client = assertClient();
      const row = toDbRow(storeName, record, { includeId: true });
      const { data, error } = await client
        .from(pgTable)
        .upsert(row, { onConflict: 'id' })
        .select('id')
        .single();
      if (error) throw new Error(`[${pgTable}] ${error.message}`);
      notifyDbChange();
      return Number(data.id);
    },

    async bulkPut(records = []) {
      if (!Array.isArray(records) || records.length === 0) return [];
      const client = assertClient();
      const rows = records.map((r) => toDbRow(storeName, r, { includeId: true }));
      const batchSize = 200;
      for (let i = 0; i < rows.length; i += batchSize) {
        const chunk = rows.slice(i, i + batchSize);
        const { error } = await client
          .from(pgTable)
          .upsert(chunk, { onConflict: 'id' });
        if (error) throw new Error(`[${pgTable}] ${error.message}`);
      }
      notifyDbChange();
      return true;
    },

    async update(id, changes) {
      const client = assertClient();
      const row = toDbRow(storeName, changes, { includeId: false });
      delete row.id;
      const { error } = await client
        .from(pgTable)
        .update(row)
        .eq('id', Number(id));
      if (error) throw new Error(`[${pgTable}] ${error.message}`);
      notifyDbChange();
      return 1;
    },

    async delete(id) {
      const client = assertClient();
      const { error } = await client
        .from(pgTable)
        .delete()
        .eq('id', Number(id));
      if (error) throw new Error(`[${pgTable}] ${error.message}`);
      notifyDbChange();
      return true;
    },

    async clear() {
      const client = assertClient();
      const { error } = await client
        .from(pgTable)
        .delete()
        .gte('id', 0);
      if (error) throw new Error(`[${pgTable}] ${error.message}`);
      notifyDbChange();
      return true;
    },

    orderBy(field) {
      const pgCol = mapField(field);
      const runOrdered = async (ascending) => {
        const client = assertClient();
        const { data, error } = await client
          .from(pgTable)
          .select('*')
          .order(pgCol, { ascending });
        if (error) throw new Error(`[${pgTable}] ${error.message}`);
        return (data || []).map((row) => fromDbRow(storeName, row));
      };

      return {
        toArray: () => runOrdered(true),
        reverse: () => ({
          toArray: () => runOrdered(false),
        }),
      };
    },

    where(field) {
      const pgCol = mapField(field);
      return {
        equals(val) {
          const fetchMatching = async () => {
            const client = assertClient();
            const { data, error } = await client
              .from(pgTable)
              .select('*')
              .eq(pgCol, val);
            if (error) throw new Error(`[${pgTable}] ${error.message}`);
            return (data || []).map((row) => fromDbRow(storeName, row));
          };

          return {
            toArray: fetchMatching,
            async first() {
              const client = assertClient();
              const { data, error } = await client
                .from(pgTable)
                .select('*')
                .eq(pgCol, val)
                .limit(1)
                .maybeSingle();
              if (error) throw new Error(`[${pgTable}] ${error.message}`);
              return fromDbRow(storeName, data);
            },
            async delete() {
              const client = assertClient();
              const { error } = await client
                .from(pgTable)
                .delete()
                .eq(pgCol, val);
              if (error) throw new Error(`[${pgTable}] ${error.message}`);
              notifyDbChange();
              return true;
            },
            filter(predicate) {
              return {
                async toArray() {
                  const list = await fetchMatching();
                  return list.filter(predicate);
                },
              };
            },
          };
        },
      };
    },
  };
}

const cloudDb = {
  suppliers: createCloudTable('suppliers'),
  customers: createCloudTable('customers'),
  products: createCloudTable('products'),
  invoices: createCloudTable('invoices'),
  invoiceItems: createCloudTable('invoiceItems'),
  sales: createCloudTable('sales'),
  debtPayments: createCloudTable('debtPayments'),
  purchaseInvoices: createCloudTable('purchaseInvoices'),
  purchaseInvoiceItems: createCloudTable('purchaseInvoiceItems'),
  expenses: createCloudTable('expenses'),
  settings: createCloudTable('settings'),

  /**
   * Batches change notifications across multi-table operations.
   */
  async transaction(_mode, _tables, callback) {
    batchDepth += 1;
    try {
      return await callback();
    } finally {
      batchDepth = Math.max(0, batchDepth - 1);
      if (batchDepth === 0 && pendingChanged) {
        pendingChanged = false;
        notifyDbChange();
      }
    }
  },
};

export default cloudDb;
