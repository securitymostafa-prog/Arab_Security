/**
 * ==============================================================================
 * متحكم تسجيل الدخول الآمن للمشرفين (js/admin-login.js)
 * ==============================================================================
 * يعتمد بالكامل على Firebase Authentication (لا يستخدم sessionStorage أو كلمات
 * مرور ثابتة)، مع تحديد معدل محاولات الدخول والتحقق من صلاحية المشرف.
 * ==============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('adminLoginForm');
    const emailInput = document.getElementById('loginEmail');
    const passInput = document.getElementById('loginPassword');
    const submitBtn = document.getElementById('loginSubmitBtn');
    const resetBtn = document.getElementById('forgotPasswordBtn');
    const alertBox = document.getElementById('loginAlert');
    const alertText = document.getElementById('loginAlertText');
    const limiter = ArabSecSecurity.createLoginRateLimiter();

    function showAlert(message, type = 'error') {
        if (!alertBox || !alertText) return;
        alertBox.className = 'login-alert show ' + (type === 'success' ? 'alert-success' : type === 'info' ? 'alert-info' : 'alert-error');
        alertText.textContent = message;
    }

    const auth = (typeof initFirebaseAuth === 'function') ? initFirebaseAuth() : null;
    const db = (typeof initFirebase === 'function') ? initFirebase() : null;

    if (!auth) {
        showAlert('تعذر تهيئة خدمة المصادقة السحابية (Firebase Auth). يرجى التحقق من الاتصال بالإنترنت.');
        if (submitBtn) submitBtn.disabled = true;
        return;
    }

    // إذا كان المستخدم مسجّل دخوله مسبقاً ومؤكّد كمشرف
    auth.onAuthStateChanged(async user => {
        if (!user || !db) return;
        try {
            const adminDoc = await db.collection('admins').doc(user.uid).get();
            if (adminDoc.exists) {
                window.location.href = 'admin.html';
            }
        } catch (err) {
            // نترك المستخدم في صفحة الدخول
        }
    });

    if (form) {
        form.addEventListener('submit', async e => {
            e.preventDefault();

            const lockSecs = limiter.getRemainingLockSeconds();
            if (lockSecs > 0) {
                showAlert(`تم إيقاف المحاولات مؤقتاً لحماية الحساب. يرجى الانتظار ${lockSecs} ثانية.`);
                return;
            }

            const email = ArabSecSecurity.sanitizeText(emailInput.value, 254);
            const password = String(passInput.value || '');

            if (!ArabSecSecurity.validateEmail(email) || password.length < 6) {
                showAlert('يرجى إدخال بريد إلكتروني صحيح وكلمة مرور صالحة.');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'جاري التحقق الآمن...';
            }

            try {
                await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
                const cred = await auth.signInWithEmailAndPassword(email, password);
                const user = cred.user;

                // التحقق الإلزامي من أن الحساب يمتلك دور المشرف في قاعدة البيانات
                if (!db) {
                    await auth.signOut();
                    throw new Error('NO_DB');
                }
                const adminDoc = await db.collection('admins').doc(user.uid).get();
                if (!adminDoc.exists) {
                    await auth.signOut();
                    limiter.recordFailure();
                    showAlert('هذا الحساب لا يمتلك صلاحيات المشرف للوصول إلى لوحة التحكم.');
                    return;
                }

                limiter.reset();
                showAlert('تم التحقق بنجاح! جاري توجيهك إلى لوحة التحكم...', 'success');
                setTimeout(() => {
                    window.location.href = 'admin.html';
                }, 400);
            } catch (err) {
                limiter.recordFailure();
                const code = (err && err.code) ? err.code : '';
                if (code === 'auth/too-many-requests') {
                    showAlert('تم حظر المحاولات مؤقتاً بسبب كثرة المحاولات الخاطئة. حاول بعد قليل.');
                } else if (code === 'auth/network-request-failed') {
                    showAlert('تعذر الاتصال بخادم المصادقة. تحقق من اتصال الإنترنت.');
                } else if (code === 'permission-denied') {
                    showAlert('قواعد Firestore لم تُنشر بعد أو هذا الحساب غير مضاف في مجموعة admins.');
                } else {
                    const left = limiter.getRemainingAttempts();
                    const lockNow = limiter.getRemainingLockSeconds();
                    if (lockNow > 0) {
                        showAlert(`تجاوزت الحد المسموح. تم إيقاف المحاولات مؤقتاً لمدة ${lockNow} ثانية.`);
                    } else {
                        showAlert(`بيانات الدخول غير صحيحة. المحاولات المتبقية قبل التوقف المؤقت: ${left}`);
                    }
                }
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'تسجيل الدخول للوحة التحكم';
                }
            }
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener('click', async () => {
            const email = ArabSecSecurity.sanitizeText(emailInput.value, 254);
            if (!ArabSecSecurity.validateEmail(email)) {
                showAlert('اكتب بريد المشرف الإلكتروني أولاً ثم اضغط "نسيت كلمة المرور؟".', 'info');
                emailInput.focus();
                return;
            }
            try {
                await auth.sendPasswordResetEmail(email);
                showAlert('تم إرسال رابط إعادة تعيين كلمة المرور إن كان البريد مسجلاً لدينا.', 'success');
            } catch (err) {
                showAlert('تعذر إرسال رابط إعادة التعيين الآن. حاول لاحقاً.');
            }
        });
    }
});
