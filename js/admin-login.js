/**
 * ==============================================================================
 * متحكم تسجيل الدخول للوحة الإدارة (js/admin-login.js)
 * ==============================================================================
 * تم استرجاع تسجيل الدخول باسم المستخدم وكلمة المرور من admin-config.js
 * مع الإبقاء على تنظيف المدخلات وتحديد معدل المحاولات (Rate Limiter).
 * ==============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('adminLoginForm');
    const userInput = document.getElementById('loginUsername');
    const passInput = document.getElementById('loginPassword');
    const alertBox = document.getElementById('loginAlert');
    const alertText = document.getElementById('loginAlertText');
    const limiter = ArabSecSecurity.createLoginRateLimiter();

    function showAlert(message, type = 'error') {
        if (!alertBox || !alertText) return;
        alertBox.className = 'login-alert show ' + (type === 'success' ? 'alert-success' : 'alert-error');
        alertText.textContent = message;
    }

    if (form) {
        form.addEventListener('submit', e => {
            e.preventDefault();

            const lockSecs = limiter.getRemainingLockSeconds();
            if (lockSecs > 0) {
                showAlert(`تم إيقاف المحاولات مؤقتاً. يرجى الانتظار ${lockSecs} ثانية.`);
                return;
            }

            const username = ArabSecSecurity.sanitizeText(userInput.value, 128);
            const password = String(passInput.value || '').trim();

            if (!username || !password) {
                showAlert('يرجى إدخال اسم المستخدم وكلمة المرور.');
                return;
            }

            if (validateAdminCredentials(username, password)) {
                limiter.reset();
                sessionStorage.setItem('arabsec_admin_authenticated', 'true');
                showAlert('تم التحقق بنجاح! جاري توجيهك إلى لوحة التحكم...', 'success');
                setTimeout(() => {
                    window.location.href = 'admin.html';
                }, 450);
            } else {
                limiter.recordFailure();
                const lockNow = limiter.getRemainingLockSeconds();
                if (lockNow > 0) {
                    showAlert(`تجاوزت عدد المحاولات المسموح به. انتظر ${lockNow} ثانية.`);
                } else {
                    showAlert('اسم المستخدم أو كلمة المرور غير صحيحة!');
                }
            }
        });
    }
});
