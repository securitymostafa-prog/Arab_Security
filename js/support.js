/**
 * ==============================================================================
 * معالج نموذج الدعم الفني الآمن (js/support.js)
 * ==============================================================================
 */
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('contactForm');
    if (!form) return;

    form.addEventListener('submit', e => {
        e.preventDefault();

        const nameInput = document.getElementById('contactName');
        const emailInput = document.getElementById('contactEmail');
        const msgInput = document.getElementById('contactMessage');

        const name = ArabSecSecurity.sanitizeText(nameInput ? nameInput.value : '', 100);
        const email = ArabSecSecurity.sanitizeText(emailInput ? emailInput.value : '', 254);
        const message = ArabSecSecurity.sanitizeText(msgInput ? msgInput.value : '', 2000, true);

        if (name.length < 2) {
            showToast('يرجى كتابة الاسم الكامل بشكل صحيح.', true);
            return;
        }
        if (!ArabSecSecurity.validateEmail(email)) {
            showToast('يرجى إدخال بريد إلكتروني صحيح.', true);
            return;
        }
        if (message.length < 10) {
            showToast('يرجى كتابة تفاصيل الرسالة (10 أحرف على الأقل).', true);
            return;
        }

        showToast('تم التحقق من بياناتك بنجاح! للتواصل السريع يرجى استخدام أحد البريدين الرسميين أعلاه.');
        form.reset();
    });
});
