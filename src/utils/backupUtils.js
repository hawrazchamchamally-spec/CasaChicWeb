import { db } from '../services/db';
import { toEnglishDigits } from './numberUtils';

// All Cloud DB tables backed up and restored (parent-first order for PostgreSQL foreign keys)
export const BACKUP_TABLE_NAMES = [
  'suppliers',
  'customers',
  'products',
  'invoices',
  'invoiceItems',
  'sales',
  'debtPayments',
  'purchaseInvoices',
  'purchaseInvoiceItems',
  'expenses',
  'settings',
];

/**
 * Generates an English-digit timestamp string for filenames: YYYY-MM-DD_HH-MM
 */
export function getEnglishDateTimeStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return toEnglishDigits(`${y}-${m}-${d}_${hh}-${mm}`);
}

/**
 * Generates an English-digit date string: YYYY-MM-DD
 */
export function getEnglishDateStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return toEnglishDigits(
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  );
}

/**
 * Collects all records from all Dexie tables into a serializable payload.
 */
export async function collectFullDatabasePayload() {
  const tables = {};
  for (const tableName of BACKUP_TABLE_NAMES) {
    if (db[tableName]) {
      tables[tableName] = await db[tableName].toArray();
    } else {
      tables[tableName] = [];
    }
  }

  return {
    format: 'zojajiyat-sqlite-v1',
    exportDate: toEnglishDigits(new Date().toISOString()),
    tables,
  };
}

/**
 * Computes human-readable record counts for a backup tables map.
 */
export function getBackupSummary(tables = {}) {
  const countOf = (name) => (Array.isArray(tables?.[name]) ? tables[name].length : 0);
  const totalRecords = BACKUP_TABLE_NAMES.reduce((sum, name) => sum + countOf(name), 0);
  return {
    products: countOf('products'),
    invoices: countOf('invoices'),
    invoiceItems: countOf('invoiceItems'),
    sales: countOf('sales'),
    customers: countOf('customers'),
    suppliers: countOf('suppliers'),
    expenses: countOf('expenses'),
    debtPayments: countOf('debtPayments'),
    purchaseInvoices: countOf('purchaseInvoices'),
    settings: countOf('settings'),
    totalRecords,
  };
}

// Browser-side sql.js loader (lazy-loaded on backup/restore)
let browserSqlPromise = null;
async function getBrowserSqlJs() {
  if (!browserSqlPromise) {
    browserSqlPromise = (async () => {
      const [{ default: initSqlJs }, { default: wasmUrl }] = await Promise.all([
        import('sql.js'),
        import('sql.js/dist/sql-wasm-browser.wasm?url'),
      ]);
      return initSqlJs({ locateFile: () => wasmUrl });
    })();
  }
  return browserSqlPromise;
}

function sanitizeIdent(name) {
  return String(name || '').replace(/[^a-zA-Z0-9_]/g, '_');
}

/**
 * Builds a genuine SQLite 3 binary (Uint8Array) in the browser from the Dexie payload.
 */
export async function buildSqliteBinaryInBrowser(payload) {
  const SQL = await getBrowserSqlJs();
  const sqliteDb = new SQL.Database();

  try {
    sqliteDb.run(`
      CREATE TABLE IF NOT EXISTS _backup_meta (
        key TEXT PRIMARY KEY,
        value TEXT
      );
      CREATE TABLE IF NOT EXISTS _backup_store (
        table_name TEXT PRIMARY KEY,
        records_json TEXT NOT NULL
      );
    `);

    const metaStmt = sqliteDb.prepare('INSERT OR REPLACE INTO _backup_meta (key, value) VALUES (?, ?)');
    metaStmt.run(['format', 'zojajiyat-sqlite-v1']);
    metaStmt.run(['exportDate', String(payload.exportDate || new Date().toISOString())]);
    metaStmt.run(['appName', 'Zojajiyat POS']);
    metaStmt.free();

    const storeStmt = sqliteDb.prepare('INSERT OR REPLACE INTO _backup_store (table_name, records_json) VALUES (?, ?)');

    for (const [tableName, records] of Object.entries(payload.tables || {})) {
      const safeTable = sanitizeIdent(tableName);
      if (!safeTable) continue;
      const rows = Array.isArray(records) ? records : [];
      storeStmt.run([safeTable, JSON.stringify(rows)]);

      const colSet = new Set();
      rows.forEach((row) => {
        if (row && typeof row === 'object') {
          Object.keys(row).forEach((k) => {
            const safeCol = sanitizeIdent(k);
            if (safeCol) colSet.add(safeCol);
          });
        }
      });

      const cols = Array.from(colSet);
      if (cols.length > 0) {
        const colDefs = cols.map((c) => `"${c}" TEXT`).join(', ');
        sqliteDb.run(`CREATE TABLE IF NOT EXISTS "${safeTable}" (${colDefs});`);
        const placeholders = cols.map(() => '?').join(', ');
        const colList = cols.map((c) => `"${c}"`).join(', ');
        const insertStmt = sqliteDb.prepare(`INSERT INTO "${safeTable}" (${colList}) VALUES (${placeholders})`);

        for (const row of rows) {
          const values = cols.map((c) => {
            const val = row?.[c];
            if (val === undefined || val === null) return null;
            if (typeof val === 'object') return JSON.stringify(val);
            return typeof val === 'boolean' ? (val ? 1 : 0) : val;
          });
          insertStmt.run(values);
        }
        insertStmt.free();
      } else {
        sqliteDb.run(`CREATE TABLE IF NOT EXISTS "${safeTable}" (id INTEGER PRIMARY KEY);`);
      }
    }
    storeStmt.free();

    return sqliteDb.export();
  } finally {
    sqliteDb.close();
  }
}

