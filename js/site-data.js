/**
 * ==============================================================================
 * مدير البيانات والمزامنة الشامل لمنصة Arab_Security (js/site-data.js)
 * ==============================================================================
 * يدعم التزامن الثنائي الآمن بين الكود الأساسي (js/default-data.js) وسحابة Firebase،
 * مع تنظيف وتحقق كامل لكل البيانات والألوان والروابط لمنع XSS وحقن CSS.
 * ==============================================================================
 */

const STORAGE_KEY = 'arabsecurity_master_database';

function getSafeDefaults() {
    const raw = (typeof DEFAULT_SITE_DATA !== 'undefined') ? DEFAULT_SITE_DATA : {};
    return (typeof ArabSecSecurity !== 'undefined')
        ? ArabSecSecurity.sanitizeSiteData(raw, raw)
        : raw;
}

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

function getSiteData() {
    const defData = (typeof DEFAULT_SITE_DATA !== 'undefined') ? DEFAULT_SITE_DATA : null;
    const currentCodeHash = computeDefaultCodeHash(defData);
    const lastCodeHash = localStorage.getItem('arabsec_last_data_hash');
    const rawData = localStorage.getItem(STORAGE_KEY);

    if (defData && currentCodeHash && lastCodeHash !== currentCodeHash) {
        localStorage.setItem('arabsec_last_data_hash', currentCodeHash);
        const freshData = getSafeDefaults();
        freshData._codeHash = currentCodeHash;
        if (rawData) {
            try {
                const old = JSON.parse(rawData);
                if (old && old.statistics && typeof old.statistics === 'object') {
                    freshData.statistics = ArabSecSecurity.sanitizeSiteData({ statistics: old.statistics }, defData).statistics;
                }
            } catch (e) {}
        }
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(freshData)); } catch (e) {}
        return freshData;
    }

    if (!rawData) {
        const initialData = getSafeDefaults();
        if (currentCodeHash) {
            initialData._codeHash = currentCodeHash;
            try { localStorage.setItem('arabsec_last_data_hash', currentCodeHash); } catch (e) {}
        }
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(initialData)); } catch (e) {}
        return initialData;
    }

    try {
        const parsed = JSON.parse(rawData);
        const sanitized = (typeof ArabSecSecurity !== 'undefined')
            ? ArabSecSecurity.sanitizeSiteData(parsed, defData || {})
            : parsed;

        const hasValidCourses = Array.isArray(sanitized.courses) && sanitized.courses.length > 0;
        const hasValidTools = Array.isArray(sanitized.tools) && sanitized.tools.length > 0;

        if ((!hasValidCourses || !hasValidTools) && defData) {
            const safeDef = getSafeDefaults();
            if (!hasValidCourses) sanitized.courses = safeDef.courses;
            if (!hasValidTools) sanitized.tools = safeDef.tools;
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized)); } catch (e) {}
        }
        return sanitized;
    } catch (e) {
        return getSafeDefaults();
    }
}

