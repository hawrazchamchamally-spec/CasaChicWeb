import React, { useState } from 'react';
import { Printer, X, CheckCircle, Store, FileText, Truck } from 'lucide-react';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { db } from '../services/db';

export default function PrintReceiptModal({ sale, settings, onClose, darkMode }) {
  const [printFormat, setPrintFormat] = useState(settings?.defaultPrinterType || 'thermal-80'); // 'thermal-80' | 'thermal-58' | 'a4'

  // If sale.items is missing (e.g. from invoices table in Reports), query invoiceItems
  const queriedItems = useLiveQuery(async () => {
    if (!sale?.id) return [];
    return await db.invoiceItems.where('invoiceId').equals(Number(sale.id)).toArray();
  }, [sale?.id]) || [];

  if (!sale) return null;

  const displayItems = (sale.items && sale.items.length > 0) ? sale.items : queriedItems;
  const deliveryFee = Number(sale.deliveryFee !== undefined ? sale.deliveryFee : (sale.DeliveryFee || 0)) || 0;
  const customerName = sale.customerName || sale.CustomerName || 'زبون نقدي';
  const invoiceDate = sale.invoiceDate || sale.InvoiceDate || sale.date || new Date().toISOString().split('T')[0];
  const discount = Number(sale.discount || 0);
  const subtotal = Number(sale.subtotal !== undefined ? sale.subtotal : (sale.totalAmount || 0));
  const finalGrandTotal = Number(sale.finalAmount !== undefined ? sale.finalAmount : (sale.totalAmount || 0));
  const paidAmt = Number(sale.paidAmount !== undefined ? sale.paidAmount : finalGrandTotal);
  const debtAmt = Number(sale.remainingDebt || 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
      <div className={`my-auto w-full max-w-xl rounded-3xl border shadow-2xl flex flex-col max-h-[calc(100vh-6rem)] overflow-hidden ${
        darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}>
        {/* Modal Header (No Print) */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between no-print">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-500" />
            <div>
              <h3 className="font-extrabold text-sm">تم إتمام الفاتورة بنجاح</h3>
              <p className="text-xs text-slate-400">رقم الفاتورة: {sale.invoiceNumber}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Format Selector */}
            <div className="flex bg-slate-800 p-1 rounded-xl">
              <button
                onClick={() => setPrintFormat('thermal-80')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  printFormat === 'thermal-80' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                حراري 80mm
              </button>
              <button
                onClick={() => setPrintFormat('a4')}
                className={`px-3 py-1 rounded-lg text-xs font-bold ${
                  printFormat === 'a4' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                فاتورة A4
              </button>
            </div>

            <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-950/40 flex justify-center">
          {/* Printable Receipt Paper Container */}
          <div className={`print-area bg-white text-slate-950 p-6 rounded-2xl shadow-xl font-sans ${
            printFormat === 'thermal-80' ? 'w-[320px] text-xs' : 'w-full max-w-lg text-sm'
          }`}>
            {/* Store Branding */}
            <div className="text-center pb-4 border-b border-dashed border-slate-400 space-y-1">
              <h2 className="font-black text-base tracking-tight">{settings?.storeName || 'زجاجيات السفير'}</h2>
              <p className="text-[11px] text-slate-600 font-semibold">{settings?.storeAddress || 'بغداد - العراق'}</p>
              <p className="text-[11px] text-slate-600 font-mono">{settings?.storePhone || '07801234567'}</p>
            </div>

            {/* Invoice Info Header */}
            <div className="py-3 border-b border-dashed border-slate-400 text-[11px] space-y-1 font-semibold">
              <div className="flex justify-between">
                <span>رقم الفاتورة:</span>
                <span className="font-mono font-bold">{sale.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>التاريخ والوقت:</span>
                <span>{invoiceDate}</span>
              </div>
              <div className="flex justify-between">
                <span>اسم الزبون / رقم الوصل:</span>
                <span className="font-bold">{customerName}</span>
              </div>
              <div className="flex justify-between">
                <span>طريقة الدفع:</span>
                <span className="font-bold">{sale.paymentType === 'debt' ? 'آجل (دين)' : 'نقدي'}</span>
              </div>
            </div>

            {/* Items Table */}
            <div className="py-3 border-b border-dashed border-slate-400">
              <table className="w-full text-right text-[11px]">
                <thead>
                  <tr className="border-b border-slate-300 font-bold">
                    <th className="py-1">المادة</th>
                    <th className="py-1 text-center">الكمية</th>
                    <th className="py-1 text-left">السعر</th>
                    <th className="py-1 text-left">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium">
                  {displayItems.map((item, idx) => {
                    const isSet = item.unitType === 'set';
                    const itemsInSet = item.itemsPerSet || 1;
                    const itemName = item.name || item.itemName || 'مادة';
                    const sellPrice = item.sellPrice || item.sellingPrice || 0;
                    const itemTotal = item.total || (sellPrice * (item.quantity || 1));
                    return (
                      <tr key={idx}>
                        <td className="py-1.5 font-bold">
                          <div>
                            {itemName.includes('(') ? itemName : `${itemName} ${isSet ? `(سيت - ${itemsInSet} قطعة)` : (itemsInSet > 1 ? `(قطعة مفردة)` : '')}`}
                          </div>
                        </td>
                        <td className="py-1.5 text-center font-bold">
                          {item.quantity} {isSet ? 'سيت' : 'ق'}
                        </td>
                        <td className="py-1.5 text-left font-mono">{(sellPrice).toLocaleString('en-US')}</td>
                        <td className="py-1.5 text-left font-mono font-bold">{(itemTotal).toLocaleString('en-US')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Totals Summary */}
            <div className="py-3 space-y-1.5 text-xs font-bold border-b border-dashed border-slate-400">
              <div className="flex justify-between text-slate-700">
                <span>مجموع المواد (الفرعي):</span>
                <span className="font-mono">{subtotal.toLocaleString('en-US')} د.ع</span>
              </div>

              {discount > 0 && (
                <div className="flex justify-between text-rose-700 font-bold">
                  <span>مقدار الخصم:</span>
                  <span className="font-mono">-{discount.toLocaleString('en-US')} د.ع</span>
                </div>
              )}

              {/* Delivery Fee Line */}
              {deliveryFee > 0 && (
                <div className="flex justify-between text-slate-900 font-extrabold bg-slate-100 px-2 py-1 rounded-lg">
                  <span>أجور التوصيل:</span>
                  <span className="font-mono">+{deliveryFee.toLocaleString('en-US')} د.ع</span>
                </div>
              )}

              <div className="flex justify-between text-base font-black pt-1 border-t border-slate-300 text-slate-950">
                <span>المجموع الكلي النهائي:</span>
                <span className="font-mono">{finalGrandTotal.toLocaleString('en-US')} د.ع</span>
              </div>

              {paidAmt > 0 && (
                <div className="flex justify-between text-slate-700 pt-1">
                  <span>المبلغ المدفوع:</span>
                  <span className="font-mono">{paidAmt.toLocaleString('en-US')} د.ع</span>
                </div>
              )}

              {debtAmt > 0 && (
                <div className="flex justify-between text-rose-700 pt-1 font-black">
                  <span>المتبقي كدين:</span>
                  <span className="font-mono">{debtAmt.toLocaleString('en-US')} د.ع</span>
                </div>
              )}
            </div>

            {/* Footer Message */}
            <div className="pt-4 text-center text-[10px] text-slate-600 font-semibold space-y-1">
              <p>{settings?.receiptFooter || 'شكراً لزيارتكم ونتمنى لكم يوماً سعيداً!'}</p>
              <p className="font-mono text-[9px] text-slate-400">نظام زجاجيات V2.5</p>
            </div>
          </div>
        </div>

        {/* Modal Controls (No Print) */}
        <div className="p-4 border-t border-slate-800 flex items-center justify-between no-print bg-slate-950/40">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-2xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
          >
            إغلاق
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الفاتورة الآن</span>
          </button>
        </div>
      </div>
    </div>
  );
}
