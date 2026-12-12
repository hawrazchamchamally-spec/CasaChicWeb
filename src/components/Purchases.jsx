import React, { useState, useMemo, useEffect } from 'react';
import { 
  ShoppingBag, 
  Plus, 
  Trash2, 
  Search, 
  Calendar, 
  DollarSign, 
  Truck, 
  Receipt, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  Printer, 
  Download, 
  RefreshCw, 
  Layers, 
  PackagePlus, 
  ArrowRight,
  Sparkles,
  Wallet,
  HandCoins,
  BadgeDollarSign
} from 'lucide-react';
import { db, executeCompletePurchaseInvoice, deletePurchaseInvoiceTransaction } from '../services/db';
import { useLiveQuery } from '../hooks/useLiveQuery';

export default function Purchases({ 
  products = [], 
  suppliers = [], 
  onAddSupplier, 
  darkMode 
}) {
  const [activeTab, setActiveTab] = useState('new'); // 'new' | 'history'

  // Live Query for Purchase Invoices and Line Items
  const purchaseInvoices = useLiveQuery(() => db.purchaseInvoices.orderBy('timestamp').reverse().toArray()) || [];
  const purchaseInvoiceItems = useLiveQuery(() => db.purchaseInvoiceItems.toArray()) || [];

  // =========================================================================
  // NEW PURCHASE INVOICE FORM STATE
  // =========================================================================
  const generateNewInvoiceNumber = () => `PUR-${Math.floor(1000 + Math.random() * 9000)}`;

  const [invoiceNumber, setInvoiceNumber] = useState(generateNewInvoiceNumber);
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [currency, setCurrency] = useState('IQD'); // 'IQD' | 'USD'
  const [exchangeRatePer100, setExchangeRatePer100] = useState('150000'); // 100$ = 150,000 IQD
  const [paymentStatus, setPaymentStatus] = useState('cash'); // 'cash' | 'debt' | 'partial'
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [notes, setNotes] = useState('');

  // Items in the current purchase invoice
  const [items, setItems] = useState([
    {
      id: 1,
      productId: null,
      name: '',
      barcode: `${Math.floor(100000000000 + Math.random() * 900000000000)}`,
      category: 'أدوات منزلية',
      unitType: 'piece', // 'piece' | 'set'
      itemsPerSet: 1,
      quantity: 1,
      purchasePrice: '',
      sellingPrice: '',
      partnerAmount: '0',
      partnerAmountType: 'per_piece',
    }
  ]);

  // Toast and Quick Add Supplier Modal
  const [successToast, setSuccessToast] = useState('');
  const [isQuickSupplierModalOpen, setIsQuickSupplierModalOpen] = useState(false);
  const [newSupplierData, setNewSupplierData] = useState({ name: '', phone: '', contactPerson: '', address: '' });

  // History Detail View Modal State
  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [deleteConfirmInvoice, setDeleteConfirmInvoice] = useState(null);
  const [historySearchTerm, setHistorySearchTerm] = useState('');
  const [historyDateFilter, setHistoryDateFilter] = useState('');

  // Exchange rate multiplier (IQD per 1 USD)
  const exchangeRatePerDollar = useMemo(() => {
    const rate100 = Number(exchangeRatePer100) || 150000;
    return rate100 / 100;
  }, [exchangeRatePer100]);

  // Currency Formatter Helpers
  const formatMoney = (val, curr = currency) => {
    const num = Number(val) || 0;
    if (curr === 'USD') {
      return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `${Math.round(num).toLocaleString('en-US')} د.ع`;
  };

  const formatIQD = (val) => `${Math.round(Number(val) || 0).toLocaleString('en-US')} د.ع`;

  // Selected supplier object
  const selectedSupplier = useMemo(() => {
    return suppliers.find(s => s.id === Number(selectedSupplierId));
  }, [suppliers, selectedSupplierId]);

  // =========================================================================
  // ITEM ROW MANIPULATIONS
  // =========================================================================
  const handleAddItemRow = (existingProduct = null) => {
    if (existingProduct) {
      // Check if product is already in items list
      const alreadyInList = items.find(i => i.productId === existingProduct.id);
      if (alreadyInList) {
        setItems(prev => prev.map(item => 
          item.productId === existingProduct.id 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        ));
        return;
      }

      const itemsInSet = Math.max(1, Number(existingProduct.itemsPerSet) || 1);
      const isSet = itemsInSet > 1;

      // Unit buy price as per selected currency
      const unitBuyPrice = currency === 'USD' 
        ? ((isSet ? (existingProduct.purchasePrice * itemsInSet) : existingProduct.purchasePrice) / exchangeRatePerDollar).toFixed(2) 
        : (isSet ? (existingProduct.purchasePrice * itemsInSet) : existingProduct.purchasePrice);

      setItems(prev => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          productId: existingProduct.id,
          name: existingProduct.name,
          barcode: existingProduct.barcode || '',
          category: existingProduct.category || 'أدوات منزلية',
          unitType: isSet ? 'set' : 'piece',
          itemsPerSet: itemsInSet,
          quantity: 1,
          purchasePrice: unitBuyPrice,
          sellingPrice: existingProduct.sellingPrice || '',
          partnerAmount: existingProduct.partnerAmount !== undefined ? String(existingProduct.partnerAmount) : '0',
          partnerAmountType: existingProduct.partnerAmountType || 'per_piece',
        }
      ]);
    } else {
      // Add blank new product row
      setItems(prev => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          productId: null,
          name: '',
          barcode: `${Math.floor(100000000000 + Math.random() * 900000000000)}`,
          category: 'أدوات منزلية',
          unitType: 'piece',
          itemsPerSet: 1,
          quantity: 1,
          purchasePrice: '',
          sellingPrice: '',
          partnerAmount: '0',
          partnerAmountType: 'per_piece',
        }
      ]);
    }
  };

  const handleUpdateItem = (id, field, value) => {
    setItems(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    }));
  };

  const handleRemoveItem = (id) => {
    if (items.length <= 1) {
      // Reset the single item
      setItems([{
        id: 1,
        productId: null,
        name: '',
        barcode: `${Math.floor(100000000000 + Math.random() * 900000000000)}`,
        category: 'أدوات منزلية',
        unitType: 'piece',
        itemsPerSet: 1,
        quantity: 1,
        purchasePrice: '',
        sellingPrice: '',
        partnerAmount: '0',
        partnerAmountType: 'per_piece',
      }]);
      return;
    }
    setItems(prev => prev.filter(item => item.id !== id));
  };

  // Select existing product from dropdown into a row
  const handleSelectProductForRow = (rowId, productId) => {
    const p = products.find(prod => prod.id === Number(productId));
    if (!p) return;

    const itemsInSet = Math.max(1, Number(p.itemsPerSet) || 1);
    const isSet = itemsInSet > 1;

    const unitBuyPrice = currency === 'USD' 
      ? ((isSet ? (p.purchasePrice * itemsInSet) : p.purchasePrice) / exchangeRatePerDollar).toFixed(2) 
      : (isSet ? (p.purchasePrice * itemsInSet) : p.purchasePrice);

    setItems(prev => prev.map(item => {
      if (item.id === rowId) {
        return {
          ...item,
          productId: p.id,
          name: p.name,
          barcode: p.barcode,
          category: p.category,
          unitType: isSet ? 'set' : 'piece',
          itemsPerSet: itemsInSet,
          purchasePrice: unitBuyPrice,
          sellingPrice: p.sellingPrice,
          partnerAmount: p.partnerAmount !== undefined ? String(p.partnerAmount) : '0',
          partnerAmountType: p.partnerAmountType || 'per_piece',
        };
      }
      return item;
    }));
  };

  // =========================================================================
  // TOTALS & FINANCIAL COMPUTATIONS
  // =========================================================================
  const subtotal = useMemo(() => {
    return items.reduce((acc, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.purchasePrice) || 0;
      return acc + (qty * price);
    }, 0);
  }, [items]);

  const discountVal = Number(discountInput) || 0;
  const totalAmount = Math.max(0, subtotal - discountVal);

  // Paid and Remaining Debt Calculations based on Payment Status
  const paidAmount = useMemo(() => {
    if (paymentStatus === 'cash') return totalAmount;
    if (paymentStatus === 'debt') return 0;
    if (paymentStatus === 'partial') {
      const p = Number(paidAmountInput);
      return isNaN(p) ? 0 : Math.min(totalAmount, Math.max(0, p));
    }
    return 0;
  }, [paymentStatus, totalAmount, paidAmountInput]);

  const remainingDebt = Math.max(0, totalAmount - paidAmount);

  // Equivalents in IQD
  const totalAmountIQD = currency === 'USD' ? totalAmount * exchangeRatePerDollar : totalAmount;
  const paidAmountIQD = currency === 'USD' ? paidAmount * exchangeRatePerDollar : paidAmount;
  const remainingDebtIQD = currency === 'USD' ? remainingDebt * exchangeRatePerDollar : remainingDebt;

  // Reset Form
  const handleResetForm = () => {
    setInvoiceNumber(generateNewInvoiceNumber());
    setSelectedSupplierId('');
    setInvoiceDate(new Date().toISOString().split('T')[0]);
    setPaymentStatus('cash');
    setPaidAmountInput('');
    setDiscountInput('0');
    setNotes('');
    setItems([{
      id: 1,
      productId: null,
      name: '',
      barcode: `${Math.floor(100000000000 + Math.random() * 900000000000)}`,
      category: 'أدوات منزلية',
      unitType: 'piece',
      itemsPerSet: 1,
      quantity: 1,
      purchasePrice: '',
      sellingPrice: '',
      partnerAmount: '0',
      partnerAmountType: 'per_piece',
    }]);
  };

  // =========================================================================
  // SUBMIT & COMPLETE PURCHASE TRANSACTION
  // =========================================================================
  const handleSavePurchaseInvoice = async () => {
    if (!invoiceNumber.trim()) {
      return alert('يرجى إدخال رقم فاتورة الشراء.');
    }
    if (!selectedSupplierId) {
      return alert('يرجى اختيار المورد لربط الفاتورة وسجلات الحسابات.');
    }

    const validItems = items.filter(i => i.name.trim() !== '' && Number(i.quantity) > 0 && Number(i.purchasePrice) >= 0);
    if (validItems.length === 0) {
      return alert('يرجى إضافة مادة واحدة على الأقل بالاسم وسعر الشراء والكمية.');
    }

    try {
      await executeCompletePurchaseInvoice({
        invoiceNumber: invoiceNumber.trim(),
        supplierId: selectedSupplier ? selectedSupplier.id : null,
        supplierName: selectedSupplier ? selectedSupplier.name : 'مورد عام',
        invoiceDate,
        currency,
        exchangeRate: exchangeRatePerDollar,
        paymentStatus,
        items: validItems,
        subtotal,
        discount: discountVal,
        totalAmount,
        paidAmount,
        remainingDebt,
        notes,
      });

      setSuccessToast(`تم حفظ وترحيل فاتورة الشراء رقم #${invoiceNumber} وتحديث أرصدة المخزن وحساب المورد بنجاح.`);
      setTimeout(() => setSuccessToast(''), 5000);
      handleResetForm();
    } catch (err) {
      console.error('Purchase Invoice Save Error:', err);
      alert(`فشل حفظ فاتورة الشراء: ${err.message}`);
    }
  };

  // Quick Add Supplier Handler
  const handleQuickAddSupplierSubmit = async (e) => {
    e.preventDefault();
    if (!newSupplierData.name.trim()) return alert('يرجى إدخال اسم المورد.');

    try {
      let suppId = null;
      if (onAddSupplier) {
        suppId = await onAddSupplier(newSupplierData);
      } else {
        suppId = await db.suppliers.add(newSupplierData);
      }

      if (suppId) {
        setSelectedSupplierId(String(suppId));
      }
      setIsQuickSupplierModalOpen(false);
      setNewSupplierData({ name: '', phone: '', contactPerson: '', address: '' });
    } catch (err) {
      alert(`فشل إضافة المورد: ${err.message}`);
    }
  };

  // =========================================================================
  // HISTORY TAB COMPUTATIONS & ACTIONS
  // =========================================================================
  const filteredHistory = useMemo(() => {
    return purchaseInvoices.filter(inv => {
      const matchSearch = !historySearchTerm || 
        inv.invoiceNumber.toLowerCase().includes(historySearchTerm.toLowerCase()) ||
        (inv.supplierName || '').toLowerCase().includes(historySearchTerm.toLowerCase());

      const matchDate = !historyDateFilter || inv.invoiceDate === historyDateFilter;

      return matchSearch && matchDate;
    });
  }, [purchaseInvoices, historySearchTerm, historyDateFilter]);

  const historyStats = useMemo(() => {
    let totalPurchasesIQD = 0;
    let totalPaidIQD = 0;
    let totalDebtIQD = 0;

    filteredHistory.forEach(inv => {
      totalPurchasesIQD += (inv.totalAmountIQD || inv.totalAmount || 0);
      totalPaidIQD += (inv.paidAmountIQD || inv.paidAmount || 0);
      totalDebtIQD += (inv.remainingDebtIQD || inv.remainingDebt || 0);
    });

    return {
      totalPurchasesIQD,
      totalPaidIQD,
      totalDebtIQD,
      count: filteredHistory.length,
    };
  }, [filteredHistory]);

  const handleConfirmDeleteInvoice = async () => {
    if (!deleteConfirmInvoice) return;
    try {
      await deletePurchaseInvoiceTransaction(deleteConfirmInvoice.id);
      setDeleteConfirmInvoice(null);
      setSuccessToast(`تم حذف فاتورة الشراء رقم #${deleteConfirmInvoice.invoiceNumber} وإلغاء الكميات من المخزون وعكس حساب المورد.`);
      setTimeout(() => setSuccessToast(''), 5000);
    } catch (err) {
      alert(`فشل حذف الفاتورة: ${err.message}`);
    }
  };

  // Export History to CSV
  const handleExportHistoryCSV = () => {
    const headers = [
      'رقم الفاتورة',
      'اسم المورد',
      'التاريخ',
      'العملة',
      'إجمالي الفاتورة',
      'المعادل بالدينار',
      'المدفوع نقداً',
      'المتبقي كدين',
      'حالة الدفع',
      'عدد المواد'
    ];

    const rows = filteredHistory.map(inv => [
      inv.invoiceNumber,
      `"${inv.supplierName || ''}"`,
      inv.invoiceDate,
      inv.currency || 'IQD',
      inv.totalAmount,
      inv.totalAmountIQD || inv.totalAmount,
      inv.paidAmount,
      inv.remainingDebt,
      inv.paymentStatus === 'cash' ? 'نقدي' : inv.paymentStatus === 'debt' ? 'آجل (دين)' : 'جزئي',
      inv.itemsCount || 1
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `سجل_فواتير_الشراء_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-4 md:p-5 space-y-4 md:space-y-5 w-full">
      {/* Toast Notification Alert */}
      {successToast && (
        <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-bold text-xs flex items-center justify-between shadow-xl">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" />
            <span>{successToast}</span>
          </div>
          <button onClick={() => setSuccessToast('')} className="p-1 rounded-full hover:bg-emerald-500/30">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Tab Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-2xl font-black flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-amber-500" />
            <span>فواتير الشراء والتوريد</span>
          </h2>

        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-800 border border-slate-700/80">
          <button
            onClick={() => setActiveTab('new')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
              activeTab === 'new'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <PackagePlus className="w-4 h-4" />
            <span>إنشاء فاتورة شراء جديدة</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
              activeTab === 'history'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>سجل فواتير الشراء ({purchaseInvoices.length})</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: CREATE NEW PURCHASE INVOICE                                        */}
      {/* ========================================================================= */}
      {activeTab === 'new' && (
        <div className="space-y-6">
          {/* 1. INVOICE HEADER & CONTROLS */}
          <div className={`p-6 rounded-3xl border space-y-6 ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-sm flex items-center gap-2 text-slate-200">
                <FileText className="w-4 h-4 text-amber-500" />
                <span>رأس الفاتورة والمعلومات الأساسية</span>
              </h3>

              <button
                onClick={handleResetForm}
                className="text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1 font-bold"
              >
                <RefreshCw className="w-3 h-3" />
                <span>تفريغ الفاتورة</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Invoice Number */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">
                  رقم فاتورة الشراء (الوصل):
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="مثال: PUR-1001"
                    className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-amber-400 focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-amber-600 focus:border-amber-500'
                    }`}
                  />
                  <button
                    onClick={() => setInvoiceNumber(generateNewInvoiceNumber())}
                    title="توليد رقم عشوائي"
                    className="absolute left-2.5 top-2.5 text-slate-400 hover:text-white"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Supplier Selector */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-400">
                    اختيار المورد:
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsQuickSupplierModalOpen(true)}
                    className="text-[11px] font-black text-amber-400 hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>مورد جديد</span>
                  </button>
                </div>

                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                  }`}
                >
                  <option value="">-- اختر المورد أو الشركة --</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.phone ? `(${s.phone})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Invoice Date */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">
                  تاريخ الفاتورة:
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                </div>
              </div>

              {/* Currency System Toggle */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">
                  عملة الفاتورة:
                </label>
                <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-800 border border-slate-700">
                  <button
                    type="button"
                    onClick={() => setCurrency('IQD')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      currency === 'IQD'
                        ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    دينار عراقي (د.ع)
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrency('USD')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      currency === 'USD'
                        ? 'bg-emerald-500 text-slate-950 shadow-md font-black'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    دولار أمريكي ($)
                  </button>
                </div>
              </div>
            </div>

            {/* If Currency is USD: Exchange Rate Input */}
            {currency === 'USD' && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <BadgeDollarSign className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <h4 className="font-black text-xs text-emerald-300">نظام التسعير بالدولار الأمريكي ($)</h4>
                    <p className="text-[11px] text-emerald-400/80">
                      سيتم احتساب قيم الشراء بالدولار وتحويلها تلقائياً بالدينار العراقي في المخزن
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-300">سعر الصرف (لكل 100$):</span>
                  <div className="relative">
                    <input
                      type="number"
                      value={exchangeRatePer100}
                      onChange={(e) => setExchangeRatePer100(e.target.value)}
                      placeholder="150000"
                      className="w-32 px-3 py-1.5 rounded-xl text-xs font-mono font-black text-emerald-400 bg-slate-900 border border-emerald-500/40 outline-none"
                    />
                    <span className="absolute left-2 top-2 text-[10px] text-slate-400">د.ع</span>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold">
                    1$ = {exchangeRatePerDollar.toLocaleString('en-US')} د.ع
                  </span>
                </div>
              </div>
            )}

            {/* Payment Status Radios */}
            <div className="pt-2 border-t border-slate-800">
              <label className="block text-xs font-bold text-slate-400 mb-2">
                طريقة وحالة الدفع للمورد:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Cash */}
                <label className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                  paymentStatus === 'cash'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300'
                    : 'border-slate-800 bg-slate-850 hover:border-slate-700 text-slate-300'
                }`}>
                  <input
                    type="radio"
                    name="paymentStatus"
                    checked={paymentStatus === 'cash'}
                    onChange={() => setPaymentStatus('cash')}
                    className="accent-emerald-500"
                  />
                  <div>
                    <div className="font-extrabold text-xs">نقداً (Cash)</div>
                  </div>
                </label>

                {/* Debt */}
                <label className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                  paymentStatus === 'debt'
                    ? 'border-rose-500 bg-rose-500/10 text-rose-300'
                    : 'border-slate-800 bg-slate-850 hover:border-slate-700 text-slate-300'
                }`}>
                  <input
                    type="radio"
                    name="paymentStatus"
                    checked={paymentStatus === 'debt'}
                    onChange={() => setPaymentStatus('debt')}
                    className="accent-rose-500"
                  />
                  <div>
                    <div className="font-extrabold text-xs">آجل / دين بالكامل (Credit)</div>
                  </div>
                </label>

                {/* Partial */}
                <label className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                  paymentStatus === 'partial'
                    ? 'border-amber-500 bg-amber-500/10 text-amber-300'
                    : 'border-slate-800 bg-slate-850 hover:border-slate-700 text-slate-300'
                }`}>
                  <input
                    type="radio"
                    name="paymentStatus"
                    checked={paymentStatus === 'partial'}
                    onChange={() => setPaymentStatus('partial')}
                    className="accent-amber-500"
                  />
                  <div>
                    <div className="font-extrabold text-xs">دفع جزئي (Partial)</div>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* 2. PURCHASE ITEMS TABLE */}
          <div className={`p-6 rounded-3xl border space-y-4 ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3 ${
              darkMode ? 'border-slate-800' : 'border-slate-200'
            }`}>
              <div>
                <h3 className={`font-black text-sm flex items-center gap-2 ${
                  darkMode ? 'text-slate-100' : 'text-slate-900'
                }`}>
                  <Layers className="w-4 h-4 text-amber-500" />
                  <span>جدول المواد المشتراة والموردة ({items.length})</span>
                </h3>

              </div>

              {/* Quick Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAddItemRow()}
                  className="flex items-center gap-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-md shadow-amber-500/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة سطر مادة جديدة</span>
                </button>
              </div>
            </div>

            {/* Quick Product Autocomplete Bar */}
            <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex flex-wrap items-center gap-3">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-amber-400" />
                <span>إضافة سريعة من المخزن:</span>
              </div>

              <select
                onChange={(e) => {
                  if (e.target.value) {
                    const found = products.find(p => p.id === Number(e.target.value));
                    if (found) handleAddItemRow(found);
                    e.target.value = '';
                  }
                }}
                className={`flex-1 min-w-[240px] px-3 py-1.5 rounded-xl text-xs font-bold border outline-none ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <option value="">-- ابحث بالاسم أو الباركود لإدراج مادة موجودة فورياً --</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} | باركود: {p.barcode} (متوفر: {p.quantity})
                  </option>
                ))}
              </select>
            </div>

            {/* Items Table */}
            <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-right text-xs min-w-[1350px]">
                <thead>
                  <tr className={`border-b font-black text-slate-300 ${
                    darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-100'
                  }`}>
                    <th className="py-3 px-2 text-center w-8">#</th>
                    <th className="py-3 px-3 min-w-[160px]">اسم المادة</th>
                    <th className="py-3 px-3 min-w-[110px]">الباركود</th>
                    <th className="py-3 px-2 text-center min-w-[110px]">نوع الكمية</th>
                    <th className="py-3 px-2 text-center min-w-[75px]">قطع السيت</th>
                    <th className="py-3 px-2 text-center min-w-[75px]">الكمية</th>
                    <th className="py-3 px-2 text-center min-w-[85px] text-amber-300">القطع بالمخزن</th>
                    <th className="py-3 px-3 min-w-[120px]">
                      سعر الشراء ({currency === 'USD' ? '$' : 'د.ع'})
                    </th>
                    <th className="py-3 px-3 min-w-[110px]">سعر البيع (د.ع/قطعة)</th>
                    <th className="py-3 px-3 min-w-[140px]">حصة الشريك (د.ع)</th>
                    <th className="py-3 px-3 min-w-[110px] text-amber-300">التكلفة الشاملة</th>
                    <th className="py-3 px-3 min-w-[110px] text-blue-400">إجمالي السعر</th>
                    <th className="py-3 px-2 text-center w-10">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 font-semibold">
                  {items.map((item, index) => {
                    const isSet = item.unitType === 'set';
                    const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
                    const qty = Number(item.quantity) || 0;
                    const totalPiecesAdded = isSet ? (qty * itemsInSet) : qty;
                    
                    const enteredBuyPrice = Number(item.purchasePrice) || 0;
                    const lineTotal = enteredBuyPrice * qty;

                    // Partner Share
                    const pAmount = Number(item.partnerAmount || 0);
                    const pType = item.partnerAmountType === 'per_set' ? 'per_set' : 'per_piece';
                    let partnerSharePerUnit = 0;
                    if (pType === 'per_set') {
                      partnerSharePerUnit = isSet ? pAmount : (itemsInSet > 0 ? (pAmount / itemsInSet) : pAmount);
                    } else {
                      partnerSharePerUnit = isSet ? (pAmount * itemsInSet) : pAmount;
                    }

                    // Convert partner share to invoice currency for display if USD
                    const partnerShareInInvoiceCurr = currency === 'USD' ? (partnerSharePerUnit / exchangeRatePerDollar) : partnerSharePerUnit;
                    const unitTrueCost = enteredBuyPrice + partnerShareInInvoiceCurr;

                    return (
                      <tr key={item.id} className="hover:bg-amber-500/5 transition-colors">
                        <td className="py-2.5 px-2 text-center text-slate-500 font-mono">
                          {index + 1}
                        </td>

                        {/* Item Name */}
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) => handleUpdateItem(item.id, 'name', e.target.value)}
                            placeholder="اسم المادة..."
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-bold border outline-none ${
                              darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                          />
                        </td>

                        {/* Barcode */}
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={item.barcode}
                            onChange={(e) => handleUpdateItem(item.id, 'barcode', e.target.value)}
                            placeholder="الباركود..."
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-mono border outline-none ${
                              darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          />
                        </td>

                        {/* Unit Type: Set / Piece Toggle */}
                        <td className="py-2.5 px-2 text-center">
                          <div className="flex items-center justify-center p-0.5 rounded-xl bg-slate-800 border border-slate-700">
                            <button
                              type="button"
                              onClick={() => handleUpdateItem(item.id, 'unitType', 'piece')}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all ${
                                !isSet
                                  ? 'bg-amber-500 text-slate-950 font-black shadow'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              قطعة
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateItem(item.id, 'unitType', 'set')}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all ${
                                isSet
                                  ? 'bg-purple-600 text-white font-black shadow'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              سيت
                            </button>
                          </div>
                        </td>

                        {/* Items per set */}
                        <td className="py-2.5 px-2 text-center">
                          <input
                            type="number"
                            min="1"
                            value={item.itemsPerSet || 1}
                            onChange={(e) => handleUpdateItem(item.id, 'itemsPerSet', Math.max(1, Number(e.target.value)))}
                            className={`w-14 px-1 py-1.5 rounded-xl text-xs font-mono font-bold text-center border outline-none ${
                              isSet ? 'bg-purple-950/40 border-purple-500/50 text-purple-300' : 'bg-slate-800 border-slate-700 text-slate-400'
                            }`}
                          />
                        </td>

                        {/* Entered Quantity */}
                        <td className="py-2.5 px-2 text-center">
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => handleUpdateItem(item.id, 'quantity', Math.max(1, Number(e.target.value)))}
                            className={`w-14 px-1 py-1.5 rounded-xl text-xs font-mono font-black text-center border outline-none ${
                              darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                            }`}
                          />
                        </td>

                        {/* Total physical pieces added to inventory */}
                        <td className="py-2.5 px-2 text-center">
                          <span className="px-2 py-1 rounded-xl bg-amber-500/15 text-amber-300 font-mono font-black text-xs border border-amber-500/30 whitespace-nowrap">
                            +{totalPiecesAdded} ق
                          </span>
                        </td>

                        {/* Purchase Price */}
                        <td className="py-2.5 px-3">
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.purchasePrice}
                              onChange={(e) => handleUpdateItem(item.id, 'purchasePrice', e.target.value)}
                              placeholder="0"
                              className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                                darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            />
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {isSet ? `(للسيت الواحد)` : `(للقطعة الواحدة)`}
                            </div>
                            {currency === 'USD' && enteredBuyPrice > 0 && (
                              <div className="text-[10px] font-mono text-emerald-400">
                                ≈ {Math.round(enteredBuyPrice * exchangeRatePerDollar).toLocaleString('en-US')} د.ع
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Proposed Selling Price for 1 Piece */}
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.sellingPrice}
                            onChange={(e) => handleUpdateItem(item.id, 'sellingPrice', e.target.value)}
                            placeholder="سعر القطعة..."
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                              darkMode ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-slate-50 border-slate-200 text-amber-600'
                            }`}
                          />
                          {isSet && item.sellingPrice && (
                            <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                              سيت: {(Number(item.sellingPrice) * itemsInSet).toLocaleString('en-US')} د.ع
                            </div>
                          )}
                        </td>

                        {/* Partner Fixed Amount & Type */}
                        <td className="py-2.5 px-3">
                          <div className="flex flex-col gap-1">
                            <input
                              type="number"
                              min="0"
                              value={item.partnerAmount}
                              onChange={(e) => handleUpdateItem(item.id, 'partnerAmount', e.target.value)}
                              placeholder="0 د.ع"
                              className={`w-full px-2 py-1 rounded-lg text-xs font-mono font-bold border outline-none ${
                                pAmount > 0
                                  ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300 font-black'
                                  : darkMode ? 'bg-slate-800 border-slate-700 text-slate-400' : 'bg-slate-50 border-slate-200'
                              }`}
                            />
                            <select
                              value={item.partnerAmountType || 'per_piece'}
                              onChange={(e) => handleUpdateItem(item.id, 'partnerAmountType', e.target.value)}
                              className="w-full px-1.5 py-0.5 rounded-lg text-[10px] bg-slate-800 border border-slate-700 text-slate-300 outline-none"
                            >
                              <option value="per_piece">على القطعة</option>
                              <option value="per_set">على السيت</option>
                            </select>
                          </div>
                        </td>

                        {/* True Cost (with Partner share) */}
                        <td className="py-2.5 px-3 font-mono font-bold text-amber-300">
                          {formatMoney(unitTrueCost)}
                          {pAmount > 0 && (
                            <div className="text-[9px] text-indigo-300">
                              (+{formatMoney(partnerShareInInvoiceCurr)} شريك)
                            </div>
                          )}
                        </td>

                        {/* Line Total */}
                        <td className="py-2.5 px-3 font-mono font-black text-blue-400">
                          {formatMoney(lineTotal)}
                        </td>

                        {/* Delete Button */}
                        <td className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. INVOICE SUMMARY & TOTALS (FEATURE REQ 3) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Col: Notes & Remarks */}
            <div className={`p-6 rounded-3xl border flex flex-col justify-between ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div>
                <h4 className="font-extrabold text-xs text-slate-300 mb-2 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-amber-500" />
                  <span>ملاحظات وبيانات السائق / وصل الشحن:</span>
                </h4>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="اكتب أي ملاحظات إضافية، اسم السائق، أو تفاصيل شحنة التوريد..."
                  className={`w-full p-3 rounded-2xl text-xs border outline-none resize-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              {/* Selected Supplier Info Card */}
              {selectedSupplier && (
                <div className="mt-4 p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 text-xs space-y-1">
                  <div className="font-black text-amber-400 flex items-center gap-1.5">
                    <Truck className="w-4 h-4" />
                    <span>المورد: {selectedSupplier.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    الهاتف: {selectedSupplier.phone || 'غير مسجل'} | المسؤول: {selectedSupplier.contactPerson || 'غير محدد'}
                  </div>
                </div>
              )}
            </div>

            {/* Right Col: Financial Cards & Submit Action */}
            <div className={`lg:col-span-2 p-6 rounded-3xl border space-y-4 ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <h4 className={`font-black text-sm flex items-center gap-2 border-b pb-3 ${
                darkMode ? 'text-slate-100 border-slate-800' : 'text-slate-900 border-slate-200'
              }`}>
                <Wallet className="w-4 h-4 text-amber-500" />
                <span>ملخص الحسابات والدفع للفاتورة</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Total Purchase Amount Card */}
                <div className={`p-4 rounded-2xl border ${
                  darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className={`flex justify-between text-xs font-bold ${
                    darkMode ? 'text-slate-400' : 'text-slate-600'
                  }`}>
                    <span>إجمالي المشتريات (Subtotal):</span>
                    <span className={`font-mono ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{formatMoney(subtotal)}</span>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <span className={`text-xs font-black ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>المجموع الكلي:</span>
                    <div className="text-right">
                      <span className="text-xl font-black font-mono text-amber-400">
                        {formatMoney(totalAmount)}
                      </span>
                      {currency === 'USD' && (
                        <div className="text-xs font-mono font-bold text-emerald-400">
                          ≈ {formatIQD(totalAmountIQD)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Discount Input Card */}
                <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                    <span>الخصم / التخفيض الممنوح:</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        value={discountInput}
                        onChange={(e) => setDiscountInput(e.target.value)}
                        placeholder="0"
                        className="w-24 px-2 py-1 rounded-xl text-xs font-mono font-bold text-right bg-slate-900 border border-slate-700 text-slate-200 outline-none"
                      />
                      <span className="text-[11px]">{currency === 'USD' ? '$' : 'د.ع'}</span>
                    </div>
                  </div>

                  <div className="flex justify-between text-[11px] text-slate-400 mt-2">
                    <span>عدد بنود المواد:</span>
                    <span className="font-bold text-slate-200">{items.length} مادة</span>
                  </div>
                </div>
              </div>

              {/* Paid & Remaining Debt Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {/* Paid Amount */}
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-emerald-400">المبلغ المدفوع نقداً:</span>
                    {paymentStatus === 'partial' && (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          max={totalAmount}
                          value={paidAmountInput}
                          onChange={(e) => setPaidAmountInput(e.target.value)}
                          placeholder="0"
                          className="w-28 px-2 py-1 rounded-xl text-xs font-mono font-bold text-right bg-slate-900 border border-emerald-500 text-emerald-300 outline-none"
                        />
                        <span className="text-xs font-bold text-emerald-400">{currency === 'USD' ? '$' : 'د.ع'}</span>
                      </div>
                    )}
                  </div>
                  <div className="text-2xl font-black font-mono text-emerald-400 mt-2">
                    {formatMoney(paidAmount)}
                  </div>
                  {currency === 'USD' && (
                    <div className="text-[11px] font-mono text-emerald-400/80 mt-0.5">
                      المعادل: {formatIQD(paidAmountIQD)}
                    </div>
                  )}
                </div>

                {/* Remaining Debt Card */}
                <div className={`p-4 rounded-2xl border ${
                  remainingDebt > 0 
                    ? 'bg-rose-500/10 border-rose-500/40 text-rose-300' 
                    : 'bg-slate-800/40 border-slate-700 text-slate-400'
                }`}>
                  <span className="text-xs font-black">المبلغ المتبقي كدين على المحل:</span>
                  <div className={`text-2xl font-black font-mono mt-2 ${remainingDebt > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                    {formatMoney(remainingDebt)}
                  </div>
                  {remainingDebt > 0 && (
                    <div className="text-[11px] font-bold text-rose-400/90 mt-0.5">
                      {currency === 'USD' ? `المعادل بالدينار: ${formatIQD(remainingDebtIQD)} (يرحل لدين المورد)` : 'يرحل تلقائياً إلى كشف حساب المورد'}
                    </div>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-3">
                <button
                  type="button"
                  onClick={handleSavePurchaseInvoice}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-sm transition-all shadow-xl shadow-amber-500/25 flex items-center justify-center gap-2 active:scale-[0.99]"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>حفظ وترحيل الفاتورة وتحديث المخزون والحسابات</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PURCHASE INVOICES HISTORY & LOG                                    */}
      {/* ========================================================================= */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          {/* History KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`p-5 rounded-3xl border ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <span className="text-xs font-bold text-slate-400">إجمالي المشتريات المسجلة</span>
              <h3 className="text-2xl font-black font-mono text-amber-400 mt-2">
                {formatIQD(historyStats.totalPurchasesIQD)}
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">من {historyStats.count} فواتير توريد</p>
            </div>

            <div className={`p-5 rounded-3xl border ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <span className="text-xs font-bold text-slate-400">المدفوع نقداً للموردين</span>
              <h3 className="text-2xl font-black font-mono text-emerald-400 mt-2">
                {formatIQD(historyStats.totalPaidIQD)}
              </h3>
              <p className="text-[11px] text-emerald-500/80 mt-1">مبالغ مسددة بالكامل</p>
            </div>

            <div className={`p-5 rounded-3xl border ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <span className="text-xs font-bold text-slate-400">إجمالي الديون المتبقية للموردين</span>
              <h3 className="text-2xl font-black font-mono text-rose-400 mt-2">
                {formatIQD(historyStats.totalDebtIQD)}
              </h3>
              <p className="text-[11px] text-rose-400/80 mt-1">ديون آجلة غير مسددة</p>
            </div>

            <div className={`p-5 rounded-3xl border ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <span className="text-xs font-bold text-slate-400">عدد فواتير الشراء</span>
              <h3 className="text-2xl font-black font-mono text-purple-400 mt-2">
                {historyStats.count} فاتورة
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">مؤرشفة في قاعدة البيانات</p>
            </div>
          </div>

          {/* History Filters & Actions Bar */}
          <div className={`p-5 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute right-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={historySearchTerm}
                  onChange={(e) => setHistorySearchTerm(e.target.value)}
                  placeholder="ابحث برقم الفاتورة أو اسم المورد..."
                  className={`pr-9 pl-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold">التاريخ:</span>
                <input
                  type="date"
                  value={historyDateFilter}
                  onChange={(e) => setHistoryDateFilter(e.target.value)}
                  className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
                {historyDateFilter && (
                  <button
                    onClick={() => setHistoryDateFilter('')}
                    className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/20 text-xs font-bold"
                  >
                    مسح
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExportHistoryCSV}
                disabled={filteredHistory.length === 0}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-all"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>تصدير CSV</span>
              </button>
            </div>
          </div>

          {/* History Table */}
          <div className={`p-6 rounded-3xl border ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-right text-xs min-w-[1100px]">
                <thead>
                  <tr className={`border-b font-black text-slate-300 ${
                    darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-100'
                  }`}>
                    <th className="py-3.5 px-3">رقم الفاتورة</th>
                    <th className="py-3.5 px-3">المورد</th>
                    <th className="py-3.5 px-3">التاريخ</th>
                    <th className="py-3.5 px-3">العملة</th>
                    <th className="py-3.5 px-3">إجمالي الفاتورة</th>
                    <th className="py-3.5 px-3">المدفوع نقداً</th>
                    <th className="py-3.5 px-3">المتبقي كدين</th>
                    <th className="py-3.5 px-3 text-center">حالة الدفع</th>
                    <th className="py-3.5 px-3 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-semibold ${darkMode ? 'divide-slate-800/40' : 'divide-slate-200'}`}>
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400 font-bold">
                        لا توجد فواتير شراء مطابقة لخيارات البحث.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map(inv => (
                      <tr key={inv.id} className="hover:bg-amber-500/5 transition-colors">
                        <td className="py-3 px-3 font-mono font-black text-amber-400">
                          {inv.invoiceNumber}
                        </td>
                        <td className={`py-3 px-3 font-bold ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                          {inv.supplierName || 'مورد عام'}
                        </td>
                        <td className={`py-3 px-3 font-mono ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                          {inv.invoiceDate}
                        </td>
                        <td className="py-3 px-3 font-bold">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                            inv.currency === 'USD' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {inv.currency || 'IQD'}
                          </span>
                        </td>
                        <td className={`py-3 px-3 font-mono font-black ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                          {formatMoney(inv.totalAmount, inv.currency)}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-emerald-400">
                          {formatMoney(inv.paidAmount, inv.currency)}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-rose-400">
                          {formatMoney(inv.remainingDebt, inv.currency)}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`px-2.5 py-1 rounded-xl text-[10px] font-black ${
                            inv.paymentStatus === 'cash'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : inv.paymentStatus === 'debt'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}>
                            {inv.paymentStatus === 'cash' ? 'نقدي' : inv.paymentStatus === 'debt' ? 'آجل (دين)' : 'جزئي'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setViewingInvoice(inv)}
                              className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/20"
                              title="عرض تفاصيل الفاتورة"
                            >
                              <FileText className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => setDeleteConfirmInvoice(inv)}
                              className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                              title="حذف الفاتورة وإلغاء الكميات من المخزن"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: VIEW PURCHASE INVOICE DETAILS & ITEMS                              */}
      {/* ========================================================================= */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-3xl rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-500" />
                <h3 className="font-extrabold text-base">تفاصيل فاتورة الشراء #{viewingInvoice.invoiceNumber}</h3>
              </div>
              <button onClick={() => setViewingInvoice(null)} className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Header info */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-800/60 border border-slate-700 text-xs">
              <div>
                <span className="text-slate-400 font-bold block">المورد:</span>
                <span className="font-black text-slate-200">{viewingInvoice.supplierName || 'مورد عام'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-bold block">التاريخ:</span>
                <span className="font-mono text-slate-200">{viewingInvoice.invoiceDate}</span>
              </div>
              <div>
                <span className="text-slate-400 font-bold block">حالة الدفع:</span>
                <span className="font-black text-amber-400">
                  {viewingInvoice.paymentStatus === 'cash' ? 'نقدي' : viewingInvoice.paymentStatus === 'debt' ? 'آجل' : 'جزئي'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-bold block">العملة:</span>
                <span className="font-mono text-emerald-400 font-bold">{viewingInvoice.currency || 'IQD'}</span>
              </div>
            </div>

            {/* Invoice Items Table */}
            <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-right text-xs min-w-[1000px]">
                <thead>
                  <tr className={`border-b font-black text-slate-300 ${darkMode ? 'bg-slate-950/60' : 'bg-slate-100'}`}>
                    <th className="py-2.5 px-3">اسم المادة</th>
                    <th className="py-2.5 px-3">الباركود</th>
                    <th className="py-2.5 px-3 text-center">نوع الكمية</th>
                    <th className="py-2.5 px-3 text-center">الكمية</th>
                    <th className="py-2.5 px-3 text-center">القطع بالمخزن</th>
                    <th className="py-2.5 px-3">سعر الشراء</th>
                    <th className="py-2.5 px-3 text-center">حصة الشريك</th>
                    <th className="py-2.5 px-3">التكلفة الفعلية</th>
                    <th className="py-2.5 px-3">إجمالي السعر</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 font-semibold">
                  {purchaseInvoiceItems
                    .filter(i => i.purchaseInvoiceId === viewingInvoice.id)
                    .map((item, idx) => {
                      const isSet = item.unitType === 'set';
                      const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
                      const totalPieces = item.actualPiecesAdded !== undefined ? item.actualPiecesAdded : (isSet ? item.quantity * itemsInSet : item.quantity);
                      const pAmount = Number(item.partnerAmount || 0);
                      const pType = item.partnerAmountType === 'per_set' ? 'سيت' : 'قطعة';

                      return (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-bold">{item.itemName}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-400">{item.barcode}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                              isSet ? 'bg-purple-500/20 text-purple-300' : 'bg-slate-800 text-slate-300'
                            }`}>
                              {isSet ? `سيت (${itemsInSet} ق)` : 'قطعة'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-black">{item.quantity}</td>
                          <td className="py-2.5 px-3 text-center font-mono text-amber-300 font-bold">+{totalPieces} ق</td>
                          <td className="py-2.5 px-3 font-mono">{formatMoney(item.buyPrice, viewingInvoice.currency)}</td>
                          <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                            {pAmount > 0 ? (
                              <span className="text-indigo-300 font-bold font-mono">
                                {pAmount.toLocaleString('en-US')} د.ع/{pType}
                              </span>
                            ) : (
                              item.partnerRatio > 0 ? `${item.partnerRatio}%` : '-'
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-amber-300">
                            {formatMoney(item.costPerUnit, viewingInvoice.currency)}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-black text-blue-400">
                            {formatMoney(item.totalLinePrice, viewingInvoice.currency)}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {/* Totals Summary */}
            <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div>
                <span className="text-slate-400 font-bold">المجموع الكلي: </span>
                <span className="font-mono font-black text-amber-400 text-sm">
                  {formatMoney(viewingInvoice.totalAmount, viewingInvoice.currency)}
                </span>
                {viewingInvoice.currency === 'USD' && (
                  <span className="text-[11px] font-mono text-emerald-400 mr-2">
                    (≈ {formatIQD(viewingInvoice.totalAmountIQD)})
                  </span>
                )}
              </div>

              <div>
                <span className="text-slate-400 font-bold">المدفوع: </span>
                <span className="font-mono font-black text-emerald-400">
                  {formatMoney(viewingInvoice.paidAmount, viewingInvoice.currency)}
                </span>
              </div>

              <div>
                <span className="text-slate-400 font-bold">المتبقي كدين: </span>
                <span className="font-mono font-black text-rose-400">
                  {formatMoney(viewingInvoice.remainingDebt, viewingInvoice.currency)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة الفاتورة</span>
              </button>

              <button
                onClick={() => setViewingInvoice(null)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-bold text-xs hover:bg-slate-800"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CONFIRM DELETE INVOICE (REVERSIBLE ROLLBACK)                       */}
      {/* ========================================================================= */}
      {deleteConfirmInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center gap-3 text-rose-500 border-b pb-3 border-slate-800">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-extrabold text-base">تأكيد حذف فاتورة الشراء #{deleteConfirmInvoice.invoiceNumber}</h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              تحذير: هل أنت متأكد من حذف فاتورة الشراء هذه؟
              سيتم تلقائياً <span className="font-bold text-rose-400">خصم الكميات المشتراة من المخزون</span> وعكس حركة الدين المسجلة للمورد.
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                onClick={() => setDeleteConfirmInvoice(null)}
                className="px-4 py-2 rounded-xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                onClick={handleConfirmDeleteInvoice}
                className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs transition-all shadow-lg shadow-rose-500/20"
              >
                تأكيد الحذف والخصم من المخزن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: QUICK ADD SUPPLIER                                                 */}
      {/* ========================================================================= */}
      {isQuickSupplierModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-500" />
                <h3 className="font-extrabold text-sm">إضافة مورد جديد للفاتورة</h3>
              </div>
              <button onClick={() => setIsQuickSupplierModalOpen(false)} className="p-1 rounded-full hover:bg-slate-800 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickAddSupplierSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-400 mb-1">اسم المورد / الشركة *:</label>
                <input
                  type="text"
                  required
                  value={newSupplierData.name}
                  onChange={(e) => setNewSupplierData({ ...newSupplierData, name: e.target.value })}
                  placeholder="مثال: شركة النجم للتجهيزات"
                  className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-400 mb-1">رقم الهاتف:</label>
                <input
                  type="text"
                  value={newSupplierData.phone}
                  onChange={(e) => setNewSupplierData({ ...newSupplierData, phone: e.target.value })}
                  placeholder="0780..."
                  className={`w-full p-2.5 rounded-xl border outline-none font-mono ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-400 mb-1">الشخص المسؤول / المندوب:</label>
                <input
                  type="text"
                  value={newSupplierData.contactPerson}
                  onChange={(e) => setNewSupplierData({ ...newSupplierData, contactPerson: e.target.value })}
                  placeholder="اسم المندوب..."
                  className={`w-full p-2.5 rounded-xl border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-400 mb-1">العنوان / المحافظة:</label>
                <input
                  type="text"
                  value={newSupplierData.address}
                  onChange={(e) => setNewSupplierData({ ...newSupplierData, address: e.target.value })}
                  placeholder="بغداد - الشورجة..."
                  className={`w-full p-2.5 rounded-xl border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsQuickSupplierModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-700 font-bold text-slate-300"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black"
                >
                  إضافة واختيار
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
