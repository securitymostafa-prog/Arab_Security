/**
 * ==============================================================================
 * مدير البيانات والمزامنة الشامل لمنصة ArabSecurity (Site Data Manager)
 * ==============================================================================
 * يقوم هذا الملف بمزامنة البيانات بين لوحة الأدمن وكافة صفحات الموقع.
 * عند تعديل أو إضافة أي كورس أو أداة أو تغيير الألوان والخلفيات من لوحة الأدمن،
 * تنعكس التعديلات فوراً وبشكل تلقائي على كافة صفحات المنصة.
 * ==============================================================================
 */

const STORAGE_KEY = 'arabsecurity_master_database';

// حساب بصمة رقمية شاملة لمحتوى الكود في DEFAULT_SITE_DATA لاكتشاف أي تعديل في الكود فور رفعه
function computeDefaultCodeHash(defData) {
    if (!defData) return '';
    try {
        const payload = JSON.stringify({
            c: defData.courses || [],
            t: defData.tools || [],
            s: defData.settings || {},
            v: defData.version || '',
            u: defData.lastUpdated || ''
        });
        let hash = 0;
        for (let i = 0; i < payload.length; i++) {
            hash = ((hash << 5) - hash) + payload.charCodeAt(i);
            hash |= 0;
        }
        return String(hash);
    } catch (e) {
        return '';
    }
}

// جلب البيانات الكاملة (يعمل بتناغم كامل: التعديل من الكود عند الرفع + التعديل الفوري من صفحة الأدمن)
function getSiteData() {
    const defData = (typeof DEFAULT_SITE_DATA !== 'undefined') ? DEFAULT_SITE_DATA : null;
    const currentCodeHash = computeDefaultCodeHash(defData);
    const lastCodeHash = localStorage.getItem('arabsec_last_data_hash');
    const rawData = localStorage.getItem(STORAGE_KEY);

    // 1. إذا تم تعديل الكود في ملف js/default-data.js ورفعه على GitHub:
    // يتعرف الموقع فوراً على أن الكود تغيّر ويعتمد تعديلات الكود الجديدة لجميع الزوار!
    if (defData && currentCodeHash && lastCodeHash !== currentCodeHash) {
        localStorage.setItem('arabsec_last_data_hash', currentCodeHash);
        const freshData = JSON.parse(JSON.stringify(defData));
        freshData._codeHash = currentCodeHash;
        if (rawData) {
            try {
                const old = JSON.parse(rawData);
                if (old.statistics) freshData.statistics = old.statistics;
            } catch (e) {}
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(freshData));
        return freshData;
    }

    if (!rawData) {
        const initialData = JSON.parse(JSON.stringify(defData || {}));
        if (currentCodeHash) {
            initialData._codeHash = currentCodeHash;
            localStorage.setItem('arabsec_last_data_hash', currentCodeHash);
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initialData));
        return initialData;
    }

    try {
        const parsed = JSON.parse(rawData);
        const hasValidCourses = parsed.courses && Array.isArray(parsed.courses) && parsed.courses.length > 0;
        const hasValidTools = parsed.tools && Array.isArray(parsed.tools) && parsed.tools.length > 0;
        const hasValidSettings = parsed.settings && typeof parsed.settings === 'object';

        if (!hasValidCourses || !hasValidTools || !hasValidSettings) {
            const merged = Object.assign({}, defData || {}, parsed);
            if (!hasValidCourses && defData) merged.courses = JSON.parse(JSON.stringify(defData.courses));
            if (!hasValidTools && defData) merged.tools = JSON.parse(JSON.stringify(defData.tools));
            if (!hasValidSettings && defData) merged.settings = JSON.parse(JSON.stringify(defData.settings));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
            return merged;
        }
        return parsed;
    } catch (e) {
        console.error("Error reading site data from localStorage", e);
        return defData ? JSON.parse(JSON.stringify(defData)) : {};
    }
}

