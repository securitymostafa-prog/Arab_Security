/**
 * ==============================================================================
 * إعدادات عامة غير حساسة للوحة تحكم Arab_Security
 * ==============================================================================
 * تم إزالة جميع بيانات الدخول وكلمات المرور الثابتة من الواجهة الأمامية تماماً.
 * تتم المصادقة الآن حصرياً عبر Firebase Authentication وتُفرض الصلاحيات عبر
 * قواعد أمان Firestore Security Rules على سيرفرات Google.
 * ==============================================================================
 */

const ADMIN_CONFIG = Object.freeze({
    adminRoute: '/admin',
    defaultYear: '2027',
    designerName: 'Mostafa Ahmed',
    welcomeMessage: 'مرحباً بك في لوحة تحكم منصة Arab_Security'
});

/**
 * التحقق من وجود جلسة Firebase Authentication حقيقية وصالحة للمستخدم الحالي.
 */
function getAuthenticatedAdminUser() {
    if (typeof initFirebaseAuth !== 'function') return null;
    const auth = initFirebaseAuth();
    return auth ? auth.currentUser : null;
}
