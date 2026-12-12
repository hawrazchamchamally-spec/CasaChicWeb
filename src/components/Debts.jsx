import React, { useState, useMemo } from 'react';
import { 
  Wallet, 
  Users, 
  Truck, 
  PlusCircle, 
  DollarSign, 
  History, 
  Search, 
  X, 
  CheckCircle,
  FileText,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  AlertCircle,
  ShieldCheck,
  Receipt
} from 'lucide-react';

export default function Debts({ 
  customers = [], 
  suppliers = [], 
  sales = [], 
  debtPayments = [], 
  onAddDebtPayment, 
  onAddCustomer,
  onAddSupplier,
  darkMode 
}) {
  const [activeSubTab, setActiveSubTab] = useState('suppliers'); // 'suppliers' | 'customers'
  const [searchTerm, setSearchTerm] = useState('');
  
  // Transaction Dialog State (Modal for Adding Debt or Paying Installment)
  const [isTransactionDialogOpen, setIsTransactionDialogOpen] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [transactionType, setTransactionType] = useState('add_debt'); // 'add_debt' (إضافة دين جديد) | 'payment' (سداد دفعة)
  const [amountInput, setAmountInput] = useState('');
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().split('T')[0]);
  const [receiptNumberInput, setReceiptNumberInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  // Account Statement Modal State
  const [statementSupplier, setStatementSupplier] = useState(null);

  // Customer Payment Modal State
  const [customerPaymentModalData, setCustomerPaymentModalData] = useState(null);
  const [custPaymentAmount, setCustPaymentAmount] = useState('');

  // Quick Add Supplier Modal inside transaction dialog
  const [isQuickAddSupplierOpen, setIsQuickAddSupplierOpen] = useState(false);
  const [newSuppName, setNewSuppName] = useState('');
  const [newSuppPhone, setNewSuppPhone] = useState('');

  // Compute Supplier Debts Summary & Transaction History
  const supplierDebtsSummary = useMemo(() => {
    return suppliers.map(supp => {
      // Filter transactions for this supplier
      const suppTxns = debtPayments
        .filter(p => p.partyType === 'supplier' && (p.partyId === supp.id || p.partyName === supp.name))
        .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

      let runningBalance = 0;
      let totalAddDebt = 0;
      let totalPayments = 0;

      const historyWithRunningBalance = suppTxns.map(txn => {
        const amt = Number(txn.amount) || 0;
        const type = txn.transactionType || 'payment';

        if (type === 'add_debt') {
          runningBalance += amt;
          totalAddDebt += amt;
        } else {
          runningBalance -= amt;
          totalPayments += amt;
        }

        return {
          ...txn,
          runningBalance: Math.max(0, runningBalance),
        };
      });

      const currentBalance = Math.max(0, totalAddDebt - totalPayments);

      return {
        ...supp,
        totalAddDebt,
        totalPayments,
        currentBalance,
        historyWithRunningBalance,
      };
    });
  }, [suppliers, debtPayments]);

  // Selected supplier object inside transaction dialog (for live UX balance card)
  const selectedSupplierObj = useMemo(() => {
    if (!selectedSupplierId) return null;
    return supplierDebtsSummary.find(s => s.id === Number(selectedSupplierId));
  }, [selectedSupplierId, supplierDebtsSummary]);

  // Compute Customer Debts Summary
  const customerDebtsSummary = useMemo(() => {
    return customers.map(cust => {
      const custSales = sales.filter(s => s.customerId === cust.id);
      const totalSalesDebt = custSales.reduce((acc, s) => acc + (s.remainingDebt || 0), 0);

      const custPayments = debtPayments.filter(p => p.partyType === 'customer' && p.partyId === cust.id);
      const totalPaidBack = custPayments.reduce((acc, p) => acc + (p.amount || 0), 0);

      const currentBalance = Math.max(0, totalSalesDebt - totalPaidBack);

      return {
        ...cust,
        totalSalesDebt,
        totalPaidBack,
        currentBalance,
        salesCount: custSales.length,
        paymentsHistory: custPayments,
      };
    });
  }, [customers, sales, debtPayments]);

  // Filtered Lists
  const filteredSuppliers = useMemo(() => {
    return supplierDebtsSummary.filter(s => 
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      (s.phone || '').includes(searchTerm)
    );
  }, [supplierDebtsSummary, searchTerm]);

  const filteredCustomers = useMemo(() => {
    return customerDebtsSummary.filter(c => 
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      (c.phone || '').includes(searchTerm)
    );
  }, [customerDebtsSummary, searchTerm]);

  // Open Transaction Dialog Window
  const handleOpenTransactionDialog = (defaultSuppId = '', defaultType = 'add_debt') => {
    setSelectedSupplierId(defaultSuppId || (suppliers[0]?.id || ''));
    setTransactionType(defaultType);
    setAmountInput('');
    setDateInput(new Date().toISOString().split('T')[0]);
    setReceiptNumberInput('');
    setNotesInput('');
    setIsTransactionDialogOpen(true);
  };

  // Submit Transaction Dialog (إضافة دين جديد / سداد دفعة)
  const handleTransactionSubmit = (e) => {
    e.preventDefault();
    if (!selectedSupplierId) return alert('يرجى اختيار المورد أولاً.');
    if (!amountInput || Number(amountInput) <= 0) return alert('يرجى إدخال مبلغ مالي صحيح.');

    const supp = suppliers.find(s => s.id === Number(selectedSupplierId));

    onAddDebtPayment({
      partyType: 'supplier',
      partyId: Number(selectedSupplierId),
      partyName: supp ? supp.name : 'مورد غير محدد',
      transactionType, // 'add_debt' | 'payment'
      amount: Number(amountInput),
      date: dateInput || new Date().toISOString().split('T')[0],
      receiptNumber: receiptNumberInput.trim(),
      notes: notesInput.trim() || (transactionType === 'add_debt' ? 'طلب بضاعة بالآجل' : 'سداد دفعة للمورد'),
      timestamp: Date.now(),
    });

    setIsTransactionDialogOpen(false);
    alert(`تم تسجيل حركة (${transactionType === 'add_debt' ? 'إضافة دين جديد' : 'سداد دفعة'}) بنجاح!`);
  };

  // Submit Quick Add Supplier inside Dialog
  const handleQuickAddSupplier = (e) => {
    e.preventDefault();
    if (!newSuppName.trim()) return;
    onAddSupplier({ name: newSuppName, phone: newSuppPhone }).then(newId => {
      if (newId) setSelectedSupplierId(newId);
    });
    setNewSuppName('');
    setNewSuppPhone('');
    setIsQuickAddSupplierOpen(false);
  };

  // Submit Customer Debt Payment
  const handleCustomerPaymentSubmit = (e) => {
    e.preventDefault();
    if (!custPaymentAmount || Number(custPaymentAmount) <= 0) return alert('يرجى إدخال مبلغ صحيح.');

    onAddDebtPayment({
      partyType: 'customer',
      partyId: customerPaymentModalData.partyId,
      partyName: customerPaymentModalData.partyName,
      transactionType: 'payment',
      date: new Date().toISOString().split('T')[0],
      amount: Number(custPaymentAmount),
      notes: 'تسديد دفعة من حساب الزبون',
      timestamp: Date.now(),
    });

    setCustomerPaymentModalData(null);
    setCustPaymentAmount('');
  };

  return (
    <div className="p-4 md:p-5 space-y-4 md:space-y-5 w-full">
      {/* Header & Main Prominent Action Button */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black flex items-center gap-2">
            <Wallet className="w-6 h-6 text-amber-500" />
            <span>إدارة الديون وحسابات الموردين والعملاء</span>
          </h2>

        </div>

        {/* PROMINENT MAIN BUTTON */}
        <button
          onClick={() => handleOpenTransactionDialog()}
          className="flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black text-sm transition-all shadow-xl shadow-amber-500/25 hover:scale-[1.02] active:scale-95"
        >
          <PlusCircle className="w-5 h-5" />
          <span>تسجيل حركة دين / دفعة ماليّة للمورد</span>
        </button>
      </div>

      {/* Sub Tabs Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveSubTab('suppliers')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-extrabold text-xs transition-all ${
              activeSubTab === 'suppliers'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                : darkMode
                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                : 'bg-white border text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>حسابات وديون الموردين</span>
          </button>

          <button
            onClick={() => setActiveSubTab('customers')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-extrabold text-xs transition-all ${
              activeSubTab === 'customers'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                : darkMode
                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                : 'bg-white border text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>ديون العملاء (المبيعات الآجلة)</span>
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث بالاسم أو رقم الهاتف..."
            className={`w-full pr-10 pl-3 py-2 rounded-xl text-xs font-semibold border outline-none ${
              darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          />
        </div>
      </div>

      {/* SUPPLIERS DEBTS & AUDIT LOG TABLE */}
      {activeSubTab === 'suppliers' && (
        <div className="space-y-4">
          <div className={`rounded-3xl border overflow-hidden ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="table-responsive-container overflow-x-auto w-full">
              <table className="w-full text-right text-xs min-w-[950px] 2xl:min-w-full">
              <thead>
                <tr className={`border-b font-extrabold text-slate-400 ${
                  darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
                }`}>
                  <th className="py-4 px-4">اسم المورد / الشركة</th>
                  <th className="py-4 px-4">رقم الهاتف</th>
                  <th className="py-4 px-4">إجمالي البضاعة الآجلة (ديون مضافة)</th>
                  <th className="py-4 px-4">إجمالي المسدد له (دفعات)</th>
                  <th className="py-4 px-4">صافي الدين المستحق الحالي</th>
                  <th className="py-4 px-4 text-center">إجراءات وكشف الحساب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-semibold">
                {filteredSuppliers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 font-bold">
                      لا يوجد موردين مطبقين لنتائج البحث.
                    </td>
                  </tr>
                ) : (
                  filteredSuppliers.map(supp => (
                    <tr key={supp.id} className="hover:bg-amber-500/5 transition-colors">
                      <td className="py-4 px-4 font-black text-sm text-amber-400">{supp.name}</td>
                      <td className="py-4 px-4 font-mono text-slate-300">{supp.phone || 'بدون رقم'}</td>
                      <td className="py-4 px-4 font-mono text-rose-400 font-bold">
                        +{supp.totalAddDebt.toLocaleString('en-US')} د.ع
                      </td>
                      <td className="py-4 px-4 font-mono text-emerald-400 font-bold">
                        -{supp.totalPayments.toLocaleString('en-US')} د.ع
                      </td>
                      <td className="py-4 px-4">
                        <span className={`font-mono font-black text-sm px-3 py-1 rounded-xl ${
                          supp.currentBalance > 0
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            : 'bg-emerald-500/20 text-emerald-400'
                        }`}>
                          {supp.currentBalance.toLocaleString('en-US')} د.ع
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleOpenTransactionDialog(supp.id, 'add_debt')}
                            className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 font-bold text-xs"
                          >
                            + إضافة دين/سداد
                          </button>

                          <button
                            onClick={() => setStatementSupplier(supp)}
                            className="px-3 py-1.5 rounded-xl bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 font-bold text-xs flex items-center gap-1"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>كشف الحساب والتفاصيل</span>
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

      {/* CUSTOMERS DEBTS TABLE */}
      {activeSubTab === 'customers' && (
        <div className="space-y-4">
          <div className={`rounded-3xl border overflow-hidden ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="table-responsive-container overflow-x-auto w-full">
              <table className="w-full text-right text-xs min-w-[900px] 2xl:min-w-full">
              <thead>
                <tr className={`border-b font-extrabold text-slate-400 ${
                  darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
                }`}>
                  <th className="py-4 px-4">اسم العميل</th>
                  <th className="py-4 px-4">رقم الهاتف والعنوان</th>
                  <th className="py-4 px-4">إجمالي المبيعات الآجلة</th>
                  <th className="py-4 px-4">إجمالي المسدد</th>
                  <th className="py-4 px-4">المبلغ المتبقي كدين</th>
                  <th className="py-4 px-4 text-center">إجراءات السداد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 font-semibold">
                {filteredCustomers.map(cust => (
                  <tr key={cust.id} className="hover:bg-amber-500/5 transition-colors">
                    <td className="py-4 px-4 font-black text-sm">{cust.name}</td>
                    <td className="py-4 px-4 text-slate-400">{cust.phone || 'بدون رقم'} • {cust.address || 'العراق'}</td>
                    <td className="py-4 px-4 font-mono font-bold">{cust.totalSalesDebt.toLocaleString('en-US')} د.ع</td>
                    <td className="py-4 px-4 font-mono text-emerald-400 font-bold">{cust.totalPaidBack.toLocaleString('en-US')} د.ع</td>
                    <td className="py-4 px-4">
                      <span className={`font-mono font-black text-sm ${cust.currentBalance > 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                        {cust.currentBalance.toLocaleString('en-US')} د.ع
                      </span>
                    </td>
                    <td className="py-4 px-4 text-center">
                      <button
                        onClick={() => setCustomerPaymentModalData({
                          partyType: 'customer',
                          partyId: cust.id,
                          partyName: cust.name,
                          currentBalance: cust.currentBalance,
                        })}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all"
                      >
                        تسديد دفعة
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* TRANSACTION DIALOG WINDOW (FIXED OFFSET & TOP MARGIN) */}
      {isTransactionDialogOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-xl rounded-3xl border shadow-2xl p-6 space-y-5 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="text-lg font-black flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-500" />
                <span>نافذة تسجيل حركة دين / دفعة ماليّة</span>
              </h3>
              <button onClick={() => setIsTransactionDialogOpen(false)} className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleTransactionSubmit} className="space-y-4">
              {/* 1. Supplier Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-300">1. اختر المورد (Supplier) *</label>
                  <button
                    type="button"
                    onClick={() => setIsQuickAddSupplierOpen(true)}
                    className="text-[11px] font-bold text-amber-400 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>إضافة مورد جديد للقائمة</span>
                  </button>
                </div>
                <select
                  required
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <option value="">-- اختر المورد من القائمة --</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.phone || 'بدون رقم'})</option>
                  ))}
                </select>
              </div>

              {/* UX ENHANCEMENT: Live Current Balance Card */}
              {selectedSupplierObj && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-amber-400">الرصيد الحقيقي المتبقي للمورد حالياً:</span>
                    <p className="text-[10px] text-slate-400 mt-0.5">اسم المورد: {selectedSupplierObj.name}</p>
                  </div>
                  <div className="text-left font-mono font-black text-base text-amber-400">
                    {selectedSupplierObj.currentBalance.toLocaleString('en-US')} د.ع
                  </div>
                </div>
              )}

              {/* 2. Transaction Type Selection */}
              <div>
                <label className="block text-xs font-bold mb-2 text-slate-300">2. نوع الحركة (Transaction Type) *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTransactionType('add_debt')}
                    className={`p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between ${
                      transactionType === 'add_debt'
                        ? 'bg-rose-500/20 border-rose-500 text-rose-300 ring-2 ring-rose-500/30'
                        : darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs">🔴 إضافة دين جديد</span>
                      <ArrowUpRight className="w-4 h-4 text-rose-400" />
                    </div>
                    <p className="text-[10px] mt-1 text-slate-400 font-semibold">طلب بضاعة بالآجل / زيادة الدين علينا</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTransactionType('payment')}
                    className={`p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between ${
                      transactionType === 'payment'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/30'
                        : darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs">🟢 سداد دفعة للمورد</span>
                      <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                    </div>
                    <p className="text-[10px] mt-1 text-slate-400 font-semibold">دفع مبلغ نقدي للمورد / تقليل الدين</p>
                  </button>
                </div>
              </div>

              {/* 3. Amount & 4. Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-300">3. المبلغ المالي (د.ع) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="أدخل المبلغ بالدينار..."
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-amber-400' : 'bg-slate-50 border-slate-200 text-amber-600'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-300">4. تاريخ الحركة *</label>
                  <input
                    type="date"
                    required
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              {/* 5. Receipt / Invoice No (Optional) */}
              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">5. رقم الوصل / الفاتورة الورقية (اختياري)</label>
                <input
                  type="text"
                  value={receiptNumberInput}
                  onChange={(e) => setReceiptNumberInput(e.target.value)}
                  placeholder="مثلاً: REC-9042 أو رقم وصل توريد القدور"
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              {/* 6. Notes */}
              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">6. ملاحظات تفاصيل الحركة</label>
                <textarea
                  rows={2}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="ملاحظات تفاوض، بضاعة مضافة، أو تفاصيل السداد..."
                  className={`w-full px-4 py-2 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              {/* Modal Controls */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsTransactionDialogOpen(false)}
                  className="px-5 py-2.5 rounded-2xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 active:scale-95"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>تأكيد وحفظ الحركة</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUPPLIER STATEMENT & AUDIT LOG MODAL (FIXED OFFSET & TOP MARGIN) */}
      {statementSupplier && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-4xl rounded-3xl border shadow-2xl p-6 space-y-6 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <div>
                <h3 className="text-xl font-black flex items-center gap-2">
                  <FileText className="w-6 h-6 text-amber-500" />
                  <span>كشف الحساب والسجل التاريخي للمورد: {statementSupplier.name}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{statementSupplier.phone} • {statementSupplier.address}</p>
              </div>
              <button onClick={() => setStatementSupplier(null)} className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Supplier Balance Summary Card */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
                <span className="text-xs font-bold">إجمالي ديون البضاعة الآجلة المضافة</span>
                <h4 className="text-xl font-black font-mono mt-1">+{statementSupplier.totalAddDebt.toLocaleString('en-US')} د.ع</h4>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <span className="text-xs font-bold">إجمالي المبالغ والدفعات المسددة</span>
                <h4 className="text-xl font-black font-mono mt-1">-{statementSupplier.totalPayments.toLocaleString('en-US')} د.ع</h4>
              </div>

              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <span className="text-xs font-bold">صافي الدين المستحق الحالي</span>
                <h4 className="text-xl font-black font-mono mt-1">{statementSupplier.currentBalance.toLocaleString('en-US')} د.ع</h4>
              </div>
            </div>

            {/* Historical Audit Log Table */}
            <div className="space-y-3">
              <h4 className="font-extrabold text-sm flex items-center gap-2">
                <History className="w-4 h-4 text-amber-500" />
                <span>سجل كشف الحساب والعمليات المالية ({statementSupplier.historyWithRunningBalance.length}):</span>
              </h4>

              <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
                <table className="w-full text-right text-xs min-w-[950px]">
                  <thead className="bg-slate-800 font-bold text-slate-300">
                    <tr>
                      <th className="py-3 px-4">التاريخ</th>
                      <th className="py-3 px-4">نوع الحركة</th>
                      <th className="py-3 px-4">المبلغ المالي</th>
                      <th className="py-3 px-4">رقم الوصل / الفاتورة</th>
                      <th className="py-3 px-4">الرصيد المتبقي بعد الحركة</th>
                      <th className="py-3 px-4">الملاحظات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40 font-semibold">
                    {statementSupplier.historyWithRunningBalance.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          لا توجد حركات ديون مسجلة لهذا المورد سابقاً.
                        </td>
                      </tr>
                    ) : (
                      statementSupplier.historyWithRunningBalance.map(txn => (
                        <tr key={txn.id} className="hover:bg-amber-500/5">
                          <td className="py-3 px-4 text-slate-400">{txn.date}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1 ${
                              txn.transactionType === 'add_debt'
                                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            }`}>
                              {txn.transactionType === 'add_debt' ? '🔴 إضافة دين جديد' : '🟢 سداد دفعة'}
                            </span>
                          </td>
                          <td className={`py-3 px-4 font-mono font-black ${
                            txn.transactionType === 'add_debt' ? 'text-rose-400' : 'text-emerald-400'
                          }`}>
                            {txn.transactionType === 'add_debt' ? '+' : '-'}{txn.amount.toLocaleString('en-US')} د.ع
                          </td>
                          <td className="py-3 px-4 font-mono text-amber-400 font-bold">
                            {txn.receiptNumber || 'غير محدد'}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-200">
                            {txn.runningBalance.toLocaleString('en-US')} د.ع
                          </td>
                          <td className="py-3 px-4 text-slate-300">{txn.notes || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setStatementSupplier(null)}
                className="px-6 py-2.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK ADD SUPPLIER MODAL (FIXED OFFSET & TOP MARGIN) */}
      {isQuickAddSupplierOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-sm rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <h3 className="font-bold text-sm">إضافة مورد جديد للقائمة</h3>
            <form onSubmit={handleQuickAddSupplier} className="space-y-3">
              <input
                type="text"
                required
                placeholder="اسم المورد أو الشركة..."
                value={newSuppName}
                onChange={(e) => setNewSuppName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none bg-slate-800 border-slate-700"
              />
              <input
                type="text"
                placeholder="رقم الهاتف..."
                value={newSuppPhone}
                onChange={(e) => setNewSuppPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none bg-slate-800 border-slate-700"
              />
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setIsQuickAddSupplierOpen(false)} className="px-3 py-1.5 text-xs">إلغاء</button>
                <button type="submit" className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs">حفظ واختيار</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOMER PAYMENT MODAL (FIXED OFFSET & TOP MARGIN) */}
      {customerPaymentModalData && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="font-black text-base flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-amber-500" />
                <span>تسجيل تسديد من الزبون - {customerPaymentModalData.partyName}</span>
              </h3>
              <button onClick={() => setCustomerPaymentModalData(null)} className="p-1 rounded-full hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCustomerPaymentSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">المبلغ المراد تسديده (د.ع)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={custPaymentAmount}
                  onChange={(e) => setCustPaymentAmount(e.target.value)}
                  placeholder="أدخل المبلغ المسدد من العميل..."
                  className="w-full px-4 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none bg-slate-800 border-slate-700 text-amber-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setCustomerPaymentModalData(null)}
                  className="px-4 py-2 rounded-xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
                >
                  تأكيد تسديد الدفعة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
