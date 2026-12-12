import React, { useState, useRef } from 'react';
import {
  Settings as SettingsIcon,
  Store,
  Database,
  Download,
  Upload,
  Check,
  RefreshCw,
  FileSpreadsheet,
  HardDriveDownload,
  AlertTriangle,
  CheckCircle2,
  X,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { db, seedInitialData } from '../services/db';
import {
  exportDatabaseBackup,
  readBackupFile,
  restoreDatabaseFromTables,
  BACKUP_TABLE_NAMES,
} from '../utils/backupUtils';
import { exportAllAccountsToExcel } from '../utils/excelUtils';
import { formatNumber, toEnglishDigits } from '../utils/numberUtils';

export default function Settings({ settings = {}, onUpdateSettings, darkMode }) {
  const [formData, setFormData] = useState({
    storeName: settings?.storeName || 'زجاجيات السفير - للتجهيزات المنزلية والمطبخ',
    storePhone: settings?.storePhone || '0780 111 2233 / 0770 444 5566',
    storeAddress: settings?.storeAddress || 'بغداد - الكرادة - شارع 52 الرئيسي',
    taxRate: settings?.taxRate || 0,
    receiptFooter: settings?.receiptFooter || 'شكراً لزيارتكم! البضاعة المباعة تستبدل خلال 3 أيام بشرط الفاتورة.',
    defaultPrinterType: settings?.defaultPrinterType || 'thermal-80',
    lowStockThreshold: settings?.lowStockThreshold || 5,
  });

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isExportingDb, setIsExportingDb] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isRestoringDb, setIsRestoringDb] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error', text: string }
  const [pendingRestore, setPendingRestore] = useState(null); // { fileName, filePath, fileType, tables, meta, summary }
  const fileInputRef = useRef(null);

  const showStatus = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage((curr) => (curr?.text === text ? null : curr));
    }, 6000);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onUpdateSettings({ id: 1, ...formData });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  // 1. Export Full SQLite Database Backup (.db)
  const handleExportSqliteBackup = async () => {
    setIsExportingDb(true);
    try {
      const res = await exportDatabaseBackup();
      if (res.canceled) {
        return;
      }
      if (!res.success) {
        showStatus('error', `فشل تصدير النسخة الاحتياطية: ${res.error || 'خطأ غير معروف'}`);
        return;
      }

      const sizeKB = res.size ? toEnglishDigits((res.size / 1024).toFixed(1)) : '';
      const targetLabel = res.filePath || res.fileName;
      showStatus(
        'success',
        `تم تصدير النسخة الاحتياطية الكاملة بنجاح (${targetLabel}${sizeKB ? ` - ${sizeKB} KB` : ''} | ${formatNumber(res.summary?.totalRecords || 0)} سجل).`
      );
    } catch (err) {
      console.error('Export DB backup failed:', err);
      showStatus('error', `حدث خطأ أثناء تصدير قاعدة البيانات: ${err.message}`);
    } finally {
      setIsExportingDb(false);
    }
  };

  // 2. Trigger Restore Backup (.db or legacy .json) via browser file input
  const handleTriggerRestoreBackup = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  // Browser file input change handler for restore
  const handleBrowserFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readBackupFile(file);
      if (!res.success) {
        showStatus('error', `تعذر قراءة الملف: ${res.error || 'ملف غير صالح'}`);
        return;
      }
      setPendingRestore(res);
    } catch (err) {
      console.error('Read backup file error:', err);
      showStatus('error', `ملف النسخة الاحتياطية غير صالح: ${err.message}`);
    }
  };

  // Confirm and Execute Atomic Database Restore
  const handleConfirmRestore = async () => {
    if (!pendingRestore?.tables) return;
    setIsRestoringDb(true);
    try {
      await restoreDatabaseFromTables(pendingRestore.tables);
      setPendingRestore(null);
      alert('تمت استعادة قاعدة البيانات بالكامل بنجاح! سيتم إعادة تحميل النظام الآن.');
      window.location.reload();
    } catch (err) {
      console.error('Restore failed:', err);
      showStatus('error', `فشلت عملية الاستعادة: ${err.message}`);
      setIsRestoringDb(false);
    }
  };

  // 3. Export All Accounts to Multi-Sheet Arabic Excel (.xlsx)
  const handleExportAllExcel = async () => {
    setIsExportingExcel(true);
    try {
      const res = await exportAllAccountsToExcel();
      if (res.canceled) return;
      if (!res.success) {
        showStatus('error', `فشل تصدير ملف Excel: ${res.error || 'خطأ غير معروف'}`);
        return;
      }
      const targetLabel = res.filePath || res.fileName;
      showStatus(
        'success',
        `تم تصدير كافة الحسابات إلى ملف Excel بنجاح (${targetLabel}) — يتضمن 3 أوراق: المبيعات (${formatNumber(res.stats?.invoicesCount || 0)})، المخزون (${formatNumber(res.stats?.productsCount || 0)})، المصاريف والديون (${formatNumber(res.stats?.expensesCount || 0)}).`
      );
    } catch (err) {
      console.error('Export Excel failed:', err);
      showStatus('error', `حدث خطأ أثناء تصدير ملف Excel: ${err.message}`);
    } finally {
      setIsExportingExcel(false);
    }
  };

  // Reset to Demo Data
  const handleResetDemoData = async () => {
    if (confirm('هل ترغب بإعادة تعيين كافة البيانات وإعادة البيانات التجريبية الشاملة للمحل؟')) {
      for (const tableName of [...BACKUP_TABLE_NAMES].reverse()) {
        if (db[tableName]) {
          await db[tableName].clear();
        }
      }
      localStorage.removeItem('zojajiyat_initial_seeded');
      await seedInitialData();
      alert('تم إعادة تعيين البيانات التجريبية بنجاح!');
      window.location.reload();
    }
  };

  const labelClass = `block text-xs font-bold mb-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`;
  const inputClass = `w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none transition-colors ${
    darkMode
      ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500'
      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
  }`;

  return (
    <div className="p-4 md:p-5 space-y-4 md:space-y-5 w-full">
      {/* Page Header */}
      <div>
        <h2 className="text-2xl font-black flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-amber-500" />
          <span>إعدادات النظام والطباعة والنسخ الاحتياطي</span>
        </h2>
        <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          تعديل بيانات المحل، إعدادات طابعة الفواتير، النسخ الاحتياطي الكامل لقاعدة البيانات وتصدير الحسابات إلى Excel
        </p>
      </div>

      {/* Global Status Banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl border font-bold text-xs flex items-center justify-between gap-3 shadow-lg ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
              : 'bg-rose-500/15 border-rose-500/40 text-rose-500'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            )}
            <span className="leading-relaxed">{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="p-1 rounded-full hover:bg-black/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* FULL DATA EXPORT & BACKUP SECTION (تصدير واستخراج بيانات الحسابات والنسخ الاحتياطي) */}
      {/* ===================================================================== */}
      <div
        className={`p-6 rounded-3xl border space-y-5 ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 ${
            darkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base">تصدير واستخراج بيانات الحسابات والنسخ الاحتياطي</h3>
              <p className={`text-[11px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                حفظ نسخة احتياطية كاملة بصيغة SQLite (.db) أو استخراج كافة حسابات النظام إلى ملف Excel (.xlsx) منسق باللغة العربية
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold self-start sm:self-center ${
              darkMode
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>سحابي آمن (Supabase) - أرقام إنجليزية (0-9)</span>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Card 1: Database Backup & Restore (.db) */}
          <div
            className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 ${
              darkMode
                ? 'bg-slate-950/60 border-slate-800 hover:border-amber-500/30'
                : 'bg-slate-50/80 border-slate-200 hover:border-amber-400'
            } transition-colors`}
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
                  <HardDriveDownload className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-sm">أولاً: النسخ الاحتياطي لقاعدة البيانات (SQLite .db)</h4>
                  <span className={`text-[11px] font-mono ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    Backup_YYYY-MM-DD_HH-MM.db
                  </span>
                </div>
              </div>
              <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                ينسخ قاعدة البيانات الحالية بالكامل (المنتجات، الفواتير، المشتريات، العملاء، الموردين، الديون، المصاريف، والإعدادات) ويسمح بحفظها على سطح المكتب أو فلاش خارجي مع إمكانية الاستعادة الفورية.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* Export .db button */}
              <button
                type="button"
                onClick={handleExportSqliteBackup}
                disabled={isExportingDb}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 active:scale-95"
              >
                {isExportingDb ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>تصدير نسخة احتياطية كاملة (.db)</span>
              </button>

              {/* Restore .db button */}
              <button
                type="button"
                onClick={handleTriggerRestoreBackup}
                disabled={isRestoringDb}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border font-black text-xs transition-all active:scale-95 ${
                  darkMode
                    ? 'bg-blue-500/15 border-blue-500/30 text-blue-400 hover:bg-blue-500/25'
                    : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>استعادة نسخة احتياطية</span>
              </button>

              {/* Hidden browser file input fallback */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".db,.sqlite,.sqlite3,.json"
                onChange={handleBrowserFileSelected}
                className="hidden"
              />
            </div>
          </div>

          {/* Card 2: Export All Accounts to Excel (.xlsx) */}
          <div
            className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 ${
              darkMode
                ? 'bg-slate-950/60 border-slate-800 hover:border-emerald-500/30'
                : 'bg-emerald-50/40 border-emerald-200/80 hover:border-emerald-400'
            } transition-colors`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-500">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-sm">ثانياً: تصدير الحسابات إلى ملف Excel شامل (.xlsx)</h4>
                  <span className={`text-[11px] font-semibold ${darkMode ? 'text-emerald-400/90' : 'text-emerald-700'}`}>
                    ملف منسق باللغة العربية مع 3 أوراق عمل منفصلة
                  </span>
                </div>
              </div>

              <ul className={`text-xs space-y-1 pr-1 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                <li className="flex items-start gap-1.5">
                  <span className="font-mono font-black text-emerald-500">1.</span>
                  <span>
                    <strong>ورقة المبيعات والفواتير:</strong> رقم الفاتورة، التاريخ، الزبون، المبلغ، التوصيل، والربح.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="font-mono font-black text-emerald-500">2.</span>
                  <span>
                    <strong>ورقة جرد المخزون الحالي:</strong> اسم المادة، الباركود، الكمية المتبقية، سعر الشراء والبيع، وإجمالي القيمة.
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="font-mono font-black text-emerald-500">3.</span>
                  <span>
                    <strong>ورقة المصاريف والديون:</strong> كافة المصاريف المسجلة وحسابات العملاء والموردين.
                  </span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={handleExportAllExcel}
              disabled={isExportingExcel}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-black text-xs transition-all shadow-lg shadow-emerald-600/20 active:scale-95"
            >
              {isExportingExcel ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4" />
              )}
              <span>تصدير كافة الحسابات إلى Excel</span>
            </button>
          </div>
        </div>

        {/* Maintenance Row: Reset Demo Data */}
        <div
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t ${
            darkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <p className={`text-[11px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            خيار الصيانة: يمكنك إعادة تهيئة قاعدة البيانات بالبيانات التجريبية الافتراضية عند الحاجة.
          </p>
          <button
            type="button"
            onClick={handleResetDemoData}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-500 hover:bg-rose-500/20 font-bold text-xs transition-all shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة تعيين البيانات التجريبية</span>
          </button>
        </div>
      </div>

      {/* Store Settings Form */}
      <div
        className={`p-6 rounded-3xl border ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div
          className={`flex items-center gap-2 mb-6 border-b pb-3 ${
            darkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <Store className="w-5 h-5 text-amber-500" />
          <h3 className="font-extrabold text-base">معلومات المحل والطباعة</h3>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>اسم المحل (يظهر على الفاتورة)</label>
              <input
                type="text"
                required
                value={formData.storeName}
                onChange={(e) => setFormData({ ...formData, storeName: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>أرقام الهواتف والتواصل</label>
              <input
                type="text"
                value={formData.storePhone}
                onChange={(e) => setFormData({ ...formData, storePhone: e.target.value })}
                className={inputClass}
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelClass}>العنوان بالتفصيل</label>
              <input
                type="text"
                value={formData.storeAddress}
                onChange={(e) => setFormData({ ...formData, storeAddress: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>قياس طابعة الفواتير الافتراضي</label>
              <select
                value={formData.defaultPrinterType}
                onChange={(e) => setFormData({ ...formData, defaultPrinterType: e.target.value })}
                className={inputClass}
              >
                <option value="thermal-80">حراري (POS Thermal 80mm)</option>
                <option value="thermal-58">حراري صغير (POS Thermal 58mm)</option>
                <option value="a4">طابعة رسمية (A4 / A5 Standard)</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>حد تنبيه انخفاض المخزون الافتراضي</label>
              <input
                type="number"
                min="1"
                value={formData.lowStockThreshold}
                onChange={(e) => setFormData({ ...formData, lowStockThreshold: Number(e.target.value) })}
                className={inputClass}
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelClass}>ملاحظات أسفل الفاتورة</label>
              <input
                type="text"
                value={formData.receiptFooter}
                onChange={(e) => setFormData({ ...formData, receiptFooter: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div
            className={`flex items-center justify-between pt-4 border-t ${
              darkMode ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            {savedSuccess ? (
              <span className="text-xs font-bold text-emerald-500 flex items-center gap-1">
                <Check className="w-4 h-4" />
                <span>تم حفظ الإعدادات بنجاح!</span>
              </span>
            ) : (
              <span />
            )}

            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>حفظ الإعدادات</span>
            </button>
          </div>
        </form>
      </div>

      {/* Restore Confirmation Modal */}
      {pendingRestore && (
        <div className="modal-backdrop">
          <div
            className={`my-auto w-full max-w-lg rounded-3xl border shadow-2xl p-6 space-y-4 ${
              darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div
              className={`flex items-center justify-between border-b pb-3 ${
                darkMode ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5 text-amber-500">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="font-black text-base">تأكيد استعادة النسخة الاحتياطية</h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                disabled={isRestoringDb}
                className="p-1.5 rounded-xl hover:bg-slate-800/40 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className={`leading-relaxed font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                تنبيه مهم: سيتم استبدال كافة بيانات النظام الحالية بمحتويات ملف النسخة الاحتياطية التالي:
              </p>

              <div
                className={`p-3.5 rounded-2xl border space-y-2 ${
                  darkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 font-bold">الملف المختار:</span>
                  <span className="font-mono font-bold text-amber-500 truncate max-w-[280px]" dir="ltr">
                    {toEnglishDigits(pendingRestore.filePath || pendingRestore.fileName || 'Backup.db')}
                  </span>
                </div>
                {pendingRestore.meta?.exportDate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400 font-bold">تاريخ النسخة:</span>
                    <span className="font-mono font-bold" dir="ltr">
                      {toEnglishDigits(pendingRestore.meta.exportDate.replace('T', ' ').slice(0, 19))}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/40 font-mono text-center">
                  <div className={`p-2 rounded-xl ${darkMode ? 'bg-slate-900' : 'bg-white border border-slate-200'}`}>
                    <div className="text-amber-500 font-black text-sm">
                      {formatNumber(pendingRestore.summary?.products || 0)}
                    </div>
                    <div className="text-[10px] font-sans text-slate-400">مادة بالمخزون</div>
                  </div>
                  <div className={`p-2 rounded-xl ${darkMode ? 'bg-slate-900' : 'bg-white border border-slate-200'}`}>
                    <div className="text-emerald-500 font-black text-sm">
                      {formatNumber(pendingRestore.summary?.invoices || 0)}
                    </div>
                    <div className="text-[10px] font-sans text-slate-400">فاتورة بيع</div>
                  </div>
                  <div className={`p-2 rounded-xl ${darkMode ? 'bg-slate-900' : 'bg-white border border-slate-200'}`}>
                    <div className="text-blue-400 font-black text-sm">
                      {formatNumber(
                        (pendingRestore.summary?.customers || 0) + (pendingRestore.summary?.suppliers || 0)
                      )}
                    </div>
                    <div className="text-[10px] font-sans text-slate-400">عميل ومورد</div>
                  </div>
                  <div className={`p-2 rounded-xl ${darkMode ? 'bg-slate-900' : 'bg-white border border-slate-200'}`}>
                    <div className="text-rose-400 font-black text-sm">
                      {formatNumber(pendingRestore.summary?.expenses || 0)}
                    </div>
                    <div className="text-[10px] font-sans text-slate-400">مصروف</div>
                  </div>
                  <div className={`p-2 rounded-xl ${darkMode ? 'bg-slate-900' : 'bg-white border border-slate-200'}`}>
                    <div className="text-purple-400 font-black text-sm">
                      {formatNumber(pendingRestore.summary?.debtPayments || 0)}
                    </div>
                    <div className="text-[10px] font-sans text-slate-400">حركة دين</div>
                  </div>
                  <div className={`p-2 rounded-xl ${darkMode ? 'bg-slate-900' : 'bg-white border border-slate-200'}`}>
                    <div className="text-cyan-400 font-black text-sm">
                      {formatNumber(pendingRestore.summary?.purchaseInvoices || 0)}
                    </div>
                    <div className="text-[10px] font-sans text-slate-400">فاتورة شراء</div>
                  </div>
                </div>
              </div>
            </div>

            <div
              className={`flex items-center justify-end gap-3 pt-3 border-t ${
                darkMode ? 'border-slate-800' : 'border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                disabled={isRestoringDb}
                className={`px-4 py-2.5 rounded-xl border text-xs font-bold ${
                  darkMode
                    ? 'border-slate-700 hover:bg-slate-800 text-slate-300'
                    : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                }`}
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                disabled={isRestoringDb}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-black text-xs transition-all shadow-lg shadow-blue-600/20"
              >
                {isRestoringDb ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>تأكيد استعادة البيانات الآن</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