function saveSiteData(data, syncToCloud = true) {
    try {
        const defData = (typeof DEFAULT_SITE_DATA !== 'undefined') ? DEFAULT_SITE_DATA : null;
        const currentCodeHash = computeDefaultCodeHash(defData);
        const sanitized = (typeof ArabSecSecurity !== 'undefined')
            ? ArabSecSecurity.sanitizeSiteData(data, defData || {})
            : data;

        sanitized.lastUpdated = new Date().toISOString();
        if (currentCodeHash) {
            sanitized._codeHash = currentCodeHash;
            localStorage.setItem('arabsec_last_data_hash', currentCodeHash);
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
        window.dispatchEvent(new Event('siteDataUpdated'));

        if (syncToCloud && typeof isFirebaseEnabled === 'function' && isFirebaseEnabled()) {
            const user = (typeof getAuthenticatedAdminUser === 'function') ? getAuthenticatedAdminUser() : null;
            if (!user) {
                console.warn('تم منع الرفع إلى السحابة لعدم وجود جلسة مشرف موثّقة.');
                return false;
            }
            const db = initFirebase();
            if (db) {
                const cloudPayload = {
                    version: sanitized.version,
                    lastUpdated: sanitized.lastUpdated,
                    _codeHash: sanitized._codeHash,
                    _fromCloud: true,
                    settings: sanitized.settings,
                    courses: sanitized.courses,
                    tools: sanitized.tools
                };
                return db.collection('arabsecurity').doc('master_data').set(cloudPayload)
                    .then(() => true)
                    .catch(err => {
                        console.error('خطأ أثناء الحفظ في Firebase:', err);
                        if (typeof showToast === 'function') {
                            showToast('تعذر الحفظ في السحابة: تأكد من صلاحيات المشرف وقواعد Firestore.', true);
                        }
                        return false;
                    });
            }
        }
        return true;
    } catch (e) {
        console.error('Error saving site data', e);
        return false;
    }
}

function syncWithCloudDatabase() {
    if (typeof isFirebaseEnabled !== 'function' || !isFirebaseEnabled()) return;

    try {
        const db = initFirebase();
        if (!db) return;

        const defData = (typeof DEFAULT_SITE_DATA !== 'undefined') ? DEFAULT_SITE_DATA : null;
        const currentCodeHash = computeDefaultCodeHash(defData);

        db.collection('arabsecurity').doc('master_data')
            .onSnapshot(doc => {
                if (!doc.exists) return;
                const rawCloud = doc.data();
                if (!rawCloud || !Array.isArray(rawCloud.courses) || !Array.isArray(rawCloud.tools)) return;

                if (rawCloud._codeHash && currentCodeHash && rawCloud._codeHash !== currentCodeHash) {
                    return;
                }

                const existingLocal = getSiteData();
                const merged = Object.assign({}, rawCloud, { statistics: existingLocal.statistics });
                const sanitized = (typeof ArabSecSecurity !== 'undefined')
                    ? ArabSecSecurity.sanitizeSiteData(merged, defData || {})
                    : merged;
                sanitized._fromCloud = true;

                try { localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized)); } catch (e) {}
                applyThemeCustomizations();
                if (typeof initDynamicPagesContent === 'function') {
                    initDynamicPagesContent();
                }
                window.dispatchEvent(new Event('siteDataUpdated'));
                window.dispatchEvent(new Event('cloudDataSynced'));
            }, err => {
                console.warn('ملاحظة مزامنة Firebase:', err.message);
            });
    } catch (e) {
        console.warn('Could not sync with Firebase:', e);
    }
}

function recordPageVisit(pageName) {
    try {
        const data = getSiteData();
        if (!data.statistics) {
            data.statistics = getSafeDefaults().statistics || {};
        }

        data.statistics.totalViews = (Number(data.statistics.totalViews) || 0) + 1;

        if (!sessionStorage.getItem('arabsec_visited_session')) {
            sessionStorage.setItem('arabsec_visited_session', 'true');
            data.statistics.uniqueVisitors = (Number(data.statistics.uniqueVisitors) || 0) + 1;
        }

        const todayStr = new Date().toDateString();
        const lastDayRecorded = localStorage.getItem('arabsec_last_visit_day');
        if (lastDayRecorded !== todayStr) {
            localStorage.setItem('arabsec_last_visit_day', todayStr);
            data.statistics.todayViews = 1;
        } else {
            data.statistics.todayViews = (Number(data.statistics.todayViews) || 0) + 1;
        }

        if (pageName === 'red-team') data.statistics.redTeamViews = (Number(data.statistics.redTeamViews) || 0) + 1;
        else if (pageName === 'blue-team') data.statistics.blueTeamViews = (Number(data.statistics.blueTeamViews) || 0) + 1;
        else if (pageName === 'basics') data.statistics.basicsViews = (Number(data.statistics.basicsViews) || 0) + 1;
        else if (pageName === 'tools') data.statistics.toolsViews = (Number(data.statistics.toolsViews) || 0) + 1;

        data.statistics.lastUpdated = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
        saveSiteData(data, false);

        // تحديث الإحصائيات المنفصلة في public_stats (متوافقة مع قواعد الأمان الجديدة)
        if (typeof isFirebaseEnabled === 'function' && isFirebaseEnabled() && typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.FieldValue) {
            const db = initFirebase();
            if (db) {
                const incUpdate = {
                    totalViews: firebase.firestore.FieldValue.increment(1),
                    lastUpdated: data.statistics.lastUpdated
                };
                if (pageName === 'red-team') incUpdate.redTeamViews = firebase.firestore.FieldValue.increment(1);
                else if (pageName === 'blue-team') incUpdate.blueTeamViews = firebase.firestore.FieldValue.increment(1);
                else if (pageName === 'basics') incUpdate.basicsViews = firebase.firestore.FieldValue.increment(1);
                else if (pageName === 'tools') incUpdate.toolsViews = firebase.firestore.FieldValue.increment(1);

                db.collection('arabsecurity').doc('public_stats').update(incUpdate).catch(() => {});
            }
        }
    } catch (err) {
        console.warn('Could not record page visit', err);
    }
}

