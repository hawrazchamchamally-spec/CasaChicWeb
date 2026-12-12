import * as XLSX from 'xlsx';
import { db } from '../services/db';
import { toEnglishDigits } from './numberUtils';
import { getEnglishDateStamp, getEnglishDateTimeStamp } from './backupUtils';

// Download Excel Template for Inventory Import
export function downloadExcelTemplate() {
  const headers = [
    {
      'الباركود': '690123456799',
      'اسم المادة': 'طقم كاسات عصير كريستال 6 قطع',
      'القسم': 'زجاجيات وكريستال',
      'عدد القطع في السيت': 6,
      'الكمية (بالقطع)': 36,
      'سعر الشراء للقطعة (د.ع)': 2500,
      'مبلغ الشريك (د.ع)': 1000,
      'تطبيق مبلغ الشريك': 'سيت', // 'قطعة' | 'سيت'
      'سعر البيع للقطعة (د.ع)': 4000,
      'اسم المورد': 'مؤسسة النجم الذهبي للزجاجيات',
      'الحد الأدنى للتنبيه': 5,
      'وصف المادة': 'زجاج مقاوم للحرارة ومذهب',
    },
    {
      'الباركود': '690123456800',
      'اسم المادة': 'قدر طهي ستانلس ستيل 5 لتر',
      'القسم': 'أطقم قدور ومقالي',
      'عدد القطع في السيت': 1,
      'الكمية (بالقطع)': 10,
      'سعر الشراء للقطعة (د.ع)': 25000,
      'مبلغ الشريك (د.ع)': 2000,
      'تطبيق مبلغ الشريك': 'قطعة',
      'سعر البيع للقطعة (د.ع)': 38000,
      'اسم المورد': 'شركة الرافدين للتجهيزات المنزلية',
      'الحد الأدنى للتنبيه': 3,
      'وصف المادة': 'قاعدة ثقيلة 3 طبقات توزيع حرارة',
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(headers);
  
  // Set columns width
  worksheet['!cols'] = [
    { wch: 16 }, // Barcode
    { wch: 32 }, // Item Name
    { wch: 20 }, // Category
    { wch: 18 }, // Items Per Set
    { wch: 16 }, // Quantity (pieces)
    { wch: 22 }, // Purchase Price
    { wch: 18 }, // Partner Amount
    { wch: 18 }, // Partner Amount Type
    { wch: 22 }, // Selling Price
    { wch: 30 }, // Supplier Name
    { wch: 18 }, // Min Stock
    { wch: 30 }, // Description
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'نموذج المواد');

  // Export file
  XLSX.writeFile(workbook, 'نموذج_استيراد_المواد_زجاجيات.xlsx');
}

// Read and Validate Excel or CSV file
export async function parseAndValidateExcel(file, existingProducts = [], existingSuppliers = []) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert to array of JSON objects
        const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (rawRows.length === 0) {
          return resolve({
            success: false,
            error: 'ملف Excel فارغ أو لا يحتوي على صفوف بيانات.',
          });
        }

        const validRows = [];
        const errorRows = [];
        const foundBarcodes = new Set(existingProducts.map(p => String(p.barcode).trim()));
        const fileBarcodes = new Set();
        const suppliersToCreate = new Set();

        const existingSupplierNames = new Set(existingSuppliers.map(s => s.name.trim().toLowerCase()));

        rawRows.forEach((row, idx) => {
          const rowNum = idx + 2; // Row number in Excel sheet

          // Header Mapping Fallback (Arabic or English)
          const barcode = String(
            row['الباركود'] || row['باركود'] || row['Barcode'] || row['barcode'] || ''
          ).trim();

          const name = String(
            row['اسم المادة'] || row['اسم المنتج'] || row['Name'] || row['name'] || ''
          ).trim();

          const category = String(
            row['القسم'] || row['تصنيف'] || row['Category'] || row['category'] || 'أدوات مطبخ'
          ).trim();

          const itemsPerSet = Math.max(1, Number(
            row['عدد القطع في السيت'] || row['قطع السيت'] || row['Items Per Set'] || row['itemsPerSet'] || 1
          ));

          const quantity = Number(
            row['الكمية (بالقطع)'] || row['الكمية'] || row['العدد'] || row['Quantity'] || row['qty'] || 0
          );

          const purchasePrice = Number(
            row['سعر الشراء للقطعة (د.ع)'] || row['سعر الشراء (د.ع)'] || row['سعر الشراء'] || row['Purchase Price'] || row['purchasePrice'] || 0
          );

          const partnerAmount = Number(
            row['مبلغ الشريك (د.ع)'] || row['مبلغ الشريك'] || row['حصة الشريك'] || row['Partner Amount'] || row['partnerAmount'] || 0
          );

          const rawType = String(
            row['تطبيق مبلغ الشريك'] || row['نوع تطبيق مبلغ الشريك'] || row['نوع الشريك'] || row['Partner Type'] || ''
          ).trim();

          const partnerAmountType = (rawType.includes('سيت') || rawType.toLowerCase().includes('set')) ? 'per_set' : 'per_piece';

          const sellingPrice = Number(
            row['سعر البيع للقطعة (د.ع)'] || row['سعر البيع (د.ع)'] || row['سعر البيع'] || row['Selling Price'] || row['sellingPrice'] || 0
          );

          const supplierName = String(
            row['اسم المورد'] || row['المورد'] || row['Supplier'] || row['supplierName'] || ''
          ).trim();

          const minStock = Number(
            row['الحد الأدنى للتنبيه'] || row['الحد الأدنى'] || row['minStock'] || 5
          );

          const description = String(
            row['وصف المادة'] || row['الوصف'] || row['description'] || ''
          ).trim();

          const errors = [];

          if (!barcode) errors.push('الباركود مفقود');
          if (!name) errors.push('اسم المادة مفقود');
          if (purchasePrice <= 0) errors.push('سعر الشراء غير صحيح');
          if (partnerAmount < 0) errors.push('مبلغ الشريك لا يمكن أن يكون سالباً');
          if (sellingPrice <= 0) errors.push('سعر البيع غير صحيح');
          
          const partnerSharePerPiece = partnerAmountType === 'per_set' ? (itemsPerSet > 0 ? (partnerAmount / itemsPerSet) : partnerAmount) : partnerAmount;
          const totalCostPerPiece = purchasePrice + partnerSharePerPiece;
          if (sellingPrice < totalCostPerPiece) errors.push('سعر البيع أقل من التكلفة الكلية للقطعة (شراء + حصة الشريك)');

          if (fileBarcodes.has(barcode)) {
            errors.push('الباركود مكرر داخل نفس الملف');
          } else if (barcode) {
            fileBarcodes.add(barcode);
          }

          if (foundBarcodes.has(barcode)) {
            errors.push('الباركود موجود مسبقاً في قاعدة البيانات');
          }

          if (supplierName && !existingSupplierNames.has(supplierName.toLowerCase())) {
            suppliersToCreate.add(supplierName);
          }

          const parsedObj = {
            rowNum,
            barcode: barcode || `690${Math.floor(100000000 + Math.random() * 900000000)}`,
            name,
            category,
            itemsPerSet,
            quantity: isNaN(quantity) ? 0 : quantity,
            purchasePrice: isNaN(purchasePrice) ? 0 : purchasePrice,
            partnerAmount: isNaN(partnerAmount) ? 0 : Math.max(0, partnerAmount),
            partnerAmountType,
            partnerSharePerPiece,
            totalCost: totalCostPerPiece,
            sellingPrice: isNaN(sellingPrice) ? 0 : sellingPrice,
            supplierName,
            minStock: isNaN(minStock) ? 5 : minStock,
            unit: 'قطعة',
            description,
            errors,
          };

          if (errors.length > 0) {
            errorRows.push(parsedObj);
          } else {
            validRows.push(parsedObj);
          }
        });

        resolve({
          success: true,
          totalRows: rawRows.length,
          validRows,
          errorRows,
          newSuppliersToCreate: Array.from(suppliersToCreate),
        });

      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
}

// Export Expenses to Excel
export function exportExpensesToExcel(expenses = [], periodLabel = 'كافة المصاريف') {
  const rows = expenses.map((exp, idx) => ({
    'ت': idx + 1,
    'التاريخ': toEnglishDigits(exp.expenseDate || exp.date || ''),
    'عنوان / سبب المصروف': exp.title || '',
    'الفئة': exp.category || 'أخرى',
    'المبلغ (د.ع)': Number(exp.amount || 0),
    'الملاحظات': exp.notes || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!views'] = [{ rightToLeft: true }];
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 32 },
    { wch: 18 },
    { wch: 18 },
    { wch: 35 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'سجل المصاريف');
  XLSX.writeFile(workbook, `تقرير_المصاريف_${getEnglishDateStamp()}.xlsx`);
}

/**
 * Helper to download a SheetJS workbook directly via Browser Blob Download.
 */
async function saveWorkbookFile(workbook, defaultFileName) {
  const wbArray = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbArray], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultFileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { success: true, canceled: false, fileName: defaultFileName };
}

/**
 * Forces specific columns in an AOA worksheet to be stored as explicit text
 * (e.g., Barcodes, Phone numbers) so Excel keeps English digits intact without scientific notation.
 */
function enforceTextColumns(worksheet, colIndices = [], startRow = 1) {
  if (!worksheet['!ref']) return;
  const range = XLSX.utils.decode_range(worksheet['!ref']);
  for (let r = startRow; r <= range.e.r; r++) {
    for (const c of colIndices) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = worksheet[addr];
      if (cell && cell.v !== undefined && cell.v !== null && cell.v !== '') {
        cell.v = toEnglishDigits(String(cell.v));
        cell.t = 's';
        cell.z = '@';
      }
    }
  }
}

/**
 * Applies numeric thousands formatting (#,##0) to currency/numeric columns in a worksheet.
 */
function applyNumberFormat(worksheet, colIndices = [], startRow = 1, format = '#,##0') {
  if (!worksheet['!ref']) return;
  const range = XLSX.utils.decode_range(worksheet['!ref']);
  for (let r = startRow; r <= range.e.r; r++) {
    for (const c of colIndices) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = worksheet[addr];
      if (cell && typeof cell.v === 'number') {
        cell.t = 'n';
        cell.z = format;
      }
    }
  }
}

