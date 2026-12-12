import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, 
  DollarSign, 
  AlertTriangle, 
  Wallet, 
  ShoppingCart, 
  PackagePlus, 
  ArrowUpRight, 
  Receipt,
  ChevronLeft,
  Warehouse,
  Boxes,
  X,
  PieChart,
  Truck
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from 'recharts';

export default function Dashboard({ 
  sales = [], 
  products = [], 
  suppliers = [],
  debtPayments = [], 
  setActiveTab, 
  darkMode 
}) {
  // Modal for Inventory Value Drill-down
  const [isInventoryModalOpen, setIsInventoryModalOpen] = useState(false);

  // Format currency helper
  const formatMoney = (amount) => {
    return (Number(amount) || 0).toLocaleString('en-US') + ' د.ع';
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const todaySalesList = useMemo(() => {
    return sales.filter(s => s.date === todayStr);
  }, [sales, todayStr]);

  const todayTotalSales = useMemo(() => {
    return todaySalesList.reduce((acc, curr) => acc + (curr.totalAmount || 0), 0);
  }, [todaySalesList]);

  const todayNetProfit = useMemo(() => {
    return todaySalesList.reduce((acc, curr) => acc + (curr.netProfit || 0), 0);
  }, [todaySalesList]);

  // Low stock products
  const lowStockProducts = useMemo(() => {
    return products.filter(p => p.quantity <= (p.minStock || 5));
  }, [products]);

  // Total Customer Debts
  const totalCustomerDebts = useMemo(() => {
    return sales.reduce((acc, curr) => acc + (curr.remainingDebt || 0), 0);
  }, [sales]);

  // TOTAL INVENTORY VALUE (سعر الشراء × الكمية لكل مادة)
  const totalInventoryValue = useMemo(() => {
    return products.reduce((acc, p) => acc + ((p.purchasePrice || 0) * (p.quantity || 0)), 0);
  }, [products]);

  const totalInventoryQuantity = useMemo(() => {
    return products.reduce((acc, p) => acc + (p.quantity || 0), 0);
  }, [products]);

  // Suppliers Drill-down Statistics
  const supplierBreakdownStats = useMemo(() => {
    const map = {};

    products.forEach(p => {
      const suppName = p.supplierName || 'مورد غير محدد';
      if (!map[suppName]) {
        map[suppName] = {
          supplierName: suppName,
          itemsCount: 0,
          totalQty: 0,
          totalValue: 0,
        };
      }
      map[suppName].itemsCount += 1;
      map[suppName].totalQty += (p.quantity || 0);
      map[suppName].totalValue += ((p.purchasePrice || 0) * (p.quantity || 0));
    });

    return Object.values(map).sort((a, b) => b.totalValue - a.totalValue);
  }, [products]);

  // Chart data (Last 7 Days)
  const chartData = useMemo(() => {
    const daysMap = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const dStr = d.toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('ar-IQ-u-nu-latn', { weekday: 'short' });
      daysMap[dStr] = { date: dayLabel, fullDate: dStr, sales: 0, profit: 0 };
    }

    sales.forEach(s => {
      if (daysMap[s.date]) {
        daysMap[s.date].sales += (s.totalAmount || 0);
        daysMap[s.date].profit += (s.netProfit || 0);
      }
    });

    return Object.values(daysMap);
  }, [sales]);

  return (
    <div className="p-4 md:p-5 space-y-4 md:space-y-5 w-full">
      {/* Welcome & Quick Action Header */}
      <div className={`p-6 rounded-3xl border flex flex-col md:flex-row items-center justify-between gap-4 ${
        darkMode 
          ? 'bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border-slate-800' 
          : 'bg-gradient-to-r from-amber-500/10 via-white to-amber-50 border-amber-200/60'
      }`}>
        <div>
          <h2 className="text-2xl font-black tracking-tight">أهلاً بك في نظام زجاجيات 👋</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setActiveTab('pos')}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-500 text-slate-950 font-black hover:bg-amber-400 transition-all shadow-lg shadow-amber-500/20 active:scale-95"
          >
            <ShoppingCart className="w-5 h-5" />
            <span>نقطة بيع جديدة (F9)</span>
          </button>
          
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-2 px-4 py-3 rounded-2xl border font-bold transition-all ${
              darkMode ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700' : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
            }`}
          >
            <PackagePlus className="w-5 h-5 text-amber-500" />
            <span>إضافة مادة للمخزن</span>
          </button>
        </div>
      </div>

      {/* 5 KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Total Inventory Value (FEATURE REQ 2) */}
        <div 
          onClick={() => setIsInventoryModalOpen(true)}
          className={`p-5 rounded-3xl border cursor-pointer transition-all duration-200 hover:scale-[1.02] shadow-sm ${
            darkMode ? 'bg-slate-900/90 border-slate-800 hover:border-amber-500/50' : 'bg-white border-slate-200 hover:border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400">إجمالي قيمة المخزون</span>
            <div className="p-2.5 rounded-2xl bg-purple-500/10 text-purple-400">
              <Warehouse className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-xl font-black text-purple-400 tracking-tight">{formatMoney(totalInventoryValue)}</h3>
            <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold mt-2">
              <span>{products.length} مواد ({totalInventoryQuantity} قطعة)</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        {/* Card 2: Today's Sales */}
        <div className={`p-5 rounded-3xl border transition-all ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400">مبيعات اليوم</span>
            <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-500">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-xl font-black tracking-tight">{formatMoney(todayTotalSales)}</h3>
            <div className="flex items-center gap-1 text-[11px] text-emerald-500 font-bold mt-2">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>{todaySalesList.length} عمليات بيع</span>
            </div>
          </div>
        </div>

        {/* Card 3: Today's Net Profit */}
        <div className={`p-5 rounded-3xl border transition-all ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400">صافي أرباح اليوم</span>
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-500">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-xl font-black text-emerald-500 tracking-tight">{formatMoney(todayNetProfit)}</h3>

          </div>
        </div>

        {/* Card 4: Low Stock Alerts */}
        <div className={`p-5 rounded-3xl border transition-all ${
          lowStockProducts.length > 0
            ? 'border-rose-500/40 bg-rose-500/5'
            : darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400">تنبيهات المخزون</span>
            <div className={`p-2.5 rounded-2xl ${lowStockProducts.length > 0 ? 'bg-rose-500/20 text-rose-500 animate-pulse' : 'bg-amber-500/10 text-amber-500'}`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className={`text-xl font-black tracking-tight ${lowStockProducts.length > 0 ? 'text-rose-500' : ''}`}>
              {lowStockProducts.length} مواد
            </h3>
            <p className="text-[11px] text-slate-400 font-semibold mt-2">
              تحت الحد الأدنى
            </p>
          </div>
        </div>

        {/* Card 5: Outstanding Debts */}
        <div className={`p-5 rounded-3xl border transition-all ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400">ديون العملاء</span>
            <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-500">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-xl font-black text-amber-500 tracking-tight">{formatMoney(totalCustomerDebts)}</h3>
            <button 
              onClick={() => setActiveTab('debts')}
              className="text-[11px] font-bold text-amber-500 hover:underline mt-2 inline-flex items-center gap-1"
            >
              <span>متابعة الديون</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Grid: Chart & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales & Profit Chart */}
        <div className={`lg:col-span-2 p-6 rounded-3xl border flex flex-col justify-between ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-extrabold text-lg">حركة المبيعات والأرباح (آخر 7 أيام)</h3>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-500"></span>
                <span>المبيعات</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                <span>الأرباح</span>
              </div>
            </div>
          </div>

          <div className="h-64 w-full dir-ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#334155" : "#e2e8f0"} opacity={0.5} />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: darkMode ? '#0f172a' : '#ffffff', 
                    borderColor: darkMode ? '#334155' : '#cbd5e1',
                    borderRadius: '16px',
                    fontFamily: 'Cairo'
                  }}
                  formatter={(val) => formatMoney(val)}
                />
                <Area type="monotone" dataKey="sales" name="إجمالي المبيعات" stroke="#f59e0b" strokeWidth={3} fillOpacity={1} fill="url(#salesGrad)" />
                <Area type="monotone" dataKey="profit" name="صافي الأرباح" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#profitGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Low Stock Items List */}
        <div className={`p-6 rounded-3xl border flex flex-col justify-between ${
          darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                <span>المواد قريبة النفاد</span>
              </h3>
              <button 
                onClick={() => setActiveTab('inventory')}
                className="text-xs font-bold text-amber-500 hover:underline"
              >
                عرض الكل
              </button>
            </div>

            <div className="space-y-3">
              {lowStockProducts.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  <p className="text-sm font-semibold">جميع المواد بالمخزون متوفرة بجميع الكميات 👍</p>
                </div>
              ) : (
                lowStockProducts.slice(0, 5).map((item) => (
                  <div 
                    key={item.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                      darkMode ? 'bg-slate-800/60 border-slate-700/60' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <h4 className="font-bold text-sm leading-snug">{item.name}</h4>
                      <p className="text-xs text-slate-400 mt-0.5">{item.category} • سعر البيع: {formatMoney(item.sellingPrice)}</p>
                    </div>
                    <div className="text-left">
                      <span className="px-2.5 py-1 rounded-xl bg-rose-500/20 text-rose-500 text-xs font-black">
                        الكمية: {item.quantity} {item.unit || 'قطعة'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-800/40">
            <button
              onClick={() => setActiveTab('inventory')}
              className="w-full py-2.5 rounded-xl bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 font-bold text-xs transition-colors"
            >
              إعادة طلب الكميات وتعديل الأسعار
            </button>
          </div>
        </div>
      </div>

      {/* DRILL-DOWN MODAL FOR INVENTORY VALUE (FEATURE REQ 2) */}
      {isInventoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 pt-20 pb-8 overflow-y-auto">
          <div className={`my-auto w-full max-w-3xl rounded-3xl border shadow-2xl p-6 space-y-6 max-h-[calc(100vh-6rem)] overflow-y-auto ${
            darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-800">
              <div>
                <h3 className="text-xl font-black flex items-center gap-2">
                  <PieChart className="w-6 h-6 text-purple-400" />
                  <span>تفاصيل وتوزيع قيمة المخزون حسب الموردين</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  تحليل مالي شامل لإجمالي رأس المال المستثمر في البضائع وتوزيعها حسب كل مورد
                </p>
              </div>
              <button onClick={() => setIsInventoryModalOpen(false)} className="p-1 rounded-full hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Summary Mini Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
                <span className="text-xs font-bold">إجمالي رأس مال المخزون</span>
                <h4 className="text-xl font-black font-mono mt-1">{formatMoney(totalInventoryValue)}</h4>
              </div>

              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <span className="text-xs font-bold">عدد القطع الكلية في المحل</span>
                <h4 className="text-xl font-black mt-1">{totalInventoryQuantity} قطعة</h4>
              </div>

              <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                <span className="text-xs font-bold">عدد الموردين المسجلين</span>
                <h4 className="text-xl font-black mt-1">{supplierBreakdownStats.length} موردين</h4>
              </div>
            </div>

            {/* Statistical Table Breakdown per Supplier */}
            <div className="space-y-3">
              <h4 className="font-extrabold text-sm flex items-center gap-2">
                <Truck className="w-4 h-4 text-amber-500" />
                <span>الجدول الإحصائي لتوزيع المخزون على الموردين:</span>
              </h4>

              <div className="table-responsive-container overflow-x-auto rounded-2xl border border-slate-800">
                <table className="w-full text-right text-xs min-w-[750px]">
                  <thead className="bg-slate-800/80 font-bold text-slate-300">
                    <tr>
                      <th className="py-3 px-4">اسم المورد</th>
                      <th className="py-3 px-4 text-center">عدد أنواع المواد</th>
                      <th className="py-3 px-4 text-center">الكمية الإجمالية</th>
                      <th className="py-3 px-4">القيمة المالية الإجمالية</th>
                      <th className="py-3 px-4 text-center">النسبة المئوية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40 font-semibold">
                    {supplierBreakdownStats.map((stat, idx) => {
                      const pct = totalInventoryValue > 0 ? ((stat.totalValue / totalInventoryValue) * 100).toFixed(1) : 0;
                      return (
                        <tr key={idx} className="hover:bg-amber-500/5">
                          <td className="py-3 px-4 font-black text-amber-400">{stat.supplierName}</td>
                          <td className="py-3 px-4 text-center font-bold">{stat.itemsCount} نوع</td>
                          <td className="py-3 px-4 text-center font-bold">{stat.totalQty} قطعة</td>
                          <td className="py-3 px-4 font-mono font-black text-emerald-400">
                            {formatMoney(stat.totalValue)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 font-mono font-bold text-[11px]">
                              {pct}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setIsInventoryModalOpen(false)}
                className="px-6 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
