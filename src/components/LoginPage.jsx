import React, { useState } from 'react';
import {
  ChefHat,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Sun,
  Moon,
  Cloud,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { toEnglishDigits } from '../utils/numberUtils';

function translateAuthError(message = '') {
  const m = String(message).toLowerCase();
  if (m.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (m.includes('email not confirmed')) {
    return 'الحساب غير مؤكد بعد. يرجى فتح بريدك الإلكتروني لتأكيد الحساب ثم تسجيل الدخول.';
  }
  if (m.includes('user already registered')) {
    return 'هذا البريد الإلكتروني مسجل مسبقاً. يرجى تسجيل الدخول بدلاً من ذلك.';
  }
  if (m.includes('password should be at least')) {
    return 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.';
  }
  if (m.includes('rate limit') || m.includes('too many requests')) {
    return 'محاولات كثيرة جداً. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
  }
  return toEnglishDigits(message) || 'حدث خطأ أثناء تسجيل الدخول. يرجى المحاولة مجدداً.';
}

export default function LoginPage({ darkMode, setDarkMode }) {
  const { signIn, signUp, isConfigured } = useAuth();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!isConfigured) {
      setErrorMsg(
        'يرجى إضافة بيانات Supabase (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY) في ملف البيئة (.env) أو إعدادات الاستضافة أولاً.'
      );
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signIn(email, password);
      } else {
        const res = await signUp(email, password);
        if (res?.session) {
          setSuccessMsg('تم إنشاء الحساب وتسجيل الدخول بنجاح!');
        } else {
          setSuccessMsg('تم إنشاء الحساب بنجاح! يرجى مراجعة بريدك الإلكتروني لتفعيل الحساب ثم تسجيل الدخول.');
          setMode('signin');
        }
      }
    } catch (err) {
      setErrorMsg(translateAuthError(err?.message));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className={`min-h-screen w-full flex items-center justify-center p-4 sm:p-6 relative overflow-hidden transition-colors duration-300 ${
        darkMode ? 'bg-[#0f172a] text-slate-100' : 'bg-[#e6e8e6] text-slate-900'
      }`}
    >
      {/* Subtle Ambient Background Accents */}
      <div
        className={`pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full blur-3xl ${
          darkMode ? 'bg-amber-500/10' : 'bg-amber-400/20'
        }`}
      />
      <div
        className={`pointer-events-none absolute -bottom-32 -left-32 w-96 h-96 rounded-full blur-3xl ${
          darkMode ? 'bg-emerald-500/10' : 'bg-emerald-500/15'
        }`}
      />

      {/* Top Theme Toggle Button */}
      <button
        type="button"
        onClick={() => setDarkMode(!darkMode)}
        className={`fixed top-4 left-4 z-20 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer shadow-md ${
          darkMode
            ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700'
            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
        }`}
        title={darkMode ? 'التبديل إلى الوضع المضيء' : 'التبديل إلى الوضع الداكن'}
      >
        {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        <span className="hidden sm:inline">{darkMode ? 'الوضع المضيء' : 'الوضع الداكن'}</span>
      </button>

      {/* Centered Login Card */}
      <div
        className={`w-full max-w-md rounded-2xl border p-6 sm:p-8 shadow-2xl relative z-10 space-y-6 transition-colors duration-300 ${
          darkMode
            ? 'bg-[#1e293b] border-slate-700/80 shadow-black/50'
            : 'bg-white border-slate-300/90 shadow-slate-900/15'
        }`}
      >
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-400 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/30">
            <ChefHat className="w-9 h-9" />
          </div>
          <div className="space-y-1">
            <h1
              className={`text-2xl font-black tracking-tight ${
                darkMode ? 'text-amber-400' : 'text-slate-900'
              }`}
            >
              زجاجيـات - النظام السحابي
            </h1>
            <p className={`text-xs font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
              نظام إدارة المبيعات والمخزون والحسابات المحمي
            </p>
          </div>
        </div>

        {/* Supabase Env Warning if not configured */}
        {!isConfigured && (
          <div
            className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
              darkMode
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-amber-50 border-amber-300 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 font-black">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
              <span>إعدادات Supabase غير مضبوطة في بيئة الاستضافة</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              يرجى إضافة <code className="font-mono font-bold px-1">VITE_SUPABASE_URL</code> و{' '}
              <code className="font-mono font-bold px-1">VITE_SUPABASE_ANON_KEY</code> في إعدادات Environment Variables.
            </p>
          </div>
        )}

        {/* Mode Switcher Tabs (Sign In / Sign Up) */}
        <div
          className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border ${
            darkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              mode === 'signin'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25'
                : darkMode
                ? 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>تسجيل الدخول</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              mode === 'signup'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25'
                : darkMode
                ? 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>إنشاء حساب</span>
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-start gap-2.5 ${
              darkMode
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : 'bg-rose-50 border-rose-300 text-rose-700'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMsg && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-start gap-2.5 ${
              darkMode
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-emerald-50 border-emerald-300 text-emerald-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span className="leading-relaxed">{successMsg}</span>
          </div>
        )}

        {/* Login / Sign Up Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className={`block text-xs font-extrabold ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}
            >
              البريد الإلكتروني
            </label>
            <div className="relative flex items-center">
              <Mail
                className={`w-4 h-4 absolute right-3.5 pointer-events-none ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@store.com"
                className={`w-full pr-10 pl-4 py-3 rounded-xl text-sm font-mono font-semibold border outline-none transition-all focus:ring-2 focus:ring-amber-500/30 ${
                  darkMode
                    ? 'bg-slate-900 border-slate-600 text-white placeholder:text-slate-500 focus:border-amber-400'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white'
                }`}
              />
            </div>
          </div>

          {/* Password Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className={`block text-xs font-extrabold ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}
            >
              كلمة المرور
            </label>
            <div className="relative flex items-center">
              <Lock
                className={`w-4 h-4 absolute right-3.5 pointer-events-none ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full pr-10 pl-11 py-3 rounded-xl text-sm font-mono font-semibold border outline-none transition-all focus:ring-2 focus:ring-amber-500/30 ${
                  darkMode
                    ? 'bg-slate-900 border-slate-600 text-white placeholder:text-slate-500 focus:border-amber-400'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className={`absolute left-2.5 p-1.5 rounded-lg transition-colors cursor-pointer ${
                  darkMode
                    ? 'text-slate-400 hover:text-amber-400 hover:bg-slate-800'
                    : 'text-slate-500 hover:text-amber-600 hover:bg-slate-200/70'
                }`}
                title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Primary Submit Button */}
          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full py-3.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-500/25 cursor-pointer mt-2"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : mode === 'signin' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            <span>{mode === 'signin' ? 'دخول إلى النظام' : 'إنشاء حساب جديد'}</span>
          </button>
        </form>

        {/* Security & Cloud Status Footer */}
        <div
          className={`pt-4 border-t flex items-center justify-between text-[11px] font-bold ${
            darkMode ? 'border-slate-700/80 text-slate-400' : 'border-slate-200 text-slate-600'
          }`}
        >
          <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>حماية Supabase Auth + RLS</span>
          </span>
          <span className="flex items-center gap-1 font-mono" dir="ltr">
            <Cloud className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>v3.0 Cloud</span>
          </span>
        </div>
      </div>
    </div>
  );
}
