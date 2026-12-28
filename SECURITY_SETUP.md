# دليل تفعيل الحماية الكاملة لمنصة Arab_Security (خطوات لمرة واحدة)

> تم تأمين جميع ملفات الكود محلياً، ولكن لتكتمل الحماية الفعلية على **سيرفرات Google Firebase** و**GitHub**، يرجى تنفيذ الخطوات التالية:

---

## 1. تفعيل Firebase Authentication (إجباري لفتح لوحة الأدمن)
1. افتح [Firebase Console](https://console.firebase.google.com/project/security-e669a/authentication).
2. اضغط **Get started** ← اختر **Email/Password** ← فعّل **Enable** ← **Save**.
3. من تبويب **Users** اضغط **Add user**:
   - أدخل بريدك الإلكتروني الخاص بالإدارة.
   - أدخل **كلمة مرور قوية وجديدة تماماً** (لا تستخدم كلمة المرور القديمة أبداً).
   - انسخ قيمة **`User UID`** الخاصة بحسابك بعد إنشائه.

---

## 2. إضافة حسابك إلى قائمة المشرفين (`admins`) في Firestore
1. افتح **Firestore Database** ← اضغط **Start collection**.
2. اكتب اسم المجموعة: `admins`
3. في **Document ID** الصق الـ **`User UID`** الذي نسخته من الخطوة السابقة.
4. أضف حقلاً باسم `role` ونوعه `string` وقيمته `admin` ← اضغط **Save**.

---

## 3. نشر قواعد الأمان الإنتاجية (`firestore.rules`) بدلاً من Test Mode
1. افتح **Firestore Database** ← تبويب **Rules**.
2. استبدل القواعد الحالية بمحتوى ملف **`firestore.rules`** الموجود في هذا المشروع.
3. اضغط **Publish**.

---

## 4. تقييد مفتاح API Key والنطاقات المسموح بها
1. في **Firebase Console** ← **Authentication** ← **Settings** ← **Authorized domains**:
   - تأكد من وجود: `securitymostafa-prog.github.io`
   - واحذف أي نطاقات غير مستخدمة.
2. في [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials?project=security-e669a):
   - اضغط على **Browser key** الخاص بالمشروع.
   - تحت **Application restrictions** اختر **Websites (HTTP referrers)** وأضف:
     - `https://securitymostafa-prog.github.io/*`
   - تحت **API restrictions** اختر **Restrict key** وحدد فقط:
     - Cloud Firestore API
     - Identity Toolkit API (Firebase Authentication)
     - Token Service API
     - Firebase Installations API
   - اضغط **Save**.

---

## 5. تنظيف كلمة المرور القديمة من سجل Git في مستودع GitHub
إذا كان مستودع `securitymostafa-prog/Arab_Security` يحتوي على commits قديمة فيها ملف `js/admin-config.js` بكلمة المرور القديمة:
1. غيّر كلمة المرور فوراً في أي مكان آخر استخدمت فيه نفس الكلمة القديمة.
2. لإزالة السجل القديم من Git، استخدم أداة `git filter-repo` على نسخة محلية من المستودع ثم ادفع التغييرات (`git push --force`)، أو احذف المستودع بعد أخذ نسخة نظيفة من المجلد الحالي المحدّث وأعد إنشاءه.

---

## 6. ملاحظة حول HTTP Security Headers على GitHub Pages
استضافة **GitHub Pages** لا تسمح بإرسال HTTP Response Headers مخصصة مثل `X-Frame-Options: DENY` أو `Permissions-Policy` أو `X-Content-Type-Options: nosniff`.
تم وضع:
- `<meta http-equiv="Content-Security-Policy">` صارمة داخل جميع صفحات HTML.
- `<meta name="referrer" content="strict-origin-when-cross-origin">`.
- حماية Frame-Busting في `js/security.js` ضد Clickjacking.

وإذا نقلت الاستضافة مستقبلاً إلى **Cloudflare Pages** أو **Netlify**، أضف هذه الترويسات في ملف `_headers`:
```text
/*
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
```
