import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Search, 
  ShoppingCart, 
  Trash2, 
  Plus, 
  Minus, 
  DollarSign, 
  CreditCard, 
  User, 
  Check, 
  Barcode as BarcodeIcon,
  Tag,
  Printer,
  Sparkles,
  Package,
  Layers,
  ToggleLeft,
  ToggleRight,
  Truck,
  Calendar,
  FileText,
  AlertTriangle,
  Edit3,
  RotateCcw
} from 'lucide-react';

export default function POS({ 
  products = [], 
  customers = [], 
  onCompleteSale, 
  onOpenPrintModal, 
  darkMode 
}) {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('zojajiyat_pos_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Persist cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('zojajiyat_pos_cart', JSON.stringify(cart));
    } catch (e) {
      console.error('Failed to save POS cart to localStorage', e);
    }
  }, [cart]);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerNameInput, setCustomerNameInput] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState('0');
  const [paymentType, setPaymentType] = useState('cash'); // 'cash' | 'debt'
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [taxRateInput, setTaxRateInput] = useState('0');

  // Fast Set / Piece Global Default Mode ('piece' | 'set')
  const [globalSellUnit, setGlobalSellUnit] = useState('piece');
  
  const barcodeInputRef = useRef(null);

  // Play audio beep when adding product via scanner
  const playBeep = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // 880Hz pitch
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch (e) {
      // Audio not permitted or supported
    }
  };

  // Categories
  const categories = useMemo(() => {
    const set = new Set(products.map(p => p.category).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [products]);

  // Filtered Products Grid
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchSearch = (p.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (p.barcode || '').includes(searchTerm);
      const matchCat = selectedCategory === 'all' || p.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [products, searchTerm, selectedCategory]);

  // Auto add on barcode scan (exact match)
  const handleBarcodeKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const code = searchTerm.trim();
      if (!code) return;
      const found = products.find(p => p.barcode === code);
      if (found) {
        addToCart(found);
        setSearchTerm('');
      }
    }
  };

  // Helper: calculate total physical pieces of a product currently in cart
  const getPhysicalPiecesInCart = (currentCart, productId) => {
    return currentCart
      .filter(item => item.productId === productId)
      .reduce((sum, item) => {
        const inSet = Math.max(1, Number(item.itemsPerSet) || 1);
        return sum + (item.unitType === 'set' ? (item.cartQty * inSet) : item.cartQty);
      }, 0);
  };

  // Add Product to Cart
  const addToCart = (product, forcedUnitType = null) => {
    if (product.quantity <= 0) {
      alert(`المادة "${product.name}" نفدت من المخزون!`);
      return;
    }

    const itemsInSet = Math.max(1, Number(product.itemsPerSet) || 1);
    // Determine unit type to use
    const unitType = forcedUnitType || ((itemsInSet > 1 && globalSellUnit === 'set') ? 'set' : 'piece');
    const isSet = unitType === 'set' && itemsInSet > 1;
    const piecesNeeded = isSet ? itemsInSet : 1;

    setCart(prev => {
      const currentlyUsed = getPhysicalPiecesInCart(prev, product.id);
      if (currentlyUsed + piecesNeeded > product.quantity) {
        alert(`لا يمكنك إضافة المزيد! الرصيد المتبقي في المخزن هو ${product.quantity - currentlyUsed} قطعة فقط.`);
        return prev;
      }

      // Check if same product with same unitType is already in cart
      const existingIndex = prev.findIndex(item => item.productId === product.id && item.unitType === unitType);

      const unitSellingPrice = isSet ? (Number(product.sellingPrice) * itemsInSet) : Number(product.sellingPrice);

      playBeep();

      if (existingIndex > -1) {
        const updated = [...prev];
        const currentItem = updated[existingIndex];
        const newQty = currentItem.cartQty + 1;
        updated[existingIndex] = {
          ...currentItem,
          cartQty: newQty,
          lineUnitPrice: unitSellingPrice,
          total: newQty * unitSellingPrice,
        };
        return updated;
      } else {
        const newCartItem = {
          cartItemId: `${product.id}-${unitType}-${Date.now()}`,
          productId: product.id,
          name: product.name,
          barcode: product.barcode,
          category: product.category,
          unitType, // 'piece' | 'set'
          itemsPerSet: itemsInSet,
          purchasePrice: product.purchasePrice, // base piece buy price
          partnerAmount: product.partnerAmount || 0,
          partnerAmountType: product.partnerAmountType || 'per_piece',
          basePieceSellPrice: product.sellingPrice,
          lineUnitPrice: unitSellingPrice,
          cartQty: 1,
          total: unitSellingPrice,
          maxStockPieces: product.quantity,
        };
        return [...prev, newCartItem];
      }
    });
  };

  // Set unit type directly (set | piece) for a specific item in cart
  const setCartItemUnit = (cartItemId, newUnit) => {
    setCart(prev => {
      const target = prev.find(i => i.cartItemId === cartItemId);
      if (!target || target.unitType === newUnit) return prev;

      const itemsInSet = Math.max(1, Number(target.itemsPerSet) || 1);
      if (itemsInSet <= 1 && newUnit === 'set') return prev;

      const isSet = newUnit === 'set';
      const piecesPerUnit = isSet ? itemsInSet : 1;

      // Calculate other items piece consumption
      const otherPieces = prev
        .filter(i => i.productId === target.productId && i.cartItemId !== cartItemId)
        .reduce((sum, i) => sum + (i.unitType === 'set' ? (i.cartQty * (i.itemsPerSet || 1)) : i.cartQty), 0);

      if (otherPieces + (target.cartQty * piecesPerUnit) > target.maxStockPieces) {
        alert(`لا يتوفر رصيد كافٍ في المخزن للتحويل إلى ${isSet ? 'سيت' : 'قطع'} بنفس العدد! المتوفر بالمخزن: ${target.maxStockPieces - otherPieces} قطعة.`);
        return prev;
      }

      const unitSellingPrice = isSet ? (Number(target.basePieceSellPrice) * itemsInSet) : Number(target.basePieceSellPrice);

      return prev.map(item => {
        if (item.cartItemId === cartItemId) {
          return {
            ...item,
            unitType: newUnit,
            lineUnitPrice: unitSellingPrice,
            total: item.cartQty * unitSellingPrice,
          };
        }
        return item;
      });
    });
  };

  // Toggle unit type for a specific item in cart
  const toggleCartItemUnit = (cartItemId) => {
    const item = cart.find(i => i.cartItemId === cartItemId);
    if (!item) return;
    const targetUnit = item.unitType === 'set' ? 'piece' : 'set';
    setCartItemUnit(cartItemId, targetUnit);
  };

  // Update Cart Quantity
  const updateCartQty = (cartItemId, delta) => {
    setCart(prev => {
      const target = prev.find(i => i.cartItemId === cartItemId);
      if (!target) return prev;

      const newQty = target.cartQty + delta;
      if (newQty <= 0) {
        return prev.filter(i => i.cartItemId !== cartItemId);
      }

      const itemsInSet = Math.max(1, Number(target.itemsPerSet) || 1);
      const isSet = target.unitType === 'set';
      const pieceFactor = isSet ? itemsInSet : 1;

      // Calculate total pieces consumed by other lines of same product
      const otherPieces = prev
        .filter(i => i.productId === target.productId && i.cartItemId !== cartItemId)
        .reduce((sum, i) => sum + (i.unitType === 'set' ? (i.cartQty * (i.itemsPerSet || 1)) : i.cartQty), 0);

      const totalPiecesNeeded = otherPieces + (newQty * pieceFactor);
      if (totalPiecesNeeded > target.maxStockPieces) {
        alert(`الكمية المتوفرة في المخزن لا تكفي! الرصيد المتبقي هو ${target.maxStockPieces - otherPieces} قطعة.`);
        return prev;
      }

      return prev.map(item => {
        if (item.cartItemId === cartItemId) {
          return {
            ...item,
            cartQty: newQty,
            total: newQty * item.lineUnitPrice,
          };
        }
        return item;
      });
    });
  };

  // Update Custom Selling Price for a Cart Item
  const updateCartItemPrice = (cartItemId, newPriceVal) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.cartItemId === cartItemId) {
          const numericPrice = Math.max(0, Number(newPriceVal) || 0);
          return {
            ...item,
            lineUnitPrice: numericPrice,
            rawPriceInput: newPriceVal,
            total: item.cartQty * numericPrice,
            isCustomPrice: true,
          };
        }
        return item;
      });
    });
  };

  // Reset Selling Price to Default Catalog Price
  const resetCartItemPrice = (cartItemId) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.cartItemId === cartItemId) {
          const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
          const isSet = item.unitType === 'set';
          const defaultPrice = isSet ? (Number(item.basePieceSellPrice) * itemsInSet) : Number(item.basePieceSellPrice);
          return {
            ...item,
            lineUnitPrice: defaultPrice,
            rawPriceInput: undefined,
            total: item.cartQty * defaultPrice,
            isCustomPrice: false,
          };
        }
        return item;
      });
    });
  };

  // Remove from Cart
  const removeFromCart = (cartItemId) => {
    setCart(prev => prev.filter(item => item.cartItemId !== cartItemId));
  };

  // Clear Cart
  const clearCart = () => {
    setCart([]);
    try {
      localStorage.removeItem('zojajiyat_pos_cart');
    } catch (e) {
      console.error(e);
    }
    setPaidAmountInput('');
    setDiscountInput('0');
    setDeliveryFeeInput('0');
    setCustomerNameInput('');
    setSelectedCustomerId('');
    setInvoiceDate(new Date().toISOString().split('T')[0]);
  };

  // Computations
  const subtotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.total, 0);
  }, [cart]);

  const discountVal = Math.max(0, Number(discountInput) || 0);
  const taxVal = ((Math.max(0, subtotal - discountVal)) * (Number(taxRateInput) || 0)) / 100;
  const deliveryFeeVal = Math.max(0, Number(deliveryFeeInput) || 0);
  const itemsGrandTotal = Math.max(0, subtotal - discountVal + taxVal);
  const grandTotal = itemsGrandTotal + deliveryFeeVal;

  const paidVal = paidAmountInput !== '' ? Number(paidAmountInput) : (paymentType === 'cash' ? grandTotal : 0);
  const remainingDebt = paymentType === 'debt' ? Math.max(0, grandTotal - paidVal) : 0;

  // Total Cost of items in cart (for Profit Calculation including fixed partner amount)
  const totalCost = useMemo(() => {
    return cart.reduce((acc, item) => {
      const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
      const isSet = item.unitType === 'set';
      const buyPrice = isSet ? (Number(item.purchasePrice || 0) * itemsInSet) : Number(item.purchasePrice || 0);

      const rawPartner = Number(item.partnerAmount || 0);
      const pType = item.partnerAmountType === 'per_set' ? 'per_set' : 'per_piece';

      let partnerShare = 0;
      if (pType === 'per_set') {
        partnerShare = isSet ? rawPartner : (itemsInSet > 0 ? (rawPartner / itemsInSet) : rawPartner);
      } else {
        partnerShare = isSet ? (rawPartner * itemsInSet) : rawPartner;
      }

      const unitCost = buyPrice + partnerShare;
      return acc + (unitCost * item.cartQty);
    }, 0);
  }, [cart]);

  const netProfit = Math.max(0, itemsGrandTotal - totalCost);

  // Complete Sale
  const handleCheckout = async () => {
    if (cart.length === 0) return alert('السلة فارغة! يرجى إضافة مواد للبيع.');

    if (paymentType === 'debt' && !selectedCustomerId && !customerNameInput.trim()) {
      return alert('يرجى اختيار أو كتابة اسم العميل لتقييد عملية البيع بالدين.');
    }

    const selectedCust = customers.find(c => c.id === Number(selectedCustomerId));
    const finalCustomerName = customerNameInput.trim() || (selectedCust ? selectedCust.name : 'زبون نقدي');
    const finalInvoiceDate = invoiceDate || new Date().toISOString().split('T')[0];

    const saleInvoice = {
      invoiceNumber: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      date: finalInvoiceDate,
      invoiceDate: finalInvoiceDate,
      InvoiceDate: finalInvoiceDate,
      timestamp: Date.now(),
      customerId: selectedCust ? selectedCust.id : null,
      customerName: finalCustomerName,
      CustomerName: finalCustomerName,
      deliveryFee: deliveryFeeVal,
      DeliveryFee: deliveryFeeVal,
      paymentType,
      items: cart.map(i => {
        const itemsInSet = Math.max(1, Number(i.itemsPerSet) || 1);
        const isSet = i.unitType === 'set';
        const pieceBuy = Number(i.purchasePrice || 0);
        const pieceSell = Number(i.basePieceSellPrice || i.sellingPrice || 0);
        const unitBuyPrice = isSet ? (pieceBuy * itemsInSet) : pieceBuy;
        const unitSellPrice = isSet ? (pieceSell * itemsInSet) : pieceSell;

        const rawPartner = Number(i.partnerAmount || 0);
        const pType = i.partnerAmountType === 'per_set' ? 'per_set' : 'per_piece';

        let partnerShare = 0;
        if (pType === 'per_set') {
          partnerShare = isSet ? rawPartner : (itemsInSet > 0 ? (rawPartner / itemsInSet) : rawPartner);
        } else {
          partnerShare = isSet ? (rawPartner * itemsInSet) : rawPartner;
        }

        const unitCost = unitBuyPrice + partnerShare;

        const unitLabel = isSet ? `(سيت - ${itemsInSet} قطعة)` : (itemsInSet > 1 ? `(قطعة مفردة)` : '');
        const fullName = unitLabel ? `${i.name} ${unitLabel}` : i.name;

        return {
          productId: i.productId,
          name: fullName,
          baseName: i.name,
          unitLabel,
          barcode: i.barcode,
          unitType: i.unitType,
          itemsPerSet: itemsInSet,
          quantity: i.cartQty,
          pieceBuyPrice: pieceBuy,
          pieceSellPrice: pieceSell,
          buyPrice: unitBuyPrice,
          partnerAmount: partnerShare,
          partnerAmountType: pType,
          totalPartnerAmount: partnerShare * i.cartQty,
          costPerUnit: unitCost,
          unitCost: unitCost,
          sellingPrice: unitSellPrice,
          unitSellPrice: unitSellPrice,
          total: unitSellPrice * i.cartQty,
          itemProfit: (unitSellPrice - unitCost) * i.cartQty,
        };
      }),
      subtotal,
      discount: discountVal,
      tax: taxVal,
      deliveryFee: deliveryFeeVal,
      DeliveryFee: deliveryFeeVal,
      totalAmount: grandTotal,
      finalAmount: grandTotal,
      totalCost,
      netProfit,
      paidAmount: paidVal,
      remainingDebt,
    };

    try {
      const savedSale = await onCompleteSale(saleInvoice);

      // Prompt Print Modal
      onOpenPrintModal(savedSale || saleInvoice);

      // Reset Cart
      clearCart();
    } catch (err) {
      console.error('POS Checkout error:', err);
    }
  };

  // Keyboard Shortcuts (F9 for Checkout, F4 for Set/Piece Default Mode)
  useEffect(() => {
    const handleGlobalKeys = (e) => {
      if (e.key === 'F9') {
        e.preventDefault();
        handleCheckout();
      }
      if (e.key === 'F4') {
        e.preventDefault();
        setGlobalSellUnit(prev => prev === 'piece' ? 'set' : 'piece');
      }
    };
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [cart, grandTotal, paymentType, selectedCustomerId, paidVal]);

  return (
    <div className="p-3 md:p-4 h-[calc(100vh-4rem)] overflow-hidden w-full flex flex-col md:flex-row gap-4">
      {/* LEFT COLUMN: Products Grid & Search */}
      <div className="flex-1 flex flex-col space-y-4 overflow-hidden">
        {/* Search Bar and Fast Set/Piece Mode Selector */}
        <div className={`p-4 rounded-3xl border flex flex-wrap items-center justify-between gap-3 ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute right-4 top-3.5 text-slate-400" />
            <input
              ref={barcodeInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleBarcodeKeyDown}
              placeholder="امسح الباركود مباشرة هنا أو ابحث باسم المادة (Enter للاضافة)..."
              autoFocus
              className={`w-full pr-11 pl-4 py-2.5 rounded-2xl text-xs font-semibold border outline-none transition-all ${
                darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
              }`}
            />
          </div>

          {/* FAST SET / PIECE TOGGLE BUTTON (FEATURE REQ 3) */}
          <div className="flex items-center gap-2">
            <div className={`p-1 rounded-2xl flex items-center gap-1 shadow-inner border ${
              darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => setGlobalSellUnit('piece')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  globalSellUnit === 'piece'
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                    : darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="البيع الافتراضي بالقطعة الفردية"
              >
                <span>🧩 بيع بالقطعة</span>
              </button>
              <button
                type="button"
                onClick={() => setGlobalSellUnit('set')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  globalSellUnit === 'set'
                    ? 'bg-purple-600 text-white font-black shadow-md'
                    : darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="البيع الافتراضي بالسيت الكامل"
              >
                <span>📦 بيع بالسيت</span>
              </button>
            </div>
            <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">(F4)</span>
          </div>
        </div>

        {/* Categories Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : darkMode
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {cat === 'all' ? 'جميع المواد' : cat}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
          {filteredProducts.map(p => {
            const itemsInSet = Math.max(1, Number(p.itemsPerSet) || 1);
            const hasSet = itemsInSet > 1;
            const pAmount = Number(p.partnerAmount || 0);

            return (
              <div
                key={p.id}
                onClick={() => addToCart(p)}
                className={`p-3.5 rounded-3xl border cursor-pointer transition-all duration-200 flex flex-col justify-between hover:scale-[1.02] active:scale-95 ${
                  p.quantity <= 0 ? 'opacity-40 grayscale cursor-not-allowed' : ''
                } ${
                  darkMode 
                    ? 'bg-slate-900/90 border-slate-800 hover:border-amber-500/50' 
                    : 'bg-white border-slate-200 hover:border-amber-500/50 shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                      darkMode ? 'bg-slate-800/60 text-slate-400' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {p.category}
                    </span>
                    {hasSet && (
                      <span className="px-1.5 py-0.5 rounded-md bg-purple-500/20 text-purple-300 text-[9px] font-black border border-purple-500/30">
                        سيت {itemsInSet} ق
                      </span>
                    )}
                  </div>
                  <h4 className={`font-extrabold text-xs mt-2 leading-snug line-clamp-2 ${
                    darkMode ? 'text-slate-100' : 'text-slate-900'
                  }`}>
                    {p.name}
                  </h4>
                </div>

                <div className={`mt-3 pt-2 border-t space-y-1 ${
                  darkMode ? 'border-slate-800/40' : 'border-slate-100'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-amber-400 text-xs">
                      {Number(p.sellingPrice).toLocaleString('en-US')} د.ع
                    </span>
                    <span className={`text-[10px] font-bold ${p.quantity <= 5 ? 'text-rose-400' : darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      المتوفر: {p.quantity} ق
                    </span>
                  </div>

                  {/* Fast direct buttons on product card if it is a set */}
                  {hasSet && (
                    <div className="flex items-center gap-1 pt-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => addToCart(p, 'piece')}
                        className={`flex-1 py-1 rounded-lg text-[10px] font-bold text-center transition-colors ${
                          darkMode ? 'bg-slate-800 hover:bg-slate-750 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        قطعة
                      </button>
                      <button
                        type="button"
                        onClick={() => addToCart(p, 'set')}
                        className="flex-1 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-[10px] font-black text-purple-200 text-center"
                      >
                        سيت ({(Number(p.sellingPrice) * itemsInSet).toLocaleString('en-US')})
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT COLUMN: POS Cart & Checkout Panel (40%) */}
      <div className={`w-full md:w-[430px] rounded-3xl border flex flex-col overflow-hidden ${
        darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        {/* Cart Header */}
        <div className={`p-4 border-b flex items-center justify-between ${
          darkMode ? 'border-slate-800' : 'border-slate-200'
        }`}>
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-amber-500" />
            <h3 className={`font-extrabold text-sm ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
              سلة المبيعات ({cart.length})
            </h3>
          </div>
          {cart.length > 0 && (
            <button
              onClick={clearCart}
              className="text-xs font-bold text-rose-500 hover:underline flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>تفريغ السلة</span>
            </button>
          )}
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
              <ShoppingCart className="w-12 h-12 text-slate-600 mb-3" />
              <p className="font-bold text-xs">السلة فارغة حالياً</p>
              <p className="text-[11px] text-slate-500 mt-1">امسح الباركود أو اضغط على مادة لإضافتها</p>
            </div>
          ) : (
            cart.map(item => {
              const isSet = item.unitType === 'set';
              const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
              const canToggle = itemsInSet > 1;

              // Calculate default catalog selling price
              const defaultSellingPrice = isSet ? (Number(item.basePieceSellPrice) * itemsInSet) : Number(item.basePieceSellPrice);

              // Calculate unit cost to detect below-cost selling
              const rawPartner = Number(item.partnerAmount || 0);
              const pType = item.partnerAmountType === 'per_set' ? 'per_set' : 'per_piece';
              let partnerShare = 0;
              if (pType === 'per_set') {
                partnerShare = isSet ? rawPartner : (itemsInSet > 0 ? (rawPartner / itemsInSet) : rawPartner);
              } else {
                partnerShare = isSet ? (rawPartner * itemsInSet) : rawPartner;
              }
              const unitBuyCost = isSet ? (Number(item.purchasePrice || 0) * itemsInSet) : Number(item.purchasePrice || 0);
              const totalUnitCost = unitBuyCost + partnerShare;
              const isBelowCost = Number(item.lineUnitPrice) < totalUnitCost;

              return (
                <div
                  key={item.cartItemId}
                  className={`p-3 rounded-2xl border space-y-2.5 transition-all ${
                    isBelowCost
                      ? 'bg-rose-950/20 border-rose-500/50 shadow-sm'
                      : darkMode 
                      ? 'bg-slate-800/60 border-slate-700/60' 
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className={`font-bold text-xs leading-snug ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>{item.name}</h4>
                          {isSet && (
                            <span className="text-[10px] text-purple-400 font-extrabold font-mono">
                              (سيت - {itemsInSet} قطعة)
                            </span>
                          )}
                          {!isSet && itemsInSet > 1 && (
                            <span className={`text-[10px] font-bold ${darkMode ? 'text-amber-300/80' : 'text-amber-700'}`}>
                              (قطعة مفردة)
                            </span>
                          )}
                        </div>

                        {/* Interactive Item-Level Unit Switch: [ 🧩 قطعة ] / [ 📦 سيت ] */}
                        {canToggle ? (
                          <div className={`flex items-center gap-1 p-1 rounded-xl border w-fit ${
                            darkMode ? 'bg-slate-900/90 border-slate-700/80' : 'bg-slate-200/80 border-slate-300'
                          }`}>
                            <button
                              type="button"
                              onClick={() => setCartItemUnit(item.cartItemId, 'piece')}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                                !isSet
                                  ? 'bg-amber-500 text-slate-950 shadow-sm scale-[1.02]'
                                  : darkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              🧩 قطعة
                            </button>
                            <button
                              type="button"
                              onClick={() => setCartItemUnit(item.cartItemId, 'set')}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                                isSet
                                  ? 'bg-purple-600 text-white shadow-sm scale-[1.02]'
                                  : darkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              📦 سيت ({itemsInSet} ق)
                            </button>
                          </div>
                        ) : (
                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold w-fit ${
                            darkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-600'
                          }`}>
                            🧩 قطعة مفردة
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => removeFromCart(item.cartItemId)}
                      className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                      title="حذف من السلة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Editable Selling Price Section */}
                  <div className={`pt-2 border-t space-y-1.5 ${darkMode ? 'border-slate-700/40' : 'border-slate-200'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <label className={`text-[11px] font-extrabold flex items-center gap-1 whitespace-nowrap ${
                        darkMode ? 'text-slate-300' : 'text-slate-700'
                      }`}>
                        <DollarSign className="w-3.5 h-3.5 text-amber-500" />
                        <span>سعر البيع ({isSet ? 'للسيت' : 'للقطعة'}):</span>
                      </label>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.rawPriceInput !== undefined ? item.rawPriceInput : item.lineUnitPrice}
                          onChange={(e) => updateCartItemPrice(item.cartItemId, e.target.value)}
                          className={`w-28 px-2.5 py-1 rounded-xl text-xs font-mono font-black text-center border outline-none transition-all ${
                            isBelowCost
                              ? 'bg-rose-500/10 border-rose-500 text-rose-400 focus:ring-1 focus:ring-rose-500'
                              : item.isCustomPrice
                              ? 'bg-amber-500/10 border-amber-500 text-amber-400 focus:ring-1 focus:ring-amber-500'
                              : darkMode
                              ? 'bg-slate-900 border-slate-700 text-slate-200 focus:border-amber-500'
                              : 'bg-white border-slate-300 text-slate-900 focus:border-amber-500'
                          }`}
                        />
                        <span className="text-[11px] text-slate-400 font-bold">د.ع</span>
                      </div>
                    </div>

                    {/* Custom Price Indicator & Reset Button */}
                    {item.isCustomPrice && (
                      <div className="flex items-center justify-between text-[10px] px-1">
                        <span className="text-amber-400 font-bold flex items-center gap-1">
                          <Edit3 className="w-3 h-3" />
                          <span>سعر مخصص (الأصلي: {defaultSellingPrice.toLocaleString('en-US')})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => resetCartItemPrice(item.cartItemId)}
                          className="text-slate-400 hover:text-amber-400 font-bold underline transition-colors flex items-center gap-0.5"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>استعادة</span>
                        </button>
                      </div>
                    )}

                    {/* Below-Cost Warning Alert */}
                    {isBelowCost && (
                      <div className="flex items-center gap-1.5 text-[10px] text-rose-400 font-extrabold bg-rose-500/10 border border-rose-500/30 px-2.5 py-1 rounded-xl animate-pulse">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                        <span>⚠️ تنبيه: السعر أقل من تكلفة الشراء ({totalUnitCost.toLocaleString('en-US')} د.ع)!</span>
                      </div>
                    )}
                  </div>

                  {/* Quantity Counter & Line Total */}
                  <div className={`flex items-center justify-between pt-2 border-t text-xs ${
                    darkMode ? 'border-slate-700/40' : 'border-slate-200'
                  }`}>
                    <div className="flex flex-col">
                      <span className="text-[11px] text-slate-400 font-semibold">
                        المجموع: <strong className="text-amber-400 font-mono text-xs">{item.total.toLocaleString('en-US')} د.ع</strong>
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        ({isSet ? item.cartQty * itemsInSet : item.cartQty} قطعة مخصومة)
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateCartQty(item.cartItemId, -1)}
                        className={`p-1 rounded-lg ${
                          darkMode ? 'bg-slate-700 hover:bg-slate-600 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                        }`}
                        title="تقليل الكمية"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className={`w-7 text-center font-black text-xs font-mono ${darkMode ? 'text-white' : 'text-slate-900'}`}>{item.cartQty}</span>
                      <button
                        onClick={() => updateCartQty(item.cartItemId, 1)}
                        className={`p-1 rounded-lg ${
                          darkMode ? 'bg-slate-700 hover:bg-slate-600 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                        }`}
                        title="زيادة الكمية"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Customer & Invoice Details Options */}
        <div className={`p-4 border-t space-y-3 overflow-y-auto ${
          darkMode ? 'border-slate-800 bg-slate-950/30' : 'border-slate-200 bg-slate-50'
        }`}>
          {/* Payment Type Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setPaymentType('cash')}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                paymentType === 'cash'
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md'
                  : darkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>نقدي (Cash)</span>
            </button>

            <button
              onClick={() => setPaymentType('debt')}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                paymentType === 'debt'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                  : darkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>آجل (دين)</span>
            </button>
          </div>

          {/* Customer Name & Delivery Receipt Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className={`text-[11px] font-bold flex items-center gap-1 ${
                darkMode ? 'text-slate-300' : 'text-slate-700'
              }`}>
                <User className="w-3.5 h-3.5 text-amber-500" />
                <span>اسم الزبون / رقم وصل التوصيل:</span>
                {paymentType === 'debt' && <span className="text-rose-500 font-bold">* (مطلوب)</span>}
              </label>
              <span className="text-[10px] text-slate-500">اختياري للزبائن النقديين</span>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={customerNameInput}
                onChange={(e) => setCustomerNameInput(e.target.value)}
                placeholder="مثال: أحمد علي / وصل #402 (افتراضي: زبون نقدي)"
                className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold border outline-none transition-all ${
                  darkMode 
                    ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-amber-500' 
                    : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
                }`}
              />

              {/* Quick Pick From Saved Customers */}
              {customers.length > 0 && (
                <select
                  value={selectedCustomerId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedCustomerId(val);
                    if (val) {
                      const found = customers.find(c => c.id === Number(val));
                      if (found) {
                        setCustomerNameInput(found.name);
                      }
                    }
                  }}
                  className={`w-28 px-2 py-2 rounded-xl text-[11px] font-bold border outline-none cursor-pointer ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
                  }`}
                  title="اختيار سريع من سجل العملاء"
                >
                  <option value="">سجل العملاء...</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Invoice Date & Delivery Fee Fields */}
          <div className="grid grid-cols-2 gap-2">
            {/* Invoice Date Picker */}
            <div className="space-y-1">
              <label className={`text-[10px] font-bold flex items-center gap-1 ${
                darkMode ? 'text-slate-300' : 'text-slate-700'
              }`}>
                <Calendar className="w-3 h-3 text-cyan-400" />
                <span>تاريخ الفاتورة:</span>
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-white border-slate-200 text-slate-900 focus:border-amber-500'
                }`}
              />
            </div>

            {/* Delivery Fee Input with Quick Selection Buttons */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className={`text-[10px] font-bold flex items-center gap-1 ${
                  darkMode ? 'text-slate-300' : 'text-slate-700'
                }`}>
                  <Truck className="w-3 h-3 text-emerald-400" />
                  <span>أجور التوصيل (د.ع):</span>
                </label>
                {Number(deliveryFeeInput) > 0 && (
                  <button
                    type="button"
                    onClick={() => setDeliveryFeeInput('0')}
                    className="text-[9px] text-slate-400 hover:text-rose-400 font-bold transition-colors"
                  >
                    تفريغ
                  </button>
                )}
              </div>

              <input
                type="number"
                min="0"
                step="any"
                value={deliveryFeeInput}
                onChange={(e) => setDeliveryFeeInput(e.target.value)}
                placeholder="0"
                className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold border outline-none text-left ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-emerald-400 focus:border-emerald-500' : 'bg-white border-slate-200 text-emerald-600 focus:border-emerald-500'
                }`}
              />

              {/* Quick Delivery Shortcuts */}
              <div className="grid grid-cols-2 gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={() => setDeliveryFeeInput(prev => Number(prev) === 3000 ? '0' : '3000')}
                  className={`px-1.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center justify-center gap-1 transition-all border ${
                    Number(deliveryFeeInput) === 3000
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm font-black'
                      : darkMode
                      ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  }`}
                  title="توصيل داخل (3,000 د.ع)"
                >
                  <span>🚚 داخل</span>
                  <span className="font-mono text-[9px] opacity-85">(3000)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryFeeInput(prev => Number(prev) === 5000 ? '0' : '5000')}
                  className={`px-1.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center justify-center gap-1 transition-all border ${
                    Number(deliveryFeeInput) === 5000
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm font-black'
                      : darkMode
                      ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  }`}
                  title="توصيل خارج (5,000 د.ع)"
                >
                  <span>✈️ خارج</span>
                  <span className="font-mono text-[9px] opacity-85">(5000)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Discount Input */}
          <div className="flex items-center justify-between gap-3 text-xs pt-1">
            <span className={`font-bold ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>الخصم المباشر (د.ع):</span>
            <input
              type="number"
              min="0"
              step="any"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              className={`w-28 px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-center border outline-none ${
                darkMode ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-white border-slate-200 text-amber-600'
              }`}
            />
          </div>

          {/* Payment Math Summary */}
          <div className={`pt-2 border-t space-y-1.5 text-xs ${
            darkMode ? 'border-slate-800/60' : 'border-slate-200'
          }`}>
            <div className={`flex justify-between ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              <span>المجموع الفرعي:</span>
              <span className="font-mono">{subtotal.toLocaleString('en-US')} د.ع</span>
            </div>

            {discountVal > 0 && (
              <div className="flex justify-between text-rose-400">
                <span>مقدار الخصم:</span>
                <span className="font-mono">-{discountVal.toLocaleString('en-US')} د.ع</span>
              </div>
            )}

            {deliveryFeeVal > 0 && (
              <div className="flex justify-between text-emerald-400 font-bold">
                <span className="flex items-center gap-1">
                  <Truck className="w-3 h-3" />
                  <span>أجور التوصيل:</span>
                </span>
                <span className="font-mono">+{deliveryFeeVal.toLocaleString('en-US')} د.ع</span>
              </div>
            )}

            <div className={`flex justify-between font-black text-sm pt-1 border-t ${
              darkMode ? 'border-slate-800 text-slate-100' : 'border-slate-200 text-slate-900'
            }`}>
              <span>المبلغ الإجمالي النهائي:</span>
              <span className="font-mono text-amber-400 text-base">{grandTotal.toLocaleString('en-US')} د.ع</span>
            </div>

            <div className={`flex justify-between text-[11px] font-bold pt-0.5 ${
              darkMode ? 'text-slate-500' : 'text-slate-500'
            }`}>
              <span>صافي ربح المواد المتوقع:</span>
              <span className="font-mono text-emerald-400 font-extrabold">+{netProfit.toLocaleString('en-US')} د.ع</span>
            </div>
          </div>

          {paymentType === 'debt' && remainingDebt > 0 && (
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 flex justify-between font-bold text-amber-400">
              <span>المبلغ المتبقي كدين على العميل:</span>
              <span className="font-mono">{remainingDebt.toLocaleString('en-US')} د.ع</span>
            </div>
          )}

          {/* Complete & Print Button */}
          <button
            onClick={handleCheckout}
            disabled={cart.length === 0}
            className={`w-full py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 ${
              cart.length === 0
                ? darkMode ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/25'
            }`}
          >
            <Printer className="w-5 h-5" />
            <span>إتمام عملية البيع وطباعة الفاتورة (F9)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
