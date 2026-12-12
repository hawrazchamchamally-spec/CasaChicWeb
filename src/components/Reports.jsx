import React, { useState, useMemo } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  DollarSign, 
  Printer, 
  Receipt,
  Trash2,
  AlertTriangle,
  X,
  CheckCircle2,
  Calendar,
  HandCoins,
  Search,
  Download,
  PackageCheck,
  Truck,
  Wallet,
  TrendingDown, 
  Filter, 
  Sparkles, 
  RefreshCw,
  Edit3,
  PackageSearch,
  FileSpreadsheet,
  Loader2
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from 'recharts';
import { db, executeEditInvoiceTransaction } from '../services/db';
import { useLiveQuery } from '../hooks/useLiveQuery';
import EditInvoiceModal from './EditInvoiceModal';
import PrintReportModal from './PrintReportModal';
import ProductAnalyticsTab from './ProductAnalyticsTab';
import { exportAllAccountsToExcel } from '../utils/excelUtils';
import { toEnglishDigits, formatNumber } from '../utils/numberUtils';

export default function Reports({ 
  invoices = [], 
  sales = [], 
  expenses = [], 
  products = [], 
  customers = [], 
  settings = {},
  onDeleteInvoice, 
  onEditInvoice, 
  onOpenPrintModal, 
  darkMode 
}) {
  const [activeReportTab, setActiveReportTab] = useState('general'); // 'general' | 'products' | 'partner'
  const [isExportingAllExcel, setIsExportingAllExcel] = useState(false);
  
  // Date Range Defaults
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const todayDateStr = now.toISOString().split('T')[0];

  // Centralized Global Date Range Filter State
  const [startDate, setStartDate] = useState(firstDayOfMonth);
  const [endDate, setEndDate] = useState(todayDateStr);
  const [activePeriodPreset, setActivePeriodPreset] = useState('month'); // 'today' | 'week' | 'month' | 'year' | 'all' | 'custom'

  // Partner Search Filter State
  const [partnerSearchTerm, setPartnerSearchTerm] = useState('');

  // Sales Invoices Live Search Filter State
  const [invoiceSearchTerm, setInvoiceSearchTerm] = useState('');
  
  // Delete Invoice Confirmation Modal State
  const [deleteConfirmInvoice, setDeleteConfirmInvoice] = useState(null);
  // Edit Invoice Modal State
  const [editingInvoice, setEditingInvoice] = useState(null);
  // Comprehensive Report Print Modal State
  const [isPrintComprehensiveModalOpen, setIsPrintComprehensiveModalOpen] = useState(false);
  const [successToast, setSuccessToast] = useState('');

  // Live Query for Invoice Items (frozen historical records)
  const dbInvoiceItems = useLiveQuery(() => db.invoiceItems.toArray()) || [];
  const dbExpenses = useLiveQuery(() => db.expenses.toArray()) || [];
  const dbProducts = useLiveQuery(() => db.products.toArray()) || [];
  const dbCustomers = useLiveQuery(() => db.customers.toArray()) || [];
  const dbSettings = useLiveQuery(() => db.settings.get(1)) || {};

  const allExpenses = expenses.length > 0 ? expenses : dbExpenses;
  const allProducts = products.length > 0 ? products : dbProducts;
  const allCustomers = customers.length > 0 ? customers : dbCustomers;
  const allSettings = settings && Object.keys(settings).length > 0 ? settings : dbSettings;

  // Combine invoices list (from db.invoices or fallback to sales)
  const invoicesList = useMemo(() => {
    return invoices.length > 0 ? invoices : sales;
  }, [invoices, sales]);

  // Format money helper (English digits 0-9)
  const formatMoney = (val) => Math.round(Number(val) || 0).toLocaleString('en-US') + ' د.ع';

  // Helper: check if a date string falls between [startDate, endDate]
  const isDateInRange = (dateStr) => {
    if (!dateStr) return false;
    if (activePeriodPreset === 'all' || (!startDate && !endDate)) return true;
    if (startDate && dateStr < startDate) return false;
    if (endDate && dateStr > endDate) return false;
    return true;
  };

  // Quick Preset Handlers
  const handleSelectToday = () => {
    setStartDate(todayDateStr);
    setEndDate(todayDateStr);
    setActivePeriodPreset('today');
  };

  const handleSelectWeek = () => {
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    setStartDate(weekAgo);
    setEndDate(todayDateStr);
    setActivePeriodPreset('week');
  };

  const handleSelectMonth = () => {
    setStartDate(firstDayOfMonth);
    setEndDate(todayDateStr);
    setActivePeriodPreset('month');
  };

  const handleSelectYear = () => {
    const yearStart = `${now.getFullYear()}-01-01`;
    setStartDate(yearStart);
    setEndDate(todayDateStr);
    setActivePeriodPreset('year');
  };

  const handleSelectAll = () => {
    setStartDate('');
    setEndDate('');
    setActivePeriodPreset('all');
  };

  // Filter Invoices based on selected Date Range
  const filteredInvoices = useMemo(() => {
    return invoicesList.filter(inv => {
      const dateStr = inv.invoiceDate || inv.date;
      return isDateInRange(dateStr);
    });
  }, [invoicesList, startDate, endDate, activePeriodPreset]);

  // Map invoice items by invoiceId for fast searching by item name or barcode
  const invoiceItemsMap = useMemo(() => {
    const map = {};
    dbInvoiceItems.forEach(item => {
      if (!map[item.invoiceId]) {
        map[item.invoiceId] = [];
      }
      map[item.invoiceId].push(item);
    });
    return map;
  }, [dbInvoiceItems]);

  // Filtered Invoices for the saved invoices table based on Date Range AND Live Search Term
  const displayedInvoices = useMemo(() => {
    const term = (invoiceSearchTerm || '').trim().toLowerCase();
    if (!term) return filteredInvoices;

    return filteredInvoices.filter(inv => {
      // 1. Check invoice number
      const invNum = String(inv.invoiceNumber || '').toLowerCase();
      if (invNum.includes(term)) return true;

      // 2. Check customer name
      const custName = String(inv.customerName || inv.CustomerName || '').toLowerCase();
      if (custName.includes(term)) return true;

      // 3. Check date
      const invDate = String(inv.invoiceDate || inv.date || '').toLowerCase();
      if (invDate.includes(term)) return true;

      // 4. Check payment type
      const payTypeStr = inv.paymentType === 'debt' ? 'آجل دين debt' : 'نقدي كاش cash';
      if (payTypeStr.toLowerCase().includes(term)) return true;

      // 5. Check item names or barcodes inside invoice
      const linkedItems = invoiceItemsMap[inv.id] || [];
      const directItems = Array.isArray(inv.items) ? inv.items : [];
      const allItems = [...linkedItems, ...directItems];

      const hasMatchingItem = allItems.some(item => {
        const name = String(item.itemName || item.name || '').toLowerCase();
        const barcode = String(item.barcode || '').toLowerCase();
        return name.includes(term) || barcode.includes(term);
      });

      return hasMatchingItem;
    });
  }, [filteredInvoices, invoiceSearchTerm, invoiceItemsMap]);

  // Filter Expenses based on selected Date Range
  const filteredExpenses = useMemo(() => {
    return allExpenses.filter(exp => {
      const expDate = exp.expenseDate || exp.date;
      return isDateInRange(expDate);
    });
  }, [allExpenses, startDate, endDate, activePeriodPreset]);

  // 1. إجمالي أجور التوصيل المنفصلة (Total Delivery Fees - مستقلة تماماً)
  const totalDeliveryFees = useMemo(() => {
    return filteredInvoices.reduce((acc, inv) => {
      const fee = Number(inv.deliveryFee !== undefined ? inv.deliveryFee : (inv.DeliveryFee || 0)) || 0;
      return acc + fee;
    }, 0);
  }, [filteredInvoices]);

  // عدد الفواتير التي تضمنت أجور توصيل
  const deliveryInvoicesCount = useMemo(() => {
    return filteredInvoices.filter(inv => {
      const fee = Number(inv.deliveryFee !== undefined ? inv.deliveryFee : (inv.DeliveryFee || 0)) || 0;
      return fee > 0;
    }).length;
  }, [filteredInvoices]);

  // 2. إجمالي المبيعات الصافي = مجموع مبيعات المواد فقط دون إدخال أجور التوصيل (Pure Sales Calculation)
  const totalPureSales = useMemo(() => {
    return filteredInvoices.reduce((acc, inv) => {
      const fee = Number(inv.deliveryFee !== undefined ? inv.deliveryFee : (inv.DeliveryFee || 0)) || 0;
      const finalAmt = Number(inv.finalAmount !== undefined ? inv.finalAmount : (inv.totalAmount || 0));
      const pureItemsSales = Math.max(0, finalAmt - fee);
      return acc + pureItemsSales;
    }, 0);
  }, [filteredInvoices]);

  // 3. مجموع الفواتير الإجمالي شاملاً التوصيل = إجمالي المبيعات الصافي + إجمالي أجور التوصيل (Grand Invoices Total)
  const grandTotalInvoices = useMemo(() => {
    return totalPureSales + totalDeliveryFees;
  }, [totalPureSales, totalDeliveryFees]);

  // 4. إجمالي المصاريف والنفقات التشغيلية للفترة المحددة
  const totalOperatingExpenses = useMemo(() => {
    return filteredExpenses.reduce((acc, exp) => acc + Number(exp.amount || 0), 0);
  }, [filteredExpenses]);

  // 5. إجمالي مستحقات الشركاء للفترة المحددة
  const totalPartnerDues = useMemo(() => {
    return filteredInvoices.reduce((acc, inv) => acc + Number(inv.totalPartnerDues || 0), 0);
  }, [filteredInvoices]);

  // 6. التكلفة الكلية لشراء المواد فقط (COGS - شراء المواد المباعة دون التوصيل والشركاء)
  const totalPurchaseCost = useMemo(() => {
    return filteredInvoices.reduce((acc, inv) => {
      const fee = Number(inv.deliveryFee !== undefined ? inv.deliveryFee : (inv.DeliveryFee || 0)) || 0;
      const finalAmt = Number(inv.finalAmount !== undefined ? inv.finalAmount : (inv.totalAmount || 0));
      const pureItemsSales = Math.max(0, finalAmt - fee);
      const partnerDue = Number(inv.totalPartnerDues || 0);

      if (inv.totalCost !== undefined && inv.totalCost !== null) {
        // totalCost في قاعدة البيانات = سعر شراء المواد + حصة الشركاء
        const buyCostOnly = Math.max(0, Number(inv.totalCost) - partnerDue);
        return acc + buyCostOnly;
      }
      
      const profit = Number(inv.totalProfit !== undefined ? inv.totalProfit : (inv.netProfit || 0));
      const buyCostFallback = Math.max(0, pureItemsSales - profit - partnerDue);
      return acc + buyCostFallback;
    }, 0);
  }, [filteredInvoices]);

  // 7. صافي الربح الفعلي بعد خصم تكلفة الشراء والمصاريف التشغيلية وحصص الشركاء
  // صافي الربح = إجمالي المبيعات الصافي - (تكلفة البضاعة المباعة + إجمالي المصاريف + حصة الشركاء)
  const netActualProfit = useMemo(() => {
    return totalPureSales - (totalPurchaseCost + totalOperatingExpenses + totalPartnerDues);
  }, [totalPureSales, totalPurchaseCost, totalOperatingExpenses, totalPartnerDues]);

  // نسبة هامش الربح الصافي الفعلي مقارنة بالمبيعات الصافية
  const profitMarginPct = totalPureSales > 0 ? ((netActualProfit / totalPureSales) * 100).toFixed(1) : 0;

  // Monthly aggregated chart data directly from Invoices and Expenses query
  const chartData = useMemo(() => {
    const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const map = {};

    filteredInvoices.forEach(inv => {
      const dateStr = inv.invoiceDate || inv.date;
      if (dateStr) {
        const d = new Date(dateStr);
        const mKey = `${monthNames[d.getMonth()]}`;
        if (!map[mKey]) map[mKey] = { name: mKey, sales: 0, cost: 0, partner: 0, delivery: 0, expenses: 0, profit: 0 };
        
        const fee = Number(inv.deliveryFee !== undefined ? inv.deliveryFee : (inv.DeliveryFee || 0)) || 0;
        const finalAmt = Number(inv.finalAmount !== undefined ? inv.finalAmount : (inv.totalAmount || 0));
        const pureSales = Math.max(0, finalAmt - fee);
        const partner = Number(inv.totalPartnerDues || 0);

        let buyCost = 0;
        if (inv.totalCost !== undefined && inv.totalCost !== null) {
          buyCost = Math.max(0, Number(inv.totalCost) - partner);
        } else {
          const profit = Number(inv.totalProfit !== undefined ? inv.totalProfit : (inv.netProfit || 0));
          buyCost = Math.max(0, pureSales - profit - partner);
        }

        map[mKey].sales += pureSales;
        map[mKey].cost += buyCost;
        map[mKey].partner += partner;
        map[mKey].delivery += fee;
      }
    });

    filteredExpenses.forEach(exp => {
      const expDate = exp.expenseDate || exp.date;
      if (expDate) {
        const d = new Date(expDate);
        const mKey = `${monthNames[d.getMonth()]}`;
        if (!map[mKey]) map[mKey] = { name: mKey, sales: 0, cost: 0, partner: 0, delivery: 0, expenses: 0, profit: 0 };
        map[mKey].expenses += Number(exp.amount || 0);
      }
    });

    Object.values(map).forEach(item => {
      item.profit = item.sales - (item.cost + item.expenses + item.partner);
    });

    return Object.values(map);
  }, [filteredInvoices, filteredExpenses]);

  // ==========================================
  // PARTNER REPORT COMPUTATIONS & LOGIC
  // ==========================================

  // Map invoices by ID for fast lookup of invoice details
  const invoiceLookup = useMemo(() => {
    const map = {};
    invoicesList.forEach(inv => {
      map[inv.id] = inv;
    });
    return map;
  }, [invoicesList]);

  // Filtered Partner Sales Items based on Date Range [partnerStartDate, partnerEndDate]
  const partnerSalesItems = useMemo(() => {
    // 1. Gather items from dbInvoiceItems
    let items = [];

    if (dbInvoiceItems.length > 0) {
      items = dbInvoiceItems.map(item => {
        const parentInvoice = invoiceLookup[item.invoiceId] || {};
        const invDate = parentInvoice.invoiceDate || parentInvoice.date || '';
        const invNumber = parentInvoice.invoiceNumber || `INV-${item.invoiceId}`;
        const custName = parentInvoice.customerName || 'زبون نقدي';

        const buyPrice = Number(item.buyPrice || 0);
        const qty = Number(item.quantity || 1);
        const unitType = item.unitType === 'set' ? 'set' : 'piece';
        const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
        const partnerAmountPerUnit = Number(item.partnerAmount || 0);
        const totalPartnerAmount = item.totalPartnerAmount !== undefined ? Number(item.totalPartnerAmount) : (partnerAmountPerUnit * qty);
        const costPerUnit = item.costPerUnit || (buyPrice + partnerAmountPerUnit);
        const sellPrice = Number(item.sellPrice || item.sellingPrice || 0);
        const totalSales = sellPrice * qty;
        const totalStoreCost = costPerUnit * qty;
        const storeNetProfit = item.itemProfit !== undefined ? Number(item.itemProfit) : (totalSales - totalStoreCost);

        return {
          id: item.id,
          invoiceId: item.invoiceId,
          invoiceNumber: invNumber,
          invoiceDate: invDate,
          customerName: custName,
          barcode: item.barcode,
          itemName: item.itemName || item.name || '',
          unitType,
          itemsPerSet: itemsInSet,
          quantity: qty,
          buyPrice,
          partnerAmount: partnerAmountPerUnit,
          partnerAmountType: item.partnerAmountType || 'per_piece',
          totalPartnerAmount,
          costPerUnit,
          sellPrice,
          totalSales,
          totalStoreCost,
          storeNetProfit,
        };
      });
    } else {
      // Fallback: extract from sales.items array if dbInvoiceItems is empty
      sales.forEach(sale => {
        const invDate = sale.date || sale.invoiceDate || '';
        const invNumber = sale.invoiceNumber || `INV-${sale.id}`;
        const custName = sale.customerName || 'زبون نقدي';

        (sale.items || []).forEach((item, idx) => {
          const buyPrice = Number(item.purchasePrice || item.buyPrice || 0);
          const qty = Number(item.quantity || 1);
          const unitType = item.unitType === 'set' ? 'set' : 'piece';
          const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
          const partnerAmountPerUnit = Number(item.partnerAmount || 0);
          const totalPartnerAmount = item.totalPartnerAmount !== undefined ? Number(item.totalPartnerAmount) : (partnerAmountPerUnit * qty);
          const costPerUnit = item.costPerUnit || (buyPrice + partnerAmountPerUnit);
          const sellPrice = Number(item.sellingPrice || item.sellPrice || 0);
          const totalSales = sellPrice * qty;
          const totalStoreCost = costPerUnit * qty;
          const storeNetProfit = item.profit !== undefined ? Number(item.profit) : (totalSales - totalStoreCost);

          items.push({
            id: `${sale.id}-${idx}`,
            invoiceId: sale.id,
            invoiceNumber: invNumber,
            invoiceDate: invDate,
            customerName: custName,
            barcode: item.barcode,
            itemName: item.name || item.itemName || '',
            unitType,
            itemsPerSet: itemsInSet,
            quantity: qty,
            buyPrice,
            partnerAmount: partnerAmountPerUnit,
            partnerAmountType: item.partnerAmountType || 'per_piece',
            totalPartnerAmount,
            costPerUnit,
            sellPrice,
            totalSales,
            totalStoreCost,
            storeNetProfit,
          });
        });
      });
    }

    // 2. Filter for partner items only (where partner share is greater than 0)
    const partnerOnly = items.filter(i => Number(i.totalPartnerAmount || i.partnerAmount || 0) > 0);

    // 3. Filter by Date Range
    return partnerOnly.filter(i => {
      if (!i.invoiceDate) return false;
      const matchesDate = isDateInRange(i.invoiceDate);
      const matchesSearch = !partnerSearchTerm || 
        (i.itemName && i.itemName.toLowerCase().includes(partnerSearchTerm.toLowerCase())) ||
        (i.barcode && String(i.barcode).includes(partnerSearchTerm)) ||
        (i.invoiceNumber && i.invoiceNumber.toLowerCase().includes(partnerSearchTerm.toLowerCase())) ||
        (i.customerName && i.customerName.toLowerCase().includes(partnerSearchTerm.toLowerCase()));

      return matchesDate && matchesSearch;
    });
  }, [dbInvoiceItems, invoiceLookup, sales, startDate, endDate, activePeriodPreset, partnerSearchTerm]);

  // Partner Summary Aggregates
  const partnerSummary = useMemo(() => {
    let totalSales = 0;
    let totalPartnerDue = 0;
    let totalStoreProfit = 0;
    let totalQuantity = 0;

    partnerSalesItems.forEach(item => {
      totalSales += item.totalSales;
      totalPartnerDue += item.totalPartnerAmount;
      totalStoreProfit += item.storeNetProfit;
      totalQuantity += item.quantity;
    });

    return {
      totalSales,
      totalPartnerDue,
      totalStoreProfit,
      totalQuantity,
    };
  }, [partnerSalesItems]);

  // Handle Export All Accounts to Excel from Reports page
  const handleExportAllAccountsExcel = async () => {
    setIsExportingAllExcel(true);
    try {
      const res = await exportAllAccountsToExcel();
      if (!res?.canceled && res?.success) {
        setSuccessToast(`تم تصدير كافة الحسابات إلى ملف Excel بنجاح (${res.filePath || res.fileName})`);
        setTimeout(() => setSuccessToast(''), 5000);
      } else if (res?.error) {
        alert(`فشل تصدير ملف Excel: ${res.error}`);
      }
    } catch (err) {
      alert(`فشل تصدير ملف Excel: ${err.message}`);
    } finally {
      setIsExportingAllExcel(false);
    }
  };

  // Export Partner Report to CSV
  const handleExportPartnerCSV = () => {
    const headers = [
      'اسم المادة',
      'الباركود',
      'رقم الفاتورة',
      'التاريخ',
      'نوع البيع (سيت/قطعة)',
      'الكمية المباعة',
      'سعر البيع للوحدة',
      'إجمالي المبيعات',
      'سعر الشراء للوحدة',
      'حصة الشريك للوحدة (د.ع)',
      'إجمالي المستحق للشريك (د.ع)',
      'التكلفة الكلية على المحل',
      'صافي ربح المحل'
    ];

    const rows = partnerSalesItems.map(item => [
      `"${item.itemName}"`,
      toEnglishDigits(item.barcode),
      toEnglishDigits(item.invoiceNumber),
      toEnglishDigits(item.invoiceDate),
      item.unitType === 'set' ? `سيت (${toEnglishDigits(item.itemsPerSet)} ق)` : 'قطعة',
      Number(item.quantity || 0),
      Math.round(Number(item.sellPrice || 0)),
      Math.round(Number(item.totalSales || 0)),
      Math.round(Number(item.buyPrice || 0)),
      Math.round(Number(item.partnerAmount || 0)),
      Math.round(Number(item.totalPartnerAmount || 0)),
      Math.round(Number(item.totalStoreCost || 0)),
      Math.round(Number(item.storeNetProfit || 0))
    ]);

    // Append Summary Row
    rows.push([]);
    rows.push([
      '"الإجمالي الكلي المستحق للشريك"',
      '',
      '',
      '',
      '',
      partnerSummary.totalQuantity,
      '',
      partnerSummary.totalSales,
      '',
      '',
      partnerSummary.totalPartnerDue,
      '',
      partnerSummary.totalStoreProfit
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `تقرير_أرباح_الشريك_${startDate || 'من_البداية'}_إلى_${endDate || 'اليوم'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Handle Confirmed Delete Invoice Action
  const handleConfirmDeleteInvoice = async () => {
    if (!deleteConfirmInvoice) return;
    const invNo = deleteConfirmInvoice.invoiceNumber;
    const invId = deleteConfirmInvoice.id;

    try {
      if (onDeleteInvoice) {
        await onDeleteInvoice(invId);
      }
      setDeleteConfirmInvoice(null);
      setSuccessToast(`تم حذف الفاتورة رقم #${invNo} وإعادة المواد للمخزون وتحديث الحسابات بنجاح`);
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      alert(`فشل حذف الفاتورة: ${err.message}`);
    }
  };

  // Handle Save Edited Invoice Action
  const handleSaveEditInvoice = async (payload) => {
    try {
      if (onEditInvoice) {
        await onEditInvoice(payload);
      } else {
        await executeEditInvoiceTransaction(payload);
      }
      setEditingInvoice(null);
      setSuccessToast(`تم حفظ تعديل الفاتورة بنجاح وتسوية المخزون والسجلات المالية`);
      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      console.error('Save Edited Invoice Failed:', err);
      alert(`فشل تعديل الفاتورة: ${err.message}`);
      throw err;
    }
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

      {/* Main Tab Switcher Bar */}
      <div className={`flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b pb-4 ${
        darkMode ? 'border-slate-800' : 'border-slate-200'
      }`}>
        <div>
          <h2 className="text-2xl font-black flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-amber-500" />
            <span>الأرباح والتقارير وتحليل المواد</span>
          </h2>
        </div>

        {/* Tab Buttons */}
        <div className={`flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl border ${
          darkMode ? 'bg-slate-800 border-slate-700/80' : 'bg-slate-200/70 border-slate-300'
        }`}>
          <button
            onClick={() => setActiveReportTab('general')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all ${
              activeReportTab === 'general'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>التقرير المالي العام والأرباح</span>
          </button>

          <button
            onClick={() => setActiveReportTab('products')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all ${
              activeReportTab === 'products'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <PackageSearch className="w-4 h-4" />
            <span>تحليل حركة وأرباح المواد</span>
          </button>

          <button
            onClick={() => setActiveReportTab('partner')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all ${
              activeReportTab === 'partner'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <HandCoins className="w-4 h-4" />
            <span>تقرير أرباح وحصص الشركاء</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: GENERAL FINANCIAL & INVOICES REPORT                                 */}
      {/* ========================================================================= */}
      {activeReportTab === 'general' && (
        <div className="space-y-6">
          {/* Top Date Range Picker & Filter Controls */}
          <div className={`p-5 rounded-3xl border space-y-4 ${
            darkMode ? 'bg-slate-900/90 border-slate-800 shadow-xl' : 'bg-white border-slate-200 shadow-sm'
          }`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Date Inputs Section (من تاريخ / إلى تاريخ / تطبيق) */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <span className={`font-extrabold text-sm ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>تحديد الفترة الزمنية:</span>
                </div>

                {/* From Date */}
                <div className="flex items-center gap-1.5">
                  <label className={`text-xs font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>من:</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setActivePeriodPreset('custom');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                </div>

                {/* To Date */}
                <div className="flex items-center gap-1.5">
                  <label className={`text-xs font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>إلى:</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setActivePeriodPreset('custom');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                </div>

                {/* Apply Filter Button */}
                <button
                  type="button"
                  onClick={() => {
                    setSuccessToast('تم تطبيق الفلتر الزمني وتحديث البيانات المالية بنجاح!');
                    setTimeout(() => setSuccessToast(''), 3000);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all active:scale-95"
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>تطبيق الفلتر</span>
                </button>

                {/* Print Comprehensive Report Button */}
                <button
                  type="button"
                  onClick={() => setIsPrintComprehensiveModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md shadow-blue-600/20 transition-all active:scale-95"
                  title="طباعة وتصدير التقرير الشامل للفترة المحددة"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة التقرير الشامل</span>
                </button>

                {/* Export Full Accounts to Excel Button */}
                <button
                  type="button"
                  onClick={handleExportAllAccountsExcel}
                  disabled={isExportingAllExcel}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-black text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all active:scale-95"
                  title="تصدير كافة حسابات النظام (المبيعات، المخزون، المصاريف والديون) إلى Excel"
                >
                  {isExportingAllExcel ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  )}
                  <span>تصدير كافة الحسابات إلى Excel</span>
                </button>
              </div>

              {/* Quick Presets Buttons */}
              <div className={`flex flex-wrap items-center gap-1.5 p-1 rounded-2xl border ${
                darkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-100 border-slate-300'
              }`}>
                <button
                  type="button"
                  onClick={handleSelectToday}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    activePeriodPreset === 'today'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                  }`}
                  title="عرض تقرير مبيعات وأرباح اليوم فقط"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>⚡ تقرير اليوم</span>
                </button>

                <button
                  type="button"
                  onClick={handleSelectWeek}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activePeriodPreset === 'week'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  هذا الأسبوع
                </button>

                <button
                  type="button"
                  onClick={handleSelectMonth}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activePeriodPreset === 'month'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  هذا الشهر
                </button>

                <button
                  type="button"
                  onClick={handleSelectYear}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activePeriodPreset === 'year'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  هذه السنة
                </button>

                <button
                  type="button"
                  onClick={handleSelectAll}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activePeriodPreset === 'all'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  كافة الفترات
                </button>
              </div>
            </div>

            {/* Active Date Range Status Banner */}
            <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t text-xs font-bold ${
              darkMode ? 'border-slate-800/60 text-slate-400' : 'border-slate-200 text-slate-600'
            }`}>
              <div className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>النطاق الزمني المحدد:</span>
                <span className="font-mono text-amber-400 font-extrabold">
                  {startDate || 'البداية'} ⬅️ {endDate || 'اليوم'}
                </span>
              </div>

              <div className="flex items-center gap-4 text-[11px] font-mono">
                <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>📄 الفواتير: <strong className="text-amber-400 font-extrabold">({filteredInvoices.length})</strong></span>
                <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>📦 مجموع الفواتير مع التوصيل: <strong className="text-emerald-400 font-extrabold">{formatMoney(grandTotalInvoices)}</strong></span>
                <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>💸 المصاريف: <strong className="text-rose-400 font-extrabold">({filteredExpenses.length})</strong></span>
                <span className={darkMode ? 'text-slate-300' : 'text-slate-700'}>🚚 التوصيل: <strong className="text-cyan-400 font-extrabold">({deliveryInvoicesCount})</strong></span>
              </div>
            </div>
          </div>

          {/* P&L Financial Cards Summary (6-Card Responsive Grid) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
            {/* 1. Pure Material Sales (إجمالي المبيعات الصافي) */}
            <div className={`p-4 rounded-3xl border transition-all hover:scale-[1.01] ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            }`}>
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[11px] font-bold">إجمالي المبيعات (صافي المواد)</span>
                <div className="p-1.5 rounded-xl bg-amber-500/10 text-amber-500">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-lg lg:text-xl font-black mt-2.5 font-mono text-amber-400">{formatMoney(totalPureSales)}</h3>
              <p className="text-[10px] text-slate-400 mt-1.5 font-semibold flex items-center justify-between">
                <span>مبيعات المواد فقط</span>
                <span className={`font-mono font-bold ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>({filteredInvoices.length} فاتورة)</span>
              </p>
            </div>

            {/* 2. Total Material Purchase Cost (COGS) */}
            <div className={`p-4 rounded-3xl border transition-all hover:scale-[1.01] ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            }`}>
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-[11px] font-bold">تكلفة الشراء (COGS)</span>
                <div className="p-1.5 rounded-xl bg-blue-500/10 text-blue-400">
                  <PackageCheck className="w-4 h-4" />
                </div>
              </div>
              <h3 className={`text-lg lg:text-xl font-black mt-2.5 font-mono ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{formatMoney(totalPurchaseCost)}</h3>
              <p className="text-[10px] text-slate-400 mt-1.5 font-semibold">
                شراء المواد المباعة فقط
              </p>
            </div>

            {/* 3. Total Delivery Fees (أجور التوصيل المستقلة) */}
            <div className={`p-4 rounded-3xl border transition-all hover:scale-[1.01] ${
              darkMode 
                ? 'bg-slate-900/90 border-cyan-500/30' 
                : 'bg-cyan-50/40 border-cyan-200 shadow-sm'
            }`}>
              <div className="flex items-center justify-between text-cyan-400">
                <span className="text-[11px] font-bold">إجمالي أجور التوصيل</span>
                <div className="p-1.5 rounded-xl bg-cyan-500/10 text-cyan-400">
                  <Truck className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-lg lg:text-xl font-black mt-2.5 font-mono text-cyan-400">{formatMoney(totalDeliveryFees)}</h3>
              <p className="text-[10px] text-slate-400 mt-1.5 font-semibold flex items-center justify-between">
                <span>مستقلة بالكامل</span>
                <span className="font-mono font-bold text-cyan-400">({deliveryInvoicesCount} توصيل)</span>
              </p>
            </div>

            {/* 4. Total Operating Expenses (المصاريف والنفقات) */}
            <div className={`p-4 rounded-3xl border transition-all hover:scale-[1.01] ${
              darkMode 
                ? 'bg-slate-900/90 border-rose-500/30' 
                : 'bg-rose-50/40 border-rose-200 shadow-sm'
            }`}>
              <div className="flex items-center justify-between text-rose-400">
                <span className="text-[11px] font-bold">المصاريف والنفقات</span>
                <div className="p-1.5 rounded-xl bg-rose-500/10 text-rose-400">
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-lg lg:text-xl font-black mt-2.5 font-mono text-rose-400">{formatMoney(totalOperatingExpenses)}</h3>
              <p className="text-[10px] text-slate-400 mt-1.5 font-semibold flex items-center justify-between">
                <span>مصاريف المحل</span>
                <span className="font-mono font-bold text-rose-400">({filteredExpenses.length})</span>
              </p>
            </div>

            {/* 5. Total Partner Dues (مستحقات الشركاء) */}
            <div className={`p-4 rounded-3xl border transition-all hover:scale-[1.01] ${
              darkMode 
                ? 'bg-slate-900/90 border-purple-500/30' 
                : 'bg-purple-50/40 border-purple-200 shadow-sm'
            }`}>
              <div className="flex items-center justify-between text-purple-400">
                <span className="text-[11px] font-bold">مستحقات الشركاء</span>
                <div className="p-1.5 rounded-xl bg-purple-500/10 text-purple-400">
                  <HandCoins className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-lg lg:text-xl font-black mt-2.5 font-mono text-purple-400">{formatMoney(totalPartnerDues)}</h3>
              <p className="text-[10px] text-slate-400 mt-1.5 font-semibold flex items-center justify-between">
                <span>أرباح الشركاء</span>
                <button
                  type="button"
                  onClick={() => setActiveReportTab('partner')}
                  className="text-purple-400 hover:underline font-bold text-[10px]"
                >
                  التفاصيل ⬅️
                </button>
              </p>
            </div>

            {/* 6. Actual Net Profit (صافي الربح الفعلي = المبيعات الصافية - (التكلفة + المصاريف + حصة الشركاء)) */}
            <div className={`p-4 rounded-3xl border transition-all hover:scale-[1.01] ${
              darkMode 
                ? 'bg-gradient-to-br from-emerald-500/10 via-slate-900 to-slate-900 border-emerald-500/30' 
                : 'bg-gradient-to-br from-emerald-50 to-white border-emerald-300 shadow-sm'
            }`}>
              <div className="flex items-center justify-between text-emerald-400">
                <span className="text-[11px] font-bold">صافي الربح الفعلي</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-black">
                  {netActualProfit >= 0 ? `+${profitMarginPct}%` : `${profitMarginPct}%`}
                </span>
              </div>
              <h3 className={`text-lg lg:text-xl font-black mt-2.5 font-mono ${netActualProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {formatMoney(netActualProfit)}
              </h3>
              <p className={`text-[10px] mt-1.5 font-bold truncate ${darkMode ? 'text-emerald-500/80' : 'text-emerald-700'}`}>
                المبيعات - (التكلفة + المصاريف + الشركاء)
              </p>
            </div>
          </div>

          {/* Financial Bar Chart */}
          <div className={`p-6 rounded-3xl border ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <h3 className={`font-extrabold text-base mb-4 ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>مخطط الأرباح والمبيعات والمصاريف حسب الأشهر</h3>
            <div className="h-64 w-full dir-ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData.length > 0 ? chartData : [{ name: 'الفترة', sales: totalPureSales, expenses: totalOperatingExpenses, delivery: totalDeliveryFees, profit: netActualProfit }]}>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#334155" : "#e2e8f0"} opacity={0.5} />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `${v / 1000}k`} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: darkMode ? '#0f172a' : '#ffffff', 
                      borderColor: darkMode ? '#334155' : '#cbd5e1',
                      borderRadius: '16px',
                      fontFamily: 'Cairo'
                    }}
                    formatter={(v) => formatMoney(v)}
                  />
                  <Bar dataKey="sales" name="مبيعات المواد (صافي)" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="المصاريف والنفقات" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="delivery" name="أجور التوصيل" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="profit" name="الأرباح الصافية" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Invoices History Table with Search Engine and Delete Feature */}
          <div className={`p-6 rounded-3xl border ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            {/* Table Header & Interactive Search Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-black text-base flex items-center gap-2 ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                    <span>سجل الفواتير والمبيعات</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                      invoiceSearchTerm
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        : darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {invoiceSearchTerm ? `${displayedInvoices.length} من ${filteredInvoices.length}` : `${filteredInvoices.length} فاتورة`}
                    </span>
                  </h3>
                  <p className={`text-[11px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {invoiceSearchTerm 
                      ? `نتائج البحث المطابقة لكلمة "${invoiceSearchTerm}"`
                      : 'استعراض فواتير البيع المحفوظة مع إمكانية البحث والطباعة وإعادة البضاعة للمخزون'}
                  </p>
                </div>
              </div>

              {/* Instant Live Search Engine Input */}
              <div className="flex items-center gap-2 w-full md:w-auto">
                <div className="relative flex-1 md:w-80">
                  <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={invoiceSearchTerm}
                    onChange={(e) => setInvoiceSearchTerm(e.target.value)}
                    placeholder="ابحث برقم الفاتورة، العميل، التاريخ، المادة أو الباركود..."
                    className={`w-full pr-10 pl-9 py-2 rounded-2xl text-xs font-bold border outline-none transition-all ${
                      darkMode 
                        ? 'bg-slate-800/90 border-slate-700 text-white placeholder:text-slate-500 focus:border-amber-500' 
                        : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
                    }`}
                  />
                  {invoiceSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setInvoiceSearchTerm('')}
                      className="absolute left-3 top-2.5 p-0.5 rounded-full text-slate-400 hover:text-rose-400 hover:bg-slate-700/50 transition-colors"
                      title="مسح البحث وعرض كافة الفواتير"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {invoiceSearchTerm && (
                  <span className="text-xs font-mono font-bold text-amber-400 whitespace-nowrap hidden sm:inline">
                    ({displayedInvoices.length} مطابقة)
                  </span>
                )}
              </div>
            </div>

            <div className="table-responsive-container overflow-x-auto w-full">
              <table className="w-full text-right text-xs min-w-[1000px] 2xl:min-w-full">
                <thead>
                  <tr className={`border-b font-extrabold ${
                    darkMode ? 'border-slate-800 bg-slate-950/40 text-slate-400' : 'border-slate-200 bg-slate-100 text-slate-700'
                  }`}>
                    <th className="py-3 px-4">رقم الفاتورة</th>
                    <th className="py-3 px-4">التاريخ</th>
                    <th className="py-3 px-4">العميل</th>
                    <th className="py-3 px-4">طريقة الدفع</th>
                    <th className="py-3 px-4">مبيعات المواد (صافي)</th>
                    <th className="py-3 px-4">أجور التوصيل</th>
                    <th className="py-3 px-4">المجموع الكلي للفاتورة</th>
                    <th className="py-3 px-4">صافي ربح الفاتورة</th>
                    <th className="py-3 px-4 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-semibold ${darkMode ? 'divide-slate-800/40' : 'divide-slate-200'}`}>
                  {displayedInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center">
                        <div className="flex flex-col items-center justify-center space-y-2">
                          <Receipt className="w-10 h-10 text-slate-500 mb-1" />
                          <p className={`font-black text-sm ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                            {invoiceSearchTerm 
                              ? `لا توجد فواتير مطابقة لبحثك عن "${invoiceSearchTerm}"`
                              : 'لا توجد فواتير مسجلة ضمن النطاق الزمني المحدد.'}
                          </p>
                          {invoiceSearchTerm && (
                            <button
                              type="button"
                              onClick={() => setInvoiceSearchTerm('')}
                              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-md transition-all mt-1"
                            >
                              إلغاء تصفية البحث وعرض كل الفواتير
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    displayedInvoices.map(inv => {
                      const finalAmt = inv.finalAmount !== undefined ? inv.finalAmount : (inv.totalAmount || 0);
                      const delivery = Number(inv.deliveryFee !== undefined ? inv.deliveryFee : (inv.DeliveryFee || 0)) || 0;
                      const pureSales = Math.max(0, finalAmt - delivery);
                      const profitAmt = inv.totalProfit !== undefined ? inv.totalProfit : (inv.netProfit || 0);
                      const invDate = inv.invoiceDate || inv.date;

                      return (
                        <tr key={inv.id} className="hover:bg-amber-500/5 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-amber-400">
                            <div className="flex items-center gap-1.5">
                              <span>{inv.invoiceNumber}</span>
                              {inv.is_edited && (
                                <span className="px-1.5 py-0.5 rounded-md bg-blue-500/20 text-blue-400 text-[10px] font-sans font-bold" title={`تم التعديل: ${inv.editedAt || ''}`}>
                                  مُعدلة
                                </span>
                              )}
                            </div>
                          </td>
                          <td className={`py-3 px-4 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>{invDate}</td>
                          <td className="py-3 px-4">
                            <div className={`font-bold ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{inv.customerName || 'زبون نقدي'}</div>
                          </td>
                          <td className={`py-3 px-4 font-bold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{inv.paymentType === 'debt' ? 'آجل (دين)' : 'نقدي'}</td>
                          <td className="py-3 px-4 font-mono font-bold text-amber-400">{formatMoney(pureSales)}</td>
                          <td className="py-3 px-4 font-mono font-bold text-cyan-400">
                            {delivery > 0 ? formatMoney(delivery) : <span className="text-slate-400">-</span>}
                          </td>
                          <td className={`py-3 px-4 font-mono font-bold ${darkMode ? 'text-slate-200' : 'text-slate-900'}`}>{formatMoney(finalAmt)}</td>
                          <td className="py-3 px-4 font-mono font-bold text-emerald-400">{formatMoney(profitAmt)}</td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => onOpenPrintModal(inv)}
                                className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors"
                                title="معاينة الفاتورة والطباعة"
                              >
                                <Printer className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => setEditingInvoice(inv)}
                                className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                                title="تعديل الفاتورة والمواد وتسوية المخزون"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => setDeleteConfirmInvoice(inv)}
                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-colors"
                                title="حذف الفاتورة وإعادة البضاعة للمخزون"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PRODUCT PERFORMANCE & PROFIT ANALYTICS (تحليل حركة وأرباح المواد)   */}
      {/* ========================================================================= */}
      {activeReportTab === 'products' && (
        <ProductAnalyticsTab
          products={allProducts}
          filteredInvoices={filteredInvoices}
          invoiceItemsMap={invoiceItemsMap}
          startDate={startDate}
          endDate={endDate}
          activePeriodPreset={activePeriodPreset}
          onChangeStartDate={(val) => {
            setStartDate(val);
            setActivePeriodPreset('custom');
          }}
          onChangeEndDate={(val) => {
            setEndDate(val);
            setActivePeriodPreset('custom');
          }}
          onSelectToday={handleSelectToday}
          onSelectWeek={handleSelectWeek}
          onSelectMonth={handleSelectMonth}
          onSelectYear={handleSelectYear}
          onSelectAll={handleSelectAll}
          onNotify={(msg) => {
            setSuccessToast(msg);
            setTimeout(() => setSuccessToast(''), 5000);
          }}
          darkMode={darkMode}
        />
      )}

      {/* ========================================================================= */}
      {/* TAB 3: PARTNER PROFITS & SHARES REPORT (تقرير أرباح وحصص الشركاء)         */}
      {/* ========================================================================= */}
      {activeReportTab === 'partner' && (
        <div className="space-y-6">
          {/* Date Range Picker & Filter Controls Bar */}
          <div className={`p-5 rounded-3xl border space-y-4 ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Date Range Inputs */}
              <div className="flex flex-wrap items-center gap-3">
                <div className={`flex items-center gap-2 text-xs font-extrabold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                  <Calendar className="w-4 h-4 text-amber-500" />
                  <span>تحديد الفترة الزمنية:</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>من:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setActivePeriodPreset('custom');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>إلى:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setActivePeriodPreset('custom');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                </div>

                {/* Quick Date Range Buttons */}
                <div className={`flex items-center gap-1 p-1 rounded-xl border ${
                  darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-100 border-slate-300'
                }`}>
                  <button
                    type="button"
                    onClick={handleSelectToday}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      activePeriodPreset === 'today' ? 'bg-amber-500 text-slate-950 font-black' : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    اليوم
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectWeek}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      activePeriodPreset === 'week' ? 'bg-amber-500 text-slate-950 font-black' : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    الأسبوع
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectMonth}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      activePeriodPreset === 'month' ? 'bg-amber-500 text-slate-950 font-black' : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    الشهر
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectYear}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      activePeriodPreset === 'year' ? 'bg-amber-500 text-slate-950 font-black' : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    السنة
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      activePeriodPreset === 'all' ? 'bg-amber-500 text-slate-950 font-black' : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    الكل
                  </button>
                </div>
              </div>

              {/* Actions: Search & Export & Print */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute right-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={partnerSearchTerm}
                    onChange={(e) => setPartnerSearchTerm(e.target.value)}
                    placeholder="ابحث باسم المادة أو الباركود..."
                    className={`pr-9 pl-3 py-2 rounded-xl text-xs font-semibold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <button
                  onClick={handleExportPartnerCSV}
                  disabled={partnerSalesItems.length === 0}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                    partnerSalesItems.length === 0
                      ? 'opacity-40 cursor-not-allowed border-slate-700 text-slate-500'
                      : darkMode
                      ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200'
                      : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                  }`}
                  title="تصدير كشف حساب الشريك كملف CSV"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>تصدير CSV</span>
                </button>

                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-md shadow-amber-500/20"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة الكشف</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4 Summary Cards (Card 1: Total Partner Dues, Card 2: Total Sales, Card 3: Store Net Profit, Card 4: Quantity) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: TOTAL PARTNER DUE AMOUNT (المبلغ الإجمالي المستحق للشريك) */}
            <div className={`p-5 rounded-3xl border shadow-lg ${
              darkMode 
                ? 'border-amber-500/40 bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-900' 
                : 'border-amber-300 bg-gradient-to-br from-amber-50 to-amber-100/50 text-slate-900'
            }`}>
              <div className="flex items-center justify-between text-amber-400">
                <span className={`text-xs font-black ${darkMode ? 'text-amber-400' : 'text-amber-700'}`}>إجمالي المبلغ المستحق للشريك</span>
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                  <HandCoins className="w-5 h-5" />
                </div>
              </div>
              <h3 className={`text-2xl font-black mt-3 font-mono ${darkMode ? 'text-amber-300' : 'text-amber-600'}`}>
                {formatMoney(partnerSummary.totalPartnerDue)}
              </h3>
              <p className={`text-[11px] mt-1 font-bold ${darkMode ? 'text-amber-400/80' : 'text-amber-700'}`}>
                مجموع حصص الشريك المكتسبة خلال الفترة المحددة
              </p>
            </div>

            {/* Card 2: TOTAL SALES FOR PARTNER PRODUCTS (إجمالي المبيعات للمواد المشتركة) */}
            <div className={`p-5 rounded-3xl border ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold">إجمالي مبيعات مواد الشريك</span>
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-2xl font-black mt-3 font-mono text-blue-400">
                {formatMoney(partnerSummary.totalSales)}
              </h3>
              <p className="text-[11px] text-slate-400 mt-1 font-semibold">
                إجمالي الإيرادات المتحققة من مبيعات الشريك
              </p>
            </div>

            {/* Card 3: STORE NET PROFIT FROM PARTNER ITEMS (صافي ربح المحل) */}
            <div className={`p-5 rounded-3xl border ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold">صافي ربح المحل من المواد</span>
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-2xl font-black mt-3 font-mono text-emerald-400">
                {formatMoney(partnerSummary.totalStoreProfit)}
              </h3>
              <p className={`text-[11px] mt-1 font-bold ${darkMode ? 'text-emerald-500/80' : 'text-emerald-700'}`}>
                بعد خصم سعر الشراء وحصة الشريك
              </p>
            </div>

            {/* Card 4: TOTAL UNITS SOLD (عدد القطع المباعة) */}
            <div className={`p-5 rounded-3xl border ${
              darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold">القطع المباعة للشريك</span>
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
                  <PackageCheck className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-2xl font-black mt-3 font-mono text-purple-400">
                {partnerSummary.totalQuantity} قطعة
              </h3>
              <p className="text-[11px] text-slate-400 mt-1 font-semibold">
                من {partnerSalesItems.length} حركة بيع مسجلة
              </p>
            </div>
          </div>

          {/* Detailed Table of Partner Items Sales (جدول تفصيلي بمبيعات مواد الشريك) */}
          <div className={`p-6 rounded-3xl border ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className={`font-black text-base flex items-center gap-2 ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                  <HandCoins className="w-5 h-5 text-amber-500" />
                  <span>الجدول التفصيلي لمبيعات مواد الشريك ({partnerSalesItems.length} بند)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  كافة المعاملات المجمدة بتاريخ البيع بما في ذلك نسبة الشريك وحصته المستحقة وصافي ربح المحل
                </p>
              </div>

              {startDate && endDate && (
                <div className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border ${
                  darkMode ? 'bg-slate-800 text-amber-400 border-slate-700' : 'bg-slate-100 text-amber-600 border-slate-300'
                }`}>
                  الفترة: {startDate} ➔ {endDate}
                </div>
              )}
            </div>

            <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-right text-xs min-w-[1250px]">
                <thead>
                  <tr className={`border-b font-black ${
                    darkMode ? 'border-slate-800 bg-slate-950/60 text-slate-300' : 'border-slate-200 bg-slate-100 text-slate-700'
                  }`}>
                    <th className="py-3.5 px-3 whitespace-nowrap">اسم المادة</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">رقم الفاتورة والتاريخ</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">نوع البيع</th>
                    <th className="py-3.5 px-3 text-center whitespace-nowrap">الكمية</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">سعر البيع</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">إجمالي المبيعات</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">سعر الشراء</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">حصة الشريك للوحدة</th>
                    <th className="py-3.5 px-3 whitespace-nowrap bg-amber-500/10 text-amber-300">إجمالي حصة الشريك المستحقة</th>
                    <th className="py-3.5 px-3 whitespace-nowrap text-emerald-400">صافي ربح المحل</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-semibold ${darkMode ? 'divide-slate-800/40' : 'divide-slate-200'}`}>
                  {partnerSalesItems.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400 font-bold">
                        لا توجد مبيعات لمواد الشريك ضمن الفترة المحددة ({startDate || 'البداية'} إلى {endDate || 'اليوم'}).
                      </td>
                    </tr>
                  ) : (
                    partnerSalesItems.map((item, idx) => (
                      <tr key={idx} className="hover:bg-amber-500/5 transition-colors">
                        <td className="py-3 px-3">
                          <div className={`font-extrabold text-sm ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>{item.itemName}</div>
                          <div className="text-[10px] font-mono text-slate-400">{item.barcode}</div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-amber-400">{item.invoiceNumber}</div>
                          <div className="text-[10px] text-slate-400">{item.invoiceDate}</div>
                        </td>

                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-xl text-[10px] font-bold ${
                            item.unitType === 'set' ? 'bg-purple-500/20 text-purple-300' : darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {item.unitType === 'set' ? `سيت (${item.itemsPerSet} ق)` : 'قطعة'}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-xl font-black text-xs ${
                            darkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'
                          }`}>
                            {item.quantity}
                          </span>
                        </td>

                        <td className={`py-3 px-3 font-mono font-bold whitespace-nowrap ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                          {formatMoney(item.sellPrice)}
                        </td>

                        <td className="py-3 px-3 font-mono font-black text-blue-400 whitespace-nowrap">
                          {formatMoney(item.totalSales)}
                        </td>

                        <td className={`py-3 px-3 font-mono whitespace-nowrap ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                          {formatMoney(item.buyPrice)}
                        </td>

                        <td className="py-3 px-3 font-mono text-indigo-300 whitespace-nowrap font-bold">
                          {formatMoney(item.partnerAmount)}
                        </td>

                        <td className="py-3 px-3 font-mono font-black text-amber-400 whitespace-nowrap bg-amber-500/5">
                          <span className="px-2 py-1 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            {formatMoney(item.totalPartnerAmount)}
                          </span>
                        </td>

                        <td className="py-3 px-3 font-mono font-black text-emerald-400 whitespace-nowrap">
                          {formatMoney(item.storeNetProfit)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {partnerSalesItems.length > 0 && (
                  <tfoot>
                    <tr className={`border-t-2 font-black text-xs ${darkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-slate-100'}`}>
                      <td colSpan={3} className="py-4 px-3 text-amber-400 text-sm">
                        المجموع الإجمالي لكشف حساب الشريك
                      </td>
                      <td className={`py-4 px-3 text-center font-mono ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                        {partnerSummary.totalQuantity} وحدة
                      </td>
                      <td className="py-4 px-3"></td>
                      <td className="py-4 px-3 font-mono text-blue-400">
                        {formatMoney(partnerSummary.totalSales)}
                      </td>
                      <td colSpan={2} className="py-4 px-3"></td>
                      <td className="py-4 px-3 font-mono text-amber-300 text-sm bg-amber-500/10">
                        {formatMoney(partnerSummary.totalPartnerDue)}
                      </td>
                      <td className="py-4 px-3 font-mono text-emerald-400 text-sm">
                        {formatMoney(partnerSummary.totalStoreProfit)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DELETE INVOICE DIALOG MODAL (FEATURE REQ 1 & 2) */}
      {deleteConfirmInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`flex items-center gap-3 text-rose-500 border-b pb-3 ${
              darkMode ? 'border-slate-800' : 'border-slate-200'
            }`}>
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-extrabold text-base">تأكيد حذف الفاتورة رقم #{deleteConfirmInvoice.invoiceNumber}</h3>
            </div>

            <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              تنبيه: هل أنت متأكد من حذف الفاتورة رقم <span className="font-bold text-amber-400">#{deleteConfirmInvoice.invoiceNumber}</span>؟ 
              سيتم إعادة المواد المباعة فيها تلقائياً إلى جدول المخزون وتحديث صافي الأرباح والمبيعات آلياً.
            </p>

            <div className={`flex items-center justify-end gap-3 pt-3 border-t ${
              darkMode ? 'border-slate-800' : 'border-slate-200'
            }`}>
              <button
                onClick={() => setDeleteConfirmInvoice(null)}
                className={`px-4 py-2 rounded-xl border text-xs font-bold ${
                  darkMode ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                }`}
              >
                إلغاء
              </button>
              <button
                onClick={handleConfirmDeleteInvoice}
                className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs transition-all shadow-lg shadow-rose-500/20"
              >
                تأكيد حذف الفاتورة وإعادة البضاعة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT INVOICE MODAL */}
      {editingInvoice && (
        <EditInvoiceModal
          invoice={editingInvoice}
          products={allProducts}
          customers={allCustomers}
          onClose={() => setEditingInvoice(null)}
          onSave={handleSaveEditInvoice}
          darkMode={darkMode}
        />
      )}

      {/* COMPREHENSIVE REPORT PRINT MODAL */}
      <PrintReportModal
        isOpen={isPrintComprehensiveModalOpen}
        onClose={() => setIsPrintComprehensiveModalOpen(false)}
        startDate={startDate}
        endDate={endDate}
        activePeriodPreset={activePeriodPreset}
        invoices={filteredInvoices}
        expenses={filteredExpenses}
        settings={allSettings}
        totalPureSales={totalPureSales}
        totalDeliveryFees={totalDeliveryFees}
        grandTotalInvoices={grandTotalInvoices}
        totalPurchaseCost={totalPurchaseCost}
        totalOperatingExpenses={totalOperatingExpenses}
        netActualProfit={netActualProfit}
        darkMode={darkMode}
      />
    </div>
  );
}