// حفظ البيانات في المتصفح ومزامنتها سحابياً مع Firebase
function saveSiteData(data, syncToCloud = true) {
    try {
        const defData = (typeof DEFAULT_SITE_DATA !== 'undefined') ? DEFAULT_SITE_DATA : null;
        const currentCodeHash = computeDefaultCodeHash(defData);
        data.lastUpdated = new Date().toISOString();
        if (currentCodeHash) {
            data._codeHash = currentCodeHash;
            localStorage.setItem('arabsec_last_data_hash', currentCodeHash);
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        window.dispatchEvent(new Event('siteDataUpdated'));

        // الرفع السحابي الفوري إلى Firebase عند تعديل الأدمن (إذا كان الربط مفعلاً)
        if (syncToCloud && typeof isFirebaseEnabled === 'function' && isFirebaseEnabled()) {
            const db = initFirebase();
            if (db) {
                const cloudPayload = JSON.parse(JSON.stringify(data));
                cloudPayload._fromCloud = true;
                if (currentCodeHash) cloudPayload._codeHash = currentCodeHash;
                db.collection("arabsecurity").doc("master_data").set(cloudPayload)
                    .then(() => {
                        console.log("☁️ تم إرسال وتحديث البيانات في سحابة Firebase بنجاح!");
                    })
                    .catch(err => {
                        console.error("خطأ أثناء الحفظ في Firebase:", err);
                        if (window.location.pathname.toLowerCase().includes('admin')) {
                            alert("⚠️ لم يتم الحفظ في السحابة بعد! تأكد من تفعيل Firestore Database في وضع (Test mode) في Firebase.\n\nالخطأ: " + err.message);
                        }
                    });
            }
        }
        return true;
    } catch (e) {
        console.error("Error saving site data", e);
        return false;
    }
}

// الاستماع المباشر للتحديثات السحابية من Firebase (Real-time Cloud Sync)
function syncWithCloudDatabase() {
    if (typeof isFirebaseEnabled !== 'function' || !isFirebaseEnabled()) return;

    try {
        const db = initFirebase();
        if (!db) return;

        const defData = (typeof DEFAULT_SITE_DATA !== 'undefined') ? DEFAULT_SITE_DATA : null;
        const currentCodeHash = computeDefaultCodeHash(defData);
        const isAdminPage = window.location.pathname.toLowerCase().includes('admin');

        db.collection("arabsecurity").doc("master_data")
            .onSnapshot(doc => {
                if (doc.exists) {
                    const cloudData = doc.data();
                    if (cloudData && cloudData.courses && cloudData.tools) {
                        // إذا تم تعديل الكود في GitHub بعد آخر حفظ في السحابة:
                        // الكود الجديد يأخذ الأولوية تلقائياً ولا يتم تغطيته ببيانات سحابة أقدم
                        if (cloudData._codeHash && currentCodeHash && cloudData._codeHash !== currentCodeHash) {
                            console.log("🔄 تم اكتشاف كود أحدث مرفوع على GitHub! اعتماد بيانات الكود الجديد...");
                            if (isAdminPage) {
                                const updatedFromCode = getSiteData();
                                saveSiteData(updatedFromCode, true);
                            }
                            return;
                        }

                        console.log("☁️ تم استلام تحديث جديد من سحابة Firebase وتطبيقه على الصفحة!");
                        cloudData._fromCloud = true;
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(cloudData));
                        applyThemeCustomizations();
                        if (typeof initDynamicPagesContent === 'function') {
                            initDynamicPagesContent();
                        }
                        window.dispatchEvent(new Event('siteDataUpdated'));
                        window.dispatchEvent(new Event('cloudDataSynced'));
                    }
                } else if (isAdminPage) {
                    // أول تهيئة تلقائية للسحابة عند فتح الأدمن لأول مرة
                    const current = getSiteData();
                    const payload = JSON.parse(JSON.stringify(current));
                    payload._fromCloud = true;
                    if (currentCodeHash) payload._codeHash = currentCodeHash;
                    db.collection("arabsecurity").doc("master_data").set(payload).catch(() => {});
                }
            }, err => {
                console.warn("ملاحظة مزامنة Firebase:", err.message);
            });
    } catch (e) {
        console.warn("Could not sync with Firebase:", e);
    }
}

