import React, { useState, useMemo } from 'react';
import { 
  Truck, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Phone, 
  MapPin, 
  User, 
  Package, 
  DollarSign, 
  History, 
  AlertTriangle, 
  X, 
  Check,
  ShieldAlert,
  FileText
} from 'lucide-react';

export default function Suppliers({ 
  suppliers = [], 
  products = [], 
  debtPayments = [], 
  onAddSupplier, 
  onUpdateSupplier, 
  onDeleteSupplier,
  onReassignProductsSupplier,
  darkMode 
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);

  // History & Details Modal
  const [historyModalSupplier, setHistoryModalSupplier] = useState(null);

  // Safety Delete Confirmation Modal
  const [deleteSafetyModal, setDeleteSafetyModal] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    contactPerson: '',
    address: '',
    notes: '',
  });

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingSupplier(null);
    setFormData({ name: '', phone: '', contactPerson: '', address: '', notes: '' });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (supp) => {
    setEditingSupplier(supp);
    setFormData({
      name: supp.name || '',
      phone: supp.phone || '',
      contactPerson: supp.contactPerson || '',
      address: supp.address || '',
      notes: supp.notes || '',
    });
    setIsModalOpen(true);
  };

  // Submit Add / Edit
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return alert('يرجى إدخال اسم المورد أو الشركة.');

    if (editingSupplier) {
      onUpdateSupplier(editingSupplier.id, formData);
    } else {
      onAddSupplier(formData);
    }

    setIsModalOpen(false);
  };

  // Calculate detailed supplier statistics
  const suppliersWithStats = useMemo(() => {
    return suppliers.map(supp => {
      const suppProducts = products.filter(p => p.supplierId === supp.id || p.supplierName === supp.name);
      const totalProductItemsCount = suppProducts.length;
      const totalInventoryQty = suppProducts.reduce((acc, p) => acc + (p.quantity || 0), 0);
      const totalInventoryValue = suppProducts.reduce((acc, p) => acc + ((p.purchasePrice || 0) * (p.quantity || 0)), 0);

      const suppPayments = debtPayments.filter(p => p.partyType === 'supplier' && (p.partyId === supp.id || p.partyName === supp.name));
      const totalPaidToSupplier = suppPayments.reduce((acc, p) => acc + (p.amount || 0), 0);

      return {
        ...supp,
        suppProducts,
        totalProductItemsCount,
        totalInventoryQty,
        totalInventoryValue,
        suppPayments,
        totalPaidToSupplier,
      };
    });
  }, [suppliers, products, debtPayments]);

  // Filtered Suppliers
  const filteredSuppliers = useMemo(() => {
    return suppliersWithStats.filter(s => 
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.phone || '').includes(searchTerm) ||
      (s.contactPerson || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [suppliersWithStats, searchTerm]);

  // Handle Safe Delete Attempt
  const handleDeleteAttempt = (supp) => {
    if (supp.totalProductItemsCount > 0) {
      setDeleteSafetyModal(supp);
    } else {
      if (confirm(`هل أنت تأكد من حذف المورد "${supp.name}"؟`)) {
        onDeleteSupplier(supp.id);
      }
    }
  };

  // Confirm delete with reassigning products
  const handleConfirmReassignAndDelete = (targetSupplierId) => {
    if (!deleteSafetyModal) return;
    onReassignProductsSupplier(deleteSafetyModal.id, targetSupplierId);
    onDeleteSupplier(deleteSafetyModal.id);
    setDeleteSafetyModal(null);
  };

  return (
    <div className="p-4 md:p-5 space-y-4 md:space-y-5 w-full">
      {/* Header & Action Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black flex items-center gap-2">
            <Truck className="w-6 h-6 text-amber-500" />
            <span>إدارة الموردين والشركات المجهزة</span>
          </h2>

        </div>

        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-amber-500/20 active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة مورد جديد</span>
        </button>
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
            placeholder="ابحث باسم المورد، الهاتف، أو الشخص المسؤول..."
            className={`w-full pr-11 pl-4 py-2 rounded-2xl text-xs font-semibold border outline-none ${
              darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          />
        </div>
      </div>

      {/* Suppliers Table */}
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
                <th className="py-4 px-4">رقم الهاتف والشخص المسؤول</th>
                <th className="py-4 px-4">العنوان</th>
                <th className="py-4 px-4">عدد المواد المسجلة باسمه</th>
                <th className="py-4 px-4">إجمالي قيمة مواده بالمخزن</th>
                <th className="py-4 px-4">إجمالي المسدد له</th>
                <th className="py-4 px-4 text-center">إجراءات والتفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40 font-semibold">
              {filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 font-bold">
                    لا يوجد موردين مطابقين للبحث.
                  </td>
                </tr>
              ) : (
                filteredSuppliers.map(supp => (
                  <tr key={supp.id} className="hover:bg-amber-500/5 transition-colors">
                    <td className="py-4 px-4">
                      <div className="font-black text-sm text-amber-400">{supp.name}</div>
                      {supp.notes && <div className="text-[11px] text-slate-400 mt-0.5">{supp.notes}</div>}
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex flex-col">
                        <span className="font-mono text-slate-300 font-bold">{supp.phone || 'بدون رقم'}</span>
                        {supp.contactPerson && (
                          <span className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <User className="w-3 h-3 text-slate-500" />
                            <span>{supp.contactPerson}</span>
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-slate-300">
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        <span>{supp.address || 'العراق'}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <span className="px-2.5 py-1 rounded-xl bg-slate-800 text-slate-200 font-bold">
                        {supp.totalProductItemsCount} أنواع ({supp.totalInventoryQty} قطعة)
                      </span>
                    </td>

                    <td className="py-4 px-4 font-mono font-black text-emerald-400">
                      {supp.totalInventoryValue.toLocaleString('en-US')} د.ع
                    </td>

                    <td className="py-4 px-4 font-mono font-bold text-blue-400">
                      {supp.totalPaidToSupplier.toLocaleString('en-US')} د.ع
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setHistoryModalSupplier(supp)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 font-bold text-xs flex items-center gap-1"
                          title="عرض التوريدات والدفعات"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>السجل والتوريدات</span>
                        </button>

                        <button
                          onClick={() => handleOpenEditModal(supp)}
                          className="p-1.5 rounded-xl bg-blue-500/10 text-blue-400 hover:bg-blue-500/20"
                          title="تعديل المورد"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleDeleteAttempt(supp)}
                          className="p-1.5 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                          title="حذف المورد"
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

      {/* Add / Edit Supplier Modal (FIXED MODAL OFFSET & TOP MARGIN) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-lg rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <h3 className="text-lg font-black flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-500" />
                <span>{editingSupplier ? 'تعديل بيانات المورد' : 'إضافة مورد جديد'}</span>
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 rounded-full hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">اسم المورد / الشركة *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="مثلاً: شركة الرافدين للتجهيزات المنزلية"
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-300">رقم الهاتف</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="07801234567"
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1 text-slate-300">الشخص المسؤول</label>
                  <input
                    type="text"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    placeholder="مثلاً: أبو فهد"
                    className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">العنوان</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="بغداد - الشورجة"
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1 text-slate-300">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="ملاحظات عن طرق التوريد والدفع..."
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-bold border outline-none ${
                    darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
                >
                  <Check className="w-4 h-4" />
                  <span>حفظ البيانات</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Supply History & Debts Modal */}
      {historyModalSupplier && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-3xl rounded-3xl border shadow-2xl p-6 space-y-6 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <div>
                <h3 className="text-lg font-black flex items-center gap-2">
                  <History className="w-5 h-5 text-amber-500" />
                  <span>سجل توريدات ودفعات المورد: {historyModalSupplier.name}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{historyModalSupplier.phone} • {historyModalSupplier.address}</p>
              </div>
              <button onClick={() => setHistoryModalSupplier(null)} className="p-1 rounded-full hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Products Supplied List */}
            <div className="space-y-3">
              <h4 className="font-extrabold text-sm flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-500" />
                <span>المواد التابعة للمورد في المخزن حالياً ({historyModalSupplier.suppProducts.length})</span>
              </h4>

              <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
                <table className="w-full text-right text-xs min-w-[800px]">
                  <thead className="bg-slate-800/80 font-bold text-slate-300">
                    <tr>
                      <th className="py-2.5 px-3">الباركود</th>
                      <th className="py-2.5 px-3">اسم المادة</th>
                      <th className="py-2.5 px-3">الكمية بالمخزن</th>
                      <th className="py-2.5 px-3">سعر الشراء</th>
                      <th className="py-2.5 px-3">القيمة الكلية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {historyModalSupplier.suppProducts.map(p => (
                      <tr key={p.id}>
                        <td className="py-2 px-3 font-mono text-amber-400">{p.barcode}</td>
                        <td className="py-2 px-3 font-bold">{p.name}</td>
                        <td className="py-2 px-3">{p.quantity} قطعة</td>
                        <td className="py-2 px-3 font-mono">{p.purchasePrice.toLocaleString('en-US')} د.ع</td>
                        <td className="py-2 px-3 font-mono font-bold text-emerald-400">{(p.purchasePrice * p.quantity).toLocaleString('en-US')} د.ع</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payment History */}
            <div className="space-y-3 pt-4 border-t border-slate-800">
              <h4 className="font-extrabold text-sm flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-500" />
                <span>سجل المبالغ والدفعات المسددة للمورد ({historyModalSupplier.suppPayments.length})</span>
              </h4>

              <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
                <table className="w-full text-right text-xs min-w-[600px]">
                  <thead className="bg-slate-800/80 font-bold text-slate-300">
                    <tr>
                      <th className="py-2.5 px-3">التاريخ</th>
                      <th className="py-2.5 px-3">المبلغ المسدد</th>
                      <th className="py-2.5 px-3">ملاحظات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {historyModalSupplier.suppPayments.map(pay => (
                      <tr key={pay.id}>
                        <td className="py-2 px-3 text-slate-400">{pay.date}</td>
                        <td className="py-2 px-3 font-mono font-bold text-emerald-400">{pay.amount.toLocaleString('en-US')} د.ع</td>
                        <td className="py-2 px-3 text-slate-300">{pay.notes || 'دفعة حساب'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Safety Deletion Confirmation Modal */}
      {deleteSafetyModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center gap-3 text-rose-500 border-b pb-3 border-slate-800">
              <ShieldAlert className="w-6 h-6" />
              <h3 className="font-extrabold text-base">تنبيه حماية البيانات عند الحذف</h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              المورد <span className="font-bold text-amber-400">"{deleteSafetyModal.name}"</span> لديه حالياً <span className="font-bold text-rose-400">{deleteSafetyModal.totalProductItemsCount} مواد مسجلة</span> باسمه في المخزن.
              لحماية صحة البيانات، يمكنك اختيار مورد آخر لنقل هذه المواد إليه قبل إتمام الحذف.
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300">اختر المورد البديل لنقل المواد إليه:</label>
              <select
                id="reassign-supp-select"
                className="w-full px-3 py-2 rounded-xl text-xs font-bold border outline-none bg-slate-800 border-slate-700 text-white"
              >
                <option value="">-- مورد غير محدد / عام --</option>
                {suppliers.filter(s => s.id !== deleteSafetyModal.id).map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setDeleteSafetyModal(null)}
                className="px-4 py-2 rounded-xl border text-xs font-bold border-slate-700 hover:bg-slate-800"
              >
                إلغاء الحذف
              </button>
              <button
                onClick={() => {
                  const selectEl = document.getElementById('reassign-supp-select');
                  handleConfirmReassignAndDelete(selectEl ? Number(selectEl.value) : null);
                }}
                className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs"
              >
                نقل المواد وحذف المورد
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
