import React, { useState, useMemo } from 'react';
import { 
  Users, 
  UserPlus, 
  PlusCircle, 
  Search, 
  Edit, 
  Trash2, 
  Phone, 
  MapPin, 
  User, 
  DollarSign, 
  History, 
  X, 
  Check,
  ShieldCheck,
  FileText,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  Plus,
  Wallet
} from 'lucide-react';

export default function Customers({ 
  customers = [], 
  sales = [], 
  debtPayments = [], 
  onAddCustomer, 
  onUpdateCustomer, 
  onDeleteCustomer,
  onAddDebtPayment,
  darkMode 
}) {
  const [searchTerm, setSearchTerm] = useState('');
  
  // Add / Edit Customer Modal State
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [customerFormData, setCustomerFormData] = useState({
    name: '',
    phone: '',
    address: '',
    notes: '',
  });

  // Customer Transaction Dialog State (Modal for Adding Debt or Receiving Payment)
  const [isTransactionDialogOpen, setIsTransactionDialogOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [transactionType, setTransactionType] = useState('add_debt'); // 'add_debt' (إضافة دين جديد على العميل) | 'payment' (استلام دفعة من العميل)
  const [amountInput, setAmountInput] = useState('');
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().split('T')[0]);
  const [receiptNumberInput, setReceiptNumberInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  // Account Statement Modal State
  const [statementCustomer, setStatementCustomer] = useState(null);

  // Quick Add Customer inside Transaction Dialog
  const [isQuickAddCustomerOpen, setIsQuickAddCustomerOpen] = useState(false);
  const [quickCustName, setQuickCustName] = useState('');
  const [quickCustPhone, setQuickCustPhone] = useState('');

  // Calculate detailed Customer Debts & Audit Log History
  const customersWithStats = useMemo(() => {
    return customers.map(cust => {
      // Filter transactions for this customer from debtPayments
      const custTxns = debtPayments
        .filter(p => p.partyType === 'customer' && (p.partyId === cust.id || p.partyName === cust.name))
        .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

      let runningBalance = 0;
      let totalAddDebt = 0;
      let totalPayments = 0;

      const historyWithRunningBalance = custTxns.map(txn => {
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
        ...cust,
        totalAddDebt,
        totalPayments,
        currentBalance,
        historyWithRunningBalance,
      };
    });
  }, [customers, debtPayments]);

  // Selected customer object inside transaction dialog (for live UX balance card)
  const selectedCustomerObj = useMemo(() => {
    if (!selectedCustomerId) return null;
    return customersWithStats.find(c => c.id === Number(selectedCustomerId));
  }, [selectedCustomerId, customersWithStats]);

  // Filtered Customers List
  const filteredCustomers = useMemo(() => {
    return customersWithStats.filter(c => 
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.phone || '').includes(searchTerm) ||
      (c.address || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [customersWithStats, searchTerm]);

  // Total Summary KPIs
  const totalDebtsSum = useMemo(() => {
    return customersWithStats.reduce((acc, c) => acc + c.currentBalance, 0);
  }, [customersWithStats]);

  const totalPaymentsSum = useMemo(() => {
    return customersWithStats.reduce((acc, c) => acc + c.totalPayments, 0);
  }, [customersWithStats]);

  // Open Add Customer Modal
  const handleOpenAddCustomerModal = () => {
    setEditingCustomer(null);
    setCustomerFormData({ name: '', phone: '', address: '', notes: '' });
    setIsCustomerModalOpen(true);
  };

  // Open Edit Customer Modal
  const handleOpenEditCustomerModal = (cust) => {
    setEditingCustomer(cust);
    setCustomerFormData({
      name: cust.name || '',
      phone: cust.phone || '',
      address: cust.address || '',
      notes: cust.notes || '',
    });
    setIsCustomerModalOpen(true);
  };

  // Submit Add / Edit Customer
  const handleCustomerSubmit = (e) => {
    e.preventDefault();
    if (!customerFormData.name.trim()) return alert('يرجى إدخال اسم العميل.');

    if (editingCustomer) {
      onUpdateCustomer(editingCustomer.id, customerFormData);
    } else {
      onAddCustomer(customerFormData);
    }

    setIsCustomerModalOpen(false);
  };

  // Open Transaction Dialog Window
  const handleOpenTransactionDialog = (defaultCustId = '', defaultType = 'add_debt') => {
    setSelectedCustomerId(defaultCustId || (customers[0]?.id || ''));
    setTransactionType(defaultType);
    setAmountInput('');
    setDateInput(new Date().toISOString().split('T')[0]);
    setReceiptNumberInput('');
    setNotesInput('');
    setIsTransactionDialogOpen(true);
  };

  // Submit Customer Transaction Dialog
  const handleTransactionSubmit = (e) => {
    e.preventDefault();
    if (!selectedCustomerId) return alert('يرجى اختيار العميل أولاً.');
    if (!amountInput || Number(amountInput) <= 0) return alert('يرجى إدخال مبلغ مالي صحيح.');

    const cust = customers.find(c => c.id === Number(selectedCustomerId));

    onAddDebtPayment({
      partyType: 'customer',
      partyId: Number(selectedCustomerId),
      partyName: cust ? cust.name : 'عميل غير محدد',
      transactionType, // 'add_debt' | 'payment'
      amount: Number(amountInput),
      date: dateInput || new Date().toISOString().split('T')[0],
      receiptNumber: receiptNumberInput.trim(),
      notes: notesInput.trim() || (transactionType === 'add_debt' ? 'بيع آجل / إضافة دين' : 'استلام دفعة من العميل'),
      timestamp: Date.now(),
    });

    setIsTransactionDialogOpen(false);
    alert(`تم تسجيل حركة (${transactionType === 'add_debt' ? 'إضافة دين على العميل' : 'استلام دفعة من العميل'}) بنجاح!`);
  };

  // Submit Quick Add Customer inside Transaction Dialog
  const handleQuickAddCustomerSubmit = (e) => {
    e.preventDefault();
    if (!quickCustName.trim()) return;
    onAddCustomer({ name: quickCustName, phone: quickCustPhone }).then(newId => {
      if (newId) setSelectedCustomerId(newId);
    });
    setQuickCustName('');
    setQuickCustPhone('');
    setIsQuickAddCustomerOpen(false);
  };

  return (
    <div className="p-4 md:p-5 space-y-4 md:space-y-5 w-full">
      {/* Top Header & Action Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black flex items-center gap-2">
            <Users className="w-6 h-6 text-amber-500" />
            <span>إدارة العملاء والديون الآجلة (Customers Management)</span>
          </h2>

        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* PROMINENT MAIN BUTTON */}
          <button
            onClick={() => handleOpenTransactionDialog()}
            className="flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black text-sm transition-all shadow-xl shadow-amber-500/25 hover:scale-[1.02] active:scale-95"
          >
            <PlusCircle className="w-5 h-5" />
            <span>تسجيل حركة دين / سداد عميل</span>
          </button>

          {/* SECONDARY BUTTON */}
          <button
            onClick={handleOpenAddCustomerModal}
            className={`flex items-center gap-2 px-4 py-3 rounded-2xl border font-bold text-xs transition-all ${
              darkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-800'
            }`}
          >
            <UserPlus className="w-4 h-4 text-amber-500" />
            <span>إضافة عميل جديد</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`p-5 rounded-3xl border ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold">عدد العملاء المسجلين</span>
            <Users className="w-5 h-5 text-amber-500" />
          </div>
          <h3 className="text-2xl font-black mt-2">{customersWithStats.length} عميل</h3>
        </div>

        <div className={`p-5 rounded-3xl border ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between text-rose-400">
            <span className="text-xs font-bold">إجمالي ديون العملاء المتبقية</span>
            <Wallet className="w-5 h-5 text-rose-400" />
          </div>
          <h3 className="text-2xl font-black mt-2 font-mono text-rose-400">{totalDebtsSum.toLocaleString('en-US')} د.ع</h3>
        </div>

        <div className={`p-5 rounded-3xl border ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between text-emerald-400">
            <span className="text-xs font-bold">إجمالي الدفعات المسددة من العملاء</span>
            <DollarSign className="w-5 h-5 text-emerald-400" />
          </div>
          <h3 className="text-2xl font-black mt-2 font-mono text-emerald-400">{totalPaymentsSum.toLocaleString('en-US')} د.ع</h3>
        </div>
      </div>

      {/* Search Bar */}
      <div className={`p-4 rounded-3xl border flex items-center gap-4 ${
        darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute right-4 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ابحث باسم العميل، رقم الهاتف، أو العنوان..."
            className={`w-full pr-11 pl-4 py-2 rounded-2xl text-xs font-semibold border outline-none ${
              darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          />
        </div>
      </div>

      {/* Customers Table */}
      <div className={`rounded-3xl border overflow-hidden ${
        darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="table-responsive-container overflow-x-auto w-full">
          <table className="w-full text-right text-xs min-w-[950px] 2xl:min-w-full">
            <thead>
              <tr className={`border-b font-extrabold text-slate-400 ${
                darkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50'
              }`}>
                <th className="py-4 px-4">اسم العميل</th>
                <th className="py-4 px-4">رقم الهاتف</th>
                <th className="py-4 px-4">العنوان</th>
                <th className="py-4 px-4">إجمالي الديون الآجلة (+)</th>
                <th className="py-4 px-4">إجمالي المسدد (-)</th>
                <th className="py-4 px-4">صافي الدين المتبقي</th>
                <th className="py-4 px-4 text-center">إجراءات وكشف الحساب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 font-semibold">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-bold">
                    لا يوجد عملاء مطابقين للبحث.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map(cust => (
                  <tr key={cust.id} className="hover:bg-amber-500/5 transition-colors">
                    <td className="py-4 px-4">
                      <div className="font-black text-sm text-amber-400">{cust.name}</div>
                      {cust.notes && <div className="text-[11px] text-slate-400 mt-0.5">{cust.notes}</div>}
                    </td>

                    <td className="py-4 px-4 font-mono text-slate-300">{cust.phone || 'بدون رقم'}</td>

                    <td className="py-4 px-4 text-slate-300">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        <span>{cust.address || 'العراق'}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4 font-mono font-bold text-rose-400">
                      +{cust.totalAddDebt.toLocaleString('en-US')} د.ع
                    </td>

                    <td className="py-4 px-4 font-mono font-bold text-emerald-400">
                      -{cust.totalPayments.toLocaleString('en-US')} د.ع
                    </td>

                    <td className="py-4 px-4">
                      <span className={`font-mono font-black text-sm px-3 py-1 rounded-xl ${
                        cust.currentBalance > 0
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          : 'bg-emerald-500/20 text-emerald-400'
                      }`}>
                        {cust.currentBalance.toLocaleString('en-US')} د.ع
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleOpenTransactionDialog(cust.id, 'add_debt')}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 font-bold text-xs"
                        >
                          + حركة دين/سداد
                        </button>

                        <button
                          onClick={() => setStatementCustomer(cust)}
                          className="px-3 py-1.5 rounded-xl bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 font-bold text-xs flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>كشف الحساب والتفاصيل</span>
                        </button>

                        <button
                          onClick={() => handleOpenEditCustomerModal(cust)}
                          className="p-1.5 rounded-xl bg-blue-500/10 text-blue-400 hover:bg-blue-500/20"
                          title="تعديل العميل"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => {
                            if (confirm(`هل أنت متأكد من حذف العميل "${cust.name}"؟`)) {
                              onDeleteCustomer(cust.id);
                            }
                          }}
                          className="p-1.5 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                          title="حذف العميل"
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

      {/* CUSTOMER TRANSACTION DIALOG WINDOW (FIXED OFFSET & CENTERING) */}
      {isTransactionDialogOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-xl rounded-3xl border shadow-2xl p-6 space-y-5 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="text-lg font-black flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-500" />
                <span>نافذة تسجيل حركة دين / سداد عميل</span>
              </h3>
              <button onClick={() => setIsTransactionDialogOpen(false)} className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleTransactionSubmit} className="space-y-4">
              {/* 1. Customer Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-300">1. اختر العميل (Customer) *</label>
                  <button
                    type="button"
                    onClick={() => setIsQuickAddCustomerOpen(true)}
                    className="text-[11px] font-bold text-amber-400 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>إضافة عميل جديد للقائمة</span>
                  </button>
                </div>
                <select
                  required
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <option value="">-- اختر العميل من القائمة --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.phone || 'بدون رقم'})</option>
                  ))}
                </select>
              </div>

              {/* UX ENHANCEMENT: Live Current Balance Card */}
              {selectedCustomerObj && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-amber-400">الرصيد المتبقي كدين على العميل حالياً:</span>
                    <p className="text-[10px] text-slate-400 mt-0.5">اسم العميل: {selectedCustomerObj.name}</p>
                  </div>
                  <div className="text-left font-mono font-black text-base text-amber-400">
                    {selectedCustomerObj.currentBalance.toLocaleString('en-US')} د.ع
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
                      <span className="font-extrabold text-xs">🔴 إضافة دين جديد على العميل</span>
                      <ArrowUpRight className="w-4 h-4 text-rose-400" />
                    </div>
                    <p className="text-[10px] mt-1 text-slate-400 font-semibold">بيع بالآجل / زيادة الدين على العميل</p>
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
                      <span className="font-extrabold text-xs">🟢 استلام دفعة من العميل</span>
                      <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                    </div>
                    <p className="text-[10px] mt-1 text-slate-400 font-semibold">تسديد نقدي / تقليل الدين المتبقي</p>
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
                <label className="block text-xs font-bold mb-1 text-slate-300">5. رقم الوصل / الفاتورة (اختياري)</label>
                <input
                  type="text"
                  value={receiptNumberInput}
                  onChange={(e) => setReceiptNumberInput(e.target.value)}
                  placeholder="مثلاً: REC-5021 أو رقم وصل السداد الورقي"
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
                  placeholder="ملاحظات البضاعة الآجلة أو تسديد الدفعة..."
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

      {/* CUSTOMER AUDIT LOG & ACCOUNT STATEMENT MODAL */}
      {statementCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-4xl rounded-3xl border shadow-2xl p-6 space-y-6 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <div>
                <h3 className="text-xl font-black flex items-center gap-2">
                  <FileText className="w-6 h-6 text-amber-500" />
                  <span>كشف الحساب والسجل التاريخي للعميل: {statementCustomer.name}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{statementCustomer.phone} • {statementCustomer.address}</p>
              </div>
              <button onClick={() => setStatementCustomer(null)} className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer Balance Summary Card */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
                <span className="text-xs font-bold">إجمالي المبيعات والديون المضافة</span>
                <h4 className="text-xl font-black font-mono mt-1">+{statementCustomer.totalAddDebt.toLocaleString('en-US')} د.ع</h4>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <span className="text-xs font-bold">إجمالي المبالغ والدفعات المسددة</span>
                <h4 className="text-xl font-black font-mono mt-1">-{statementCustomer.totalPayments.toLocaleString('en-US')} د.ع</h4>
              </div>

              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <span className="text-xs font-bold">صافي الدين المستحق الحالي</span>
                <h4 className="text-xl font-black font-mono mt-1">{statementCustomer.currentBalance.toLocaleString('en-US')} د.ع</h4>
              </div>
            </div>

            {/* Historical Audit Log Table */}
            <div className="space-y-3">
              <h4 className="font-extrabold text-sm flex items-center gap-2">
                <History className="w-4 h-4 text-amber-500" />
                <span>سجل كشف الحساب والعمليات المالية ({statementCustomer.historyWithRunningBalance.length}):</span>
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
                    {statementCustomer.historyWithRunningBalance.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          لا توجد حركات ديون مسجلة لهذا العميل سابقاً.
                        </td>
                      </tr>
                    ) : (
                      statementCustomer.historyWithRunningBalance.map(txn => (
                        <tr key={txn.id} className="hover:bg-amber-500/5">
                          <td className="py-3 px-4 text-slate-400">{txn.date}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1 ${
                              txn.transactionType === 'add_debt'
                                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            }`}>
                              {txn.transactionType === 'add_debt' ? '🔴 إضافة دين آجل' : '🟢 استلام دفعة'}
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
                onClick={() => setStatementCustomer(null)}
                className="px-6 py-2.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT CUSTOMER MODAL */}
      {isCustomerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-lg rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="text-lg font-black flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-500" />
                <span>{editingCustomer ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}</span>
              </h3>
              <button onClick={() => setIsCustomerModalOpen(false)} className="p-1 rounded-full hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCustomerSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">اسم العميل *</label>
                <input
                  type="text"
                  required
                  value={customerFormData.name}
                  onChange={(e) => setCustomerFormData({ ...customerFormData, name: e.target.value })}
                  placeholder="مثلاً: الحاج أبو أحمد"
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">رقم الهاتف</label>
                <input
                  type="text"
                  value={customerFormData.phone}
                  onChange={(e) => setCustomerFormData({ ...customerFormData, phone: e.target.value })}
                  placeholder="07711223344"
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">العنوان</label>
                <input
                  type="text"
                  value={customerFormData.address}
                  onChange={(e) => setCustomerFormData({ ...customerFormData, address: e.target.value })}
                  placeholder="بغداد - المنصور"
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={customerFormData.notes}
                  onChange={(e) => setCustomerFormData({ ...customerFormData, notes: e.target.value })}
                  placeholder="ملاحظات عن حساب العميل والتسديد..."
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCustomerModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
                >
                  <Check className="w-4 h-4" />
                  <span>حفظ بيانات العميل</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK ADD CUSTOMER MODAL */}
      {isQuickAddCustomerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-sm rounded-3xl border shadow-2xl p-6 space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <h3 className="font-bold text-sm">إضافة عميل جديد للقائمة</h3>
            <form onSubmit={handleQuickAddCustomerSubmit} className="space-y-3">
              <input
                type="text"
                required
                placeholder="اسم العميل..."
                value={quickCustName}
                onChange={(e) => setQuickCustName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none bg-slate-800 border-slate-700"
              />
              <input
                type="text"
                placeholder="رقم الهاتف..."
                value={quickCustPhone}
                onChange={(e) => setQuickCustPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none bg-slate-800 border-slate-700"
              />
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setIsQuickAddCustomerOpen(false)} className="px-3 py-1.5 text-xs">إلغاء</button>
                <button type="submit" className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs">حفظ واختيار</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
