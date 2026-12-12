# نظام زجاجيات السحابي (Zojajiyat POS — Cloud Web Application)

تطبيق ويب سحابي متكامل لإدارة المبيعات (POS)، المخزون، فواتير الشراء والتوريد، الموردين، العملاء، الديون، المصاريف، حصص الشركاء، وتحليل حركة وأرباح المواد، مبني باستخدام **React + Vite + Tailwind CSS + Supabase (PostgreSQL & Auth)**.

---

## المميزات الأساسية
- **تطبيق ويب سحابي بالكامل** جاهز للنشر عبر GitHub وVercel / Netlify / Cloudflare Pages.
- **قاعدة بيانات سحابية PostgreSQL عبر Supabase** مع مزامنة فورية (Realtime) وحماية **Row Level Security (RLS)**.
- **حماية وتسجيل دخول عبر Supabase Auth** (البريد الإلكتروني وكلمة المرور) لمنع الوصول غير المصرح به.
- **نسخ احتياطي واستعادة (`.db`) وتصدير Excel شامل (`.xlsx`)** عبر المتصفح مباشرة.
- **تحليل حركة وأرباح المواد** (الأكثر ربحاً، الأكثر مبيعاً، المواد الراكدة).
- **توحيد جميع الأرقام والتواريخ والأسعار بالصيغة الإنجليزية (`0-9`)** في كافة الشاشات والتقارير.

---

## خطوات التشغيل والنشر السحابي

### 1. إنشاء قاعدة البيانات في Supabase
1. أنشئ مشروعاً جديداً على [Supabase](https://supabase.com).
2. افتح **SQL Editor** والصق محتوى الملف [`supabase/schema.sql`](./supabase/schema.sql) ثم اضغط **Run** لإنشاء كافة الجداول وسياسات الحماية (RLS).
3. من **Authentication → Users** يمكنك إنشاء حساب المدير أو تفعيل التسجيل.

### 2. إعداد متغيرات البيئة (`.env`)
انسخ ملف `.env.example` إلى `.env` وأدخل بيانات مشروعك من **Supabase → Project Settings → API & Database**:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres
```

### 3. التشغيل المحلي والبناء
```bash
npm install
npm run dev      # تشغيل بيئة التطوير على http://localhost:5173
npm run build    # بناء نسخة الإنتاج في مجلد dist/
npm run preview  # معاينة نسخة الإنتاج محلياً
```

### 4. النشر عبر GitHub وVercel
1. ارفع المشروع إلى مستودع GitHub (ملف `.gitignore` يستثني تلقائياً `node_modules` و`.env` وملفات `.db`).
2. اربط المستودع بمنصة **Vercel** (أو Netlify) وأضف متغيرات البيئة (`VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY`) في إعدادات المشروع.
3. سيُبنى التطبيق تلقائياً بأمر `npm run build` ومجلد الإخراج `dist`.
