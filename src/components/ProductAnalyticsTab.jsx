import React, { useState, useMemo } from 'react';
import {
  Calendar,
  TrendingUp,
  Flame,
  PackageX,
  Search,
  FileSpreadsheet,
  Award,
  Package,
  AlertCircle,
  Loader2,
  X,
  Tag,
} from 'lucide-react';
import { formatIQD, formatNumber, toEnglishDigits } from '../utils/numberUtils';
import { exportProductAnalyticsToExcel } from '../utils/excelUtils';

function cleanItemName(rawName = '') {
  return String(rawName)
    .replace(/\s*\(سيت.*?\)/g, '')
    .replace(/\s*\(قطعة مفردة\)/g, '')
    .trim();
}

export default function ProductAnalyticsTab({
  products = [],
  filteredInvoices = [],
  invoiceItemsMap = {},
  startDate = '',
  endDate = '',
  activePeriodPreset = 'month',
  onChangeStartDate,
  onChangeEndDate,
  onSelectToday,
  onSelectWeek,
  onSelectMonth,
  onSelectYear,
  onSelectAll,
  onNotify,
  darkMode,
}) {
  const [sortMode, setSortMode] = useState('highest_profit'); // 'highest_profit' | 'best_selling' | 'slow_moving'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [slowMovingMaxQty, setSlowMovingMaxQty] = useState(2);
  const [isExporting, setIsExporting] = useState(false);

  // Build unique category options from inventory
  const categories = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  // Core Product Movement & Profit Aggregation for the Selected Date Range
  const productAnalytics = useMemo(() => {
    const mapByKey = new Map();
    const idToKey = new Map();
    const barcodeToKey = new Map();
    const nameToKey = new Map();

    // 1. Seed map with ALL current inventory products (so unsold / slow-moving products appear with 0 sales)
    products.forEach((prod) => {
      const key = `prod_${prod.id}`;
      const cleanName = cleanItemName(prod.name || 'مادة');
      const barcodeStr = toEnglishDigits(String(prod.barcode || '').trim());

      const entry = {
        key,
        productId: prod.id,
        name: cleanName,
        category: prod.category || 'عام',
        barcode: barcodeStr,
        remainingStock: Number(prod.quantity || 0),
        minStock: Number(prod.minStock || 5),
        itemsPerSet: Math.max(1, Number(prod.itemsPerSet || 1)),
        purchasePrice: Number(prod.purchasePrice || 0),
        sellingPrice: Number(prod.sellingPrice || 0),
        soldPieces: 0,
        soldSets: 0,
        soldSinglePieces: 0,
        invoiceCount: 0,
        totalSales: 0,
        totalCost: 0,
        totalPartnerDues: 0,
        netProfit: 0,
        profitMargin: 0,
        isDeletedFromInventory: false,
        _invoiceIds: new Set(),
      };

      mapByKey.set(key, entry);
      idToKey.set(prod.id, key);
      if (barcodeStr) barcodeToKey.set(barcodeStr, key);
      if (cleanName) nameToKey.set(cleanName.toLowerCase(), key);
    });

    // 2. Aggregate sold items across all filteredInvoices within the selected date range
    filteredInvoices.forEach((inv) => {
      const linkedItems = invoiceItemsMap[inv.id];
      const items =
        Array.isArray(linkedItems) && linkedItems.length > 0
          ? linkedItems
          : Array.isArray(inv.items)
          ? inv.items
          : [];

      items.forEach((item) => {
        const barcodeStr = toEnglishDigits(String(item.barcode || '').trim());
        const rawName = item.itemName || item.name || 'مادة غير معروفة';
        const cleanName = cleanItemName(rawName);

        let key = null;
        if (item.productId && idToKey.has(Number(item.productId))) {
          key = idToKey.get(Number(item.productId));
        } else if (barcodeStr && barcodeToKey.has(barcodeStr)) {
          key = barcodeToKey.get(barcodeStr);
        } else if (cleanName && nameToKey.has(cleanName.toLowerCase())) {
          key = nameToKey.get(cleanName.toLowerCase());
        }

        // If sold product was later removed from inventory, still preserve historical performance
        if (!key) {
          key = barcodeStr ? `legacy_bc_${barcodeStr}` : `legacy_name_${cleanName.toLowerCase()}`;
          if (!mapByKey.has(key)) {
            mapByKey.set(key, {
              key,
              productId: item.productId || null,
              name: cleanName || 'مادة محذوفة',
              category: item.category || 'غير مصنف',
              barcode: barcodeStr,
              remainingStock: 0,
              minStock: 0,
              itemsPerSet: Math.max(1, Number(item.itemsPerSet || 1)),
              purchasePrice: 0,
              sellingPrice: 0,
              soldPieces: 0,
              soldSets: 0,
              soldSinglePieces: 0,
              invoiceCount: 0,
              totalSales: 0,
              totalCost: 0,
              totalPartnerDues: 0,
              netProfit: 0,
              profitMargin: 0,
              isDeletedFromInventory: true,
              _invoiceIds: new Set(),
            });
          }
        }

        const entry = mapByKey.get(key);
        const qty = Number(item.quantity || 0);
        const unitType = item.unitType === 'set' ? 'set' : 'piece';
        const itemsInSet = Math.max(1, Number(item.itemsPerSet || entry.itemsPerSet || 1));

        const piecesSold =
          item.actualPiecesDeducted !== undefined && item.actualPiecesDeducted !== null
            ? Number(item.actualPiecesDeducted)
            : unitType === 'set'
            ? qty * itemsInSet
            : qty;

        const sellPrice = Number(item.sellPrice ?? item.sellingPrice ?? item.price ?? 0);
        const lineRevenue =
          item.total !== undefined && item.total !== null
            ? Number(item.total)
            : sellPrice * qty;

        const buyPrice = Number(item.buyPrice ?? item.purchasePrice ?? 0);
        const partnerPerUnit = Number(item.partnerAmount || 0);
        const linePartner =
          item.totalPartnerAmount !== undefined && item.totalPartnerAmount !== null
            ? Number(item.totalPartnerAmount)
            : partnerPerUnit * qty;

        const unitCost =
          item.costPerUnit !== undefined && item.costPerUnit !== null
            ? Number(item.costPerUnit)
            : buyPrice + partnerPerUnit;

        const lineCost = unitCost * qty;
        const lineProfit =
          item.itemProfit !== undefined && item.itemProfit !== null
            ? Number(item.itemProfit)
            : item.profit !== undefined && item.profit !== null
            ? Number(item.profit)
            : lineRevenue - lineCost;

        entry.soldPieces += piecesSold;
        if (unitType === 'set') {
          entry.soldSets += qty;
        } else {
          entry.soldSinglePieces += qty;
        }
        entry.totalSales += lineRevenue;
        entry.totalCost += lineCost;
        entry.totalPartnerDues += linePartner;
        entry.netProfit += lineProfit;
        entry._invoiceIds.add(inv.id);
      });
    });

    // 3. Finalize computed fields
    return Array.from(mapByKey.values()).map((entry) => {
      const margin = entry.totalSales > 0 ? (entry.netProfit / entry.totalSales) * 100 : 0;
      const tiedUpCapital = entry.remainingStock * entry.purchasePrice;
      return {
        ...entry,
        invoiceCount: entry._invoiceIds.size,
        profitMargin: margin,
        tiedUpCapital,
      };
    });
  }, [products, filteredInvoices, invoiceItemsMap]);

  // Global KPI highlights across the selected period (before search/category filter)
  const kpiSummary = useMemo(() => {
    const soldItems = productAnalytics.filter((p) => p.soldPieces > 0);
    const highestProfitItem = [...soldItems].sort((a, b) => b.netProfit - a.netProfit)[0] || null;
    const bestSellingItem = [...soldItems].sort((a, b) => b.soldPieces - a.soldPieces)[0] || null;
    const slowMovingItems = productAnalytics.filter(
      (p) => !p.isDeletedFromInventory && p.soldPieces <= slowMovingMaxQty
    );
    const totalSlowMovingCapital = slowMovingItems.reduce((s, p) => s + p.tiedUpCapital, 0);

    const totalSales = productAnalytics.reduce((s, p) => s + p.totalSales, 0);
    const totalCost = productAnalytics.reduce((s, p) => s + p.totalCost, 0);
    const totalProfit = productAnalytics.reduce((s, p) => s + p.netProfit, 0);
    const overallMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;

    return {
      highestProfitItem,
      bestSellingItem,
      slowMovingCount: slowMovingItems.length,
      zeroSoldCount: slowMovingItems.filter((p) => p.soldPieces === 0).length,
      totalSlowMovingCapital,
      totalSales,
      totalCost,
      totalProfit,
      overallMargin,
    };
  }, [productAnalytics, slowMovingMaxQty]);

  // Filtered & Sorted list based on Quick Sort Button, Search, and Category
  const displayedProducts = useMemo(() => {
    const term = (searchTerm || '').trim().toLowerCase();

    let list = productAnalytics.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (term) {
        const matchName = item.name.toLowerCase().includes(term);
        const matchCat = (item.category || '').toLowerCase().includes(term);
        const matchBarcode = (item.barcode || '').toLowerCase().includes(term);
        if (!matchName && !matchCat && !matchBarcode) return false;
      }
      return true;
    });

    if (sortMode === 'slow_moving') {
      // Show products with 0 or very low sales during the selected period (exclude deleted items)
      list = list.filter((item) => !item.isDeletedFromInventory && item.soldPieces <= slowMovingMaxQty);
      list.sort((a, b) => {
        if (a.soldPieces !== b.soldPieces) return a.soldPieces - b.soldPieces;
        return b.tiedUpCapital - a.tiedUpCapital;
      });
    } else if (sortMode === 'best_selling') {
      list.sort((a, b) => {
        if (b.soldPieces !== a.soldPieces) return b.soldPieces - a.soldPieces;
        return b.netProfit - a.netProfit;
      });
    } else {
      // 'highest_profit'
      list.sort((a, b) => {
        if (b.netProfit !== a.netProfit) return b.netProfit - a.netProfit;
        return b.totalSales - a.totalSales;
      });
    }

    return list;
  }, [productAnalytics, searchTerm, selectedCategory, sortMode, slowMovingMaxQty]);

  // Table Footer Totals for currently displayed rows
  const tableTotals = useMemo(() => {
    const totals = displayedProducts.reduce(
      (acc, p) => {
        acc.soldPieces += p.soldPieces;
        acc.remainingStock += p.remainingStock;
        acc.totalSales += p.totalSales;
        acc.totalCost += p.totalCost;
        acc.netProfit += p.netProfit;
        return acc;
      },
      { soldPieces: 0, remainingStock: 0, totalSales: 0, totalCost: 0, netProfit: 0 }
    );
    totals.profitMargin = totals.totalSales > 0 ? (totals.netProfit / totals.totalSales) * 100 : 0;
    return totals;
  }, [displayedProducts]);

  const sortModeLabelMap = {
    highest_profit: 'الترتيب: الأكثر ربحاً',
    best_selling: 'الترتيب: الأكثر مبيعاً',
    slow_moving: `الفلتر: المواد الراكدة (مبيعات ≤ ${formatNumber(slowMovingMaxQty)} قطعة)`,
  };

  const handleExportAnalyticsExcel = async () => {
    if (displayedProducts.length === 0) return;
    setIsExporting(true);
    try {
      const res = await exportProductAnalyticsToExcel(displayedProducts, {
        startDate,
        endDate,
        sortModeLabel: sortModeLabelMap[sortMode],
      });
      if (!res?.canceled && res?.success && onNotify) {
        onNotify(`تم تصدير تقرير تحليل حركة وأرباح المواد إلى Excel بنجاح (${res.filePath || res.fileName}).`);
      }
    } catch (err) {
      alert(`فشل تصدير ملف Excel: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Filter & Date Range Controls Bar */}
      <div
        className={`p-5 rounded-3xl border space-y-4 ${
          darkMode ? 'bg-slate-900/90 border-slate-800 shadow-xl' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        {/* Row 1: Date Range Inputs + Quick Period Presets */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                <Calendar className="w-5 h-5" />
              </div>
              <span className={`font-extrabold text-sm ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                الفترة الزمنية للتحليل:
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <label className={`text-xs font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>من تاريخ:</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => onChangeStartDate(e.target.value)}
                dir="ltr"
                className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                }`}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <label className={`text-xs font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>إلى تاريخ:</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => onChangeEndDate(e.target.value)}
                dir="ltr"
                className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                }`}
              />
            </div>
          </div>

          {/* Quick Period Presets */}
          <div
            className={`flex flex-wrap items-center gap-1.5 p-1 rounded-2xl border ${
              darkMode ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-100 border-slate-300'
            }`}
          >
            {[
              { id: 'today', label: 'اليوم', handler: onSelectToday },
              { id: 'week', label: 'هذا الأسبوع', handler: onSelectWeek },
              { id: 'month', label: 'هذا الشهر', handler: onSelectMonth },
              { id: 'year', label: 'هذه السنة', handler: onSelectYear },
              { id: 'all', label: 'كافة الفترات', handler: onSelectAll },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={p.handler}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  activePeriodPreset === p.id
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                    : darkMode
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Quick Sort Buttons + Search + Category + Export */}
        <div
          className={`flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-4 border-t ${
            darkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          {/* 3 Quick Sort Mode Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSortMode('highest_profit')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all border ${
                sortMode === 'highest_profit'
                  ? 'bg-[#16a34a] text-white border-[#16a34a] shadow-lg shadow-emerald-600/25'
                  : darkMode
                  ? 'bg-slate-800/90 border-slate-700 text-slate-300 hover:border-emerald-500/50 hover:text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-500 hover:bg-emerald-50/50'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>الأكثر ربحاً</span>
            </button>

            <button
              type="button"
              onClick={() => setSortMode('best_selling')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all border ${
                sortMode === 'best_selling'
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-lg shadow-amber-500/25'
                  : darkMode
                  ? 'bg-slate-800/90 border-slate-700 text-slate-300 hover:border-amber-500/50 hover:text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-amber-500 hover:bg-amber-50/50'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>الأكثر مبيعاً</span>
            </button>

            <button
              type="button"
              onClick={() => setSortMode('slow_moving')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all border ${
                sortMode === 'slow_moving'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-lg shadow-rose-600/25'
                  : darkMode
                  ? 'bg-slate-800/90 border-slate-700 text-slate-300 hover:border-rose-500/50 hover:text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-rose-400 hover:bg-rose-50/50'
              }`}
            >
              <PackageX className="w-4 h-4" />
              <span>المواد الراكدة</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${
                  sortMode === 'slow_moving'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-500/15 text-rose-500'
                }`}
              >
                {formatNumber(kpiSummary.slowMovingCount)}
              </span>
            </button>

            {sortMode === 'slow_moving' && (
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                <span>حد الركود (≤):</span>
                <select
                  value={slowMovingMaxQty}
                  onChange={(e) => setSlowMovingMaxQty(Number(e.target.value))}
                  className={`bg-transparent font-mono font-black outline-none cursor-pointer ${
                    darkMode ? 'text-amber-400' : 'text-rose-700'
                  }`}
                >
                  <option value={0} className="text-slate-900">0 (لم تُبع نهائياً)</option>
                  <option value={2} className="text-slate-900">2 قطعة فأقل</option>
                  <option value={5} className="text-slate-900">5 قطع فأقل</option>
                  <option value={10} className="text-slate-900">10 قطع فأقل</option>
                </select>
              </div>
            )}
          </div>

          {/* Search, Category Filter & Excel Export */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 absolute right-3 top-3 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="بحث باسم المادة أو الباركود..."
                className={`w-full pr-9 pl-8 py-2 rounded-xl text-xs font-bold border outline-none ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-amber-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
                }`}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute left-2.5 top-2.5 text-slate-400 hover:text-rose-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500'
                  : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
              }`}
            >
              <option value="all">جميع الأقسام</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportAnalyticsExcel}
              disabled={displayedProducts.length === 0 || isExporting}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs transition-all shadow-md shadow-emerald-600/20 active:scale-95"
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              <span>تصدير Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Top Profitable Product */}
        <div
          className={`p-5 rounded-3xl border ${
            darkMode
              ? 'bg-gradient-to-br from-emerald-500/10 via-slate-900 to-slate-900 border-emerald-500/30'
              : 'bg-gradient-to-br from-emerald-50 to-white border-emerald-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold" style={{ color: '#16a34a' }}>
              المادة الأكثر ربحاً
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/15" style={{ color: '#16a34a' }}>
              <Award className="w-5 h-5" />
            </div>
          </div>
          {kpiSummary.highestProfitItem ? (
            <>
              <h3 className={`text-sm font-black mt-2.5 truncate ${darkMode ? 'text-white' : 'text-slate-900'}`} title={kpiSummary.highestProfitItem.name}>
                {kpiSummary.highestProfitItem.name}
              </h3>
              <div className="flex items-center justify-between mt-2">
                <span className="text-lg font-black font-mono" style={{ color: '#16a34a' }}>
                  {formatIQD(kpiSummary.highestProfitItem.netProfit)}
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono font-black bg-emerald-500/15"
                  style={{ color: '#16a34a' }}
                >
                  {toEnglishDigits(kpiSummary.highestProfitItem.profitMargin.toFixed(1))}%
                </span>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400 mt-3 font-bold">لا توجد مبيعات في هذه الفترة</p>
          )}
        </div>

        {/* Card 2: Best Selling Product */}
        <div
          className={`p-5 rounded-3xl border ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-amber-500">المادة الأكثر مبيعاً</span>
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Flame className="w-5 h-5" />
            </div>
          </div>
          {kpiSummary.bestSellingItem ? (
            <>
              <h3 className={`text-sm font-black mt-2.5 truncate ${darkMode ? 'text-white' : 'text-slate-900'}`} title={kpiSummary.bestSellingItem.name}>
                {kpiSummary.bestSellingItem.name}
              </h3>
              <div className="flex items-center justify-between mt-2">
                <span className="text-lg font-black font-mono text-amber-500">
                  {formatNumber(kpiSummary.bestSellingItem.soldPieces)} قطعة
                </span>
                <span className="text-[11px] font-mono font-bold text-slate-400">
                  {formatIQD(kpiSummary.bestSellingItem.totalSales)}
                </span>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400 mt-3 font-bold">لا توجد مبيعات في هذه الفترة</p>
          )}
        </div>

        {/* Card 3: Total Net Profit Across All Products */}
        <div
          className={`p-5 rounded-3xl border ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-extrabold ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              إجمالي صافي ربح المواد
            </span>
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-mono font-black bg-emerald-500/15"
              style={{ color: '#16a34a' }}
            >
              هامش {toEnglishDigits(kpiSummary.overallMargin.toFixed(1))}%
            </span>
          </div>
          <h3 className="text-xl font-black font-mono mt-2.5" style={{ color: kpiSummary.totalProfit >= 0 ? '#16a34a' : '#e11d48' }}>
            {formatIQD(kpiSummary.totalProfit)}
          </h3>
          <p className="text-[11px] text-slate-400 mt-1.5 font-mono font-semibold">
            من مبيعات بقيمة {formatIQD(kpiSummary.totalSales)}
          </p>
        </div>

        {/* Card 4: Slow Moving Items */}
        <div
          className={`p-5 rounded-3xl border ${
            darkMode ? 'bg-slate-900/90 border-rose-500/30' : 'bg-rose-50/40 border-rose-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-rose-500">المواد الراكدة (لم تُبع / ضعيفة)</span>
            <div className="p-2 rounded-xl bg-rose-500/15 text-rose-500">
              <PackageX className="w-5 h-5" />
            </div>
          </div>
          <h3 className="text-xl font-black font-mono mt-2.5 text-rose-500">
            {formatNumber(kpiSummary.slowMovingCount)} مادة
          </h3>
          <p className="text-[11px] text-slate-400 mt-1.5 font-semibold flex items-center justify-between">
            <span>لم تُبع نهائياً: <strong className="font-mono text-rose-400">{formatNumber(kpiSummary.zeroSoldCount)}</strong></span>
            <span className="font-mono text-[10px]">{formatIQD(kpiSummary.totalSlowMovingCapital)}</span>
          </p>
        </div>
      </div>

      {/* Detailed Product Movement & Profit Table */}
      <div
        className={`p-6 rounded-3xl border ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className={`font-black text-base flex items-center gap-2 ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
              <Package className="w-5 h-5 text-amber-500" />
              <span>جدول تفاصيل حركة وأرباح المواد</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                  darkMode ? 'bg-slate-800 text-amber-400' : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {formatNumber(displayedProducts.length)} مادة
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5 font-semibold">
              {sortModeLabelMap[sortMode]} — الفترة:{' '}
              <span className="font-mono text-amber-500">
                {toEnglishDigits(startDate || 'البداية')} ➔ {toEnglishDigits(endDate || 'اليوم')}
              </span>
            </p>
          </div>
        </div>

        <div
          className={`table-responsive-container overflow-x-auto rounded-2xl border ${
            darkMode ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <table className="w-full text-right text-xs min-w-[1050px]">
            <thead>
              <tr
                className={`border-b font-black ${
                  darkMode
                    ? 'border-slate-800 bg-slate-950/60 text-slate-300'
                    : 'border-slate-200 bg-slate-100 text-slate-700'
                }`}
              >
                <th className="py-3.5 px-3 text-center w-12">#</th>
                <th className="py-3.5 px-3">اسم المادة والقسم</th>
                <th className="py-3.5 px-3 text-center">الكمية المباعة خلال الفترة</th>
                <th className="py-3.5 px-3 text-center">الرصيد المتبقي بالمخزن</th>
                <th className="py-3.5 px-3">إجمالي مبلغ المبيعات</th>
                <th className="py-3.5 px-3">إجمالي رأس المال (الكلفة)</th>
                <th className="py-3.5 px-3" style={{ color: '#16a34a' }}>
                  إجمالي صافي الربح وهامش الربح
                </th>
              </tr>
            </thead>
            <tbody className={`divide-y font-semibold ${darkMode ? 'divide-slate-800/40' : 'divide-slate-200'}`}>
              {displayedProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2 text-slate-400">
                      <AlertCircle className="w-10 h-10 text-slate-500" />
                      <p className="font-bold text-sm">
                        {sortMode === 'slow_moving'
                          ? 'ممتاز! لا توجد مواد راكدة ضمن الحد المحدد لهذه الفترة.'
                          : 'لا توجد مواد مطابقة لمعايير البحث أو الفترة المحددة.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                displayedProducts.map((item, idx) => {
                  const isZeroSales = item.soldPieces === 0;
                  const isLowSales = item.soldPieces > 0 && item.soldPieces <= slowMovingMaxQty;
                  const isLowStock = !item.isDeletedFromInventory && item.remainingStock <= item.minStock;
                  const profitIsNegative = item.netProfit < 0;

                  return (
                    <tr
                      key={item.key}
                      className={`transition-colors ${
                        darkMode ? 'hover:bg-amber-500/5' : 'hover:bg-amber-50/50'
                      }`}
                    >
                      {/* Rank / Index */}
                      <td className="py-3 px-3 text-center font-mono font-black text-slate-400">
                        {formatNumber(idx + 1)}
                      </td>

                      {/* Product Name & Category */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span className={`font-extrabold text-sm ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                            {item.name}
                          </span>
                          {isZeroSales && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-500 border border-rose-500/25">
                              راكد (لم يُبع)
                            </span>
                          )}
                          {isLowSales && sortMode === 'slow_moving' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-500 border border-amber-500/25">
                              حركة ضعيفة
                            </span>
                          )}
                          {item.isDeletedFromInventory && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/20 text-slate-400">
                              محذوف من المخزن
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                              darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            <Tag className="w-2.5 h-2.5 text-amber-500" />
                            <span>{item.category}</span>
                          </span>
                          {item.barcode && (
                            <span className="text-[10px] font-mono text-slate-400" dir="ltr">
                              {toEnglishDigits(item.barcode)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Quantity Sold During Period */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-xl font-mono font-black text-xs ${
                            isZeroSales
                              ? 'bg-rose-500/10 text-rose-500'
                              : darkMode
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {formatNumber(item.soldPieces)} قطعة
                        </span>
                        {item.soldSets > 0 && (
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            ({formatNumber(item.soldSets)} سيت
                            {item.soldSinglePieces > 0 ? ` + ${formatNumber(item.soldSinglePieces)} مفرد` : ''})
                          </div>
                        )}
                      </td>

                      {/* Remaining Stock in Inventory */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-xl font-mono font-black text-xs ${
                            item.remainingStock === 0
                              ? 'bg-rose-500/15 text-rose-500'
                              : isLowStock
                              ? 'bg-amber-500/15 text-amber-500'
                              : darkMode
                              ? 'bg-slate-800 text-slate-200'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {formatNumber(item.remainingStock)} قطعة
                        </span>
                        {isLowStock && (
                          <div className="text-[10px] text-amber-500 font-bold mt-0.5">مخزون منخفض</div>
                        )}
                      </td>

                      {/* Total Sales Amount */}
                      <td className="py-3 px-3 font-mono font-black text-blue-500">
                        {formatIQD(item.totalSales)}
                      </td>

                      {/* Total Cost / Capital for Sold Quantities */}
                      <td className={`py-3 px-3 font-mono font-bold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                        <div>{formatIQD(item.totalCost)}</div>
                        {item.totalPartnerDues > 0 && (
                          <div className="text-[10px] text-purple-400 font-sans">
                            شامل حصة شريك: <span className="font-mono">{formatIQD(item.totalPartnerDues)}</span>
                          </div>
                        )}
                      </td>

                      {/* Total Net Profit (#16a34a) + Profit Margin % */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="font-mono font-black text-sm"
                            style={{ color: profitIsNegative ? '#e11d48' : '#16a34a' }}
                          >
                            {formatIQD(item.netProfit)}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-mono font-black border"
                            style={
                              profitIsNegative
                                ? {
                                    color: '#e11d48',
                                    backgroundColor: 'rgba(225, 29, 72, 0.12)',
                                    borderColor: 'rgba(225, 29, 72, 0.3)',
                                  }
                                : {
                                    color: '#16a34a',
                                    backgroundColor: 'rgba(22, 163, 74, 0.12)',
                                    borderColor: 'rgba(22, 163, 74, 0.3)',
                                  }
                            }
                          >
                            {toEnglishDigits(item.profitMargin.toFixed(1))}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Totals Footer */}
            {displayedProducts.length > 0 && (
              <tfoot>
                <tr
                  className={`border-t-2 font-black text-xs ${
                    darkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-slate-100'
                  }`}
                >
                  <td colSpan={2} className="py-4 px-3 text-amber-500 text-sm">
                    الإجمالي الكلي ({formatNumber(displayedProducts.length)} مادة)
                  </td>
                  <td className={`py-4 px-3 text-center font-mono ${darkMode ? 'text-amber-400' : 'text-amber-700'}`}>
                    {formatNumber(tableTotals.soldPieces)} قطعة
                  </td>
                  <td className={`py-4 px-3 text-center font-mono ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {formatNumber(tableTotals.remainingStock)} قطعة
                  </td>
                  <td className="py-4 px-3 font-mono text-blue-500 text-sm">
                    {formatIQD(tableTotals.totalSales)}
                  </td>
                  <td className={`py-4 px-3 font-mono text-sm ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {formatIQD(tableTotals.totalCost)}
                  </td>
                  <td className="py-4 px-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono font-black text-sm"
                        style={{ color: tableTotals.netProfit < 0 ? '#e11d48' : '#16a34a' }}
                      >
                        {formatIQD(tableTotals.netProfit)}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-mono font-black border"
                        style={{
                          color: tableTotals.netProfit < 0 ? '#e11d48' : '#16a34a',
                          backgroundColor:
                            tableTotals.netProfit < 0 ? 'rgba(225, 29, 72, 0.12)' : 'rgba(22, 163, 74, 0.12)',
                          borderColor:
                            tableTotals.netProfit < 0 ? 'rgba(225, 29, 72, 0.3)' : 'rgba(22, 163, 74, 0.3)',
                        }}
                      >
                        {toEnglishDigits(tableTotals.profitMargin.toFixed(1))}%
                      </span>
                    </div>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