function applyThemeCustomizations() {
    const data = getSiteData();
    const defSettings = (typeof DEFAULT_SITE_DATA !== 'undefined' && DEFAULT_SITE_DATA.settings) ? DEFAULT_SITE_DATA.settings : {};
    const settings = (typeof ArabSecSecurity !== 'undefined')
        ? ArabSecSecurity.sanitizeSettingsObject(data.settings, defSettings)
        : (data.settings || defSettings);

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

    document.querySelectorAll('.dynamic-year-text').forEach(el => {
        el.textContent = settings.heroHeadline || 'تعلم الأمن السيبراني';
    });

    document.querySelectorAll('.dynamic-designer-name').forEach(el => {
        el.textContent = settings.designerName || 'Mostafa Ahmed';
    });

    if (settings.supportEmail1) {
        const safeMail1 = (typeof ArabSecSecurity !== 'undefined')
            ? ArabSecSecurity.sanitizeUrl('mailto:' + settings.supportEmail1, { allowMailto: true, fallback: '#' })
            : ('mailto:' + settings.supportEmail1);
        document.querySelectorAll('.dynamic-email-1').forEach(el => { el.textContent = settings.supportEmail1; });
        document.querySelectorAll('.dynamic-copy-1').forEach(el => { el.setAttribute('data-copy', settings.supportEmail1); });
        document.querySelectorAll('.dynamic-mailto-1').forEach(el => { el.setAttribute('href', safeMail1); });
    }
    if (settings.supportEmail2) {
        const safeMail2 = (typeof ArabSecSecurity !== 'undefined')
            ? ArabSecSecurity.sanitizeUrl('mailto:' + settings.supportEmail2, { allowMailto: true, fallback: '#' })
            : ('mailto:' + settings.supportEmail2);
        document.querySelectorAll('.dynamic-email-2').forEach(el => { el.textContent = settings.supportEmail2; });
        document.querySelectorAll('.dynamic-copy-2').forEach(el => { el.setAttribute('data-copy', settings.supportEmail2); });
        document.querySelectorAll('.dynamic-mailto-2').forEach(el => { el.setAttribute('href', safeMail2); });
    }

    // تطبيق نمط الخلفية بأمان عبر classes لتظل Media Queries الخاصة بالموبايل والتابلت فعالة 100%!
    const bgContainer = document.querySelector('.site-dynamic-bg');
    if (bgContainer) {
        bgContainer.classList.remove('bg-preset-kali-blend', 'bg-preset-kali-emblem', 'bg-preset-cyber-grid', 'bg-preset-custom');
        bgContainer.classList.add('bg-preset-' + (settings.bgType || 'kali-blend'));

        const safeBgUrl = (settings.bgType === 'custom' && typeof ArabSecSecurity !== 'undefined')
            ? ArabSecSecurity.sanitizeImageUrl(settings.customBgUrl)
            : '';

        if (safeBgUrl) {
            bgContainer.style.backgroundImage = `radial-gradient(ellipse at center, rgba(14, 8, 26, 0.72) 0%, rgba(8, 4, 15, 0.88) 60%, rgba(5, 2, 10, 0.98) 100%), linear-gradient(180deg, rgba(7, 4, 13, 0.82) 0%, rgba(20, 10, 38, 0.65) 45%, rgba(6, 3, 11, 0.95) 100%), url("${safeBgUrl}")`;
            bgContainer.style.backgroundSize = 'cover';
            bgContainer.style.backgroundPosition = 'center center';
        } else {
            bgContainer.style.backgroundImage = '';
            bgContainer.style.backgroundSize = '';
            bgContainer.style.backgroundPosition = '';
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    applyThemeCustomizations();
    syncWithCloudDatabase();

    const path = window.location.pathname.toLowerCase();
    let currentSection = 'home';
    if (path.includes('red-team')) currentSection = 'red-team';
    else if (path.includes('blue-team')) currentSection = 'blue-team';
    else if (path.includes('basics')) currentSection = 'basics';
    else if (path.includes('tools')) currentSection = 'tools';
    else if (path.includes('teams')) currentSection = 'teams';
    else if (path.includes('about')) currentSection = 'about';
    else if (path.includes('support')) currentSection = 'support';

    if (!path.includes('admin')) {
        recordPageVisit(currentSection);
    }
});
