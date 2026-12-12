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
  return message || 'حدث خطأ أثناء تسجيل الدخول. يرجى المحاولة مجدداً.';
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
      setErrorMsg('يرجى إضافة بيانات Supabase (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY) في ملف البيئة (.env) أولاً.');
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
      className={`min-h-screen w-full flex flex-col items-center justify-center p-4 relative overflow-hidden ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Subtle Ambient Background Glow */}
      <div className="pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl" />

      {/* Top Theme Toggle */}
      <button
        type="button"
        onClick={() => setDarkMode(!darkMode)}
        className={`absolute top-5 left-5 p-2.5 rounded-2xl border transition-all ${
          darkMode
            ? 'bg-slate-900 border-slate-800 text-amber-400 hover:bg-slate-800'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
        }`}
        title={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
      >
        {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      {/* Main Card */}
      <div
        className={`w-full max-w-md rounded-3xl border p-7 sm:p-8 shadow-2xl relative z-10 space-y-6 ${
          darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 shadow-xl shadow-amber-500/25">
            <ChefHat className="w-9 h-9" />
          </div>
          <div>
            <h1 className="text-2xl font-black bg-gradient-to-r from-amber-400 to-amber-500 bg-clip-text text-transparent">
              زجاجيـات - النظام السحابي
            </h1>
            <p className={`text-xs font-semibold mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              نظام إدارة المبيعات والمخزون والحسابات المحمي
            </p>
          </div>
        </div>

        {/* Supabase Env Warning if not yet configured */}
        {!isConfigured && (
          <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-500 text-xs space-y-2">
            <div className="flex items-center gap-2 font-black">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>إعدادات قاعدة البيانات السحابية غير مضبوطة بعد</span>
            </div>
            <p className={`text-[11px] leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              يرجى إنشاء ملف <code className="font-mono font-bold">.env</code> وإضافة متغيرات{' '}
              <code className="font-mono font-bold">VITE_SUPABASE_URL</code> و{' '}
              <code className="font-mono font-bold">VITE_SUPABASE_ANON_KEY</code> وتشغيل ملف{' '}
              <code className="font-mono font-bold">supabase/schema.sql</code> في لوحة Supabase.
            </p>
          </div>
        )}

        {/* Mode Switcher */}
        <div
          className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border ${
            darkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
              mode === 'signin'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : darkMode
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>تسجيل الدخول</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
              mode === 'signup'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : darkMode
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>إنشاء حساب</span>
          </button>
        </div>

        {/* Alerts */}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-500 text-xs font-bold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-500 text-xs font-bold flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
              <input
                type="email"
                required
                autoComplete="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@store.com"
                className={`w-full pr-10 pl-4 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none transition-colors ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-amber-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
                }`}
              />
            </div>
          </div>

          <div>
            <label className={`block text-xs font-bold mb-1.5 ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              كلمة المرور
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full pr-10 pl-10 py-2.5 rounded-2xl text-xs font-mono font-bold border outline-none transition-colors ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-amber-500'
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-500'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute left-3 top-2.5 p-0.5 text-slate-400 hover:text-amber-500"
                title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-500/25 active:scale-[0.98]"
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

        {/* Security Footer */}
        <div
          className={`pt-4 border-t flex items-center justify-between text-[11px] font-bold ${
            darkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
          }`}
        >
          <span className="flex items-center gap-1.5 text-emerald-500">
            <ShieldCheck className="w-4 h-4" />
            <span>حماية Supabase Auth + RLS</span>
          </span>
          <span className="flex items-center gap-1">
            <Cloud className="w-3.5 h-3.5 text-amber-500" />
            <span>Cloud PostgreSQL</span>
          </span>
        </div>
      </div>
    </div>
  );
}