// تسجيل زيارة وتحديث الإحصائيات (تظهر فقط في لوحة تحكم الأدمن)
function recordPageVisit(pageName) {
    try {
        const data = getSiteData();
        if (!data.statistics) {
            data.statistics = Object.assign({}, DEFAULT_SITE_DATA.statistics);
        }

        // زيادة إجمالي الزيارات
        data.statistics.totalViews = (data.statistics.totalViews || 0) + 1;

        // التحقق من الزائر الفريد عبر Session
        if (!sessionStorage.getItem('arabsec_visited_session')) {
            sessionStorage.setItem('arabsec_visited_session', 'true');
            data.statistics.uniqueVisitors = (data.statistics.uniqueVisitors || 0) + 1;
        }

        // زيادة عداد اليوم
        const todayStr = new Date().toDateString();
        const lastDayRecorded = localStorage.getItem('arabsec_last_visit_day');
        if (lastDayRecorded !== todayStr) {
            localStorage.setItem('arabsec_last_visit_day', todayStr);
            data.statistics.todayViews = 1;
        } else {
            data.statistics.todayViews = (data.statistics.todayViews || 0) + 1;
        }

        // تحديث إحصائيات الأقسام المحددة
        if (pageName === 'red-team') {
            data.statistics.redTeamViews = (data.statistics.redTeamViews || 0) + 1;
        } else if (pageName === 'blue-team') {
            data.statistics.blueTeamViews = (data.statistics.blueTeamViews || 0) + 1;
        } else if (pageName === 'basics') {
            data.statistics.basicsViews = (data.statistics.basicsViews || 0) + 1;
        } else if (pageName === 'tools') {
            data.statistics.toolsViews = (data.statistics.toolsViews || 0) + 1;
        }

        data.statistics.lastUpdated = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        // حفظ محلي بدون مسح بيانات السحابة، مع زيادة عداد السحابة إن أمكن
        saveSiteData(data, false);

        if (typeof isFirebaseEnabled === 'function' && isFirebaseEnabled() && typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) {
            const db = initFirebase();
            if (db) {
                const incUpdate = {
                    'statistics.totalViews': firebase.firestore.FieldValue.increment(1),
                    'statistics.lastUpdated': data.statistics.lastUpdated
                };
                if (pageName === 'red-team') incUpdate['statistics.redTeamViews'] = firebase.firestore.FieldValue.increment(1);
                else if (pageName === 'blue-team') incUpdate['statistics.blueTeamViews'] = firebase.firestore.FieldValue.increment(1);
                else if (pageName === 'basics') incUpdate['statistics.basicsViews'] = firebase.firestore.FieldValue.increment(1);
                else if (pageName === 'tools') incUpdate['statistics.toolsViews'] = firebase.firestore.FieldValue.increment(1);

                db.collection("arabsecurity").doc("master_data").update(incUpdate).catch(() => {});
            }
        }
    } catch (err) {
        console.warn("Could not record page visit", err);
    }
}

