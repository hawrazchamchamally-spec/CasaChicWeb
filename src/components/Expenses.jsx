import React, { useState, useMemo } from 'react';
import { 
  Receipt, 
  Plus, 
  Search, 
  Calendar, 
  Trash2, 
  Edit3, 
  Download, 
  TrendingDown, 
  DollarSign, 
  Filter, 
  Tag, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  X,
  Wallet,
  Building2,
  Users,
  Wrench,
  Truck,
  Zap
} from 'lucide-react';
import { exportExpensesToExcel } from '../utils/excelUtils';

const DEFAULT_CATEGORIES = [
  { id: 'تشغيلية', name: 'تشغيلية', icon: Zap, color: 'amber' },
  { id: 'إيجارات', name: 'إيجارات', icon: Building2, color: 'purple' },
  { id: 'رواتب', name: 'رواتب', icon: Users, color: 'blue' },
  { id: 'صيانة', name: 'صيانة', icon: Wrench, color: 'rose' },
  { id: 'نقل وتوصيل', name: 'نقل وتوصيل', icon: Truck, color: 'cyan' },
  { id: 'أخرى', name: 'أخرى', icon: Tag, color: 'slate' },
];

export default function Expenses({ 
  expenses = [], 
  onAddExpense, 
  onUpdateExpense, 
  onDeleteExpense, 
  darkMode 
}) {
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deleteConfirmExpense, setDeleteConfirmExpense] = useState(null);
  const [successToast, setSuccessToast] = useState('');

  // Form State
  const todayStr = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({
    title: '',
    category: 'تشغيلية',
    amount: '',
    expenseDate: todayStr,
    notes: '',
  });

  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [period, setPeriod] = useState('all'); // 'today' | 'week' | 'month' | 'year' | 'custom' | 'all'
  
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const [startDate, setStartDate] = useState(firstDayOfMonth);
  const [endDate, setEndDate] = useState(todayStr);

  // Format money helper in English numbers
  const formatMoney = (val) => (Number(val) || 0).toLocaleString('en-US') + ' د.ع';

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingExpense(null);
    setFormData({
      title: '',
      category: 'تشغيلية',
      amount: '',
      expenseDate: new Date().toISOString().split('T')[0],
      notes: '',
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (expense) => {
    setEditingExpense(expense);
    setFormData({
      title: expense.title || '',
      category: expense.category || 'تشغيلية',
      amount: expense.amount !== undefined ? expense.amount : '',
      expenseDate: expense.expenseDate || expense.date || todayStr,
      notes: expense.notes || '',
    });
    setIsModalOpen(true);
  };

  // Quick Preset Titles
  const quickSuggestions = [
    { title: 'إيجار المحل', category: 'إيجارات' },
    { title: 'فاتورة كهرباء ومولد', category: 'تشغيلية' },
    { title: 'رواتب موظفين', category: 'رواتب' },
    { title: 'مصاريف نقل بضاعة', category: 'نقل وتوصيل' },
    { title: 'صيانة وتصليح', category: 'صيانة' },
    { title: 'ضيافة وشاي وبوفيه', category: 'تشغيلية' },
    { title: 'أكياس ومواد تغليف', category: 'تشغيلية' },
  ];

  // Save Expense Handler (Add or Update)
  const handleSubmitExpense = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      return alert('يرجى كتابة عنوان أو سبب المصروف.');
    }
    const amountVal = Number(formData.amount);
    if (isNaN(amountVal) || amountVal <= 0) {
      return alert('يرجى إدخال مبلغ صحيح أكبر من الصفر.');
    }

    const payload = {
      title: formData.title.trim(),
      category: formData.category || 'أخرى',
      amount: amountVal,
      expenseDate: formData.expenseDate || todayStr,
      notes: (formData.notes || '').trim(),
      timestamp: editingExpense?.timestamp || Date.now(),
      createdAt: editingExpense?.createdAt || new Date().toISOString(),
    };

    try {
      if (editingExpense) {
        await onUpdateExpense(editingExpense.id, payload);
        showToast('تم تحديث بيانات المصروف بنجاح!');
      } else {
        await onAddExpense(payload);
        showToast('تم تسجيل المصروف الجديد بنجاح في قاعدة البيانات!');
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Save expense error:', err);
      alert(`حدث خطأ أثناء حفظ المصروف: ${err.message}`);
    }
  };

  // Delete Expense Handler
  const handleConfirmDelete = async () => {
    if (!deleteConfirmExpense) return;
    try {
      await onDeleteExpense(deleteConfirmExpense.id);
      showToast('تم حذف المصروف بنجاح.');
      setDeleteConfirmExpense(null);
    } catch (err) {
      console.error('Delete expense error:', err);
      alert(`حدث خطأ أثناء حذف المصروف: ${err.message}`);
    }
  };

  const showToast = (msg) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(''), 3500);
  };

  // Filtered Expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => {
      const expDate = exp.expenseDate || exp.date || '';
      const expTitle = (exp.title || '').toLowerCase();
      const expNotes = (exp.notes || '').toLowerCase();
      const search = searchTerm.toLowerCase();

      // Search match
      const matchSearch = !search || expTitle.includes(search) || expNotes.includes(search);

      // Category match
      const matchCategory = selectedCategory === 'all' || exp.category === selectedCategory;

      // Period match
      let matchPeriod = true;
      if (period === 'today') {
        matchPeriod = expDate === todayStr;
      } else if (period === 'week') {
        const d = new Date(expDate);
        matchPeriod = (now - d) / (1000 * 3600 * 24) <= 7;
      } else if (period === 'month') {
        const d = new Date(expDate);
        matchPeriod = d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      } else if (period === 'year') {
        const d = new Date(expDate);
        matchPeriod = d.getFullYear() === now.getFullYear();
      } else if (period === 'custom') {
        if (startDate && endDate) {
          matchPeriod = expDate >= startDate && expDate <= endDate;
        }
      }

      return matchSearch && matchCategory && matchPeriod;
    });
  }, [expenses, searchTerm, selectedCategory, period, startDate, endDate, todayStr, now]);

  // Overall Financial Calculations
  const todayTotalExpenses = useMemo(() => {
    return expenses
      .filter(e => (e.expenseDate || e.date) === todayStr)
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  }, [expenses, todayStr]);

  const thisMonthTotalExpenses = useMemo(() => {
    return expenses
      .filter(e => {
        const d = new Date(e.expenseDate || e.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  }, [expenses, now]);

  const filteredPeriodTotal = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  }, [filteredExpenses]);

  // Category Badge Colors
  const getCategoryBadge = (cat) => {
    switch (cat) {
      case 'إيجارات':
        return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
      case 'رواتب':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'تشغيلية':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
      case 'صيانة':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'نقل وتوصيل':
        return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
      default:
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  return (
    <div className="p-4 md:p-5 space-y-4 md:space-y-5 w-full">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-2xl shadow-2xl animate-in fade-in slide-in-from-top-4 duration-300 font-bold text-xs">
          <CheckCircle2 className="w-5 h-5" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header & Main Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight">إدارة المصاريف والنفقات</h1>
              <p className="text-xs text-slate-400 font-semibold mt-0.5">
                تسجيل ومتابعة كافة المصاريف والنفقات التشغيلية للمحل وحسابها في الأرباح
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => exportExpensesToExcel(filteredExpenses)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-xs font-bold transition-all ${
              darkMode 
                ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700' 
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 shadow-sm'
            }`}
            title="تصدير جدول المصاريف إلى ملف Excel"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            <span>تصدير Excel</span>
          </button>

          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/25 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل مصروف جديد</span>
          </button>
        </div>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Card 1: Today's Expenses */}
        <div className={`p-5 rounded-3xl border transition-all hover:scale-[1.01] ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold">مصاريف اليوم</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-2xl lg:text-3xl font-black mt-3 font-mono text-amber-400">
            {formatMoney(todayTotalExpenses)}
          </h3>
          <p className="text-xs text-slate-400 mt-2 font-semibold">
            إجمالي المصروفات المسجلة اليوم ({todayStr})
          </p>
        </div>

        {/* Card 2: This Month's Expenses */}
        <div className={`p-5 rounded-3xl border transition-all hover:scale-[1.01] ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold">مصاريف الشهر الحالي</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-2xl lg:text-3xl font-black mt-3 font-mono text-rose-400">
            {formatMoney(thisMonthTotalExpenses)}
          </h3>
          <p className="text-xs text-slate-400 mt-2 font-semibold">
            المجموع التراكمي لمصاريف هذا الشهر
          </p>
        </div>

        {/* Card 3: Filtered Period Expenses */}
        <div className={`p-5 rounded-3xl border transition-all hover:scale-[1.01] ${
          darkMode 
            ? 'bg-slate-900/90 border-cyan-500/30' 
            : 'bg-cyan-50/40 border-cyan-200 shadow-sm'
        }`}>
          <div className="flex items-center justify-between text-cyan-400">
            <span className="text-xs font-bold">إجمالي المصاريف للفترة المحددة</span>
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <h3 className="text-2xl lg:text-3xl font-black mt-3 font-mono text-cyan-400">
            {formatMoney(filteredPeriodTotal)}
          </h3>
          <p className="text-xs text-slate-400 mt-2 font-semibold flex items-center justify-between">
            <span>عدد العمليات المسجلة:</span>
            <span className="font-mono font-bold text-cyan-400">({filteredExpenses.length} حركة)</span>
          </p>
        </div>
      </div>

      {/* Filter & Controls Bar */}
      <div className={`p-5 rounded-3xl border space-y-4 ${
        darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 absolute right-4 top-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث عن عنوان المصروف أو الملاحظات..."
              className={`w-full pr-11 pl-4 py-2.5 rounded-2xl text-xs font-bold border outline-none transition-all ${
                darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
              }`}
            />
          </div>

          {/* Quick Period Buttons */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-800 border border-slate-700 overflow-x-auto">
            {[
              { id: 'all', label: 'الكل' },
              { id: 'today', label: 'اليوم' },
              { id: 'week', label: 'الأسبوع' },
              { id: 'month', label: 'الشهر' },
              { id: 'year', label: 'السنة' },
              { id: 'custom', label: 'مخصص' },
            ].map(p => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  period === p.id
                    ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Date Picker & Categories */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/50">
          {/* Categories Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedCategory === 'all'
                  ? 'bg-amber-500 text-slate-950 font-black'
                  : darkMode
                  ? 'bg-slate-800 text-slate-400 hover:text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              جميع الفئات
            </button>

            {DEFAULT_CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : darkMode
                    ? 'bg-slate-800 text-slate-400 hover:text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Custom Date Range when period === 'custom' */}
          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-bold">من:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <span className="text-xs text-slate-400 font-bold">إلى:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border outline-none ${
                  darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
          )}
        </div>
      </div>

      {/* Expenses Table */}
      <div className={`p-6 rounded-3xl border ${
        darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-extrabold text-base flex items-center gap-2">
            <Receipt className="w-5 h-5 text-amber-500" />
            <span>سجل المصاريف والنفقات ({filteredExpenses.length})</span>
          </h3>
          <span className="text-xs font-mono font-bold text-amber-400">
            المجموع: {formatMoney(filteredPeriodTotal)}
          </span>
        </div>

        <div className="table-responsive-container overflow-x-auto w-full">
          <table className="w-full text-right text-xs min-w-[850px]">
            <thead>
              <tr className={`border-b font-extrabold ${
                darkMode ? 'border-slate-800 bg-slate-950/40 text-slate-400' : 'border-slate-200 bg-slate-100 text-slate-700'
              }`}>
                <th className="py-3 px-4 w-12">#</th>
                <th className="py-3 px-4">التاريخ</th>
                <th className="py-3 px-4">عنوان / سبب المصروف</th>
                <th className="py-3 px-4">الفئة</th>
                <th className="py-3 px-4 font-mono">المبلغ بـ (د.ع)</th>
                <th className="py-3 px-4">الملاحظات</th>
                <th className="py-3 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className={`divide-y font-semibold ${darkMode ? 'divide-slate-800/40' : 'divide-slate-200'}`}>
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Wallet className="w-10 h-10 text-slate-600 mb-1" />
                      <p className="font-bold">لا توجد مصاريف مسجلة في هذه الفترة</p>
                      <p className="text-[11px] text-slate-500">اضغط على زر "تسجيل مصروف جديد" لإضافة أول مصروف</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp, idx) => {
                  const expDate = exp.expenseDate || exp.date || '';
                  return (
                    <tr key={exp.id || idx} className="hover:bg-amber-500/5 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-slate-500 font-bold">{idx + 1}</td>
                      <td className={`py-3.5 px-4 font-mono font-bold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{expDate}</td>
                      <td className={`py-3.5 px-4 font-extrabold ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                        {exp.title}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${getCategoryBadge(exp.category)}`}>
                          {exp.category || 'أخرى'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-black text-rose-400 text-sm">
                        {formatMoney(exp.amount)}
                      </td>
                      <td className={`py-3.5 px-4 text-xs max-w-xs truncate ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                        {exp.notes || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(exp)}
                            className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                            title="تعديل المصروف"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => setDeleteConfirmExpense(exp)}
                            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-colors"
                            title="حذف المصروف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Add / Edit Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg rounded-3xl border shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base">
                    {editingExpense ? 'تعديل بيانات المصروف' : 'تسجيل مصروف جديد'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    أدخل تفاصيل المصروف ليتم تسجيله في حسابات وأرباح المحل
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitExpense} className="p-6 space-y-4">
              {/* Quick Presets */}
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1.5">اقتراحات سريعة:</label>
                <div className="flex flex-wrap gap-1.5">
                  {quickSuggestions.map((item, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, title: item.title, category: item.category }))}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold transition-all border border-slate-700"
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-300 flex items-center gap-1">
                  <span>عنوان / سبب المصروف:</span>
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="مثال: إيجار المحل، كهرباء، رواتب، مصاريف نقل..."
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none transition-all ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                  }`}
                />
              </div>

              {/* Category & Amount Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Category Dropdown */}
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-slate-300 flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-amber-500" />
                    <span>فئة المصروف:</span>
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className={`w-full px-3 py-2.5 rounded-2xl text-xs font-bold border outline-none cursor-pointer ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {DEFAULT_CATEGORIES.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                {/* Amount Input */}
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-slate-300 flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                    <span>المبلغ بـ (د.ع):</span>
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    placeholder="مثال: 50000"
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none text-left ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-rose-400 focus:border-rose-500' : 'bg-slate-50 border-slate-200 text-rose-600 focus:border-rose-500'
                    }`}
                  />
                </div>
              </div>

              {/* Date Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-300 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                  <span>تاريخ المصروف:</span>
                </label>
                <input
                  type="date"
                  required
                  value={formData.expenseDate}
                  onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              {/* Notes Textarea */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-300 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>ملاحظات إضافية (اختياري):</span>
                </label>
                <textarea
                  rows="2"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="أي تفاصيل أو ملاحظات حول المصروف..."
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-semibold border outline-none transition-all resize-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-2xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/25 active:scale-95"
                >
                  {editingExpense ? 'حفظ التعديلات' : 'تسجيل المصروف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmExpense && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-base">تأكيد حذف المصروف</h3>
                <p className="text-xs text-slate-400">هل أنت متأكد من رغبتك في حذف هذا المصروف؟</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/40 border border-slate-700/60 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">العنوان:</span>
                <span className="font-bold text-slate-200">{deleteConfirmExpense.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">المبلغ:</span>
                <span className="font-mono font-bold text-rose-400">{formatMoney(deleteConfirmExpense.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">التاريخ:</span>
                <span className="font-mono text-slate-300">{deleteConfirmExpense.expenseDate}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setDeleteConfirmExpense(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-700 hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-600/20"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