/**
 * Exports ALL system accounts to a formatted Arabic multi-sheet Excel (.xlsx) workbook:
 *  Sheet 1: المبيعات والفواتير (Sales & Invoices)
 *  Sheet 2: جرد المخزون الحالي (Current Inventory)
 *  Sheet 3: المصاريف والديون (Expenses, Customer & Supplier Accounts, Debt Log)
 */
export async function exportAllAccountsToExcel() {
  const [
    invoicesRaw,
    salesRaw,
    products,
    expenses,
    customers,
    suppliers,
    debtPayments,
  ] = await Promise.all([
    db.invoices.orderBy('timestamp').reverse().toArray(),
    db.sales.orderBy('timestamp').reverse().toArray(),
    db.products.toArray(),
    db.expenses.orderBy('timestamp').reverse().toArray(),
    db.customers.toArray(),
    db.suppliers.toArray(),
    db.debtPayments.toArray(),
  ]);

  const invoicesList = invoicesRaw.length > 0 ? invoicesRaw : salesRaw;
  const workbook = XLSX.utils.book_new();

  // =========================================================================
  // SHEET 1: ورقة المبيعات والفواتير (Sales & Invoices)
  // =========================================================================
  let sumPureSales = 0;
  let sumDelivery = 0;
  let sumFinalAmount = 0;
  let sumCost = 0;
  let sumPartner = 0;
  let sumProfit = 0;

  const salesHeader = [
    'ت',
    'رقم الفاتورة',
    'التاريخ',
    'الزبون',
    'طريقة الدفع',
    'مبلغ المبيعات الصافي (د.ع)',
    'أجور التوصيل (د.ع)',
    'المبلغ الإجمالي للفاتورة (د.ع)',
    'التكلفة (د.ع)',
    'حصة الشريك (د.ع)',
    'صافي الربح (د.ع)',
  ];

  const salesRows = invoicesList.map((inv, idx) => {
    const finalAmt = Math.round(Number(inv.finalAmount !== undefined ? inv.finalAmount : (inv.totalAmount || 0)));
    const delivery = Math.round(Number(inv.deliveryFee !== undefined ? inv.deliveryFee : (inv.DeliveryFee || 0)));
    const pureSales = Math.max(0, finalAmt - delivery);
    const partner = Math.round(Number(inv.totalPartnerDues || 0));
    const profit = Math.round(Number(inv.totalProfit !== undefined ? inv.totalProfit : (inv.netProfit || 0)));
    const cost = inv.totalCost !== undefined && inv.totalCost !== null
      ? Math.round(Number(inv.totalCost))
      : Math.max(0, pureSales - profit);

    sumPureSales += pureSales;
    sumDelivery += delivery;
    sumFinalAmount += finalAmt;
    sumCost += cost;
    sumPartner += partner;
    sumProfit += profit;

    return [
      idx + 1,
      toEnglishDigits(inv.invoiceNumber || `INV-${inv.id}`),
      toEnglishDigits(inv.invoiceDate || inv.date || ''),
      inv.customerName || inv.CustomerName || 'زبون نقدي',
      inv.paymentType === 'debt' ? 'آجل (دين)' : 'نقدي',
      pureSales,
      delivery,
      finalAmt,
      cost,
      partner,
      profit,
    ];
  });

  const salesAoa = [
    salesHeader,
    ...salesRows,
    [
      '',
      'الإجمالي الكلي',
      toEnglishDigits(`${invoicesList.length} فاتورة`),
      '',
      '',
      sumPureSales,
      sumDelivery,
      sumFinalAmount,
      sumCost,
      sumPartner,
      sumProfit,
    ],
  ];

  const salesSheet = XLSX.utils.aoa_to_sheet(salesAoa);
  salesSheet['!views'] = [{ rightToLeft: true }];
  salesSheet['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
    { wch: 14 },
    { wch: 22 },
    { wch: 18 },
    { wch: 24 },
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
  ];
  enforceTextColumns(salesSheet, [1, 2], 1);
  applyNumberFormat(salesSheet, [5, 6, 7, 8, 9, 10], 1, '#,##0');
  XLSX.utils.book_append_sheet(workbook, salesSheet, 'المبيعات والفواتير');

  // =========================================================================
  // SHEET 2: ورقة جرد المخزون الحالي (Current Inventory)
  // =========================================================================
  let totalStockQty = 0;
  let totalInventoryBuyValue = 0;
  let totalInventorySellValue = 0;

  const inventoryHeader = [
    'ت',
    'اسم المادة',
    'القسم',
    'الباركود',
    'الكمية المتبقية (قطعة)',
    'عدد القطع بالسيت',
    'سعر الشراء للقطعة (د.ع)',
    'حصة الشريك (د.ع)',
    'سعر البيع للقطعة (د.ع)',
    'إجمالي قيمة المخزون بالشراء (د.ع)',
    'إجمالي قيمة المخزون بالبيع (د.ع)',
    'المورد',
  ];

  const inventoryRows = products.map((p, idx) => {
    const qty = Number(p.quantity || 0);
    const itemsPerSet = Math.max(1, Number(p.itemsPerSet || 1));
    const buyPrice = Math.round(Number(p.purchasePrice || 0));
    const sellPrice = Math.round(Number(p.sellingPrice || 0));
    const partnerAmt = Math.round(Number(p.partnerAmount || 0));
    const stockBuyValue = Math.round(qty * buyPrice);
    const stockSellValue = Math.round(qty * sellPrice);

    totalStockQty += qty;
    totalInventoryBuyValue += stockBuyValue;
    totalInventorySellValue += stockSellValue;

    return [
      idx + 1,
      p.name || '',
      p.category || 'عام',
      toEnglishDigits(p.barcode || ''),
      qty,
      itemsPerSet,
      buyPrice,
      partnerAmt,
      sellPrice,
      stockBuyValue,
      stockSellValue,
      p.supplierName || 'غير محدد',
    ];
  });

  const inventoryAoa = [
    inventoryHeader,
    ...inventoryRows,
    [
      '',
      'إجمالي المخزون الحالي',
      toEnglishDigits(`${products.length} مادة`),
      '',
      totalStockQty,
      '',
      '',
      '',
      '',
      totalInventoryBuyValue,
      totalInventorySellValue,
      '',
    ],
  ];

  const inventorySheet = XLSX.utils.aoa_to_sheet(inventoryAoa);
  inventorySheet['!views'] = [{ rightToLeft: true }];
  inventorySheet['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 20 },
    { wch: 18 },
    { wch: 20 },
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
    { wch: 20 },
    { wch: 26 },
    { wch: 26 },
    { wch: 26 },
  ];
  enforceTextColumns(inventorySheet, [3], 1);
  applyNumberFormat(inventorySheet, [4, 5, 6, 7, 8, 9, 10], 1, '#,##0');
  XLSX.utils.book_append_sheet(workbook, inventorySheet, 'جرد المخزون الحالي');

  // =========================================================================
  // SHEET 3: ورقة المصاريف والديون (Expenses, Customer & Supplier Accounts)
  // =========================================================================
  const totalExpensesAmt = expenses.reduce((s, e) => s + Math.round(Number(e.amount || 0)), 0);

  // Compute Customer Accounts Summary
  const customerAccounts = customers.map((cust, idx) => {
    const custTxns = debtPayments.filter(
      (p) => p.partyType === 'customer' && (p.partyId === cust.id || p.partyName === cust.name)
    );
    let totalDebt = 0;
    let totalPaid = 0;
    custTxns.forEach((t) => {
      const amt = Math.round(Number(t.amount || 0));
      if (t.transactionType === 'add_debt') totalDebt += amt;
      else totalPaid += amt;
    });
    // Fallback if customer has credit invoices not logged in debtPayments
    if (totalDebt === 0) {
      const invoiceDebt = invoicesList
        .filter((inv) => inv.customerId === cust.id)
        .reduce((sum, inv) => sum + Math.round(Number(inv.remainingDebt || 0)), 0);
      totalDebt = invoiceDebt;
    }
    const balance = Math.max(0, totalDebt - totalPaid);
    return {
      idx: idx + 1,
      name: cust.name || '',
      phone: toEnglishDigits(cust.phone || ''),
      totalDebt,
      totalPaid,
      balance,
      notes: cust.notes || '',
    };
  });

  const sumCustDebt = customerAccounts.reduce((s, c) => s + c.totalDebt, 0);
  const sumCustPaid = customerAccounts.reduce((s, c) => s + c.totalPaid, 0);
  const sumCustBalance = customerAccounts.reduce((s, c) => s + c.balance, 0);

  // Compute Supplier Accounts Summary
  const supplierAccounts = suppliers.map((supp, idx) => {
    const suppTxns = debtPayments.filter(
      (p) => p.partyType === 'supplier' && (p.partyId === supp.id || p.partyName === supp.name)
    );
    let totalDebt = 0;
    let totalPaid = 0;
    suppTxns.forEach((t) => {
      const amt = Math.round(Number(t.amount || 0));
      if (t.transactionType === 'add_debt') totalDebt += amt;
      else totalPaid += amt;
    });
    const balance = Math.max(0, totalDebt - totalPaid);
    return {
      idx: idx + 1,
      name: supp.name || '',
      phone: toEnglishDigits(supp.phone || ''),
      totalDebt,
      totalPaid,
      balance,
      notes: supp.notes || '',
    };
  });

  const sumSuppDebt = supplierAccounts.reduce((s, x) => s + x.totalDebt, 0);
  const sumSuppPaid = supplierAccounts.reduce((s, x) => s + x.totalPaid, 0);
  const sumSuppBalance = supplierAccounts.reduce((s, x) => s + x.balance, 0);

  const expensesAndDebtsAoa = [];

  // Section A: Expenses
  expensesAndDebtsAoa.push(['أولاً: سجل المصاريف والنفقات المسجلة']);
  expensesAndDebtsAoa.push(['ت', 'التاريخ', 'عنوان / سبب المصروف', 'الفئة', 'المبلغ (د.ع)', 'الملاحظات']);
  if (expenses.length > 0) {
    expenses.forEach((exp, idx) => {
      expensesAndDebtsAoa.push([
        idx + 1,
        toEnglishDigits(exp.expenseDate || exp.date || ''),
        exp.title || '',
        exp.category || 'أخرى',
        Math.round(Number(exp.amount || 0)),
        exp.notes || '',
      ]);
    });
  } else {
    expensesAndDebtsAoa.push(['-', '-', 'لا توجد مصاريف مسجلة', '-', 0, '']);
  }
  expensesAndDebtsAoa.push(['', 'إجمالي المصاريف', toEnglishDigits(`${expenses.length} قيد`), '', totalExpensesAmt, '']);
  expensesAndDebtsAoa.push([]);

  // Section B: Customers Accounts
  expensesAndDebtsAoa.push(['ثانياً: حسابات وديون العملاء']);
  expensesAndDebtsAoa.push(['ت', 'اسم العميل', 'رقم الهاتف', 'إجمالي الديون (د.ع)', 'إجمالي التسديدات (د.ع)', 'الرصيد المتبقي بذمة العميل (د.ع)', 'ملاحظات']);
  if (customerAccounts.length > 0) {
    customerAccounts.forEach((c) => {
      expensesAndDebtsAoa.push([c.idx, c.name, c.phone, c.totalDebt, c.totalPaid, c.balance, c.notes]);
    });
  } else {
    expensesAndDebtsAoa.push(['-', 'لا يوجد عملاء مسجلون', '-', 0, 0, 0, '']);
  }
  expensesAndDebtsAoa.push(['', 'إجمالي حسابات العملاء', toEnglishDigits(`${customerAccounts.length} عميل`), sumCustDebt, sumCustPaid, sumCustBalance, '']);
  expensesAndDebtsAoa.push([]);

  // Section C: Suppliers Accounts
  expensesAndDebtsAoa.push(['ثالثاً: حسابات وديون الموردين']);
  expensesAndDebtsAoa.push(['ت', 'اسم المورد', 'رقم الهاتف', 'إجمالي الديون (د.ع)', 'إجمالي التسديدات (د.ع)', 'الرصيد المتبقي للمورد (د.ع)', 'ملاحظات']);
  if (supplierAccounts.length > 0) {
    supplierAccounts.forEach((s) => {
      expensesAndDebtsAoa.push([s.idx, s.name, s.phone, s.totalDebt, s.totalPaid, s.balance, s.notes]);
    });
  } else {
    expensesAndDebtsAoa.push(['-', 'لا يوجد موردون مسجلون', '-', 0, 0, 0, '']);
  }
  expensesAndDebtsAoa.push(['', 'إجمالي حسابات الموردين', toEnglishDigits(`${supplierAccounts.length} مورد`), sumSuppDebt, sumSuppPaid, sumSuppBalance, '']);
  expensesAndDebtsAoa.push([]);

  // Section D: Detailed Debt Transactions Log
  const sortedDebts = [...debtPayments].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  expensesAndDebtsAoa.push(['رابعاً: السجل التفصيلي لحركات الديون والتسديدات']);
  expensesAndDebtsAoa.push(['ت', 'التاريخ', 'الطرف', 'الاسم', 'نوع الحركة', 'المبلغ (د.ع)', 'رقم الوصل / الملاحظات']);
  if (sortedDebts.length > 0) {
    sortedDebts.forEach((d, idx) => {
      expensesAndDebtsAoa.push([
        idx + 1,
        toEnglishDigits(d.date || ''),
        d.partyType === 'supplier' ? 'مورد' : 'عميل',
        d.partyName || '',
        d.transactionType === 'add_debt' ? 'إضافة دين' : 'تسديد دفعة',
        Math.round(Number(d.amount || 0)),
        [d.receiptNumber ? toEnglishDigits(d.receiptNumber) : '', d.notes || ''].filter(Boolean).join(' - '),
      ]);
    });
  } else {
    expensesAndDebtsAoa.push(['-', '-', '-', 'لا توجد حركات ديون مسجلة', '-', 0, '']);
  }

  const expensesDebtsSheet = XLSX.utils.aoa_to_sheet(expensesAndDebtsAoa);
  expensesDebtsSheet['!views'] = [{ rightToLeft: true }];
  expensesDebtsSheet['!cols'] = [
    { wch: 8 },
    { wch: 24 },
    { wch: 28 },
    { wch: 22 },
    { wch: 22 },
    { wch: 26 },
    { wch: 36 },
  ];
  applyNumberFormat(expensesDebtsSheet, [3, 4, 5], 1, '#,##0');
  XLSX.utils.book_append_sheet(workbook, expensesDebtsSheet, 'المصاريف والديون');

  const defaultFileName = `Zojajiyat_Accounts_${getEnglishDateTimeStamp()}.xlsx`;
  const saveRes = await saveWorkbookFile(workbook, defaultFileName);

  return {
    ...saveRes,
    stats: {
      invoicesCount: invoicesList.length,
      productsCount: products.length,
      expensesCount: expenses.length,
      customersCount: customers.length,
      suppliersCount: suppliers.length,
    },
  };
}

