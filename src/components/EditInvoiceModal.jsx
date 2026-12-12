import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Save, 
  Plus, 
  Minus, 
  Trash2, 
  Search, 
  AlertCircle, 
  CheckCircle2, 
  Receipt, 
  Truck, 
  DollarSign, 
  User, 
  Calendar, 
  Layers, 
  Package, 
  RotateCcw,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  Check
} from 'lucide-react';
import { db } from '../services/db';

export default function EditInvoiceModal({
  invoice,
  products = [],
  customers = [],
  onClose,
  onSave,
  darkMode
}) {
  if (!invoice) return null;

  // Format money helper
  const formatMoney = (val) => (Number(val) || 0).toLocaleString('en-US') + ' د.ع';

  // Original Values
  const originalFinalAmount = Number(invoice.finalAmount !== undefined ? invoice.finalAmount : (invoice.totalAmount || 0));
  const originalDeliveryFee = Number(invoice.deliveryFee !== undefined ? invoice.deliveryFee : (invoice.DeliveryFee || 0));
  const originalDiscount = Number(invoice.discount || 0);

  // Form State
  const [invoiceDate, setInvoiceDate] = useState(() => invoice.invoiceDate || invoice.date || new Date().toISOString().split('T')[0]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(() => invoice.customerId || '');
  const [customerName, setCustomerName] = useState(() => invoice.customerName || invoice.CustomerName || '');
  const [paymentType, setPaymentType] = useState(() => invoice.paymentType || 'cash');
  const [discount, setDiscount] = useState(() => originalDiscount);
  const [deliveryFee, setDeliveryFee] = useState(() => originalDeliveryFee);
  const [paidAmount, setPaidAmount] = useState(() => invoice.paidAmount !== undefined ? invoice.paidAmount : originalFinalAmount);
  const [editReason, setEditReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Items State
  const [items, setItems] = useState([]);
  const [isLoadingItems, setIsLoadingItems] = useState(true);

  // Product Search State for adding new products
  const [searchQuery, setSearchQuery] = useState('');

  // Load existing items from db.invoiceItems
  useEffect(() => {
    let isMounted = true;
    async function loadItems() {
      try {
        setIsLoadingItems(true);
        const dbItems = await db.invoiceItems.where('invoiceId').equals(Number(invoice.id)).toArray();
        if (!isMounted) return;

        if (dbItems && dbItems.length > 0) {
          setItems(dbItems.map(item => ({
            id: item.id || `item-${Math.random()}`,
            productId: item.productId,
            barcode: item.barcode,
            name: item.itemName,
            unitType: item.unitType || 'piece',
            itemsPerSet: item.itemsPerSet || 1,
            quantity: Number(item.quantity) || 1,
            actualPiecesDeducted: item.actualPiecesDeducted,
            buyPrice: Number(item.buyPrice) || 0,
            sellPrice: Number(item.sellPrice) || 0,
            partnerAmount: Number(item.partnerAmount) || 0,
            partnerAmountType: item.partnerAmountType || 'per_piece',
          })));
        } else if (Array.isArray(invoice.items) && invoice.items.length > 0) {
          setItems(invoice.items.map(item => ({
            id: item.id || `item-${Math.random()}`,
            productId: item.productId,
            barcode: item.barcode,
            name: item.name || item.itemName,
            unitType: item.unitType || 'piece',
            itemsPerSet: item.itemsPerSet || 1,
            quantity: Number(item.quantity) || 1,
            actualPiecesDeducted: item.actualPiecesDeducted,
            buyPrice: Number(item.purchasePrice || item.buyPrice) || 0,
            sellPrice: Number(item.sellingPrice || item.price || item.sellPrice) || 0,
            partnerAmount: Number(item.partnerAmount) || 0,
            partnerAmountType: item.partnerAmountType || 'per_piece',
          })));
        } else {
          setItems([]);
        }
      } catch (err) {
        console.error('Failed to load invoice items:', err);
        setErrorMessage('فشل في جلب مواد الفاتورة السابقة');
      } finally {
        if (isMounted) setIsLoadingItems(false);
      }
    }
    loadItems();
    return () => { isMounted = false; };
  }, [invoice.id]);

  // Map products by ID and barcode for quick reference
  const productsMap = useMemo(() => {
    const map = {};
    products.forEach(p => {
      map[p.id] = p;
      if (p.barcode) map[p.barcode] = p;
    });
    return map;
  }, [products]);

  // Filter products for the "Add Product" search
  const filteredProductsToAdd = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products.filter(p => 
      (p.name || '').toLowerCase().includes(q) || 
      (p.barcode || '').includes(q)
    ).slice(0, 8); // top 8 matches
  }, [products, searchQuery]);

  // Handle Customer Selection Change
  const handleCustomerChange = (customerId) => {
    setSelectedCustomerId(customerId);
    if (!customerId) {
      setCustomerName('زبون نقدي');
      return;
    }
    const cust = customers.find(c => c.id === Number(customerId));
    if (cust) {
      setCustomerName(cust.name);
    }
  };

  // Add a product to the edited invoice items
  const handleAddProduct = (prod, chosenUnitType = 'piece') => {
    const itemsInSet = Math.max(1, Number(prod.itemsPerSet) || 1);
    const unitType = (chosenUnitType === 'set' && itemsInSet > 1) ? 'set' : 'piece';
    const isSet = unitType === 'set';

    // Unit selling price
    const unitSellPrice = isSet 
      ? (Number(prod.sellingPrice || 0) * itemsInSet)
      : Number(prod.sellingPrice || 0);

    const unitBuyPrice = isSet
      ? (Number(prod.purchasePrice || 0) * itemsInSet)
      : Number(prod.purchasePrice || 0);

    // Check if already in items
    const existingIndex = items.findIndex(i => 
      (i.productId === prod.id || (prod.barcode && i.barcode === prod.barcode)) && i.unitType === unitType
    );

    if (existingIndex > -1) {
      // Increment existing quantity
      const updated = [...items];
      updated[existingIndex].quantity += 1;
      setItems(updated);
    } else {
      // Add new row
      setItems(prev => [
        ...prev,
        {
          id: `new-${Date.now()}-${Math.random()}`,
          productId: prod.id,
          barcode: prod.barcode || '',
          name: prod.name,
          unitType,
          itemsPerSet: itemsInSet,
          quantity: 1,
          buyPrice: unitBuyPrice,
          sellPrice: unitSellPrice,
          partnerAmount: Number(prod.partnerAmount) || 0,
          partnerAmountType: prod.partnerAmountType || 'per_piece',
        }
      ]);
    }
    setSearchQuery('');
  };

  // Update item quantity
  const handleQuantityChange = (index, delta) => {
    setItems(prev => {
      const updated = [...prev];
      const newQty = (updated[index].quantity || 1) + delta;
      if (newQty < 1) return prev; // Do not reduce below 1, user can use delete button
      updated[index] = { ...updated[index], quantity: newQty };
      return updated;
    });
  };

  // Update item quantity via direct input
  const handleDirectQuantityInput = (index, value) => {
    const val = parseInt(value, 10);
    setItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], quantity: isNaN(val) || val < 1 ? 1 : val };
      return updated;
    });
  };

  // Update item selling price
  const handlePriceChange = (index, value) => {
    const val = Math.max(0, parseFloat(value) || 0);
    setItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], sellPrice: val };
      return updated;
    });
  };

  // Toggle item unit (Piece <-> Set)
  const handleToggleUnit = (index) => {
    setItems(prev => {
      const updated = [...prev];
      const item = updated[index];
      const prod = productsMap[item.productId] || productsMap[item.barcode];
      const itemsInSet = Math.max(1, Number(item.itemsPerSet || prod?.itemsPerSet || 1));
      
      if (itemsInSet <= 1) return prev; // Product has no set definition

      const newUnit = item.unitType === 'set' ? 'piece' : 'set';
      const basePieceSell = prod ? Number(prod.sellingPrice || 0) : (item.unitType === 'set' ? item.sellPrice / itemsInSet : item.sellPrice);
      const basePieceBuy = prod ? Number(prod.purchasePrice || 0) : (item.unitType === 'set' ? item.buyPrice / itemsInSet : item.buyPrice);

      const newSellPrice = newUnit === 'set' ? basePieceSell * itemsInSet : basePieceSell;
      const newBuyPrice = newUnit === 'set' ? basePieceBuy * itemsInSet : basePieceBuy;

      updated[index] = {
        ...item,
        unitType: newUnit,
        sellPrice: newSellPrice,
        buyPrice: newBuyPrice,
      };
      return updated;
    });
  };

  // Remove item from invoice
  const handleRemoveItem = (index) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  // Computed Financials
  const computedSubtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + (Number(item.sellPrice || 0) * Number(item.quantity || 0)), 0);
  }, [items]);

  const discountVal = Math.max(0, Number(discount) || 0);
  const deliveryFeeVal = Math.max(0, Number(deliveryFee) || 0);
  const netMaterialsSales = Math.max(0, computedSubtotal - discountVal);
  const newFinalAmount = netMaterialsSales + deliveryFeeVal;

  // Difference vs Original
  const amountDifference = newFinalAmount - originalFinalAmount;

  // Submit Handler
  const handleSave = async () => {
    setErrorMessage('');
    if (items.length === 0) {
      setErrorMessage('لا يمكن حفظ الفاتورة بدون أي مادة! يرجى إضافة مادة واحدة على الأقل أو حذف الفاتورة بالكامل من القائمة الرئيسية.');
      return;
    }

    try {
      setIsSaving(true);

      const payload = {
        invoiceId: invoice.id,
        invoiceDate,
        customerId: selectedCustomerId ? Number(selectedCustomerId) : null,
        customerName: customerName || 'زبون نقدي',
        paymentType,
        items,
        discount: discountVal,
        deliveryFee: deliveryFeeVal,
        tax: 0,
        paidAmount: paymentType === 'debt' ? Number(paidAmount) : newFinalAmount,
        remainingDebt: paymentType === 'debt' ? Math.max(0, newFinalAmount - Number(paidAmount)) : 0,
        editReason: editReason.trim() || 'تعديل الفاتورة والمواد',
      };

      await onSave(payload);
      onClose();
    } catch (err) {
      console.error('Error saving edited invoice:', err);
      setErrorMessage(err.message || 'حدث خطأ أثناء حفظ تعديلات الفاتورة');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className={`relative w-full max-w-4xl my-auto rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
        darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
      }`}>
        
        {/* Modal Header */}
        <div className={`px-5 py-4 border-b flex items-center justify-between gap-4 flex-shrink-0 ${
          darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-500">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base md:text-lg">تعديل الفاتورة المباعة</h3>
                <span className="px-2.5 py-0.5 rounded-xl bg-amber-500/20 text-amber-400 font-mono font-black text-xs">
                  #{invoice.invoiceNumber}
                </span>
                {invoice.is_edited && (
                  <span className="px-2 py-0.5 rounded-lg bg-blue-500/20 text-blue-400 text-[10px] font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    مُعدلة سابقاً
                  </span>
                )}
              </div>
              <p className={`text-[11px] font-bold mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                تعديل المواد والكميات والأسعار مع تسوية أرصدة المخزون والحسابات تلقائياً
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isSaving}
            className={`p-2 rounded-2xl border transition-all ${
              darkMode ? 'border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white' : 'border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body (Scrollable) */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          
          {/* Error Banner */}
          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button onClick={() => setErrorMessage('')} className="p-1 hover:bg-rose-500/30 rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Invoice Meta Grid (Customer, Date, Payment Method) */}
          <div className={`p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-3 gap-3.5 ${
            darkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            {/* Customer Picker */}
            <div className="space-y-1">
              <label className={`text-[11px] font-bold flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                <User className="w-3.5 h-3.5 text-amber-500" />
                <span>الزبون / العميل:</span>
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-white border-slate-300 text-slate-900 focus:border-amber-500'
                }`}
              >
                <option value="">زبون نقدي عام</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.name} {c.phone ? `(${c.phone})` : ''}</option>
                ))}
              </select>
            </div>

            {/* Date Input */}
            <div className="space-y-1">
              <label className={`text-[11px] font-bold flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                <Calendar className="w-3.5 h-3.5 text-amber-500" />
                <span>تاريخ الفاتورة:</span>
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-white border-slate-300 text-slate-900 focus:border-amber-500'
                }`}
              />
            </div>

            {/* Payment Type */}
            <div className="space-y-1">
              <label className={`text-[11px] font-bold flex items-center gap-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                <DollarSign className="w-3.5 h-3.5 text-amber-500" />
                <span>طريقة الدفع:</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-800/40 border border-slate-700/60">
                <button
                  type="button"
                  onClick={() => setPaymentType('cash')}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                    paymentType === 'cash'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  نقدي (كاش)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentType('debt')}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                    paymentType === 'debt'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : darkMode ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  آجل (دين)
                </button>
              </div>
            </div>
          </div>

          {/* Add Products to Invoice Search Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className={`text-xs font-extrabold flex items-center gap-1.5 ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                <Package className="w-4 h-4 text-amber-500" />
                <span>إضافة مواد جديدة إلى هذه الفاتورة:</span>
              </label>
              <span className={`text-[10px] font-bold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                ابحث بالاسم أو الباركود لإضافة مادة جديدة
              </span>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="اكتب اسم المادة أو امسح الباركود لإضافتها مباشرة..."
                className={`w-full pr-10 pl-4 py-2.5 rounded-2xl text-xs font-bold border outline-none transition-all ${
                  darkMode 
                    ? 'bg-slate-800/90 border-slate-700 text-white placeholder:text-slate-500 focus:border-amber-500' 
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
                }`}
              />

              {/* Live search results dropdown */}
              {searchQuery.trim() && (
                <div className={`absolute left-0 right-0 top-full mt-1.5 z-20 rounded-2xl border shadow-2xl max-h-60 overflow-y-auto divide-y ${
                  darkMode ? 'bg-slate-900 border-slate-700 divide-slate-800' : 'bg-white border-slate-200 divide-slate-100'
                }`}>
                  {filteredProductsToAdd.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400 font-bold">
                      لا توجد مادة مطابقة في المخزون
                    </div>
                  ) : (
                    filteredProductsToAdd.map(prod => {
                      const hasSet = (prod.itemsPerSet || 1) > 1;
                      return (
                        <div key={prod.id} className="p-2.5 flex items-center justify-between gap-3 hover:bg-amber-500/10 transition-colors">
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-extrabold truncate">{prod.name}</h4>
                            <div className="flex items-center gap-3 text-[10px] text-slate-400 font-mono mt-0.5">
                              <span>باركود: {prod.barcode || '-'}</span>
                              <span>المخزن: <strong className={prod.quantity > 0 ? 'text-emerald-400' : 'text-rose-400'}>{prod.quantity} قطعة</strong></span>
                              {hasSet && <span className="text-purple-400 font-bold">سيت ({prod.itemsPerSet} ق)</span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Option 1: Add Piece */}
                            <button
                              type="button"
                              onClick={() => handleAddProduct(prod, 'piece')}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500 text-amber-400 hover:text-slate-950 font-bold text-[11px] transition-all flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{hasSet ? 'إضافة قطعة' : 'إضافة'}</span>
                              <span className="font-mono">({formatMoney(prod.sellingPrice)})</span>
                            </button>

                            {/* Option 2: Add Set (if product has set) */}
                            {hasSet && (
                              <button
                                type="button"
                                onClick={() => handleAddProduct(prod, 'set')}
                                className="px-2.5 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500 text-purple-300 hover:text-white font-bold text-[11px] transition-all flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                <span>إضافة سيت</span>
                                <span className="font-mono">({formatMoney(prod.sellingPrice * prod.itemsPerSet)})</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Invoice Items Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className={`text-xs font-extrabold flex items-center gap-1.5 ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                <Layers className="w-4 h-4 text-amber-500" />
                <span>مواد الفاتورة الحالية ({items.length} مادة):</span>
              </span>
              <span className="text-[11px] text-amber-400 font-mono font-bold">
                مجموع المواد: {formatMoney(computedSubtotal)}
              </span>
            </div>

            <div className={`rounded-2xl border overflow-hidden ${
              darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-white'
            }`}>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className={`border-b font-extrabold ${
                      darkMode ? 'border-slate-800 bg-slate-900 text-slate-400' : 'border-slate-200 bg-slate-100 text-slate-700'
                    }`}>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">اسم المادة</th>
                      <th className="py-2.5 px-3 text-center">نوع الوحدة</th>
                      <th className="py-2.5 px-3 text-center">سعر البيع للوحدة</th>
                      <th className="py-2.5 px-3 text-center">الكمية المباعة</th>
                      <th className="py-2.5 px-3 text-center">المجموع</th>
                      <th className="py-2.5 px-3 text-center">حذف</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y font-semibold ${darkMode ? 'divide-slate-800/60' : 'divide-slate-200'}`}>
                    {isLoadingItems ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400">
                          جاري تحميل مواد الفاتورة...
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-rose-400 font-bold">
                          تم حذف كافة المواد من الفاتورة. يرجى إضافة مادة واحدة على الأقل قبل الحفظ.
                        </td>
                      </tr>
                    ) : (
                      items.map((item, idx) => {
                        const lineTotal = (Number(item.sellPrice) || 0) * (Number(item.quantity) || 0);
                        const hasSet = (item.itemsPerSet || 1) > 1;
                        const prod = productsMap[item.productId] || productsMap[item.barcode];

                        return (
                          <tr key={item.id || idx} className="hover:bg-amber-500/5 transition-colors">
                            {/* Row Index */}
                            <td className="py-2.5 px-3 font-mono text-slate-400 text-[11px]">{idx + 1}</td>

                            {/* Item Name & Details */}
                            <td className="py-2.5 px-3 max-w-[220px]">
                              <div className="font-extrabold truncate">{item.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                                <span>{item.barcode || 'بدون باركود'}</span>
                                {prod && (
                                  <span className="text-slate-500">
                                    (المخزن: {prod.quantity} ق)
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Unit Type (Piece vs Set toggle) */}
                            <td className="py-2.5 px-3 text-center">
                              {hasSet ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleUnit(idx)}
                                  className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold transition-all border ${
                                    item.unitType === 'set'
                                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 hover:bg-purple-500/30'
                                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                                  }`}
                                  title="اضغط للتبديل بين البيع بالقطعة أو بالسيت الكامل"
                                >
                                  {item.unitType === 'set' ? `سيت (${item.itemsPerSet} ق)` : 'قطعة مفردة'}
                                </button>
                              ) : (
                                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                                  darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                                }`}>
                                  قطعة
                                </span>
                              )}
                            </td>

                            {/* Unit Selling Price Input */}
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  step="250"
                                  value={item.sellPrice}
                                  onChange={(e) => handlePriceChange(idx, e.target.value)}
                                  className={`w-24 px-2 py-1 text-center font-mono font-bold rounded-lg border outline-none ${
                                    darkMode ? 'bg-slate-800 border-slate-700 text-amber-400 focus:border-amber-500' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                                  }`}
                                />
                                <span className="text-[10px] text-slate-400">د.ع</span>
                              </div>
                            </td>

                            {/* Quantity Controls */}
                            <td className="py-2.5 px-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleQuantityChange(idx, -1)}
                                  disabled={item.quantity <= 1}
                                  className={`p-1 rounded-lg border transition-all ${
                                    item.quantity <= 1 
                                      ? 'opacity-40 cursor-not-allowed' 
                                      : darkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-800'
                                  }`}
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>

                                <input
                                  type="number"
                                  min="1"
                                  value={item.quantity}
                                  onChange={(e) => handleDirectQuantityInput(idx, e.target.value)}
                                  className={`w-14 px-1 py-1 text-center font-mono font-bold rounded-lg border outline-none ${
                                    darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-amber-500'
                                  }`}
                                />

                                <button
                                  type="button"
                                  onClick={() => handleQuantityChange(idx, 1)}
                                  className={`p-1 rounded-lg border transition-all ${
                                    darkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-800'
                                  }`}
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>

                            {/* Line Total */}
                            <td className="py-2.5 px-3 text-center font-mono font-black text-amber-400">
                              {formatMoney(lineTotal)}
                            </td>

                            {/* Delete Action */}
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(idx)}
                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-colors"
                                title="حذف المادة من الفاتورة وإعادتها للمخزن"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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

          {/* Financial Adjustments Grid (Discount, Delivery, Paid/Debt) */}
          <div className={`p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-3 gap-4 ${
            darkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            {/* Discount */}
            <div className="space-y-1">
              <label className={`text-[11px] font-bold flex items-center justify-between ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                <span>الخصم الممنوح:</span>
                <span className="text-amber-400 font-mono text-[10px]">{formatMoney(discountVal)}</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="250"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-white border-slate-300 text-slate-900 focus:border-amber-500'
                  }`}
                />
                <span className="absolute left-3 top-2.5 text-[10px] text-slate-400 font-bold">د.ع</span>
              </div>
            </div>

            {/* Delivery Fee */}
            <div className="space-y-1">
              <label className={`text-[11px] font-bold flex items-center justify-between ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-cyan-400" />
                  <span>أجور التوصيل:</span>
                </span>
                <span className="text-cyan-400 font-mono text-[10px]">{formatMoney(deliveryFeeVal)}</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-cyan-500' : 'bg-white border-slate-300 text-slate-900 focus:border-cyan-500'
                  }`}
                />
                <span className="absolute left-3 top-2.5 text-[10px] text-slate-400 font-bold">د.ع</span>
              </div>
            </div>

            {/* Paid / Debt Amount (Active only if paymentType === 'debt') */}
            <div className="space-y-1">
              <label className={`text-[11px] font-bold flex items-center justify-between ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                <span>{paymentType === 'debt' ? 'المبلغ المسدد نقداً:' : 'المبلغ المدفوع بالكامل:'}</span>
                {paymentType === 'debt' && (
                  <span className="text-rose-400 font-mono text-[10px]">
                    الدين المتبقي: {formatMoney(Math.max(0, newFinalAmount - Number(paidAmount || 0)))}
                  </span>
                )}
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="500"
                  disabled={paymentType === 'cash'}
                  value={paymentType === 'cash' ? newFinalAmount : paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-mono font-bold border outline-none ${
                    paymentType === 'cash' 
                      ? 'opacity-70 cursor-not-allowed bg-slate-800/40 border-slate-700/60 text-slate-300' 
                      : darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-white border-slate-300 text-slate-900 focus:border-amber-500'
                  }`}
                />
                <span className="absolute left-3 top-2.5 text-[10px] text-slate-400 font-bold">د.ع</span>
              </div>
            </div>
          </div>

          {/* Live Financial Comparison Card (فرق المبلغ الإجمالي وموقف الصندوق) */}
          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            amountDifference > 0
              ? darkMode ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-emerald-50 border-emerald-200'
              : amountDifference < 0
              ? darkMode ? 'bg-cyan-500/10 border-cyan-500/30' : 'bg-cyan-50 border-cyan-200'
              : darkMode ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-100 border-slate-200'
          }`}>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black">مقارنة القيمة الإجمالية للفاتورة:</span>
                <span className="font-mono text-xs text-slate-400 line-through">
                  {formatMoney(originalFinalAmount)}
                </span>
                <span className="text-slate-400">⬅️</span>
                <span className="font-mono font-black text-sm text-amber-400">
                  {formatMoney(newFinalAmount)}
                </span>
              </div>
              <p className="text-[11px] font-bold flex items-center gap-1.5">
                {amountDifference > 0 ? (
                  <>
                    <ArrowUpRight className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-400">
                      مبلغ إضافي مطلوب من الزبون: <strong>+{formatMoney(amountDifference)}</strong> (يدخل الصندوق / يُضاف للدين)
                    </span>
                  </>
                ) : amountDifference < 0 ? (
                  <>
                    <ArrowDownLeft className="w-4 h-4 text-cyan-400" />
                    <span className="text-cyan-400">
                      مبلغ مسترجع للزبون: <strong>{formatMoney(amountDifference)}</strong> (يخرج من الصندوق / يُخفض من الدين)
                    </span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 text-slate-400" />
                    <span className="text-slate-400">
                      المجموع الكلي مطابق للفاتورة السابقة (لا يوجد فارق مالي في الصندوق)
                    </span>
                  </>
                )}
              </p>
            </div>

            {/* Note / Edit Reason */}
            <div className="sm:w-64">
              <input
                type="text"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="سبب التعديل (اختياري)..."
                className={`w-full px-3 py-1.5 rounded-xl text-xs font-bold border outline-none ${
                  darkMode ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className={`px-5 py-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-shrink-0 ${
          darkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <span>عدد المواد: <strong className="text-white font-mono">{items.length}</strong></span>
            <span>•</span>
            <span>المجموع النهائي: <strong className="text-amber-400 font-mono text-sm">{formatMoney(newFinalAmount)}</strong></span>
          </div>

          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className={`px-4 py-2 rounded-xl border text-xs font-bold transition-all ${
                darkMode ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
              }`}
            >
              إلغاء
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || items.length === 0}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 flex items-center gap-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'جاري حفظ التعديل وتسوية المخزون...' : 'حفظ التعديلات وتسوية المخزون'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