// تطبيق تخصيصات المظهر والألوان والخلفية على الصفحة الحالية
function applyThemeCustomizations() {
    const data = getSiteData();
    const settings = data.settings || DEFAULT_SITE_DATA.settings;

    const root = document.documentElement;
    if (settings.primaryColor) {
        root.style.setProperty('--primary-purple', settings.primaryColor);
        root.style.setProperty('--glow-purple', settings.primaryColor + '40');
    }
    if (settings.secondaryColor) {
        root.style.setProperty('--secondary-purple', settings.secondaryColor);
    }
    if (settings.accentColor) {
        root.style.setProperty('--accent-violet', settings.accentColor);
    }
    if (settings.bgColor) {
        root.style.setProperty('--bg-dark', settings.bgColor);
    }

    // تحديث نصوص المصمم والسنة إن وجدت عناصرها
    const yearElements = document.querySelectorAll('.dynamic-year-text');
    yearElements.forEach(el => {
        el.textContent = settings.heroHeadline || "بوابة التميز السيبراني العربية 2027";
    });

    const designerElements = document.querySelectorAll('.dynamic-designer-name');
    designerElements.forEach(el => {
        el.textContent = settings.designerName || "Mostafa Ahmed";
    });

    // تحديث رسائل البريد الإلكتروني في صفحة الدعم إن وجدت
    if (settings.supportEmail1) {
        document.querySelectorAll('.dynamic-email-1').forEach(el => { el.textContent = settings.supportEmail1; });
        document.querySelectorAll('.dynamic-copy-1').forEach(el => { el.setAttribute('data-copy', settings.supportEmail1); });
        document.querySelectorAll('.dynamic-mailto-1').forEach(el => { el.setAttribute('href', 'mailto:' + settings.supportEmail1); });
    }
    if (settings.supportEmail2) {
        document.querySelectorAll('.dynamic-email-2').forEach(el => { el.textContent = settings.supportEmail2; });
        document.querySelectorAll('.dynamic-copy-2').forEach(el => { el.setAttribute('data-copy', settings.supportEmail2); });
        document.querySelectorAll('.dynamic-mailto-2').forEach(el => { el.setAttribute('href', 'mailto:' + settings.supportEmail2); });
    }

    // تحديث الخلفية حسب النمط المختار
    const bgContainer = document.querySelector('.site-dynamic-bg');
    if (bgContainer) {
        if (settings.bgType === 'custom' && settings.customBgUrl) {
            bgContainer.style.backgroundImage = `radial-gradient(ellipse at center, rgba(14, 8, 26, 0.72) 0%, rgba(8, 4, 15, 0.88) 60%, rgba(5, 2, 10, 0.98) 100%), linear-gradient(180deg, rgba(7, 4, 13, 0.82) 0%, rgba(20, 10, 38, 0.65) 45%, rgba(6, 3, 11, 0.95) 100%), url('${settings.customBgUrl}')`;
            bgContainer.style.backgroundSize = 'cover';
            bgContainer.style.backgroundPosition = 'center';
        } else if (settings.bgType === 'cyber-grid') {
            bgContainer.style.backgroundImage = `radial-gradient(circle at 50% 30%, rgba(139, 92, 246, 0.22) 0%, rgba(10, 5, 20, 0.96) 70%), linear-gradient(rgba(139, 92, 246, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(139, 92, 246, 0.08) 1px, transparent 1px)`;
            bgContainer.style.backgroundSize = '100% 100%, 40px 40px, 40px 40px';
            bgContainer.style.backgroundPosition = 'center';
        } else if (settings.bgType === 'kali-emblem') {
            bgContainer.style.backgroundImage = `radial-gradient(ellipse at center, rgba(14, 8, 26, 0.12) 0%, rgba(8, 4, 15, 0.45) 70%, rgba(5, 2, 10, 0.85) 100%), url('assets/images/kali-bg.jpg')`;
            bgContainer.style.backgroundSize = 'cover';
            bgContainer.style.backgroundPosition = 'center';
        } else {
            bgContainer.style.backgroundImage = '';
            bgContainer.style.backgroundSize = '';
            bgContainer.style.backgroundPosition = '';
        }
    }
}

// تنفيذ التهيئة التلقائية للمظهر وتسجيل الزيارة عند اكتمال تحميل الصفحة
document.addEventListener('DOMContentLoaded', () => {
    applyThemeCustomizations();
    syncWithCloudDatabase();
    
    // تحديد الصفحة الحالية لتسجيل الإحصائية
    const path = window.location.pathname.toLowerCase();
    let currentSection = 'home';
    if (path.includes('red-team')) currentSection = 'red-team';
    else if (path.includes('blue-team')) currentSection = 'blue-team';
    else if (path.includes('basics')) currentSection = 'basics';
    else if (path.includes('tools')) currentSection = 'tools';
    else if (path.includes('teams')) currentSection = 'teams';
    else if (path.includes('about')) currentSection = 'about';
    else if (path.includes('support')) currentSection = 'support';
    
    // لا نحسب صفحات تسجيل دخول الأدمن كزيارة عامة إن أردنا، ولكن نحسب الصفحات التفاعلية
    if (!path.includes('admin')) {
        recordPageVisit(currentSection);
    }
});

