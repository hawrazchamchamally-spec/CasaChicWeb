import React from 'react';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  Truck,
  Users,
  Wallet, 
  BarChart3, 
  Settings, 
  GlassWater,
  ChefHat,
  ShoppingBag,
  Receipt
} from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab, darkMode }) {
  const navItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard, badge: null },
    { id: 'pos', label: 'نقطة البيع (POS)', icon: ShoppingCart, badge: 'سريع' },
    { id: 'inventory', label: 'إدارة المخزون', icon: Package, badge: null },
    { id: 'purchases', label: 'فواتير الشراء والتوريد', icon: ShoppingBag, badge: 'شراء' },
    { id: 'suppliers', label: 'إدارة الموردين', icon: Truck, badge: null },
    { id: 'customers', label: 'إدارة العملاء', icon: Users, badge: null },
    { id: 'debts', label: 'إدارة الديون', icon: Wallet, badge: null },
    { id: 'expenses', label: 'المصاريف والنفقات', icon: Receipt, badge: 'جديد' },
    { id: 'reports', label: 'الأرباح والتقارير', icon: BarChart3, badge: null },
    { id: 'settings', label: 'الإعدادات والنسخ', icon: Settings, badge: null },
  ];

  return (
    <aside className={`w-64 flex flex-col border-l transition-colors duration-200 ${
      darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
    } select-none`}>
      {/* Brand Header */}
      <div className="p-5 flex items-center gap-3 border-b border-slate-800/40">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-500/20">
          <ChefHat className="w-6 h-6" />
        </div>
        <div>
          <h2 className="font-extrabold text-xl tracking-tight leading-none bg-gradient-to-r from-amber-400 to-amber-200 bg-clip-text text-transparent">
            زجاجيـات
          </h2>
          <p className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase mt-1">
            أدوات منزلية ومطبخ
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold text-sm transition-all duration-200 ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25 scale-[1.02]'
                  : darkMode
                  ? 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-5 h-5 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full ${
                  isActive ? 'bg-slate-950 text-amber-400' : 'bg-amber-500/10 text-amber-500'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer info */}
      <div className="p-4 m-3 rounded-2xl bg-gradient-to-br from-amber-500/10 to-amber-600/5 border border-amber-500/20 text-center">
        <GlassWater className="w-6 h-6 mx-auto text-amber-400 mb-1.5" />
        <p className="text-xs font-bold text-slate-300">نظام المبيعات المتكامل</p>
        <p className="text-[10px] text-slate-500 mt-0.5 font-mono">الإصدار 3.0 (Cloud Web App)</p>
      </div>
    </aside>
  );
}
