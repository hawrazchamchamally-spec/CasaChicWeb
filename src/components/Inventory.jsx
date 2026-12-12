import React, { useState, useMemo, useEffect } from 'react';
import JsBarcode from 'jsbarcode';
import { 
  Package, 
  Plus, 
  Search, 
  Filter, 
  Barcode as BarcodeIcon, 
  Edit, 
  Trash2, 
  AlertCircle, 
  X, 
  Check,
  FileSpreadsheet,
  Download,
  Upload,
  FileCheck,
  Sparkles,
  Printer,
  AlertTriangle,
  AlertOctagon,
  ShieldAlert,
  CheckCircle2,
  Wallet,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight
} from 'lucide-react';
import { downloadExcelTemplate, parseAndValidateExcel } from '../utils/excelUtils';

export default function Inventory({ 
  products = [], 
  suppliers = [], 
  onAddProduct, 
  onBulkAddProducts,
  onAddSupplier,
  onUpdateProduct, 
  onDeleteProduct,
  onClearAllInventory,
  darkMode 
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  // Pagination State (Default: 20 items per page)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState('20'); // Options: '10' | '20' | '50' | 'all'

  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Clear All Inventory Security Modal State (Double Security Confirmation)
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  // Excel Import Report Modal State
  const [importReportModal, setImportReportModal] = useState(null); // { totalRows, validRows, errorRows, newSuppliersToCreate }
  const [isParsingExcel, setIsParsingExcel] = useState(false);

  // Barcode Label Print Modal State
  const [barcodeModalItem, setBarcodeModalItem] = useState(null);

  // Pricing Mode State: 'piece' (إدخال بسعر القطعة الفردية) | 'box' (إدخال بسعر الكارتون / السيت)
  const [pricingMode, setPricingMode] = useState('piece');

  // Product Form Data
  const [formData, setFormData] = useState({
    barcode: '',
    name: '',
    category: 'أطقم قدور ومقالي',
    itemsPerSet: 1,
    quantity: 10,
    purchasePrice: 0,
    partnerAmount: 0,
    partnerAmountType: 'per_piece',
    sellingPrice: 0,
    supplierId: '',
    supplierName: '',
    minStock: 5,
    unit: 'قطعة',
    description: '',
    // Interactive Carton / Box Helper Fields
    boxPurchasePrice: '',
    boxSellingPrice: '',
    boxQuantity: '',
  });

  // Extract unique categories
  const categories = useMemo(() => {
    const set = new Set(products.map(p => p.category).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [products]);

  // Filtered Products List
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = 
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.barcode.includes(searchTerm) ||
        (p.supplierName || '').toLowerCase().includes(searchTerm.toLowerCase());

      const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
      const matchesLowStock = !showLowStockOnly || p.quantity <= (p.minStock || 5);

      return matchesSearch && matchesCategory && matchesLowStock;
    });
  }, [products, searchTerm, selectedCategory, showLowStockOnly]);

  // Auto-reset page to 1 when filters or page size changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategory, showLowStockOnly, pageSize]);

  // Derived Pagination Calculations
  const totalItems = filteredProducts.length;
  const isShowAll = pageSize === 'all';
  const effectivePageSize = isShowAll ? (totalItems || 1) : Number(pageSize);
  const totalPages = isShowAll ? 1 : Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = isShowAll ? 0 : (safeCurrentPage - 1) * effectivePageSize;
  const endIndex = isShowAll ? totalItems : Math.min(startIndex + effectivePageSize, totalItems);

  // Sliced Products for Current View
  const paginatedProducts = useMemo(() => {
    if (isShowAll) return filteredProducts;
    return filteredProducts.slice(startIndex, endIndex);
  }, [filteredProducts, isShowAll, startIndex, endIndex]);

  // Render Barcode SVG when barcodeModalItem opens
  useEffect(() => {
    if (barcodeModalItem) {
      setTimeout(() => {
        try {
          JsBarcode('#barcode-svg', barcodeModalItem.barcode, {
            format: 'CODE128',
            width: 2,
            height: 60,
            displayValue: true,
            fontSize: 14,
            margin: 10,
          });
        } catch (e) {
          console.error('Barcode render error:', e);
        }
      }, 100);
    }
  }, [barcodeModalItem]);

  // Generate random 12-digit barcode if blank
  const generateRandomBarcode = () => {
    return '690' + Math.floor(100000000 + Math.random() * 900000000).toString();
  };

  // Switch Pricing Mode (Piece vs Box/Set)
  const handlePricingModeChange = (mode) => {
    setPricingMode(mode);
    const itemsInSet = Math.max(1, Number(formData.itemsPerSet) || 1);
    if (mode === 'box') {
      const currentItemsInSet = itemsInSet > 1 ? itemsInSet : 12;
      const pieceBuy = Number(formData.purchasePrice) || 0;
      const pieceSell = Number(formData.sellingPrice) || 0;
      const pieceQty = Number(formData.quantity) || 0;

      const newBoxBuy = pieceBuy > 0 ? String(Math.round(pieceBuy * currentItemsInSet)) : (formData.boxPurchasePrice || '');
      const newBoxSell = pieceSell > 0 ? String(Math.round(pieceSell * currentItemsInSet)) : (formData.boxSellingPrice || '');
      const newBoxQty = pieceQty > 0 ? String(currentItemsInSet > 1 && pieceQty % currentItemsInSet !== 0 ? (pieceQty / currentItemsInSet).toFixed(1) : (pieceQty / currentItemsInSet)) : (formData.boxQuantity || '');

      setFormData(prev => ({
        ...prev,
        itemsPerSet: currentItemsInSet,
        boxPurchasePrice: newBoxBuy,
        boxSellingPrice: newBoxSell,
        boxQuantity: newBoxQty,
      }));
    }
  };

  // Real-time Calculation Handlers
  const handleItemsPerSetChange = (val) => {
    const newItemsPerSet = Math.max(1, Number(val) || 1);
    if (pricingMode === 'box') {
      const boxBuy = Number(formData.boxPurchasePrice) || 0;
      const boxSell = Number(formData.boxSellingPrice) || 0;
      const boxQty = Number(formData.boxQuantity) || 0;

      const calcPieceBuy = boxBuy > 0 ? Math.round(boxBuy / newItemsPerSet) : formData.purchasePrice;
      const calcPieceSell = boxSell > 0 ? Math.round(boxSell / newItemsPerSet) : formData.sellingPrice;
      const calcTotalPieces = boxQty > 0 ? (boxQty * newItemsPerSet) : formData.quantity;

      setFormData(prev => ({
        ...prev,
        itemsPerSet: val,
        purchasePrice: calcPieceBuy,
        sellingPrice: calcPieceSell,
        quantity: calcTotalPieces,
      }));
    } else {
      const pieceBuy = Number(formData.purchasePrice) || 0;
      const pieceSell = Number(formData.sellingPrice) || 0;
      const pieceQty = Number(formData.quantity) || 0;

      setFormData(prev => ({
        ...prev,
        itemsPerSet: val,
        boxPurchasePrice: pieceBuy > 0 ? String(Math.round(pieceBuy * newItemsPerSet)) : '',
        boxSellingPrice: pieceSell > 0 ? String(Math.round(pieceSell * newItemsPerSet)) : '',
        boxQuantity: pieceQty > 0 ? String(newItemsPerSet > 1 && pieceQty % newItemsPerSet !== 0 ? (pieceQty / newItemsPerSet).toFixed(1) : (pieceQty / newItemsPerSet)) : '',
      }));
    }
  };

  const handleBoxPurchasePriceChange = (val) => {
    const itemsInSet = Math.max(1, Number(formData.itemsPerSet) || 1);
    const boxBuy = Number(val) || 0;
    const calcPieceBuy = val !== '' ? Math.round(boxBuy / itemsInSet) : '';

    setFormData(prev => ({
      ...prev,
      boxPurchasePrice: val,
      purchasePrice: calcPieceBuy,
    }));
  };

  const handleBoxSellingPriceChange = (val) => {
    const itemsInSet = Math.max(1, Number(formData.itemsPerSet) || 1);
    const boxSell = Number(val) || 0;
    const calcPieceSell = val !== '' ? Math.round(boxSell / itemsInSet) : '';

    setFormData(prev => ({
      ...prev,
      boxSellingPrice: val,
      sellingPrice: calcPieceSell,
    }));
  };

  const handleBoxQuantityChange = (val) => {
    const itemsInSet = Math.max(1, Number(formData.itemsPerSet) || 1);
    const boxQty = Number(val) || 0;
    const calcPieces = val !== '' ? (boxQty * itemsInSet) : '';

    setFormData(prev => ({
      ...prev,
      boxQuantity: val,
      quantity: calcPieces,
    }));
  };

  const handlePiecePurchasePriceChange = (val) => {
    const itemsInSet = Math.max(1, Number(formData.itemsPerSet) || 1);
    const pieceBuy = Number(val) || 0;
    const calcBoxBuy = val !== '' ? Math.round(pieceBuy * itemsInSet) : '';

    setFormData(prev => ({
      ...prev,
      purchasePrice: val,
      boxPurchasePrice: calcBoxBuy ? String(calcBoxBuy) : '',
    }));
  };

  const handlePieceSellingPriceChange = (val) => {
    const itemsInSet = Math.max(1, Number(formData.itemsPerSet) || 1);
    const pieceSell = Number(val) || 0;
    const calcBoxSell = val !== '' ? Math.round(pieceSell * itemsInSet) : '';

    setFormData(prev => ({
      ...prev,
      sellingPrice: val,
      boxSellingPrice: calcBoxSell ? String(calcBoxSell) : '',
    }));
  };

  const handlePieceQuantityChange = (val) => {
    const itemsInSet = Math.max(1, Number(formData.itemsPerSet) || 1);
    const pieceQty = Number(val) || 0;
    const calcBoxQty = val !== '' ? (itemsInSet > 1 && pieceQty % itemsInSet !== 0 ? (pieceQty / itemsInSet).toFixed(1) : (pieceQty / itemsInSet)) : '';

    setFormData(prev => ({
      ...prev,
      quantity: val,
      boxQuantity: calcBoxQty ? String(calcBoxQty) : '',
    }));
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setPricingMode('piece');
    setFormData({
      barcode: generateRandomBarcode(),
      name: '',
      category: 'أطقم قدور ومقالي',
      itemsPerSet: 1,
      quantity: 10,
      purchasePrice: 15000,
      partnerAmount: 0,
      partnerAmountType: 'per_piece',
      sellingPrice: 25000,
      supplierId: suppliers[0]?.id || '',
      supplierName: suppliers[0]?.name || '',
      minStock: 5,
      unit: 'قطعة',
      description: '',
      boxPurchasePrice: '15000',
      boxSellingPrice: '25000',
      boxQuantity: '10',
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (p) => {
    setEditingProduct(p);
    const itemsInSet = Math.max(1, Number(p.itemsPerSet) || 1);
    const isBox = itemsInSet > 1;
    setPricingMode(isBox ? 'box' : 'piece');
    const pieceBuy = Number(p.purchasePrice || 0);
    const pieceSell = Number(p.sellingPrice || 0);
    const pieceQty = Number(p.quantity || 0);

    setFormData({
      barcode: p.barcode || '',
      name: p.name || '',
      category: p.category || 'أطقم قدور ومقالي',
      itemsPerSet: itemsInSet,
      quantity: pieceQty,
      purchasePrice: pieceBuy,
      partnerAmount: p.partnerAmount !== undefined ? p.partnerAmount : (p.partnerRatio > 0 ? (pieceBuy * (p.partnerRatio / 100)) : 0),
      partnerAmountType: p.partnerAmountType || 'per_piece',
      sellingPrice: pieceSell,
      supplierId: p.supplierId || '',
      supplierName: p.supplierName || '',
      minStock: p.minStock || 5,
      unit: p.unit || 'قطعة',
      description: p.description || '',
      boxPurchasePrice: pieceBuy > 0 ? String(Math.round(pieceBuy * itemsInSet)) : '',
      boxSellingPrice: pieceSell > 0 ? String(Math.round(pieceSell * itemsInSet)) : '',
      boxQuantity: pieceQty > 0 ? String(itemsInSet > 1 && pieceQty % itemsInSet !== 0 ? (pieceQty / itemsInSet).toFixed(1) : (pieceQty / itemsInSet)) : '',
    });
    setIsModalOpen(true);
  };

  // Supplier Change
  const handleSupplierChange = (e) => {
    const suppId = Number(e.target.value);
    const suppObj = suppliers.find(s => s.id === suppId);
    setFormData({
      ...formData,
      supplierId: suppId || '',
      supplierName: suppObj ? suppObj.name : '',
    });
  };

  // Save Product
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.barcode || !formData.name) {
      return alert('يرجى ملء الحقول الرئيسية (الباركود واسم المادة).');
    }

    const payload = {
      ...formData,
      itemsPerSet: Math.max(1, Number(formData.itemsPerSet) || 1),
      quantity: Number(formData.quantity),
      purchasePrice: Number(formData.purchasePrice),
      partnerAmount: Math.max(0, Number(formData.partnerAmount) || 0),
      partnerAmountType: formData.partnerAmountType || 'per_piece',
      sellingPrice: Number(formData.sellingPrice),
      minStock: Number(formData.minStock),
    };

    if (editingProduct) {
      onUpdateProduct(editingProduct.id, payload);
    } else {
      onAddProduct(payload);
    }

    setIsModalOpen(false);
  };

  // Execute Clear All Inventory
  const handleConfirmClearAll = async () => {
    const trimmed = clearConfirmText.trim().toLowerCase();
    if (trimmed !== 'حذف' && trimmed !== 'delete') return;

    try {
      if (onClearAllInventory) {
        await onClearAllInventory();
      }
      setIsClearAllModalOpen(false);
      setClearConfirmText('');
      setToastMessage('تم مسح كافة بيانات المخزون بنجاح');
      setTimeout(() => setToastMessage(''), 4000);
    } catch (err) {
      alert(`فشل مسح المخزون: ${err.message}`);
    }
  };

  // Handle Excel Import File Selection
  const handleExcelFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsingExcel(true);
    try {
      const result = await parseAndValidateExcel(file, products, suppliers);
      setImportReportModal(result);
    } catch (err) {
      alert(`حدث خطأ أثناء قراءة ملف Excel: ${err.message}`);
    } finally {
      setIsParsingExcel(false);
      e.target.value = '';
    }
  };

  // Confirm Excel Bulk Import Execution
  const handleConfirmImport = async () => {
    if (!importReportModal || importReportModal.validRows.length === 0) return;

    try {
      // 1. Create missing suppliers if any
      const supplierMap = {};
      suppliers.forEach(s => { supplierMap[s.name.trim()] = s.id; });

      for (const newSuppName of importReportModal.newSuppliersToCreate) {
        if (!supplierMap[newSuppName]) {
          const createdId = await onAddSupplier({
            name: newSuppName,
            phone: '',
            notes: 'تم إنشاؤه تلقائياً أثناء استيراد Excel',
          });
          supplierMap[newSuppName] = createdId;
        }
      }

      // 2. Prepare items with supplierId and partnerRatio
      const finalItemsToAdd = importReportModal.validRows.map(row => {
        const suppId = row.supplierName ? supplierMap[row.supplierName.trim()] || null : null;
        return {
          barcode: row.barcode,
          name: row.name,
          category: row.category || 'أطقم قدور ومقالي',
          quantity: Number(row.quantity) || 0,
          purchasePrice: Number(row.purchasePrice) || 0,
          partnerRatio: Number(row.partnerRatio) || 0,
          sellingPrice: Number(row.sellingPrice) || 0,
          supplierId: suppId,
          supplierName: row.supplierName || 'غير محدد',
          minStock: Number(row.minStock) || 5,
          unit: row.unit || 'قطعة',
          description: row.description || '',
        };
      });

      // 3. Bulk insert to DB
      await onBulkAddProducts(finalItemsToAdd);

      alert(`تم بنجاح استيراد وإضافة ${finalItemsToAdd.length} مادة جديدة إلى المخزن!`);
      setImportReportModal(null);
    } catch (err) {
      console.error('Bulk Import Error:', err);
      alert(`فشل الاستيراد: ${err.message}`);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['الباركود', 'اسم المادة', 'القسم', 'الكمية', 'سعر الشراء', 'نسبة الشريك (%)', 'حصة الشريك', 'التكلفة الإجمالية', 'سعر البيع', 'المورد'];
    const rows = products.map(p => {
      const pRatio = p.partnerRatio || 0;
      const pAmt = (p.purchasePrice * pRatio) / 100;
      const tCost = p.purchasePrice + pAmt;
      return [
        p.barcode,
        `"${p.name}"`,
        `"${p.category}"`,
        p.quantity,
        p.purchasePrice,
        `${pRatio}%`,
        pAmt,
        tCost,
        p.sellingPrice,
        `"${p.supplierName || ''}"`
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `مخزون_المحل_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-4 md:p-5 space-y-4 md:space-y-5 w-full">
      {/* Toast Alert Notification */}
      {toastMessage && (
        <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-bold text-xs flex items-center justify-between shadow-xl">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage('')} className="p-1 rounded-full hover:bg-emerald-500/30">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black flex items-center gap-2">
            <Package className="w-6 h-6 text-amber-500" />
            <span>إدارة المخزون والمواد</span>
          </h2>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* PROMINENT RED BUTTON FOR CLEARING ALL INVENTORY */}
          <button
            onClick={() => {
              setClearConfirmText('');
              setIsClearAllModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 hover:bg-rose-500 hover:text-white font-extrabold text-xs transition-all shadow-md active:scale-95"
            title="مسح وحذف كافة المواد والمنتجات من المخزون نهائياً"
          >
            <AlertOctagon className="w-4 h-4" />
            <span>مسح كافة بيانات المخزون</span>
          </button>

          {/* Download Excel Template */}
          <button
            onClick={downloadExcelTemplate}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all ${
              darkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
            title="تحميل قالب Excel جاهز للتعبئة والإدخال الجماعي"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            <span>قالب Excel</span>
          </button>

          {/* Import Excel */}
          <label className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold hover:bg-emerald-500/30 cursor-pointer transition-all">
            <Upload className="w-4 h-4" />
            <span>استيراد Excel</span>
            <input 
              type="file" 
              accept=".xlsx, .xls, .csv" 
              onChange={handleExcelFileSelect} 
              disabled={isParsingExcel} 
              className="hidden" 
            />
          </label>

          <button
            onClick={handleExportCSV}
            className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all ${
              darkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>تصدير CSV</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مادة جديدة</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className={`p-4 rounded-3xl border flex flex-col md:flex-row items-center justify-between gap-4 ${
        darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute right-4 top-3.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ابحث باسم المادة، الباركود، أو اسم المورد..."
            className={`w-full pr-11 pl-4 py-2.5 rounded-2xl text-xs font-semibold border outline-none transition-all ${
              darkMode 
                ? 'bg-slate-800/80 border-slate-700 text-white focus:border-amber-500' 
                : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
            }`}
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Category Dropdown */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className={`px-3 py-2.5 rounded-2xl text-xs font-bold border outline-none transition-all ${
                darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <option value="all">جميع الأقسام</option>
              {categories.filter(c => c !== 'all').map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Low Stock Toggle */}
          <button
            onClick={() => setShowLowStockOnly(!showLowStockOnly)}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold border transition-all flex items-center gap-2 ${
              showLowStockOnly
                ? 'bg-rose-500 text-white border-rose-600'
                : darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <AlertCircle className="w-4 h-4" />
            <span>النواقص فقط ({products.filter(p => p.quantity <= (p.minStock || 5)).length})</span>
          </button>
        </div>
      </div>

      {/* Products Main Table */}
      <div className={`rounded-3xl border overflow-hidden ${
        darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="table-responsive-container overflow-x-auto w-full">
          <table className="w-full text-right text-xs min-w-[1050px] 2xl:min-w-full">
            <thead>
              <tr className={`border-b font-extrabold ${
                darkMode ? 'border-slate-800 bg-slate-950/40 text-slate-400' : 'border-slate-200 bg-slate-100 text-slate-700'
              }`}>
                <th className="py-4 px-3 whitespace-nowrap">الباركود</th>
                <th className="py-4 px-3 whitespace-nowrap">اسم المادة والمواصفات</th>
                <th className="py-4 px-3 table-cell-category whitespace-nowrap">القسم</th>
                <th className="py-4 px-3 whitespace-nowrap">السيت / التعبئة</th>
                <th className="py-4 px-3 whitespace-nowrap">الرصيد الكلي</th>
                <th className="py-4 px-3 table-cell-financial whitespace-nowrap">سعر الشراء (قطعة)</th>
                <th className="py-4 px-3 whitespace-nowrap">حصة الشريك</th>
                <th className="py-4 px-3 table-cell-financial whitespace-nowrap">التكلفة الفعلية</th>
                <th className="py-4 px-3 table-cell-financial whitespace-nowrap">سعر البيع</th>
                <th className="py-4 px-3 table-cell-financial whitespace-nowrap">صافي ربح القطعة</th>
                <th className="py-4 px-3 table-cell-category whitespace-nowrap">المورد</th>
                <th className="py-4 px-3 whitespace-nowrap text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className={`divide-y font-semibold ${darkMode ? 'divide-slate-800/40' : 'divide-slate-200'}`}>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400 font-bold">
                    لا توجد مواد تطابق البحث أو المخزون فارغ.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((p) => {
                  const itemsInSet = Math.max(1, Number(p.itemsPerSet) || 1);
                  const pAmount = Number(p.partnerAmount || 0);
                  const pType = p.partnerAmountType === 'per_set' ? 'per_set' : 'per_piece';
                  
                  // Calculated partner share for 1 piece
                  const partnerSharePerPiece = pType === 'per_set' ? (itemsInSet > 0 ? (pAmount / itemsInSet) : pAmount) : pAmount;
                  const actualPieceCost = Number(p.purchasePrice || 0) + partnerSharePerPiece;
                  const profitPerPiece = Number(p.sellingPrice || 0) - actualPieceCost;
                  const profitMarginPct = actualPieceCost > 0 ? ((profitPerPiece / actualPieceCost) * 100).toFixed(1) : 0;
                  const isLow = p.quantity <= (p.minStock || 5);

                  // Sets equivalent
                  const setsCount = (p.quantity / itemsInSet).toFixed(itemsInSet > 1 && (p.quantity % itemsInSet !== 0) ? 1 : 0);

                  return (
                    <tr key={p.id} className={`hover:bg-amber-500/5 transition-colors ${isLow ? 'bg-rose-500/5' : ''}`}>
                      <td className="py-4 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono text-amber-400 font-bold">
                          <span>{p.barcode}</span>
                          <button
                            onClick={() => setBarcodeModalItem(p)}
                            className="p-1 rounded hover:bg-amber-500/20 text-slate-400 hover:text-amber-400"
                            title="عرض وطباعة ملصق الباركود"
                          >
                            <BarcodeIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="py-4 px-3 max-w-[200px]">
                        <div className={`font-extrabold text-sm truncate max-w-full ${
                          darkMode ? 'text-slate-100' : 'text-slate-900'
                        }`} title={p.name}>
                          {p.name}
                        </div>
                        {p.description && (
                          <div className={`text-[11px] mt-0.5 truncate max-w-full ${
                            darkMode ? 'text-slate-400' : 'text-slate-500'
                          }`} title={p.description}>{p.description}</div>
                        )}
                      </td>

                      <td className="py-4 px-3 table-cell-category" title={p.category}>
                        <span className={`inline-block max-w-full truncate px-2.5 py-1 rounded-xl font-bold text-[11px] align-middle ${
                          darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {p.category}
                        </span>
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        {itemsInSet > 1 ? (
                          <span className="px-2.5 py-1 rounded-xl bg-purple-500/15 text-purple-400 font-extrabold text-[11px] border border-purple-500/30">
                            📦 سيت ({itemsInSet} قطع)
                          </span>
                        ) : (
                          <span className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>قطعة مفردة</span>
                        )}
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <span className={`font-black text-sm ${isLow ? 'text-rose-500 font-black' : ''}`}>
                              {p.quantity} قطعة
                            </span>
                            {isLow && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[10px] font-black border border-rose-500/30 animate-pulse whitespace-nowrap flex-shrink-0">
                                منخفض!
                              </span>
                            )}
                          </div>
                          {itemsInSet > 1 && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              ({setsCount} سيت)
                            </span>
                          )}
                        </div>
                      </td>

                      <td className={`py-4 px-3 font-mono font-bold table-cell-financial ${
                        darkMode ? 'text-slate-300' : 'text-slate-700'
                      }`} title={`${(p.purchasePrice || 0).toLocaleString('en-US')} د.ع`}>
                        <div className="truncate max-w-full whitespace-nowrap">
                          {(p.purchasePrice || 0).toLocaleString('en-US')} د.ع
                        </div>
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        {pAmount > 0 ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="px-2 py-0.5 rounded-xl bg-indigo-500/20 text-indigo-400 font-extrabold text-[11px] border border-indigo-500/30 font-mono">
                              {pAmount.toLocaleString('en-US')} د.ع / {pType === 'per_set' ? 'سيت' : 'قطعة'}
                            </span>
                            {pType === 'per_set' && itemsInSet > 1 && (
                              <span className="text-[10px] text-indigo-400/80 font-mono">
                                ({Math.round(partnerSharePerPiece).toLocaleString('en-US')} د.ع/قطعة)
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs font-semibold">-</span>
                        )}
                      </td>

                      <td className={`py-4 px-3 font-mono font-bold table-cell-financial ${
                        darkMode ? 'text-blue-300' : 'text-blue-600'
                      }`} title={`التكلفة الفعلية = الشراء (${(p.purchasePrice || 0).toLocaleString('en-US')}) + الشريك (${Math.round(partnerSharePerPiece).toLocaleString('en-US')})`}>
                        <div className="truncate max-w-full whitespace-nowrap">
                          {Math.round(actualPieceCost).toLocaleString('en-US')} د.ع
                        </div>
                      </td>

                      <td className="py-4 px-3 font-mono font-black text-amber-400 table-cell-financial" title={`${(p.sellingPrice || 0).toLocaleString('en-US')} د.ع`}>
                        <div className="truncate max-w-full whitespace-nowrap">
                          {(p.sellingPrice || 0).toLocaleString('en-US')} د.ع
                        </div>
                      </td>

                      <td className="py-4 px-3 table-cell-financial" title={`صافي ربح المحل للقطعة: ${Math.round(profitPerPiece).toLocaleString('en-US')} د.ع (+${profitMarginPct}%)`}>
                        <div className="flex items-center gap-1.5 whitespace-nowrap max-w-full overflow-hidden text-ellipsis">
                          <span className={`font-mono font-black truncate inline-block whitespace-nowrap ${profitPerPiece >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {Math.round(profitPerPiece).toLocaleString('en-US')} د.ع
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-extrabold whitespace-nowrap flex-shrink-0 ${profitPerPiece >= 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                            {profitPerPiece >= 0 ? `+${profitMarginPct}%` : `${profitMarginPct}%`}
                          </span>
                        </div>
                      </td>

                      <td className={`py-4 px-3 font-semibold table-cell-category ${
                        darkMode ? 'text-slate-400' : 'text-slate-600'
                      }`} title={p.supplierName || 'غير محدد'}>
                        <div className="truncate max-w-full">
                          {p.supplierName || 'غير محدد'}
                        </div>
                      </td>

                      <td className="py-4 px-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleOpenEditModal(p)}
                            className="p-1.5 rounded-xl bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                            title="تعديل المادة"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`هل أنت تأكد من حذف المادة "${p.name}"؟`)) {
                                onDeleteProduct(p.id);
                              }
                            }}
                            className="p-1.5 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-colors"
                            title="حذف المادة"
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

        {/* Pagination & Page Size Controls Footer */}
        <div className={`p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-4 select-none ${
          darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
        }`}>
          {/* Left / Info & Page Size Selector */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            {/* Page Size Dropdown */}
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-400 whitespace-nowrap">عرض في الصفحة:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(e.target.value);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl font-mono font-bold border outline-none cursor-pointer transition-all ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-amber-400 focus:border-amber-500'
                    : 'bg-white border-slate-300 text-amber-600 focus:border-amber-500'
                }`}
              >
                <option value="10">10 مواد</option>
                <option value="20">20 مادة</option>
                <option value="50">50 مادة</option>
                <option value="all">الكل (All)</option>
              </select>
            </div>

            {/* Range & Total Count */}
            <span className="text-slate-400 font-semibold">
              {totalItems > 0 ? (
                <>
                  عرض <strong className="text-amber-400 font-mono">{(startIndex + 1).toLocaleString('en-US')}</strong> - <strong className="text-amber-400 font-mono">{endIndex.toLocaleString('en-US')}</strong> من أصل <strong className="text-slate-200 font-mono">{totalItems.toLocaleString('en-US')}</strong> مادة
                </>
              ) : (
                '0 مادة'
              )}
            </span>
          </div>

          {/* Right / Page Navigation Buttons */}
          {!isShowAll && totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={safeCurrentPage === 1}
                className={`p-1.5 rounded-xl border text-xs font-bold transition-all ${
                  safeCurrentPage === 1
                    ? 'opacity-40 cursor-not-allowed border-transparent text-slate-500'
                    : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title="الصفحة الأولى"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={safeCurrentPage === 1}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all ${
                  safeCurrentPage === 1
                    ? 'opacity-40 cursor-not-allowed border-transparent text-slate-500'
                    : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>السابق</span>
              </button>

              <div className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 font-mono font-black text-xs">
                صفحة {safeCurrentPage.toLocaleString('en-US')} من {totalPages.toLocaleString('en-US')}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={safeCurrentPage === totalPages}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all ${
                  safeCurrentPage === totalPages
                    ? 'opacity-40 cursor-not-allowed border-transparent text-slate-500'
                    : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={safeCurrentPage === totalPages}
                className={`p-1.5 rounded-xl border text-xs font-bold transition-all ${
                  safeCurrentPage === totalPages
                    ? 'opacity-40 cursor-not-allowed border-transparent text-slate-500'
                    : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
                title="الصفحة الأخيرة"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* DOUBLE SECURITY CONFIRMATION MODAL FOR CLEARING ALL INVENTORY (FEATURE REQ 1 & 2) */}
      {isClearAllModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-lg rounded-3xl border-2 border-rose-500/60 shadow-2xl p-6 space-y-5 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'
          }`}>
            <div className="flex items-center gap-3 text-rose-500 border-b pb-3 border-slate-800">
              <ShieldAlert className="w-7 h-7 text-rose-500 animate-pulse" />
              <div>
                <h3 className="font-black text-lg text-rose-500">تحذير أمان هام جداً: مسح كافة المخزون</h3>
                <p className="text-[11px] text-slate-400 font-semibold">عملية حذف نهائية غير قابلة للتراجع</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-bold leading-relaxed">
              تحذير هام جداً: هل أنت متأكد من رغبتك في حذف جميع المواد والمنتجات ({products.length} مادة) من المخزون نهائياً؟ هذه العملية لا يمكن التراجع عنها، وسيتصفر إجمالي رأس مال المخزون فوراً.
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-black text-slate-200">
                لتأكيد الحذف النهائي، اكتب كلمة <span className="text-rose-400 font-bold font-mono">"حذف"</span> أو <span className="text-rose-400 font-bold font-mono">"DELETE"</span> في الحقل التالي:
              </label>
              <input
                type="text"
                value={clearConfirmText}
                onChange={(e) => setClearConfirmText(e.target.value)}
                placeholder='اكتب كلمة "حذف" هنا لتأكيد الأمان...'
                className={`w-full px-4 py-3 rounded-2xl text-xs font-mono font-black border outline-none ${
                  darkMode ? 'bg-slate-800 border-rose-500/40 text-amber-400 focus:border-rose-500' : 'bg-slate-50 border-rose-300 text-amber-600 focus:border-rose-500'
                }`}
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsClearAllModalOpen(false);
                  setClearConfirmText('');
                }}
                className="px-5 py-2.5 rounded-2xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
              >
                إلغاء الأمر
              </button>

              <button
                type="button"
                onClick={handleConfirmClearAll}
                disabled={clearConfirmText.trim().toLowerCase() !== 'حذف' && clearConfirmText.trim().toLowerCase() !== 'delete'}
                className={`px-6 py-2.5 rounded-2xl font-black text-xs transition-all shadow-xl ${
                  clearConfirmText.trim().toLowerCase() === 'حذف' || clearConfirmText.trim().toLowerCase() === 'delete'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/30 active:scale-95'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                }`}
              >
                تأكيد مسح كافة بيانات المخزون
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-2xl rounded-3xl border shadow-2xl p-6 space-y-6 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-4 border-slate-800">
              <h3 className="text-xl font-black flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <span>{editingProduct ? 'تعديل بيانات مادة' : 'إضافة مادة جديدة للمخزن'}</span>
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-full hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* 1. PRICING MODE TOGGLE BAR */}
              <div className="p-1.5 rounded-2xl bg-slate-800/90 border border-slate-700/80 grid grid-cols-2 gap-1.5 shadow-inner">
                <button
                  type="button"
                  onClick={() => handlePricingModeChange('piece')}
                  className={`py-2.5 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                    pricingMode === 'piece'
                      ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-slate-750'
                  }`}
                >
                  <span>🧩 إدخال بسعر القطعة الفردية</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePricingModeChange('box')}
                  className={`py-2.5 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                    pricingMode === 'box'
                      ? 'bg-purple-600 text-white shadow-md shadow-purple-500/25 ring-1 ring-purple-400/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-750'
                  }`}
                >
                  <span>📦 إدخال بسعر الكارتون / السيت (حاسبة تلقائية)</span>
                </button>
              </div>

              {/* 2. INTERACTIVE BOX / CARTON CALCULATOR (Shown in Box Mode) */}
              {pricingMode === 'box' && (
                <div className="p-4 rounded-2xl border bg-gradient-to-br from-purple-950/30 via-slate-900 to-slate-900 border-purple-500/40 space-y-3.5 shadow-lg">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-purple-500/20">
                    <div className="flex items-center gap-2 text-purple-300 font-extrabold text-xs">
                      <Package className="w-4 h-4 text-purple-400" />
                      <span>حاسبة الكارتون / السيت التفاعلية (Real-time Auto Calculation)</span>
                    </div>
                    <span className="text-[11px] text-purple-300/80 font-bold bg-purple-500/10 px-2.5 py-0.5 rounded-full border border-purple-500/20">
                      ⚡ احتساب وتعبئة أسعار القطعة تلقائياً
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* 1. Items per Box / Set */}
                    <div>
                      <label className="block text-xs font-black mb-1.5 text-purple-200">
                        عدد القطع في الكارتون (Items Per Box) *
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="1"
                          required
                          value={formData.itemsPerSet}
                          onChange={(e) => handleItemsPerSetChange(e.target.value)}
                          placeholder="مثلاً: 24"
                          className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                            darkMode ? 'bg-slate-800 border-purple-500/50 text-purple-200 focus:border-purple-400' : 'bg-white border-purple-300 text-purple-900 focus:border-purple-500'
                          }`}
                        />
                        <span className="absolute left-2.5 top-2.5 text-[10px] text-purple-400/80 font-bold">
                          قطعة/كارتون
                        </span>
                      </div>
                    </div>

                    {/* 2. Box Purchase Price */}
                    <div>
                      <label className="block text-xs font-black mb-1.5 text-purple-200">
                        سعر شراء الكارتون الكامل (د.ع) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.boxPurchasePrice}
                        onChange={(e) => handleBoxPurchasePriceChange(e.target.value)}
                        placeholder="مثلاً: 120000"
                        className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                          darkMode ? 'bg-slate-800 border-purple-500/50 text-purple-200 focus:border-purple-400' : 'bg-white border-purple-300 text-purple-900 focus:border-purple-500'
                        }`}
                      />
                    </div>

                    {/* 3. Box Selling Price */}
                    <div>
                      <label className="block text-xs font-black mb-1.5 text-purple-200">
                        سعر بيع الكارتون الكامل (د.ع)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.boxSellingPrice}
                        onChange={(e) => handleBoxSellingPriceChange(e.target.value)}
                        placeholder="مثلاً: 180000"
                        className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                          darkMode ? 'bg-slate-800 border-purple-500/50 text-emerald-300 focus:border-purple-400' : 'bg-white border-purple-300 text-emerald-700 focus:border-purple-500'
                        }`}
                      />
                    </div>

                    {/* 4. Box Quantity */}
                    <div>
                      <label className="block text-xs font-black mb-1.5 text-purple-200">
                        عدد الكارتونات المشتراة (Box Qty)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={formData.boxQuantity}
                          onChange={(e) => handleBoxQuantityChange(e.target.value)}
                          placeholder="مثلاً: 5"
                          className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                            darkMode ? 'bg-slate-800 border-purple-500/50 text-purple-200 focus:border-purple-400' : 'bg-white border-purple-300 text-purple-900 focus:border-purple-500'
                          }`}
                        />
                        <span className="absolute left-2.5 top-2.5 text-[10px] text-purple-400/80 font-bold">
                          كارتون
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Auto-Calculation Real-time Live Result Badges */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-[11px] font-bold">
                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-purple-500/30 flex items-center justify-between">
                      <span className="text-slate-400">🧩 سعر شراء القطعة الواحدة:</span>
                      <span className="font-mono text-amber-400 font-black">
                        {(Number(formData.purchasePrice) || 0).toLocaleString('en-US')} د.ع
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-purple-500/30 flex items-center justify-between">
                      <span className="text-slate-400">💰 سعر بيع القطعة المفردة:</span>
                      <span className="font-mono text-emerald-400 font-black">
                        {(Number(formData.sellingPrice) || 0).toLocaleString('en-US')} د.ع
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-purple-500/30 flex items-center justify-between">
                      <span className="text-slate-400">📦 إجمالي المخزون بالقطع:</span>
                      <span className="font-mono text-purple-300 font-black">
                        {(Number(formData.quantity) || 0).toLocaleString('en-US')} قطعة
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. MAIN PRODUCT FORM FIELDS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-300">باركود المادة (Barcode) *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={formData.barcode}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                      placeholder="امسح بقارئ الباركود..."
                      className={`flex-1 px-4 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none ${
                        darkMode ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-slate-50 border-slate-200 text-amber-600'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, barcode: generateRandomBarcode() })}
                      className="px-3 py-2.5 rounded-2xl bg-amber-500/20 text-amber-400 text-xs font-bold hover:bg-amber-500/30"
                    >
                      توليد
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-300">اسم المادة *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="طقم قدور جرانيت..."
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-300">القسم</label>
                  <input
                    type="text"
                    list="categories-list"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-300">اسم المورد</label>
                  <select
                    value={formData.supplierId}
                    onChange={handleSupplierChange}
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="">-- اختر المورد --</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                {/* ITEMS PER SET */}
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-300">
                    عدد القطع في السيت/الكارتون (Items Per Set)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      required
                      value={formData.itemsPerSet}
                      onChange={(e) => handleItemsPerSetChange(e.target.value)}
                      placeholder="1"
                      className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                        darkMode ? 'bg-slate-800 border-purple-500/40 text-purple-300 focus:border-purple-500' : 'bg-slate-50 border-purple-300 text-purple-700 focus:border-purple-500'
                      }`}
                    />
                    <span className="absolute left-3 top-2.5 text-[11px] text-slate-400 font-bold">
                      {formData.itemsPerSet > 1 ? 'قطع/سيت' : 'قطعة مفردة'}
                    </span>
                  </div>
                </div>

                {/* QUANTITY IN PIECES */}
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-300">
                    الكمية المتاحة في المخزن (بالقطع) *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      required
                      value={formData.quantity}
                      onChange={(e) => handlePieceQuantityChange(e.target.value)}
                      className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                        darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                    {Number(formData.itemsPerSet) > 1 && (
                      <span className="absolute left-3 top-2.5 text-[11px] text-slate-400 font-mono">
                        ≈ {(Number(formData.quantity) / Number(formData.itemsPerSet)).toFixed(1)} كارتون/سيت
                      </span>
                    )}
                  </div>
                </div>

                {/* PIECE PURCHASE PRICE */}
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-300">
                    سعر الشراء للقطعة الواحدة (د.ع) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.purchasePrice}
                    onChange={(e) => handlePiecePurchasePriceChange(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                  {Number(formData.itemsPerSet) > 1 && (
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      (سعر شراء الكارتون الكامل = {(Number(formData.purchasePrice) * Number(formData.itemsPerSet)).toLocaleString('en-US')} د.ع)
                    </span>
                  )}
                </div>

                {/* PIECE SELLING PRICE */}
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-300">
                    سعر البيع للقطعة الواحدة (د.ع) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formData.sellingPrice}
                    onChange={(e) => handlePieceSellingPriceChange(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-emerald-400' : 'bg-slate-50 border-slate-200 text-emerald-600'
                    }`}
                  />
                  {Number(formData.itemsPerSet) > 1 && (
                    <span className="text-[10px] text-emerald-400/80 mt-1 block">
                      (سعر بيع الكارتون الكامل = {(Number(formData.sellingPrice) * Number(formData.itemsPerSet)).toLocaleString('en-US')} د.ع)
                    </span>
                  )}
                </div>

                {/* PARTNER FIXED AMOUNT & SCOPE (NEW REQUIREMENT) */}
                <div className="md:col-span-2 p-4 rounded-2xl border bg-indigo-950/20 border-indigo-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-indigo-300 flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-indigo-400" />
                      <span>حصة الشريك المالية (مبلغ ثابت د.ع):</span>
                    </span>
                    <span className="text-[11px] text-slate-400 font-semibold">(اختياري - ادخل 0 في حال عدم وجود شريك)</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-300">
                        مبلغ الشريك (د.ع)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.partnerAmount}
                        onChange={(e) => setFormData({ ...formData, partnerAmount: e.target.value })}
                        placeholder="0"
                        className={`w-full px-4 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                          darkMode ? 'bg-slate-800 border-indigo-500/40 text-indigo-300 focus:border-indigo-500' : 'bg-white border-indigo-300 text-indigo-700 focus:border-indigo-500'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1 text-slate-300">
                        تطبيق المبلغ على مستوى:
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, partnerAmountType: 'per_piece' })}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                            formData.partnerAmountType === 'per_piece'
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                              : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                          }`}
                        >
                          🧩 القطعة الواحدة
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, partnerAmountType: 'per_set' })}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                            formData.partnerAmountType === 'per_set'
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                              : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                          }`}
                        >
                          📦 السيت بالكامل
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dynamic Live Cost & Profit Calculation Card (Side-by-Side Piece & Set) */}
              {(() => {
                const itemsInSet = Math.max(1, Number(formData.itemsPerSet) || 1);
                const pieceBuy = Number(formData.purchasePrice) || 0;
                const pieceSell = Number(formData.sellingPrice) || 0;
                const rawPartner = Number(formData.partnerAmount) || 0;
                const isPerSet = formData.partnerAmountType === 'per_set';

                // Piece Calculations
                const partnerSharePiece = isPerSet ? (itemsInSet > 0 ? (rawPartner / itemsInSet) : rawPartner) : rawPartner;
                const pieceCost = pieceBuy + partnerSharePiece;
                const pieceProfit = pieceSell - pieceCost;
                const pieceMarginPct = pieceCost > 0 ? ((pieceProfit / pieceCost) * 100).toFixed(1) : 0;

                // Set Calculations
                const setBuy = pieceBuy * itemsInSet;
                const setSell = pieceSell * itemsInSet;
                const partnerShareSet = isPerSet ? rawPartner : (rawPartner * itemsInSet);
                const setCost = setBuy + partnerShareSet;
                const setProfit = setSell - setCost;
                const setMarginPct = setCost > 0 ? ((setProfit / setCost) * 100).toFixed(1) : 0;

                return (
                  <div className={`p-4 rounded-2xl border space-y-3 text-xs ${
                    darkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between font-extrabold pb-2 border-b border-slate-800/60">
                      <span className="flex items-center gap-1.5 text-amber-400">
                        <Sparkles className="w-4 h-4" />
                        <span>معاينة وتفكيك التكلفة الفعلية وصافي الربح:</span>
                      </span>
                      {rawPartner > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono font-bold text-[10px] border border-indigo-500/30">
                          شريك: {rawPartner.toLocaleString('en-US')} د.ع ({isPerSet ? 'على السيت' : 'على القطعة'})
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {/* 1. Piece Breakdown */}
                      <div className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2">
                        <div className="font-black text-slate-200 flex items-center justify-between text-xs pb-1 border-b border-slate-800">
                          <span>🧩 حسابات القطعة الواحدة:</span>
                          <span className="text-slate-400 font-mono">1 قطعة</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-400 block">شراء أساسي:</span>
                            <span className="font-mono font-bold text-slate-200">{pieceBuy.toLocaleString('en-US')} د.ع</span>
                          </div>
                          <div>
                            <span className="text-indigo-400 block">حصة الشريك:</span>
                            <span className="font-mono font-black text-indigo-300">+{Math.round(partnerSharePiece).toLocaleString('en-US')} د.ع</span>
                          </div>
                          <div>
                            <span className="text-blue-400 block">التكلفة الفعلية:</span>
                            <span className="font-mono font-black text-blue-300">{Math.round(pieceCost).toLocaleString('en-US')} د.ع</span>
                          </div>
                          <div>
                            <span className="text-emerald-400 block">صافي ربح المحل:</span>
                            <span className={`font-mono font-black ${pieceProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {Math.round(pieceProfit).toLocaleString('en-US')} د.ع ({pieceMarginPct}%)
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 2. Set Breakdown */}
                      <div className="p-3 rounded-2xl bg-purple-950/20 border border-purple-500/30 space-y-2">
                        <div className="font-black text-purple-200 flex items-center justify-between text-xs pb-1 border-b border-purple-500/20">
                          <span>📦 حسابات السيت بالكامل:</span>
                          <span className="text-purple-300 font-mono">{itemsInSet} قطع</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-400 block">شراء السيت:</span>
                            <span className="font-mono font-bold text-slate-200">{setBuy.toLocaleString('en-US')} د.ع</span>
                          </div>
                          <div>
                            <span className="text-indigo-400 block">حصة الشريك:</span>
                            <span className="font-mono font-black text-indigo-300">+{Math.round(partnerShareSet).toLocaleString('en-US')} د.ع</span>
                          </div>
                          <div>
                            <span className="text-blue-400 block">تكلفة السيت الكلية:</span>
                            <span className="font-mono font-black text-blue-300">{Math.round(setCost).toLocaleString('en-US')} د.ع</span>
                          </div>
                          <div>
                            <span className="text-emerald-400 block">صافي ربح السيت:</span>
                            <span className={`font-mono font-black ${setProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {Math.round(setProfit).toLocaleString('en-US')} د.ع ({setMarginPct}%)
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
                >
                  <Check className="w-4 h-4" />
                  <span>حفظ البيانات</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXCEL IMPORT VALIDATION & REPORT MODAL */}
      {importReportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-3xl rounded-3xl border shadow-2xl p-6 space-y-6 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <div>
                <h3 className="text-xl font-black flex items-center gap-2">
                  <FileCheck className="w-6 h-6 text-emerald-400" />
                  <span>تقرير معاينة وتدقيق استيراد ملف Excel</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  تم فحص وحساب الحقول، وتدقيق الباركودات والموردين قبل الموافقة والحفظ
                </p>
              </div>
              <button onClick={() => setImportReportModal(null)} className="p-1 rounded-full hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-800 border border-slate-700 text-center">
                <span className="text-[11px] font-bold text-slate-400">إجمالي صفوف الملف</span>
                <h4 className="text-lg font-black mt-0.5">{importReportModal.totalRows} صف</h4>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center text-emerald-400">
                <span className="text-[11px] font-bold">الصفوف السليمة (للإضافة)</span>
                <h4 className="text-lg font-black mt-0.5">{importReportModal.validRows.length} مادة</h4>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-center text-rose-400">
                <span className="text-[11px] font-bold">صفوف بها أخطاء</span>
                <h4 className="text-lg font-black mt-0.5">{importReportModal.errorRows.length} صفوف</h4>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-center text-blue-400">
                <span className="text-[11px] font-bold">موردين جدد سينشأون</span>
                <h4 className="text-lg font-black mt-0.5">{importReportModal.newSuppliersToCreate.length} موردين</h4>
              </div>
            </div>

            {/* New Suppliers Warning Notice */}
            {importReportModal.newSuppliersToCreate.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-bold flex items-center justify-between">
                <span>سيتم إنشاء الموردين الجدد التالية أسماؤهم تلقائياً في النظام:</span>
                <div className="flex flex-wrap gap-1">
                  {importReportModal.newSuppliersToCreate.map(name => (
                    <span key={name} className="px-2 py-0.5 rounded-lg bg-blue-500/20 text-blue-200">{name}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Error Rows Table if any */}
            {importReportModal.errorRows.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-extrabold text-xs text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>الصفوف المستبعدة بسبب أخطاء (لن يتم إضافتها):</span>
                </h4>
                <div className="table-responsive-container overflow-x-auto rounded-2xl border border-rose-500/30">
                  <table className="w-full text-right text-xs min-w-[650px]">
                    <thead className="bg-rose-500/10 text-rose-300 font-bold">
                      <tr>
                        <th className="py-2 px-3">رقم الصف</th>
                        <th className="py-2 px-3">الباركود</th>
                        <th className="py-2 px-3">اسم المادة</th>
                        <th className="py-2 px-3">الأخطاء المكتشفة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {importReportModal.errorRows.map((errRow, i) => (
                        <tr key={i}>
                          <td className="py-2 px-3 font-mono font-bold">{errRow.rowNum}</td>
                          <td className="py-2 px-3 font-mono text-amber-400">{errRow.barcode || 'مفقود'}</td>
                          <td className="py-2 px-3 font-bold">{errRow.name || 'مفقود'}</td>
                          <td className="py-2 px-3 text-rose-400 font-bold">{errRow.errors.join(' • ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Valid Rows Preview Table */}
            {importReportModal.validRows.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-extrabold text-xs text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>معاينة المواد السليمة المجهزة للإدخال ({importReportModal.validRows.length}):</span>
                </h4>
                <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
                  <table className="w-full text-right text-xs min-w-[950px]">
                    <thead className="bg-slate-800 font-bold text-slate-300">
                      <tr>
                        <th className="py-2 px-3 whitespace-nowrap">الباركود</th>
                        <th className="py-2 px-3 whitespace-nowrap">اسم المادة</th>
                        <th className="py-2 px-3 table-cell-category whitespace-nowrap">القسم</th>
                        <th className="py-2 px-3 whitespace-nowrap">الكمية</th>
                        <th className="py-2 px-3 table-cell-financial whitespace-nowrap">سعر الشراء</th>
                        <th className="py-2 px-3 table-cell-financial whitespace-nowrap">سعر البيع</th>
                        <th className="py-2 px-3 table-cell-category whitespace-nowrap">المورد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {importReportModal.validRows.slice(0, 8).map((r, i) => (
                        <tr key={i}>
                          <td className="py-1.5 px-3 font-mono text-amber-400 whitespace-nowrap">{r.barcode}</td>
                          <td className="py-1.5 px-3 font-bold max-w-[180px]" title={r.name}>
                            <div className="truncate max-w-full">{r.name}</div>
                          </td>
                          <td className="py-1.5 px-3 table-cell-category" title={r.category}>
                            <div className="truncate max-w-full">{r.category}</div>
                          </td>
                          <td className="py-1.5 px-3 font-bold whitespace-nowrap">{r.quantity} قطعة</td>
                          <td className="py-1.5 px-3 font-mono table-cell-financial" title={`${r.purchasePrice.toLocaleString('en-US')} د.ع`}>
                            <div className="truncate max-w-full whitespace-nowrap">{r.purchasePrice.toLocaleString('en-US')} د.ع</div>
                          </td>
                          <td className="py-1.5 px-3 font-mono text-emerald-400 table-cell-financial" title={`${r.sellingPrice.toLocaleString('en-US')} د.ع`}>
                            <div className="truncate max-w-full whitespace-nowrap">{r.sellingPrice.toLocaleString('en-US')} د.ع</div>
                          </td>
                          <td className="py-1.5 px-3 font-bold text-slate-300 table-cell-category" title={r.supplierName || 'غير محدد'}>
                            <div className="truncate max-w-full">{r.supplierName || 'غير محدد'}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Modal Controls */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                onClick={() => setImportReportModal(null)}
                className="px-4 py-2 rounded-xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
              >
                إلغاء الاستيراد
              </button>

              <button
                onClick={handleConfirmImport}
                disabled={importReportModal.validRows.length === 0}
                className={`px-6 py-2 rounded-xl font-black text-xs transition-all shadow-lg ${
                  importReportModal.validRows.length === 0
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                }`}
              >
                تأكيد وحفظ {importReportModal.validRows.length} مادة لقاعدة البيانات
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Print Preview Modal */}
      {barcodeModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-sm rounded-3xl border shadow-2xl p-6 text-center space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-bold text-sm">ملصق الباركود للمادة</h3>
              <button onClick={() => setBarcodeModalItem(null)} className="p-1 rounded-full hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-white rounded-2xl text-slate-950 border">
              <h4 className="font-bold text-xs mb-2">{barcodeModalItem.name}</h4>
              <svg id="barcode-svg" className="mx-auto max-w-full"></svg>
              <p className="font-bold text-xs mt-2">السعر: {barcodeModalItem.sellingPrice.toLocaleString('en-US')} د.ع</p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة الملصق</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