/**
 * Parses a SQLite 3 binary (Uint8Array / ArrayBuffer) in the browser into { tables, meta }.
 */
export async function parseSqliteBinaryInBrowser(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const header = new TextDecoder('utf-8').decode(bytes.slice(0, 16));
  if (!header.startsWith('SQLite format 3')) {
    throw new Error('الملف المختار ليس ملف قاعدة بيانات SQLite (.db) صالح.');
  }

  const SQL = await getBrowserSqlJs();
  const sqliteDb = new SQL.Database(bytes);

  try {
    const tables = {};
    const meta = {};

    const metaCheck = sqliteDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='_backup_meta'");
    if (metaCheck.length > 0 && metaCheck[0].values.length > 0) {
      const metaRows = sqliteDb.exec('SELECT key, value FROM _backup_meta');
      if (metaRows.length > 0) {
        metaRows[0].values.forEach(([k, v]) => {
          meta[k] = v;
        });
      }
    }

    const storeCheck = sqliteDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='_backup_store'");
    if (storeCheck.length > 0 && storeCheck[0].values.length > 0) {
      const storeRows = sqliteDb.exec('SELECT table_name, records_json FROM _backup_store');
      if (storeRows.length > 0) {
        storeRows[0].values.forEach(([tableName, recordsJson]) => {
          try {
            tables[tableName] = JSON.parse(recordsJson);
          } catch {
            tables[tableName] = [];
          }
        });
      }
    } else {
      const tableList = sqliteDb.exec(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_backup_%'"
      );
      if (tableList.length > 0) {
        for (const [tableName] of tableList[0].values) {
          const safeName = sanitizeIdent(tableName);
          const res = sqliteDb.exec(`SELECT * FROM "${safeName}"`);
          if (res.length > 0) {
            const cols = res[0].columns;
            tables[safeName] = res[0].values.map((rowVals) => {
              const obj = {};
              cols.forEach((col, i) => {
                let v = rowVals[i];
                if (
                  typeof v === 'string' &&
                  ((v.startsWith('[') && v.endsWith(']')) || (v.startsWith('{') && v.endsWith('}')))
                ) {
                  try {
                    v = JSON.parse(v);
                  } catch {}
                }
                obj[col] = v;
              });
              return obj;
            });
          } else {
            tables[safeName] = [];
          }
        }
      }
    }

    return { tables, meta };
  } finally {
    sqliteDb.close();
  }
}

/**
 * Exports the entire cloud database as a SQLite `.db` file via direct Browser Download Blob.
 */
export async function exportDatabaseBackup() {
  const payload = await collectFullDatabasePayload();
  const defaultFileName = `Backup_${getEnglishDateTimeStamp()}.db`;
  const summary = getBackupSummary(payload.tables);

  const binary = await buildSqliteBinaryInBrowser(payload);
  const blob = new Blob([binary], { type: 'application/x-sqlite3' });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultFileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return {
    success: true,
    canceled: false,
    fileName: defaultFileName,
    size: binary.length,
    summary,
  };
}

/**
 * Reads and parses a backup file chosen by the user (.db or legacy .json) from a browser File input.
 */
export async function readBackupFile(browserFile = null) {
  if (!browserFile) {
    return { success: false, canceled: true };
  }

  const name = browserFile.name || '';
  const isJson = name.toLowerCase().endsWith('.json');

  if (isJson) {
    const text = await browserFile.text();
    const parsed = JSON.parse(text);
    const tables = parsed.tables ? parsed.tables : parsed;
    return {
      success: true,
      canceled: false,
      fileName: name,
      fileType: 'json',
      tables,
      meta: { exportDate: parsed.exportDate || '' },
      summary: getBackupSummary(tables),
    };
  }

  const arrayBuffer = await browserFile.arrayBuffer();
  const { tables, meta } = await parseSqliteBinaryInBrowser(arrayBuffer);
  return {
    success: true,
    canceled: false,
    fileName: name,
    fileType: 'db',
    tables,
    meta,
    summary: getBackupSummary(tables),
  };
}

/**
 * Restores all tables from a parsed backup into Supabase PostgreSQL.
 * Clears child tables first (reverse order) and inserts parent tables first to preserve foreign keys.
 */
export async function restoreDatabaseFromTables(tables = {}) {
  if (!tables || typeof tables !== 'object') {
    throw new Error('بيانات النسخة الاحتياطية غير صالحة أو تالفة.');
  }

  const hasRecognizedTable = BACKUP_TABLE_NAMES.some((t) => Array.isArray(tables[t]));
  if (!hasRecognizedTable) {
    throw new Error('الملف لا يحتوي على جداول نظام زجاجيات المعروفة.');
  }

  const targetTables = BACKUP_TABLE_NAMES.map((name) => db[name]).filter(Boolean);

  await db.transaction('rw', targetTables, async () => {
    // 1. Clear child tables before parent tables
    for (const tableName of [...BACKUP_TABLE_NAMES].reverse()) {
      const table = db[tableName];
      if (!table) continue;
      if (Array.isArray(tables[tableName])) {
        await table.clear();
      }
    }

    // 2. Restore parent tables before child tables
    for (const tableName of BACKUP_TABLE_NAMES) {
      const table = db[tableName];
      if (!table) continue;
      if (Array.isArray(tables[tableName]) && tables[tableName].length > 0) {
        await table.bulkPut(tables[tableName]);
      }
    }
  });

  // Prevent automatic demo re-seeding after restore
  localStorage.setItem('zojajiyat_initial_seeded', 'true');
  return true;
}