/**
 * Exports Product Performance & Profit Analytics report to Excel (.xlsx) with English digits.
 */
export async function exportProductAnalyticsToExcel(rows = [], { startDate = '', endDate = '', sortModeLabel = '' } = {}) {
  let totalSoldPieces = 0;
  let totalRemaining = 0;
  let totalSales = 0;
  let totalCost = 0;
  let totalProfit = 0;

  const header = [
    'ت',
    'اسم المادة',
    'القسم',
    'الباركود',
    'الكمية المباعة (قطعة)',
    'الرصيد المتبقي بالمخزن',
    'إجمالي المبيعات (د.ع)',
    'إجمالي رأس المال / الكلفة (د.ع)',
    'إجمالي صافي الربح (د.ع)',
    'هامش الربح (%)',
    'حالة الحركة',
  ];

  const dataRows = rows.map((item, idx) => {
    totalSoldPieces += item.soldPieces;
    totalRemaining += item.remainingStock;
    totalSales += item.totalSales;
    totalCost += item.totalCost;
    totalProfit += item.netProfit;

    const statusLabel = item.soldPieces === 0
      ? 'راكد (لم يُبع)'
      : item.soldPieces <= 2
      ? 'حركة ضعيفة'
      : 'نشط';

    return [
      idx + 1,
      item.name,
      item.category || 'عام',
      toEnglishDigits(item.barcode || ''),
      item.soldPieces,
      item.remainingStock,
      Math.round(item.totalSales),
      Math.round(item.totalCost),
      Math.round(item.netProfit),
      toEnglishDigits(`${item.profitMargin.toFixed(1)}%`),
      statusLabel,
    ];
  });

  const overallMargin = totalSales > 0 ? ((totalProfit / totalSales) * 100).toFixed(1) : '0.0';
  const periodText = startDate || endDate
    ? toEnglishDigits(`الفترة: ${startDate || 'البداية'} إلى ${endDate || 'اليوم'}`)
    : 'كافة الفترات';

  const aoa = [
    ['تقرير تحليل حركة وأرباح المواد', periodText, sortModeLabel || ''],
    [],
    header,
    ...dataRows,
    [
      '',
      'الإجمالي الكلي',
      toEnglishDigits(`${rows.length} مادة`),
      '',
      totalSoldPieces,
      totalRemaining,
      Math.round(totalSales),
      Math.round(totalCost),
      Math.round(totalProfit),
      toEnglishDigits(`${overallMargin}%`),
      '',
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!views'] = [{ rightToLeft: true }];
  ws['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 20 },
    { wch: 18 },
    { wch: 20 },
    { wch: 20 },
    { wch: 22 },
    { wch: 26 },
    { wch: 22 },
    { wch: 16 },
    { wch: 18 },
  ];
  enforceTextColumns(ws, [3, 9], 3);
  applyNumberFormat(ws, [4, 5, 6, 7, 8], 3, '#,##0');

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, ws, 'تحليل حركة وأرباح المواد');

  const defaultFileName = `Product_Profit_Analytics_${getEnglishDateStamp()}.xlsx`;
  return saveWorkbookFile(workbook, defaultFileName);
}

