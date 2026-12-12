import React from 'react';
import { 
  Printer, 
  X, 
  FileText, 
  Calendar, 
  Truck, 
  TrendingUp, 
  Package, 
  DollarSign, 
  CheckCircle2, 
  Building2,
  Clock,
  Receipt
} from 'lucide-react';

export default function PrintReportModal({
  isOpen,
  onClose,
  startDate,
  endDate,
  activePeriodPreset,
  invoices = [],
  expenses = [],
  settings = {},
  totalPureSales = 0,
  totalDeliveryFees = 0,
  grandTotalInvoices = 0,
  totalPurchaseCost = 0,
  totalOperatingExpenses = 0,
  netActualProfit = 0,
  darkMode = false
}) {
  if (!isOpen) return null;

  // Format currency helper
  const formatMoney = (val) => (Number(val) || 0).toLocaleString('en-US') + ' د.ع';

  // Format extraction date and time
  const now = new Date();
  const formattedDate = now.toISOString().split('T')[0];
  const formattedTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  const extractionDateTime = `${formattedDate} (${formattedTime})`;

  // Period Label
  const getPeriodLabel = () => {
    if (activePeriodPreset === 'today') return 'تقرير اليوم';
    if (activePeriodPreset === 'week') return 'تقرير الأسبوع الأخير';
    if (activePeriodPreset === 'month') return 'تقرير الشهر الحالي';
    if (activePeriodPreset === 'year') return 'تقرير السنة الحالية';
    if (activePeriodPreset === 'all') return 'كافة الفترات المسجلة';
    return `من ${startDate || 'البداية'} إلى ${endDate || 'اليوم'}`;
  };

  // Calculate total invoice profits
  const totalInvoicesProfit = invoices.reduce((acc, inv) => {
    const profit = Number(inv.totalProfit !== undefined ? inv.totalProfit : (inv.netProfit || 0));
    return acc + profit;
  }, 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className={`my-auto w-full max-w-5xl rounded-3xl border shadow-2xl flex flex-col max-h-[92vh] overflow-hidden ${
        darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}>
        {/* Modal Controls Header (Hidden in Print) */}
        <div className={`p-4 border-b flex items-center justify-between no-print flex-shrink-0 ${
          darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base">معاينة التقرير الشامل الجاهز للطباعة</h3>
              <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {getPeriodLabel()} • {invoices.length} فاتورة مشمولة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/20 transition-all active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الآن (A4 / PDF)</span>
            </button>

            <button
              onClick={onClose}
              className={`p-2 rounded-xl border transition-all ${
                darkMode ? 'border-slate-800 hover:bg-slate-800 text-slate-400' : 'border-slate-200 hover:bg-slate-100 text-slate-600'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Report Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950/20 flex justify-center">
          <div className="print-report-container w-full max-w-4xl bg-white text-slate-950 p-6 sm:p-8 rounded-2xl shadow-xl font-sans dir-rtl">
            
            {/* 1. Header (رأس التقرير) */}
            <div className="border-b-2 border-slate-900 pb-4 mb-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                {/* Store Branding */}
                <div className="space-y-1">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                    {settings?.storeName || 'زجاجيات السفير - للتجهيزات المنزلية والمطبخ'}
                  </h1>
                  {settings?.storeAddress && (
                    <p className="text-xs text-slate-700 font-semibold">{settings.storeAddress}</p>
                  )}
                  {settings?.storePhone && (
                    <p className="text-xs text-slate-700 font-mono font-bold">هاتف: {settings.storePhone}</p>
                  )}
                </div>

                {/* Report Badge & Timestamp */}
                <div className="sm:text-left space-y-1 text-xs text-slate-700">
                  <div className="inline-block px-3 py-1 bg-slate-900 text-white font-black text-xs rounded-md uppercase tracking-wider mb-1">
                    تقرير رسمي معتمد
                  </div>
                  <div className="font-semibold">
                    <span>تاريخ ووقت الاستخراج: </span>
                    <strong className="font-mono text-slate-900">{extractionDateTime}</strong>
                  </div>
                  <div className="font-semibold">
                    <span>الفترة المحددة: </span>
                    <strong className="font-mono text-slate-900">{startDate || 'البداية'} ⬅️ {endDate || 'اليوم'}</strong>
                  </div>
                </div>
              </div>

              {/* Centered Document Title */}
              <div className="text-center mt-4 pt-3 border-t border-dashed border-slate-300">
                <h2 className="text-lg sm:text-xl font-black text-slate-950 uppercase tracking-wide">
                  تقرير الحسابات والمبيعات الشامل
                </h2>
                <p className="text-xs text-slate-600 font-bold mt-0.5">
                  الفترة: ({getPeriodLabel()})
                </p>
              </div>
            </div>

            {/* 2. Invoices Table (جدول الفواتير والطلبيات المشمولة) */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-extrabold text-sm text-slate-900">
                  سجل الفواتير والطلبيات المشمولة في التقرير:
                </h3>
                <span className="text-xs font-mono font-bold text-slate-700">
                  ({invoices.length}) فاتورة
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-400 rounded-lg">
                <table className="w-full text-right text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900 border-b border-slate-400 font-black">
                      <th className="py-2 px-2 text-center border-l border-slate-300 w-8">#</th>
                      <th className="py-2 px-2 border-l border-slate-300">رقم القائمة</th>
                      <th className="py-2 px-2 border-l border-slate-300">التاريخ</th>
                      <th className="py-2 px-2 border-l border-slate-300">الزبون</th>
                      <th className="py-2 px-2 text-center border-l border-slate-300">الدفع</th>
                      <th className="py-2 px-2 text-left border-l border-slate-300 font-mono">المجموع مع التوصيل</th>
                      <th className="py-2 px-2 text-left border-l border-slate-300 font-mono">كلفة التوصيل</th>
                      <th className="py-2 px-2 text-left border-l border-slate-300 font-mono">الصافي بدون توصيل</th>
                      <th className="py-2 px-2 text-left border-l border-slate-300 font-mono">الكلفة (رأس المال)</th>
                      <th className="py-2 px-2 text-left font-mono">صافي الربح</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300 font-medium">
                    {invoices.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-8 text-center text-slate-500 font-bold">
                          لا توجد فواتير أو طلبيات مسجلة ضمن هذه الفترة الزمنية.
                        </td>
                      </tr>
                    ) : (
                      invoices.map((inv, idx) => {
                        const finalAmt = Number(inv.finalAmount !== undefined ? inv.finalAmount : (inv.totalAmount || 0));
                        const delivery = Number(inv.deliveryFee !== undefined ? inv.deliveryFee : (inv.DeliveryFee || 0)) || 0;
                        const pureSales = Math.max(0, finalAmt - delivery);
                        const partnerDue = Number(inv.totalPartnerDues || 0);
                        
                        let buyCost = 0;
                        if (inv.totalCost !== undefined && inv.totalCost !== null) {
                          buyCost = Math.max(0, Number(inv.totalCost) - partnerDue);
                        } else {
                          const profit = Number(inv.totalProfit !== undefined ? inv.totalProfit : (inv.netProfit || 0));
                          buyCost = Math.max(0, pureSales - profit - partnerDue);
                        }

                        const profitAmt = Number(inv.totalProfit !== undefined ? inv.totalProfit : (inv.netProfit || 0));
                        const invDate = inv.invoiceDate || inv.date || '';

                        return (
                          <tr key={inv.id || idx} className="hover:bg-slate-50">
                            <td className="py-1.5 px-2 text-center font-mono text-slate-600 border-l border-slate-300 text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-1.5 px-2 font-mono font-bold text-slate-900 border-l border-slate-300 whitespace-nowrap">
                              {inv.invoiceNumber}
                            </td>
                            <td className="py-1.5 px-2 text-slate-700 font-mono border-l border-slate-300 whitespace-nowrap text-[11px]">
                              {invDate}
                            </td>
                            <td className="py-1.5 px-2 text-slate-900 font-bold border-l border-slate-300 max-w-[120px] truncate">
                              {inv.customerName || 'زبون نقدي'}
                            </td>
                            <td className="py-1.5 px-2 text-center font-bold border-l border-slate-300 whitespace-nowrap text-[10px]">
                              {inv.paymentType === 'debt' ? 'آجل' : 'نقدي'}
                            </td>
                            <td className="py-1.5 px-2 text-left font-mono font-bold text-slate-900 border-l border-slate-300 whitespace-nowrap">
                              {(finalAmt).toLocaleString('en-US')}
                            </td>
                            <td className="py-1.5 px-2 text-left font-mono text-slate-700 border-l border-slate-300 whitespace-nowrap">
                              {delivery > 0 ? (delivery).toLocaleString('en-US') : '-'}
                            </td>
                            <td className="py-1.5 px-2 text-left font-mono font-bold text-slate-900 border-l border-slate-300 whitespace-nowrap">
                              {(pureSales).toLocaleString('en-US')}
                            </td>
                            <td className="py-1.5 px-2 text-left font-mono text-slate-700 border-l border-slate-300 whitespace-nowrap">
                              {(buyCost).toLocaleString('en-US')}
                            </td>
                            <td className="py-1.5 px-2 text-left font-mono font-bold text-slate-900 whitespace-nowrap">
                              {(profitAmt).toLocaleString('en-US')}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {invoices.length > 0 && (
                    <tfoot>
                      <tr className="bg-slate-100 border-t-2 border-slate-400 font-black text-slate-950">
                        <td colSpan={5} className="py-2.5 px-3 border-l border-slate-300 text-sm">
                          المجموع الإجمالي للفواتير ({invoices.length} قائمة):
                        </td>
                        <td className="py-2.5 px-2 text-left font-mono border-l border-slate-300 whitespace-nowrap">
                          {grandTotalInvoices.toLocaleString('en-US')}
                        </td>
                        <td className="py-2.5 px-2 text-left font-mono border-l border-slate-300 whitespace-nowrap">
                          {totalDeliveryFees.toLocaleString('en-US')}
                        </td>
                        <td className="py-2.5 px-2 text-left font-mono border-l border-slate-300 whitespace-nowrap">
                          {totalPureSales.toLocaleString('en-US')}
                        </td>
                        <td className="py-2.5 px-2 text-left font-mono border-l border-slate-300 whitespace-nowrap">
                          {totalPurchaseCost.toLocaleString('en-US')}
                        </td>
                        <td className="py-2.5 px-2 text-left font-mono text-emerald-800 whitespace-nowrap">
                          {totalInvoicesProfit.toLocaleString('en-US')}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* 3. Financial Summary (ملخص الحسابات الإجمالي في أسفل التقرير) */}
            <div className="print-break-inside-avoid border-2 border-slate-900 rounded-xl p-4 bg-slate-50 mb-6">
              <div className="border-b border-slate-300 pb-2 mb-3">
                <h3 className="font-black text-sm sm:text-base text-slate-950 flex items-center gap-2">
                  <span>ملخص الحسابات الإجمالي للفترة المحددة</span>
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {/* 1. Total Invoices Count */}
                <div className="p-2.5 bg-white border border-slate-300 rounded-lg flex items-center justify-between">
                  <span className="font-bold text-slate-700">إجمالي عدد القوائم / الفواتير:</span>
                  <span className="font-mono font-black text-slate-950 text-sm">{invoices.length} قائمة</span>
                </div>

                {/* 2. Total Invoices Sales with Delivery */}
                <div className="p-2.5 bg-white border border-slate-300 rounded-lg flex items-center justify-between">
                  <span className="font-bold text-slate-700">إجمالي مبيعات الطلبيات (مع التوصيل):</span>
                  <span className="font-mono font-black text-slate-950 text-sm">{formatMoney(grandTotalInvoices)}</span>
                </div>

                {/* 3. Total Delivery Fees */}
                <div className="p-2.5 bg-white border border-slate-300 rounded-lg flex items-center justify-between">
                  <span className="font-bold text-slate-700">إجمالي أجور التوصيل:</span>
                  <span className="font-mono font-black text-slate-950 text-sm">{formatMoney(totalDeliveryFees)}</span>
                </div>

                {/* 4. Total Pure Sales (without Delivery) */}
                <div className="p-2.5 bg-white border border-slate-300 rounded-lg flex items-center justify-between">
                  <span className="font-bold text-slate-700">إجمالي المبيعات الصافية (بدون توصيل):</span>
                  <span className="font-mono font-black text-slate-950 text-sm">{formatMoney(totalPureSales)}</span>
                </div>

                {/* 5. Total Purchase Cost (COGS) */}
                <div className="p-2.5 bg-white border border-slate-300 rounded-lg flex items-center justify-between">
                  <span className="font-bold text-slate-700">إجمالي رأس المال (الكلفة الكلية للمواد المباعة):</span>
                  <span className="font-mono font-black text-slate-950 text-sm">{formatMoney(totalPurchaseCost)}</span>
                </div>

                {/* 6. Total Net Profit */}
                <div className="p-2.5 bg-slate-900 text-white border border-slate-900 rounded-lg flex items-center justify-between">
                  <span className="font-bold text-slate-200">إجمالي صافي الربح النهائي للفواتير:</span>
                  <span className="font-mono font-black text-emerald-400 text-sm">{formatMoney(totalInvoicesProfit)}</span>
                </div>
              </div>

              {/* Operating Expenses & Net Store Profit Context (if expenses exist) */}
              {totalOperatingExpenses > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between text-rose-900">
                    <span className="font-bold">المصاريف والنفقات التشغيلية للمحل:</span>
                    <span className="font-mono font-black">{formatMoney(totalOperatingExpenses)}</span>
                  </div>
                  <div className="p-2 bg-emerald-50 border border-emerald-300 rounded-lg flex items-center justify-between text-emerald-950">
                    <span className="font-black">صافي الربح الفعلي بعد خصم المصاريف:</span>
                    <span className="font-mono font-black text-sm">{formatMoney(netActualProfit)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Report Signatures & Verification Footer */}
            <div className="print-break-inside-avoid pt-6 mt-6 border-t border-slate-300 flex justify-between items-end text-xs text-slate-700">
              <div className="space-y-6">
                <p className="font-bold">توقيع المحاسب / الإدارة:</p>
                <div className="w-48 border-b-2 border-slate-400"></div>
              </div>

              <div className="text-center space-y-2">
                <p className="font-bold">الختم الرسمي:</p>
                <div className="w-24 h-24 border border-dashed border-slate-400 rounded-full flex items-center justify-center text-[10px] text-slate-400 font-bold mx-auto">
                  ختم المتجر
                </div>
              </div>

              <div className="text-left space-y-1 text-[10px] text-slate-500 font-mono">
                <p>نظام زجاجيات لإدارة المبيعات والمخزون</p>
                <p>صفحة تقرير الحسابات والمبيعات الشامل</p>
              </div>
            </div>

          </div>
        </div>

        {/* Modal Controls Footer (Hidden in Print) */}
        <div className={`p-4 border-t flex items-center justify-between no-print flex-shrink-0 ${
          darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="text-xs text-slate-400 font-bold hidden sm:block">
            نصيحة: يمكنك اختيار "حفظ بتنسيق PDF" من نافذة الطباعة لأرشفة التقرير.
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className={`px-5 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                darkMode ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
              }`}
            >
              إغلاق المعاينة
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs transition-all shadow-lg shadow-blue-600/20 active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة التقرير الشامل الآن</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
