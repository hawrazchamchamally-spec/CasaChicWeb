import React from 'react';
import { Sun, Moon, Bell, Store, Cloud, LogOut } from 'lucide-react';
import { formatNumber } from '../utils/numberUtils';

export default function Header({ darkMode, setDarkMode, storeName, lowStockCount, activeTab, user, onSignOut }) {
  const getTabTitle = (tab) => {
    switch (tab) {
      case 'dashboard': return 'لوحة التحكم الرئيسية والتحليلات';
      case 'pos': return 'نقطة البيع الكاشير (POS)';
      case 'inventory': return 'إدارة المخزون والمنتجات';
      case 'purchases': return 'فواتير الشراء والتوريد';
      case 'suppliers': return 'إدارة الموردين والشركات المجهزة';
      case 'customers': return 'إدارة العملاء وحساباتهم';
      case 'debts': return 'إدارة الديون والسدادات (العملاء والموردين)';
      case 'expenses': return 'المصاريف والنفقات التشغيلية';
      case 'reports': return 'الأرباح والتقارير وتحليل المواد';
      case 'settings': return 'إعدادات النظام والطباعة والنسخ الاحتياطي';
      default: return storeName || 'زجاجيات - إدارة المحل';
    }
  };

  return (
    <header className={`h-16 px-4 md:px-6 w-full border-b flex items-center justify-between transition-colors duration-200 ${
      darkMode ? 'bg-slate-900/80 border-slate-800 text-white' : 'bg-white/90 border-slate-200 text-slate-800'
    } backdrop-blur-md sticky top-0 z-30`}>
      {/* Title & Path */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 shrink-0">
          <Store className="w-5 h-5" />
        </div>
        <div className="truncate">
          <h1 className="font-bold text-base md:text-lg leading-tight truncate">{getTabTitle(activeTab)}</h1>
        </div>
      </div>

      {/* Right Tools: Alerts, Theme Toggle, Cloud Status & Logout */}
      <div className="flex items-center gap-2.5 md:gap-3 shrink-0">
        {lowStockCount > 0 && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20 text-xs font-semibold animate-pulse">
            <Bell className="w-3.5 h-3.5" />
            <span>تنبيه: <span className="font-mono font-bold">{formatNumber(lowStockCount)}</span> مواد منخفضة المخزون</span>
          </div>
        )}

        <button
          onClick={() => setDarkMode(!darkMode)}
          className={`p-2.5 rounded-xl border transition-all duration-200 ${
            darkMode 
              ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700' 
              : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
          }`}
          title={darkMode ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-500 text-xs font-bold border border-emerald-500/20">
          <Cloud className="w-4 h-4" />
          <span>سحابي (آمن)</span>
        </div>

        {user && (
          <div className="flex items-center gap-2">
            <span
              className={`hidden xl:inline-block text-[11px] font-mono font-bold max-w-[170px] truncate px-2.5 py-1.5 rounded-xl border ${
                darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
              dir="ltr"
              title={user.email}
            >
              {user.email}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/25 text-xs font-black transition-all"
              title="تسجيل الخروج من النظام"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
