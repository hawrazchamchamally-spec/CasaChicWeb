import cloudDb from './cloudDb';

export const db = cloudDb;

// Complete Sale Transaction Execution Function
export async function executeCompleteSale({
  invoiceNumber,
  date,
  invoiceDate,
  InvoiceDate,
  timestamp,
  customerId,
  customerName,
  CustomerName,
  deliveryFee = 0,
  DeliveryFee = 0,
  paymentType,
  items = [],
  subtotal = 0,
  discount = 0,
  tax = 0,
  totalAmount = 0,
  paidAmount = 0,
  remainingDebt = 0,
}) {
  const discountVal = Number(discount) || 0;
  const taxVal = Number(tax) || 0;
  const deliveryFeeVal = Math.max(0, Number(deliveryFee !== undefined ? deliveryFee : (DeliveryFee !== undefined ? DeliveryFee : 0)) || 0);
  const finalCustomerName = (customerName || CustomerName || '').trim() || 'زبون نقدي';
  const invoiceDateStr = invoiceDate || InvoiceDate || date || new Date().toISOString().split('T')[0];
  const timeVal = timestamp || Date.now();

  return await db.transaction('rw', [db.invoices, db.invoiceItems, db.products, db.sales, db.debtPayments], async () => {
    let totalInvoiceCost = 0;
    let totalPartnerDues = 0;
    let computedItemsSubtotal = 0;
    const preparedItems = [];

    // Step 1: Pre-calculate Item Costs, Partner Shares, and Profits
    for (const item of items) {
      const qty = Number(item.quantity || item.cartQty || 1);
      const unitType = item.unitType === 'set' ? 'set' : 'piece';
      const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
      const isSetSale = unitType === 'set';

      // Physical pieces count to deduct from stock
      const actualPiecesDeducted = isSetSale ? (qty * itemsInSet) : qty;

      // Lookup product from DB to get authoritative base piece prices
      let product = null;
      if (item.productId) {
        product = await db.products.get(item.productId);
      }
      if (!product && item.barcode) {
        product = await db.products.where('barcode').equals(item.barcode).first();
      }

      // Base Piece Purchase and Selling Price (سعر القطعة المفردة)
      let basePieceBuyPrice = 0;
      let basePieceSellPrice = 0;

      if (product) {
        basePieceBuyPrice = Number(product.purchasePrice || 0);
        basePieceSellPrice = Number(product.sellingPrice || 0);
      } else if (item.pieceBuyPrice !== undefined && Number(item.pieceBuyPrice) > 0) {
        basePieceBuyPrice = Number(item.pieceBuyPrice);
        basePieceSellPrice = Number(item.pieceSellPrice || item.sellingPrice || 0);
      } else if (isSetSale) {
        basePieceBuyPrice = (Number(item.purchasePrice || item.buyPrice || 0)) / itemsInSet;
        basePieceSellPrice = (Number(item.sellingPrice || item.sellPrice || 0)) / itemsInSet;
      } else {
        basePieceBuyPrice = Number(item.purchasePrice || item.buyPrice || 0);
        basePieceSellPrice = Number(item.sellingPrice || item.sellPrice || 0);
      }

      // Unit Selling Price & Unit Buying Price:
      // - عند البيع بسيت: سعر وتكلفة السيت = سعر/تكلفة القطعة × عدد القطع في السيت
      // - عند البيع بقطعة: سعر وتكلفة القطعة
      const unitBuyPrice = isSetSale ? (basePieceBuyPrice * itemsInSet) : basePieceBuyPrice;
      let unitSellPrice = isSetSale ? (basePieceSellPrice * itemsInSet) : basePieceSellPrice;
      if (item.unitSellPrice !== undefined && Number(item.unitSellPrice) > 0) {
        unitSellPrice = Number(item.unitSellPrice);
      } else if (item.lineUnitPrice !== undefined && Number(item.lineUnitPrice) > 0) {
        unitSellPrice = Number(item.lineUnitPrice);
      }

      // Partner share calculation (حصة الشريك بالدينار)
      const rawPartnerAmount = product ? Number(product.partnerAmount || 0) : Number(item.partnerAmount || 0);
      const partnerAmountType = product ? (product.partnerAmountType || 'per_piece') : (item.partnerAmountType || 'per_piece');

      let partnerSharePerPiece = 0;
      let partnerSharePerSet = 0;

      if (partnerAmountType === 'per_set') {
        partnerSharePerSet = rawPartnerAmount;
        partnerSharePerPiece = itemsInSet > 0 ? (rawPartnerAmount / itemsInSet) : rawPartnerAmount;
      } else {
        partnerSharePerPiece = rawPartnerAmount;
        partnerSharePerSet = rawPartnerAmount * itemsInSet;
      }

      const unitPartnerShare = isSetSale ? partnerSharePerSet : partnerSharePerPiece;
      const lineTotalPartner = unitPartnerShare * qty;

      // 1. تكلفة الوحدة الكلية = سعر شراء الوحدة + حصة الشريك
      const unitCost = unitBuyPrice + unitPartnerShare;
      
      // 2. التكلفة الكلية للسطر = تكلفة الوحدة × الكمية المباعة (سيتات أو قطع)
      const lineTotalCost = unitCost * qty;
      const lineTotalRevenue = unitSellPrice * qty;
      const itemProfit = lineTotalRevenue - lineTotalCost;

      totalInvoiceCost += lineTotalCost;
      totalPartnerDues += lineTotalPartner;
      computedItemsSubtotal += lineTotalRevenue;

      const unitLabel = isSetSale ? `(سيت - ${itemsInSet} قطعة)` : (itemsInSet > 1 ? `(قطعة مفردة)` : '');
      const rawName = item.name || item.itemName || product?.name || 'مادة';
      const cleanName = rawName.replace(/\s*\(سيت.*?\)/g, '').replace(/\s*\(قطعة مفردة\)/g, '').trim();
      const finalItemName = unitLabel ? `${cleanName} ${unitLabel}` : cleanName;

      preparedItems.push({
        productId: item.productId || product?.id || null,
        barcode: item.barcode || product?.barcode || '',
        itemName: finalItemName,
        unitType,
        itemsPerSet: itemsInSet,
        quantity: qty,
        actualPiecesDeducted,
        buyPrice: unitBuyPrice,          // تكلفة شراء الوحدة المحددة وقت البيع (سيت أو قطعة)
        partnerAmount: unitPartnerShare, // حصة الشريك للوحدة المحددة
        partnerAmountType,
        totalPartnerAmount: lineTotalPartner,
        costPerUnit: unitCost,           // التكلفة الكلية للوحدة المحددة وقت البيع
        sellPrice: unitSellPrice,        // سعر البيع للوحدة المحددة وقت البيع
        total: lineTotalRevenue,         // إجمالي المبيعات للسطر
        itemProfit,                      // ربح السطر
      });
    }

    // Step 2: Invoice Totals & Net Profit Computation
    const invoiceSubtotal = Number(subtotal) || computedItemsSubtotal;
    // صافي سعر المواد = إجمالي المبيعات - الخصم + الضريبة
    const netItemsSales = Math.max(0, invoiceSubtotal - discountVal + taxVal);
    // إجمالي الفاتورة الكلي = صافي سعر المواد + أجور التوصيل
    const finalAmount = totalAmount ? Number(totalAmount) : (netItemsSales + deliveryFeeVal);

    // معادلة صافي الربح الفعلي للفاتورة:
    // صافي سعر المواد = إجمالي الفاتورة - أجور التوصيل
    // إجمالي التكلفة = مجموع تكلفة المواد المباعة (سيتات أو قطع)
    // صافي الربح الفعلي = (صافي سعر المواد) - (إجمالي التكلفة)
    const totalProfit = Math.max(0, netItemsSales - totalInvoiceCost);

    // Step 3: Save to `invoices` table
    const invoiceId = await db.invoices.add({
      invoiceNumber: invoiceNumber || `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      invoiceDate: invoiceDateStr,
      InvoiceDate: invoiceDateStr,
      timestamp: timeVal,
      totalAmount: invoiceSubtotal,
      subtotal: invoiceSubtotal,
      discount: discountVal,
      tax: taxVal,
      deliveryFee: deliveryFeeVal,
      DeliveryFee: deliveryFeeVal,
      finalAmount,
      totalCost: totalInvoiceCost,
      totalProfit,
      totalPartnerDues,
      customerId: customerId || null,
      customerName: finalCustomerName,
      CustomerName: finalCustomerName,
      paymentType: paymentType || 'cash',
      paidAmount: paidAmount !== undefined && paidAmount !== null && paidAmount !== '' ? Number(paidAmount) : finalAmount,
      remainingDebt: remainingDebt !== undefined ? Number(remainingDebt) : 0,
    });

    // Step 4: Loop items and save each to `invoiceItems` table
    for (const item of preparedItems) {
      await db.invoiceItems.add({
        invoiceId,
        productId: item.productId,
        barcode: item.barcode,
        itemName: item.itemName,
        unitType: item.unitType,
        itemsPerSet: item.itemsPerSet,
        quantity: item.quantity,
        actualPiecesDeducted: item.actualPiecesDeducted,
        buyPrice: item.buyPrice,
        partnerAmount: item.partnerAmount,
        partnerAmountType: item.partnerAmountType,
        totalPartnerAmount: item.totalPartnerAmount,
        costPerUnit: item.costPerUnit,
        sellPrice: item.sellPrice,
        total: item.total,
        itemProfit: item.itemProfit,
      });

      // Step 5: Update Inventory Quantity in `products` table (deduct exact pieces)
      let product = null;
      if (item.productId) {
        product = await db.products.get(item.productId);
      }
      if (!product && item.barcode) {
        product = await db.products.where('barcode').equals(item.barcode).first();
      }

      if (product) {
        const newQty = Math.max(0, (product.quantity || 0) - item.actualPiecesDeducted);
        await db.products.update(product.id, { quantity: newQty });
      }
    }

    // Step 6: If POS Sale is Credit (آجل / debt), auto-record customer debt transaction
    if (paymentType === 'debt' && Number(remainingDebt) > 0 && customerId) {
      await db.debtPayments.add({
        partyType: 'customer',
        partyId: Number(customerId),
        partyName: finalCustomerName || 'زبون آجل',
        transactionType: 'add_debt',
        amount: Number(remainingDebt),
        date: invoiceDateStr,
        receiptNumber: invoiceNumber || `INV-${invoiceId}`,
        notes: `فاتورة بيع بالآجل من شاشة POS رقم ${invoiceNumber || invoiceId}`,
        timestamp: timeVal,
      });
    }

    // Backup record into sales table for compatibility
    const saleRecord = {
      id: invoiceId,
      invoiceNumber: invoiceNumber || `INV-${invoiceId}`,
      date: invoiceDateStr,
      invoiceDate: invoiceDateStr,
      InvoiceDate: invoiceDateStr,
      timestamp: timeVal,
      customerId,
      customerName: finalCustomerName,
      CustomerName: finalCustomerName,
      paymentType,
      items: preparedItems.map(i => ({
        productId: i.productId,
        name: i.itemName,
        barcode: i.barcode,
        unitType: i.unitType,
        itemsPerSet: i.itemsPerSet,
        quantity: i.quantity,
        actualPiecesDeducted: i.actualPiecesDeducted,
        purchasePrice: i.buyPrice,
        partnerAmount: i.partnerAmount,
        totalPartnerAmount: i.totalPartnerAmount,
        costPerUnit: i.costPerUnit,
        unitCost: i.costPerUnit,
        sellingPrice: i.sellPrice,
        price: i.sellPrice,
        total: i.total,
        profit: i.itemProfit,
      })),
      subtotal: invoiceSubtotal,
      discount: discountVal,
      tax: taxVal,
      deliveryFee: deliveryFeeVal,
      DeliveryFee: deliveryFeeVal,
      totalAmount: finalAmount,
      finalAmount,
      totalCost: totalInvoiceCost,
      netProfit: totalProfit,
      totalProfit,
      totalPartnerDues,
      paidAmount: paidAmount !== undefined && paidAmount !== null && paidAmount !== '' ? Number(paidAmount) : finalAmount,
      remainingDebt: remainingDebt !== undefined ? Number(remainingDebt) : 0,
    };
    await db.sales.put(saleRecord);

    return saleRecord;
  });
}

// Atomic Delete Invoice Transaction (Restocks exact pieces to inventory, deletes items, deletes invoice)
export async function deleteInvoiceTransaction(invoiceId) {
  return await db.transaction('rw', [db.invoices, db.invoiceItems, db.products, db.sales], async () => {
    const items = await db.invoiceItems.where('invoiceId').equals(Number(invoiceId)).toArray();

    let itemsToRestock = items;
    if (itemsToRestock.length === 0) {
      const sale = await db.sales.get(Number(invoiceId));
      if (sale && sale.items) {
        itemsToRestock = sale.items;
      }
    }

    // Restock exact pieces back to Inventory (`products` table)
    for (const item of itemsToRestock) {
      let product = null;
      if (item.productId) {
        product = await db.products.get(item.productId);
      }
      if (!product && item.barcode) {
        product = await db.products.where('barcode').equals(item.barcode).first();
      }

      if (product) {
        const restoredPieces = item.actualPiecesDeducted !== undefined
          ? Number(item.actualPiecesDeducted)
          : (item.unitType === 'set' ? (Number(item.quantity || 1) * Number(item.itemsPerSet || 1)) : Number(item.quantity || 1));

        const newQty = (product.quantity || 0) + restoredPieces;
        await db.products.update(product.id, { quantity: newQty });
      }
    }

    await db.invoiceItems.where('invoiceId').equals(Number(invoiceId)).delete();
    await db.invoices.delete(Number(invoiceId));
    await db.sales.delete(Number(invoiceId));

    return true;
  });
}

// Atomic Edit Sales Invoice Transaction Function (Syncs exact pieces in inventory, updates financials, recalculates profit & debt)
export async function executeEditInvoiceTransaction({
  invoiceId,
  invoiceDate,
  customerId,
  customerName,
  paymentType,
  items = [],
  discount = 0,
  tax = 0,
  deliveryFee = 0,
  paidAmount = 0,
  remainingDebt = 0,
  editReason = '',
}) {
  const discountVal = Number(discount) || 0;
  const taxVal = Number(tax) || 0;
  const deliveryFeeVal = Math.max(0, Number(deliveryFee) || 0);
  const finalCustomerName = (customerName || '').trim() || 'زبون نقدي';
  const invoiceDateStr = invoiceDate || new Date().toISOString().split('T')[0];
  const editTime = Date.now();
  const editTimeIso = new Date(editTime).toISOString();

  return await db.transaction('rw', [db.invoices, db.invoiceItems, db.products, db.sales, db.debtPayments], async () => {
    // 1. Get existing invoice
    let existingInvoice = await db.invoices.get(Number(invoiceId));
    if (!existingInvoice) {
      existingInvoice = await db.sales.get(Number(invoiceId));
    }
    if (!existingInvoice) {
      throw new Error(`الفاتورة رقم #${invoiceId} غير موجودة في قاعدة البيانات.`);
    }

    // 2. Fetch existing items
    const oldItems = await db.invoiceItems.where('invoiceId').equals(Number(invoiceId)).toArray();
    let prevItemsList = oldItems;
    if (prevItemsList.length === 0 && Array.isArray(existingInvoice.items)) {
      prevItemsList = existingInvoice.items;
    }

    // Map: productId (or barcode) -> total previously deducted pieces
    const oldProductDeductions = {};
    for (const item of prevItemsList) {
      let prod = null;
      if (item.productId) prod = await db.products.get(item.productId);
      if (!prod && item.barcode) prod = await db.products.where('barcode').equals(item.barcode).first();

      const key = prod ? prod.id : (item.productId || item.barcode || item.itemName);
      const pieces = item.actualPiecesDeducted !== undefined
        ? Number(item.actualPiecesDeducted)
        : (item.unitType === 'set' ? (Number(item.quantity || 1) * Number(item.itemsPerSet || 1)) : Number(item.quantity || 1));

      oldProductDeductions[key] = (oldProductDeductions[key] || 0) + pieces;
    }

    // 3. Pre-calculate New Items & New Physical Pieces to deduct
    let totalInvoiceCost = 0;
    let totalPartnerDues = 0;
    let computedItemsSubtotal = 0;
    const preparedItems = [];
    const newProductDeductions = {};

    for (const item of items) {
      const qty = Number(item.quantity || 1);
      const unitType = item.unitType === 'set' ? 'set' : 'piece';
      const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
      const isSetSale = unitType === 'set';
      const actualPiecesDeducted = isSetSale ? (qty * itemsInSet) : qty;

      let product = null;
      if (item.productId) product = await db.products.get(item.productId);
      if (!product && item.barcode) product = await db.products.where('barcode').equals(item.barcode).first();

      const key = product ? product.id : (item.productId || item.barcode || item.name || item.itemName);
      newProductDeductions[key] = (newProductDeductions[key] || 0) + actualPiecesDeducted;

      // Base Piece Purchase and Selling Price
      let basePieceBuyPrice = 0;
      let basePieceSellPrice = 0;

      if (product) {
        basePieceBuyPrice = Number(product.purchasePrice || 0);
        basePieceSellPrice = Number(product.sellingPrice || 0);
      } else if (item.buyPrice !== undefined && Number(item.buyPrice) > 0) {
        basePieceBuyPrice = isSetSale ? (Number(item.buyPrice) / itemsInSet) : Number(item.buyPrice);
        basePieceSellPrice = isSetSale ? (Number(item.sellPrice || item.price || 0) / itemsInSet) : Number(item.sellPrice || item.price || 0);
      } else {
        basePieceBuyPrice = Number(item.purchasePrice || 0);
        basePieceSellPrice = Number(item.sellingPrice || item.price || 0);
      }

      const unitBuyPrice = isSetSale ? (basePieceBuyPrice * itemsInSet) : basePieceBuyPrice;
      let unitSellPrice = isSetSale ? (basePieceSellPrice * itemsInSet) : basePieceSellPrice;
      if (item.sellPrice !== undefined && Number(item.sellPrice) > 0) {
        unitSellPrice = Number(item.sellPrice);
      } else if (item.price !== undefined && Number(item.price) > 0) {
        unitSellPrice = Number(item.price);
      }

      // Partner share calculation
      const rawPartnerAmount = product ? Number(product.partnerAmount || 0) : Number(item.partnerAmount || 0);
      const partnerAmountType = product ? (product.partnerAmountType || 'per_piece') : (item.partnerAmountType || 'per_piece');

      let partnerSharePerPiece = 0;
      let partnerSharePerSet = 0;
      if (partnerAmountType === 'per_set') {
        partnerSharePerSet = rawPartnerAmount;
        partnerSharePerPiece = itemsInSet > 0 ? (rawPartnerAmount / itemsInSet) : rawPartnerAmount;
      } else {
        partnerSharePerPiece = rawPartnerAmount;
        partnerSharePerSet = rawPartnerAmount * itemsInSet;
      }

      const unitPartnerShare = isSetSale ? partnerSharePerSet : partnerSharePerPiece;
      const lineTotalPartner = unitPartnerShare * qty;
      const unitCost = unitBuyPrice + unitPartnerShare;
      const lineTotalCost = unitCost * qty;
      const lineTotalRevenue = unitSellPrice * qty;
      const itemProfit = lineTotalRevenue - lineTotalCost;

      totalInvoiceCost += lineTotalCost;
      totalPartnerDues += lineTotalPartner;
      computedItemsSubtotal += lineTotalRevenue;

      const unitLabel = isSetSale ? `(سيت - ${itemsInSet} قطعة)` : (itemsInSet > 1 ? `(قطعة مفردة)` : '');
      const rawName = item.name || item.itemName || product?.name || 'مادة';
      const cleanName = rawName.replace(/\s*\(سيت.*?\)/g, '').replace(/\s*\(قطعة مفردة\)/g, '').trim();
      const finalItemName = unitLabel ? `${cleanName} ${unitLabel}` : cleanName;

      preparedItems.push({
        productId: item.productId || product?.id || null,
        barcode: item.barcode || product?.barcode || '',
        itemName: finalItemName,
        unitType,
        itemsPerSet: itemsInSet,
        quantity: qty,
        actualPiecesDeducted,
        buyPrice: unitBuyPrice,
        partnerAmount: unitPartnerShare,
        partnerAmountType,
        totalPartnerAmount: lineTotalPartner,
        costPerUnit: unitCost,
        sellPrice: unitSellPrice,
        total: lineTotalRevenue,
        itemProfit,
      });
    }

    // 4. Inventory Synchronization (Check availability & apply deltas)
    const allKeys = Array.from(new Set([...Object.keys(oldProductDeductions), ...Object.keys(newProductDeductions)]));
    for (const key of allKeys) {
      let product = null;
      if (typeof key === 'number' || (!isNaN(Number(key)) && Number(key) > 0)) {
        product = await db.products.get(Number(key));
      }
      if (!product) {
        product = await db.products.where('barcode').equals(String(key)).first();
      }

      if (product) {
        const oldPieces = oldProductDeductions[key] || 0;
        const newPieces = newProductDeductions[key] || 0;
        const delta = newPieces - oldPieces; // Positive = more deducted, Negative = returned to stock

        if (delta > 0 && (product.quantity || 0) < delta) {
          throw new Error(`الكمية المتوفرة في المخزن للمادة "${product.name}" لا تكفي للزيادة المطلوبة! الرصيد المتوفر: ${product.quantity || 0} قطعة، المطلوب إضافته: ${delta} قطعة.`);
        }

        const newStock = Math.max(0, (product.quantity || 0) - delta);
        await db.products.update(product.id, { quantity: newStock });
      }
    }

    // 5. Calculate Financials
    const invoiceSubtotal = computedItemsSubtotal;
    const netItemsSales = Math.max(0, invoiceSubtotal - discountVal + taxVal);
    const finalAmount = netItemsSales + deliveryFeeVal;
    const totalProfit = Math.max(0, netItemsSales - totalInvoiceCost);

    const isDebtSale = paymentType === 'debt';
    const paidAmountVal = isDebtSale
      ? (paidAmount !== undefined && paidAmount !== null && paidAmount !== '' ? Number(paidAmount) : 0)
      : finalAmount;
    const remainingDebtVal = isDebtSale
      ? (remainingDebt !== undefined ? Math.max(0, Number(remainingDebt)) : Math.max(0, finalAmount - paidAmountVal))
      : 0;

    const invoiceNum = existingInvoice.invoiceNumber || `INV-${invoiceId}`;

    // 6. Synchronize Customer Debt in debtPayments
    const existingDebts = await db.debtPayments
      .where('partyType')
      .equals('customer')
      .filter(p => p.receiptNumber === invoiceNum && p.transactionType === 'add_debt')
      .toArray();

    if (isDebtSale && remainingDebtVal > 0 && customerId) {
      if (existingDebts.length > 0) {
        await db.debtPayments.update(existingDebts[0].id, {
          partyId: Number(customerId),
          partyName: finalCustomerName,
          amount: remainingDebtVal,
          date: invoiceDateStr,
          notes: `فاتورة بيع بالآجل (معدلة) رقم ${invoiceNum}`,
        });
        for (let i = 1; i < existingDebts.length; i++) {
          await db.debtPayments.delete(existingDebts[i].id);
        }
      } else {
        await db.debtPayments.add({
          partyType: 'customer',
          partyId: Number(customerId),
          partyName: finalCustomerName,
          transactionType: 'add_debt',
          amount: remainingDebtVal,
          date: invoiceDateStr,
          receiptNumber: invoiceNum,
          notes: `فاتورة بيع بالآجل (معدلة) رقم ${invoiceNum}`,
          timestamp: editTime,
        });
      }
    } else {
      // If cash or zero remaining debt, remove any prior add_debt record
      for (const d of existingDebts) {
        await db.debtPayments.delete(d.id);
      }
    }

    // 7. Delete old invoiceItems and insert new invoiceItems
    await db.invoiceItems.where('invoiceId').equals(Number(invoiceId)).delete();
    for (const item of preparedItems) {
      await db.invoiceItems.add({
        invoiceId: Number(invoiceId),
        productId: item.productId,
        barcode: item.barcode,
        itemName: item.itemName,
        unitType: item.unitType,
        itemsPerSet: item.itemsPerSet,
        quantity: item.quantity,
        actualPiecesDeducted: item.actualPiecesDeducted,
        buyPrice: item.buyPrice,
        partnerAmount: item.partnerAmount,
        partnerAmountType: item.partnerAmountType,
        totalPartnerAmount: item.totalPartnerAmount,
        costPerUnit: item.costPerUnit,
        sellPrice: item.sellPrice,
        total: item.total,
        itemProfit: item.itemProfit,
      });
    }

    // 8. Update invoices table
    const updatedInvoiceRecord = {
      invoiceNumber: invoiceNum,
      invoiceDate: invoiceDateStr,
      InvoiceDate: invoiceDateStr,
      timestamp: existingInvoice.timestamp || editTime,
      totalAmount: invoiceSubtotal,
      subtotal: invoiceSubtotal,
      discount: discountVal,
      tax: taxVal,
      deliveryFee: deliveryFeeVal,
      DeliveryFee: deliveryFeeVal,
      finalAmount,
      totalCost: totalInvoiceCost,
      totalProfit,
      totalPartnerDues,
      customerId: customerId ? Number(customerId) : null,
      customerName: finalCustomerName,
      CustomerName: finalCustomerName,
      paymentType: isDebtSale ? 'debt' : 'cash',
      paidAmount: paidAmountVal,
      remainingDebt: remainingDebtVal,
      is_edited: true,
      editedAt: editTimeIso,
      editReason: editReason || 'تعديل الفاتورة والمواد',
    };
    await db.invoices.update(Number(invoiceId), updatedInvoiceRecord);

    // 9. Update sales table
    const saleRecord = {
      id: Number(invoiceId),
      ...updatedInvoiceRecord,
      items: preparedItems.map(i => ({
        productId: i.productId,
        name: i.itemName,
        barcode: i.barcode,
        unitType: i.unitType,
        itemsPerSet: i.itemsPerSet,
        quantity: i.quantity,
        actualPiecesDeducted: i.actualPiecesDeducted,
        purchasePrice: i.buyPrice,
        partnerAmount: i.partnerAmount,
        totalPartnerAmount: i.totalPartnerAmount,
        costPerUnit: i.costPerUnit,
        unitCost: i.costPerUnit,
        sellingPrice: i.sellPrice,
        price: i.sellPrice,
        total: i.total,
        profit: i.itemProfit,
      })),
      netProfit: totalProfit,
    };
    await db.sales.put(saleRecord);

    return saleRecord;
  });
}

// Complete Purchase & Supply Invoice Transaction Execution Function
export async function executeCompletePurchaseInvoice({
  invoiceNumber,
  supplierId,
  supplierName,
  invoiceDate,
  currency = 'IQD', // 'IQD' | 'USD'
  exchangeRate = 1500, // 1 USD = 1500 IQD (or 100$ = 150,000 IQD)
  paymentStatus = 'cash', // 'cash' | 'debt' | 'partial'
  items = [],
  subtotal = 0,
  discount = 0,
  totalAmount = 0, // in selected currency
  paidAmount = 0, // in selected currency
  remainingDebt = 0, // in selected currency
  notes = '',
}) {
  const discountVal = Number(discount) || 0;
  const rate = Number(exchangeRate) || 1500;
  const isUSD = currency === 'USD';

  const toIQD = (val) => isUSD ? Math.round(Number(val || 0) * rate) : Number(val || 0);

  const totalAmountVal = Number(totalAmount) || 0;
  const paidAmountVal = Number(paidAmount) || 0;
  const remainingDebtVal = Number(remainingDebt) || 0;

  const totalAmountIQD = toIQD(totalAmountVal);
  const paidAmountIQD = toIQD(paidAmountVal);
  const remainingDebtIQD = toIQD(remainingDebtVal);

  const invoiceDateStr = invoiceDate || new Date().toISOString().split('T')[0];
  const timeVal = Date.now();
  const invNumber = invoiceNumber || `PUR-${Math.floor(1000 + Math.random() * 9000)}`;

  // Pre-calculate Item quantities, unit prices in IQD, and partner shares
  const preparedItems = items.map(item => {
    const qty = Number(item.quantity) || 1;
    const unitType = item.unitType === 'set' ? 'set' : 'piece';
    const itemsInSet = Math.max(1, Number(item.itemsPerSet) || 1);
    const isSetPurchase = unitType === 'set';

    // Quantity of individual physical pieces to add to inventory
    const actualPiecesAdded = isSetPurchase ? (qty * itemsInSet) : qty;

    // Unit buy price as entered in invoice currency
    const enteredBuyPrice = Number(item.purchasePrice || item.buyPrice || 0);
    const enteredBuyPriceIQD = toIQD(enteredBuyPrice);

    // Standard piece purchase price in IQD
    const pieceBuyPriceIQD = isSetPurchase ? (enteredBuyPriceIQD / itemsInSet) : enteredBuyPriceIQD;

    // Proposed selling price for 1 piece
    const pieceSellPrice = Number(item.sellingPrice || item.sellPrice || 0);
    const pieceSellPriceIQD = isUSD ? (item.sellingPriceInUSD ? toIQD(pieceSellPrice) : pieceSellPrice) : pieceSellPrice;

    // Partner share (Fixed IQD amount)
    const partnerAmount = Number(item.partnerAmount || 0);
    const partnerAmountType = item.partnerAmountType === 'per_set' ? 'per_set' : 'per_piece';

    let partnerSharePerPiece = 0;
    if (partnerAmountType === 'per_set') {
      partnerSharePerPiece = itemsInSet > 0 ? (partnerAmount / itemsInSet) : partnerAmount;
    } else {
      partnerSharePerPiece = partnerAmount;
    }

    const costPerUnit = enteredBuyPrice + (isSetPurchase ? (partnerSharePerPiece * itemsInSet) : partnerSharePerPiece);
    const costPerUnitIQD = enteredBuyPriceIQD + (isSetPurchase ? (partnerSharePerPiece * itemsInSet) : partnerSharePerPiece);
    const lineTotal = enteredBuyPrice * qty;
    const lineTotalIQD = enteredBuyPriceIQD * qty;

    return {
      productId: item.productId || item.id || null,
      name: item.name || item.itemName || 'مادة جديدة',
      barcode: item.barcode || '',
      category: item.category || 'أدوات منزلية',
      unitType,
      itemsPerSet: itemsInSet,
      quantity: qty,
      actualPiecesAdded,
      buyPrice: enteredBuyPrice,
      buyPriceIQD: enteredBuyPriceIQD,
      pieceBuyPriceIQD,
      sellPrice: pieceSellPriceIQD,
      sellPriceIQD: pieceSellPriceIQD,
      partnerAmount,
      partnerAmountType,
      costPerUnit,
      costPerUnitIQD,
      totalLinePrice: lineTotal,
      totalLinePriceIQD: lineTotalIQD,
    };
  });

  return await db.transaction('rw', [db.purchaseInvoices, db.purchaseInvoiceItems, db.products, db.debtPayments, db.suppliers], async () => {
    // 1. Insert into purchaseInvoices
    const purchaseInvoiceId = await db.purchaseInvoices.add({
      invoiceNumber: invNumber,
      supplierId: supplierId ? Number(supplierId) : null,
      supplierName: supplierName || 'مورد عام',
      invoiceDate: invoiceDateStr,
      currency,
      exchangeRate: rate,
      paymentStatus,
      subtotal: Number(subtotal) || 0,
      discount: discountVal,
      totalAmount: totalAmountVal,
      paidAmount: paidAmountVal,
      remainingDebt: remainingDebtVal,
      totalAmountIQD,
      paidAmountIQD,
      remainingDebtIQD,
      itemsCount: preparedItems.length,
      notes: notes || '',
      timestamp: timeVal,
    });

    // 2. Loop and insert items into purchaseInvoiceItems & update products in inventory
    for (const item of preparedItems) {
      await db.purchaseInvoiceItems.add({
        purchaseInvoiceId,
        productId: item.productId,
        barcode: item.barcode,
        itemName: item.name,
        category: item.category,
        unitType: item.unitType,
        itemsPerSet: item.itemsPerSet,
        quantity: item.quantity,
        actualPiecesAdded: item.actualPiecesAdded,
        buyPrice: item.buyPrice,
        buyPriceIQD: item.buyPriceIQD,
        sellPrice: item.sellPriceIQD,
        sellPriceIQD: item.sellPriceIQD,
        partnerAmount: item.partnerAmount,
        partnerAmountType: item.partnerAmountType,
        costPerUnit: item.costPerUnit,
        costPerUnitIQD: item.costPerUnitIQD,
        totalLinePrice: item.totalLinePrice,
        totalLinePriceIQD: item.totalLinePriceIQD,
      });

      // Update or create product in `products` inventory
      let product = null;
      if (item.productId) {
        product = await db.products.get(item.productId);
      }
      if (!product && item.barcode) {
        product = await db.products.where('barcode').equals(item.barcode).first();
      }

      if (product) {
        // Increment inventory by exact physical piece count
        const updatedQty = (product.quantity || 0) + item.actualPiecesAdded;
        await db.products.update(product.id, {
          quantity: updatedQty,
          itemsPerSet: item.itemsPerSet,
          purchasePrice: item.pieceBuyPriceIQD > 0 ? item.pieceBuyPriceIQD : product.purchasePrice,
          sellingPrice: item.sellPriceIQD > 0 ? item.sellPriceIQD : product.sellingPrice,
          partnerAmount: item.partnerAmount !== undefined ? item.partnerAmount : (product.partnerAmount || 0),
          partnerAmountType: item.partnerAmountType || product.partnerAmountType || 'per_piece',
          supplierId: supplierId ? Number(supplierId) : product.supplierId,
          supplierName: supplierName || product.supplierName,
        });
      } else {
        // Insert brand new product to inventory
        const newProdId = await db.products.add({
          name: item.name,
          barcode: item.barcode || `${Math.floor(100000000000 + Math.random() * 900000000000)}`,
          category: item.category || 'أدوات منزلية',
          itemsPerSet: item.itemsPerSet,
          quantity: item.actualPiecesAdded,
          purchasePrice: item.pieceBuyPriceIQD,
          sellingPrice: item.sellPriceIQD > 0 ? item.sellPriceIQD : Math.round(item.pieceBuyPriceIQD * 1.25),
          partnerAmount: item.partnerAmount || 0,
          partnerAmountType: item.partnerAmountType || 'per_piece',
          minStock: 5,
          supplierId: supplierId ? Number(supplierId) : null,
          supplierName: supplierName || 'غير محدد',
        });
        item.productId = newProdId;
      }
    }

    // 3. Update Supplier Balance / Debts if Credit or Partial
    if (remainingDebtIQD > 0 && supplierId) {
      await db.debtPayments.add({
        partyType: 'supplier',
        partyId: Number(supplierId),
        partyName: supplierName || 'مورد',
        transactionType: 'add_debt',
        amount: remainingDebtIQD,
        date: invoiceDateStr,
        receiptNumber: invNumber,
        notes: `فاتورة شراء وتوريد بضاعة رقم ${invNumber}` + (isUSD ? ` (متبقي ${remainingDebtVal}$ بسعر صرف ${rate})` : ''),
        timestamp: timeVal,
      });
    }

    return {
      id: purchaseInvoiceId,
      invoiceNumber: invNumber,
      supplierId,
      supplierName,
      invoiceDate: invoiceDateStr,
      currency,
      totalAmount: totalAmountVal,
      paidAmount: paidAmountVal,
      remainingDebt: remainingDebtVal,
      totalAmountIQD,
      paidAmountIQD,
      remainingDebtIQD,
      items: preparedItems,
    };
  });
}

// Atomic Delete Purchase Invoice Transaction (Rolls back stock by exact physical pieces, reverses debt)
export async function deletePurchaseInvoiceTransaction(purchaseInvoiceId) {
  return await db.transaction('rw', [db.purchaseInvoices, db.purchaseInvoiceItems, db.products, db.debtPayments], async () => {
    const inv = await db.purchaseInvoices.get(Number(purchaseInvoiceId));
    if (!inv) return;

    // 1. Get items from purchaseInvoiceItems
    const items = await db.purchaseInvoiceItems.where('purchaseInvoiceId').equals(Number(purchaseInvoiceId)).toArray();

    // 2. Reduce the inventory quantities added by this purchase (exact physical pieces)
    for (const item of items) {
      let product = null;
      if (item.productId) {
        product = await db.products.get(item.productId);
      }
      if (!product && item.barcode) {
        product = await db.products.where('barcode').equals(item.barcode).first();
      }

      if (product) {
        const piecesDeducted = item.actualPiecesAdded !== undefined
          ? Number(item.actualPiecesAdded)
          : (item.unitType === 'set' ? (Number(item.quantity || 1) * Number(item.itemsPerSet || 1)) : Number(item.quantity || 1));

        const newQty = Math.max(0, (product.quantity || 0) - piecesDeducted);
        await db.products.update(product.id, { quantity: newQty });
      }
    }

    // 3. Reverse supplier debt if there was remaining debt recorded
    if (inv.remainingDebtIQD > 0 && inv.supplierId) {
      const relatedDebts = await db.debtPayments
        .where('partyType')
        .equals('supplier')
        .filter(p => p.receiptNumber === inv.invoiceNumber && p.transactionType === 'add_debt')
        .toArray();

      for (const d of relatedDebts) {
        await db.debtPayments.delete(d.id);
      }
    }

    // 4. Delete items and invoice
    await db.purchaseInvoiceItems.where('purchaseInvoiceId').equals(Number(purchaseInvoiceId)).delete();
    await db.purchaseInvoices.delete(Number(purchaseInvoiceId));
  });
}

// Durable Database Clear All Inventory & Disable Auto-Seeding
export async function clearAllInventory() {
  await db.transaction('rw', [db.products], async () => {
    await db.products.clear();
  });
  // Mark persistent seed flag to permanently disable automatic re-seeding on page reload
  localStorage.setItem('zojajiyat_initial_seeded', 'true');
  return true;
}

// Initial Seed Data (runs ONLY once on initial setup)
export async function seedInitialData() {
  // 1. Check persistent flag first to prevent auto-reseeding if user cleared inventory
  const isAlreadySeeded = localStorage.getItem('zojajiyat_initial_seeded');
  if (isAlreadySeeded === 'true') return;

  const productsCount = await db.products.count();
  if (productsCount > 0) {
    localStorage.setItem('zojajiyat_initial_seeded', 'true');
    return; // Already seeded
  }

  console.log('Seeding initial kitchenware & household data for first time setup...');

  // 1. Seed Suppliers
  const supplier1 = await db.suppliers.add({
    name: 'شركة الرافدين للتجهيزات المنزلية',
    phone: '07801234567',
    contactPerson: 'أبو فهد',
    address: 'بغداد - الشورجة',
    notes: 'مورد رئيسي للأطقم التركية والقدران',
  });

  const supplier2 = await db.suppliers.add({
    name: 'مؤسسة النجم الذهبي للزجاجيات',
    phone: '07709876543',
    contactPerson: 'المهندس علي',
    address: 'النجف - شارع المدينة',
    notes: 'مورد الكريستال والزجاجيات الفاخرة',
  });

  const supplier3 = await db.suppliers.add({
    name: 'توريدات المطبخ الحديث',
    phone: '07504443322',
    contactPerson: 'حسين البصري',
    address: 'البصرة - العشار',
    notes: 'أجهزة كهربائية ومقالي هوائية',
  });

  // 2. Seed Products
  await db.products.bulkAdd([
    {
      barcode: '690123456701',
      name: 'طقم قدور جرانيت تركي 10 قطع',
      category: 'أطقم قدور ومقالي',
      itemsPerSet: 10,
      quantity: 30, // 30 pieces total (3 sets)
      purchasePrice: 8500, // per piece (or 85,000 for full set)
      partnerAmount: 5000, // 5,000 IQD per set
      partnerAmountType: 'per_set',
      sellingPrice: 12000, // per piece (or 120,000 per set)
      supplierId: supplier1,
      supplierName: 'شركة الرافدين للتجهيزات المنزلية',
      minStock: 5,
      unit: 'قطعة',
      description: 'جرانيت صلب مضاد للالتصاق مع غطاء زجاجي حراري',
    },
    {
      barcode: '690123456702',
      name: 'طقم كاسات شاي كريستال 6 قطع',
      category: 'زجاجيات وكريستال',
      itemsPerSet: 6,
      quantity: 48, // 48 pieces total (8 sets)
      purchasePrice: 2000, // per piece (or 12,000 for full set)
      partnerAmount: 1000, // 1,000 IQD per set (166.6 IQD / piece)
      partnerAmountType: 'per_set',
      sellingPrice: 3000, // per piece (or 18,000 per set)
      supplierId: supplier2,
      supplierName: 'مؤسسة النجم الذهبي للزجاجيات',
      minStock: 8,
      unit: 'قطعة',
      description: 'زجاج كريستالي مذهب مقاوم للحرارة',
    },
    {
      barcode: '690123456703',
      name: 'مقلاة هوائية بدون زيت 6 لتر 1800 واط',
      category: 'أجهزة كهربائية',
      itemsPerSet: 1,
      quantity: 4,
      purchasePrice: 65000,
      partnerAmount: 5000,
      partnerAmountType: 'per_piece',
      sellingPrice: 95000,
      supplierId: supplier3,
      supplierName: 'توريدات المطبخ الحديث',
      minStock: 6,
      unit: 'جهاز',
      description: 'شاشة شمسية باللمس بـ 8 برامج طهي تلقائية',
    },
    {
      barcode: '690123456704',
      name: 'طقم أطباق بورسلان أبيض 24 قطعة',
      category: 'أطقم سفرة',
      itemsPerSet: 24,
      quantity: 48, // 2 sets
      purchasePrice: 1875, // 45,000 per set
      partnerAmount: 0,
      partnerAmountType: 'per_piece',
      sellingPrice: 3000, // 72,000 per set
      supplierId: supplier1,
      supplierName: 'شركة الرافدين للتجهيزات المنزلية',
      minStock: 4,
      unit: 'قطعة',
      description: 'بورسلان فاخر يدخل المايكروويف وغسالة الصحون',
    },
    {
      barcode: '690123456705',
      name: 'ترمس حافظ حرارة ستانلس 1.8 لتر',
      category: 'ترامس ومشروبات',
      itemsPerSet: 1,
      quantity: 22,
      purchasePrice: 18000,
      partnerAmount: 1000,
      partnerAmountType: 'per_piece',
      sellingPrice: 28000,
      supplierId: supplier2,
      supplierName: 'مؤسسة النجم الذهبي للزجاجيات',
      minStock: 5,
      unit: 'قطعة',
      description: 'حفظ الحرارة والبرودة حتى 24 ساعة متواصلة',
    },
    {
      barcode: '690123456706',
      name: 'قدر ضغط ستانلس ستيل 8 لتر',
      category: 'أطقم قدور ومقالي',
      itemsPerSet: 1,
      quantity: 3,
      purchasePrice: 38000,
      partnerAmount: 4000,
      partnerAmountType: 'per_piece',
      sellingPrice: 58000,
      supplierId: supplier1,
      supplierName: 'شركة الرافدين للتجهيزات المنزلية',
      minStock: 5,
      unit: 'قطعة',
      description: 'أمان ثلاثي مقبض مريح مع صمام تفريغ سريع',
    },
    {
      barcode: '690123456707',
      name: 'غلاية ماء كهربائية ستانلس 2 لتر',
      category: 'أجهزة كهربائية',
      itemsPerSet: 1,
      quantity: 15,
      purchasePrice: 10000,
      partnerAmount: 0,
      partnerAmountType: 'per_piece',
      sellingPrice: 16000,
      supplierId: supplier3,
      supplierName: 'توريدات المطبخ الحديث',
      minStock: 5,
      unit: 'جهاز',
      description: 'إيقاف تلقائي عند غليان الماء حماية ضد الجفاف',
    },
    {
      barcode: '690123456708',
      name: 'صينية تقديم خشبية مع حواف زجاجية',
      category: 'تقديم وضيافة',
      itemsPerSet: 1,
      quantity: 25,
      purchasePrice: 9000,
      partnerAmount: 0,
      partnerAmountType: 'per_piece',
      sellingPrice: 15000,
      supplierId: supplier2,
      supplierName: 'مؤسسة النجم الذهبي للزجاجيات',
      minStock: 6,
      unit: 'قطعة',
      description: 'خشب زان طبيعي مقاوم للماء ورسم محفور',
    },
    {
      barcode: '690123456709',
      name: 'طقم ملاعق وسكاكين ستانلس 32 قطعة مع حامل',
      category: 'تقديم وضيافة',
      itemsPerSet: 32,
      quantity: 64, // 2 sets
      purchasePrice: 875, // 28,000 per set
      partnerAmount: 2000, // per set
      partnerAmountType: 'per_set',
      sellingPrice: 1350, // 43,200 per set
      supplierId: supplier1,
      supplierName: 'شركة الرافدين للتجهيزات المنزلية',
      minStock: 4,
      unit: 'قطعة',
      description: 'ستانلس ستيل 18/10 لمعان يدوم طويلاً',
    },
    {
      barcode: '690123456710',
      name: 'حافظات طعام إحكام حراري 4 قطع',
      category: 'منظمات مطبخ',
      itemsPerSet: 4,
      quantity: 40,
      purchasePrice: 1750, // 7,000 per set
      partnerAmount: 0,
      partnerAmountType: 'per_piece',
      sellingPrice: 3000, // 12,000 per set
      supplierId: supplier3,
      supplierName: 'توريدات المطبخ الحديث',
      minStock: 10,
      unit: 'قطعة',
      description: 'خالية من BPA مناسبة للتجميد والتخزين',
    },
  ]);

  // 3. Seed Customers
  const customer1 = await db.customers.add({
    name: 'الحاج أبو أحمد',
    phone: '07711223344',
    address: 'المنصور - محلة 609',
    notes: 'عميل دائم ومحل ضيافة',
  });

  const customer2 = await db.customers.add({
    name: 'مطعم وبيتزا السفير',
    phone: '07899887766',
    address: 'الكادة - الشارع العام',
    notes: 'حساب آجل ومشتريات أدوات مطبخ دورية',
  });

  const customer3 = await db.customers.add({
    name: 'أم سارة العبيدي',
    phone: '07512349876',
    address: 'اليرموك - قرب الجامعة',
    notes: 'زبونة منزلية',
  });

  // 4. Seed Initial Invoices
  const todayStr = new Date().toISOString().split('T')[0];
  const yesterdayDate = new Date(Date.now() - 86400000 * 1);
  const yesterdayStr = yesterdayDate.toISOString().split('T')[0];

  const inv1 = await db.invoices.add({
    invoiceNumber: 'INV-1001',
    invoiceDate: todayStr,
    timestamp: Date.now(),
    totalAmount: 156000,
    discount: 6000,
    finalAmount: 150000,
    totalProfit: 32500,
    totalPartnerDues: 8500,
    customerId: customer1,
    customerName: 'الحاج أبو أحمد',
    paymentType: 'cash',
    paidAmount: 150000,
    remainingDebt: 0,
  });

  await db.invoiceItems.bulkAdd([
    { invoiceId: inv1, barcode: '690123456701', itemName: 'طقم قدور جرانيت تركي 10 قطع', unitType: 'set', itemsPerSet: 10, quantity: 1, actualPiecesDeducted: 10, buyPrice: 85000, partnerRatio: 10, partnerAmount: 8500, totalPartnerAmount: 8500, costPerUnit: 93500, sellPrice: 120000, total: 120000, itemProfit: 26500 },
    { invoiceId: inv1, barcode: '690123456702', itemName: 'طقم كاسات شاي كريستال 6 قطع', unitType: 'set', itemsPerSet: 6, quantity: 2, actualPiecesDeducted: 12, buyPrice: 12000, partnerRatio: 0, partnerAmount: 0, totalPartnerAmount: 0, costPerUnit: 12000, sellPrice: 18000, total: 36000, itemProfit: 12000 },
  ]);

  const inv2 = await db.invoices.add({
    invoiceNumber: 'INV-1002',
    invoiceDate: todayStr,
    timestamp: Date.now() - 3600000,
    totalAmount: 158000,
    discount: 8000,
    finalAmount: 150000,
    totalCost: 119200,
    totalProfit: 30800,
    totalPartnerDues: 15200,
    customerId: customer2,
    customerName: 'مطعم وبيتزا السفير',
    paymentType: 'debt',
    paidAmount: 50000,
    remainingDebt: 100000,
  });

  await db.invoiceItems.bulkAdd([
    { invoiceId: inv2, barcode: '690123456706', itemName: 'قدر ضغط ستانلس ستيل 8 لتر', unitType: 'piece', itemsPerSet: 1, quantity: 2, actualPiecesDeducted: 2, buyPrice: 38000, partnerRatio: 20, partnerAmount: 7600, totalPartnerAmount: 15200, costPerUnit: 45600, sellPrice: 58000, total: 116000, itemProfit: 24800 },
    { invoiceId: inv2, barcode: '690123456709', itemName: 'طقم ملاعق وسكاكين ستانلس 32 قطعة مع حامل', unitType: 'set', itemsPerSet: 32, quantity: 1, actualPiecesDeducted: 32, buyPrice: 28000, partnerRatio: 0, partnerAmount: 0, totalPartnerAmount: 0, costPerUnit: 28000, sellPrice: 42000, total: 42000, itemProfit: 14000 },
  ]);

  // Seed sales for backup
  await db.sales.bulkAdd([
    { id: inv1, invoiceNumber: 'INV-1001', date: todayStr, timestamp: Date.now(), customerId: customer1, customerName: 'الحاج أبو أحمد', paymentType: 'cash', totalAmount: 150000, finalAmount: 150000, totalCost: 105500, netProfit: 38500, totalProfit: 38500, totalPartnerDues: 8500, paidAmount: 150000, remainingDebt: 0, items: [] },
    { id: inv2, invoiceNumber: 'INV-1002', date: todayStr, timestamp: Date.now() - 3600000, customerId: customer2, customerName: 'مطعم وبيتزا السفير', paymentType: 'debt', totalAmount: 150000, finalAmount: 150000, totalCost: 119200, netProfit: 30800, totalProfit: 30800, totalPartnerDues: 15200, paidAmount: 50000, remainingDebt: 100000, items: [] },
  ]);

  // 5. Seed Supplier Debt Audit Log Transactions
  await db.debtPayments.bulkAdd([
    {
      partyType: 'supplier',
      partyId: supplier1,
      partyName: 'شركة الرافدين للتجهيزات المنزلية',
      transactionType: 'add_debt',
      date: new Date(Date.now() - 86400000 * 5).toISOString().split('T')[0],
      amount: 1500000,
      receiptNumber: 'SUP-7011',
      notes: 'توريد شحنة أطقم قدور تركية وملاعق بالآجل',
      timestamp: Date.now() - 86400000 * 5,
    },
    {
      partyType: 'supplier',
      partyId: supplier1,
      partyName: 'شركة الرافدين للتجهيزات المنزلية',
      transactionType: 'payment',
      date: yesterdayStr,
      amount: 500000,
      receiptNumber: 'REC-9022',
      notes: 'تسديد دفعة نقدا من حساب القدور',
      timestamp: Date.now() - 86400000 * 1,
    },
    {
      partyType: 'supplier',
      partyId: supplier2,
      partyName: 'مؤسسة النجم الذهبي للزجاجيات',
      transactionType: 'add_debt',
      date: new Date(Date.now() - 86400000 * 3).toISOString().split('T')[0],
      amount: 750000,
      receiptNumber: 'SUP-8802',
      notes: 'فاتورة توريد كاسات وترا مس كريستال بالآجل',
      timestamp: Date.now() - 86400000 * 3,
    },
    {
      partyType: 'customer',
      partyId: customer2,
      partyName: 'مطعم وبيتزا السفير',
      transactionType: 'add_debt',
      date: todayStr,
      amount: 100000,
      receiptNumber: 'INV-1002',
      notes: 'دين مبيعات آجل فاتورة INV-1002',
      timestamp: Date.now() - 3600000,
    },
    {
      partyType: 'customer',
      partyId: customer2,
      partyName: 'مطعم وبيتزا السفير',
      transactionType: 'payment',
      date: todayStr,
      amount: 50000,
      receiptNumber: 'CUST-301',
      notes: 'تسديد جزء من فاتورة قدور الضغط',
      timestamp: Date.now(),
    },
  ]);

  // 6. Seed Sample Purchase Invoices
  const purchaseCount = await db.purchaseInvoices.count();
  if (purchaseCount === 0) {
    const pInv1 = await db.purchaseInvoices.add({
      invoiceNumber: 'PUR-1001',
      supplierId: supplier1,
      supplierName: 'شركة الرافدين للتجهيزات المنزلية',
      invoiceDate: new Date(Date.now() - 86400000 * 5).toISOString().split('T')[0],
      currency: 'IQD',
      exchangeRate: 1500,
      paymentStatus: 'debt',
      subtotal: 1500000,
      discount: 0,
      totalAmount: 1500000,
      paidAmount: 0,
      remainingDebt: 1500000,
      totalAmountIQD: 1500000,
      paidAmountIQD: 0,
      remainingDebtIQD: 1500000,
      itemsCount: 2,
      notes: 'شحنة توريد أطقم قدور وملاعق ألمانية',
      timestamp: Date.now() - 86400000 * 5,
    });

    await db.purchaseInvoiceItems.bulkAdd([
      {
        purchaseInvoiceId: pInv1,
        barcode: '690123456701',
        itemName: 'طقم قدور جرانيت تركي 9 قطع أصلي',
        category: 'أطقم قدور',
        quantity: 15,
        buyPrice: 85000,
        buyPriceIQD: 85000,
        sellPrice: 125000,
        sellPriceIQD: 125000,
        partnerRatio: 10,
        partnerAmount: 8500,
        partnerAmountIQD: 8500,
        costPerUnit: 93500,
        costPerUnitIQD: 93500,
        totalLinePrice: 1275000,
        totalLinePriceIQD: 1275000,
      },
      {
        purchaseInvoiceId: pInv1,
        barcode: '690123456707',
        itemName: 'طقم ملاعق وشوك ستانلس ستيل 24 قطعة مذهب',
        category: 'ملاعق وسكاكين',
        quantity: 15,
        buyPrice: 15000,
        buyPriceIQD: 15000,
        sellPrice: 24000,
        sellPriceIQD: 24000,
        partnerRatio: 0,
        partnerAmount: 0,
        partnerAmountIQD: 0,
        costPerUnit: 15000,
        costPerUnitIQD: 15000,
        totalLinePrice: 225000,
        totalLinePriceIQD: 225000,
      }
    ]);
  }

  // 7. Seed Sample Expenses
  const expensesCount = await db.expenses.count();
  if (expensesCount === 0) {
    await db.expenses.bulkAdd([
      {
        title: 'إيجار المحل الشهري',
        category: 'إيجارات',
        amount: 250000,
        expenseDate: todayStr,
        notes: 'دفعة إيجار المحل للشهر الحالي',
        createdAt: new Date().toISOString(),
        timestamp: Date.now() - 86400000 * 2,
      },
      {
        title: 'فاتورة كهرباء ومولد',
        category: 'تشغيلية',
        amount: 50000,
        expenseDate: todayStr,
        notes: 'اشتراك مولد المحل والتكييف',
        createdAt: new Date().toISOString(),
        timestamp: Date.now() - 86400000,
      },
      {
        title: 'مصاريف نقل وتفريغ بضاعة',
        category: 'نقل وتوصيل',
        amount: 25000,
        expenseDate: todayStr,
        notes: 'أجور عمال تفريغ الشحنة',
        createdAt: new Date().toISOString(),
        timestamp: Date.now(),
      },
    ]);
  }

  // 8. Seed Default Store Settings
  await db.settings.put({
    id: 1,
    storeName: 'زجاجيات السفير - للتجهيزات المنزلية والمطبخ',
    storePhone: '0780 111 2233 / 0770 444 5566',
    storeAddress: 'بغداد - الكرادة - شارع 52 الرئيسي',
    taxRate: 0,
    currency: 'د.ع',
    receiptFooter: 'شكراً لزيارتكم! البضاعة المباعة تستبدل خلال 3 أيام بشرط وجود الفاتورة.',
    defaultPrinterType: 'thermal-80',
    lowStockThreshold: 5,
  });

  // Mark persistent seed flag to prevent auto-reseeding
  localStorage.setItem('zojajiyat_initial_seeded', 'true');
  console.log('Database seeded successfully!');
}
