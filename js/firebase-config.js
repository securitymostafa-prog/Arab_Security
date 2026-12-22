/**
 * ==============================================================================
 * إعدادات الربط السحابي مع Google Firebase (Cloud Database)
 * ==============================================================================
 * هذا الملف يربط الموقع بقاعدة بيانات جوجل المجانية (Firestore).
 * عند تفعيله، أي تعديل تقوم به في لوحة الأدمن يُحفظ في السحابة فوراً
 * ويظهر لجميع الزوار في العالم في نفس اللحظة بدون الحاجة لإعادة رفع أي ملفات!
 * ==============================================================================
 */

// إعدادات مشروع Firebase الخاص بك (مربوط ومُفعل أونلاين لمشروع Security)
let FIREBASE_CONFIG = {
    apiKey: "AIzaSyBgieLTKwio2_qycUMk7uez-w1CM1j81hE",
    authDomain: "security-e669a.firebaseapp.com",
    projectId: "security-e669a",
    storageBucket: "security-e669a.firebasestorage.app",
    messagingSenderId: "603472025753",
    appId: "1:603472025753:web:e4b29a945524c44dc88008",
    measurementId: "G-510Z9TTYF0"
};

// قراءة الإعدادات من المتصفح فقط إذا كانت الإعدادات الأساسية فارغة
(function loadSavedFirebaseConfig() {
    if (FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) return;
    const saved = localStorage.getItem('arabsecurity_firebase_config');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.projectId && parsed.apiKey) {
                FIREBASE_CONFIG = parsed;
            }
        } catch (e) {
            console.error("Error loading saved firebase config", e);
        }
    }
})();

let firebaseApp = null;
let firestoreDb = null;

// تهيئة الاتصال بـ Firebase
function initFirebase() {
    if (firestoreDb) return firestoreDb;

    // التحقق من وجود الإعدادات ومكتبة الفايربيس
    if (typeof firebase !== 'undefined' && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) {
        try {
            if (!firebase.apps.length) {
                firebaseApp = firebase.initializeApp(FIREBASE_CONFIG);
            } else {
                firebaseApp = firebase.app();
            }
            firestoreDb = firebase.firestore();
            console.log("🟢 تم الاتصال بقاعدة بيانات Firebase السحابية بنجاح!");
            return firestoreDb;
        } catch (err) {
            console.warn("تعذر الاتصال بـ Firebase، سيتم العمل بالبيانات المحلية:", err);
            return null;
        }
    }
    return null;
}

// هل الربط السحابي مفعل وشغال؟
function isFirebaseEnabled() {
    return initFirebase() !== null;
}

// حفظ إعدادات Firebase من لوحة الأدمن
function saveFirebaseConfig(config) {
    localStorage.setItem('arabsecurity_firebase_config', JSON.stringify(config));
    FIREBASE_CONFIG = config;
    firestoreDb = null;
    return initFirebase() !== null;
}

// توليد ملف firebase-config.js جاهز للرفع مرة واحدة على GitHub
function generateFirebaseConfigFileContent(config) {
    const cfg = config || FIREBASE_CONFIG;
    return `/**
 * ==============================================================================
 * إعدادات الربط السحابي مع Google Firebase (Cloud Database)
 * ==============================================================================
 * تم الربط التلقائي! هذا الملف يربط الموقع المنشور بسحابة جوجل بحيث يرى جميع
 * الزوار أي تعديل أو إضافة تقوم بها من لوحة الأدمن فوراً في نفس اللحظة!
 * ==============================================================================
 */

let FIREBASE_CONFIG = ${JSON.stringify(cfg, null, 4)};

(function loadSavedFirebaseConfig() {
    if (FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) return;
    const saved = localStorage.getItem('arabsecurity_firebase_config');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.projectId && parsed.apiKey) {
                FIREBASE_CONFIG = parsed;
            }
        } catch (e) {}
    }
})();

let firebaseApp = null;
let firestoreDb = null;

function initFirebase() {
    if (firestoreDb) return firestoreDb;
    if (typeof firebase !== 'undefined' && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) {
        try {
            if (!firebase.apps.length) {
                firebaseApp = firebase.initializeApp(FIREBASE_CONFIG);
            } else {
                firebaseApp = firebase.app();
            }
            firestoreDb = firebase.firestore();
            return firestoreDb;
        } catch (err) {
            return null;
        }
    }
    return null;
}

function isFirebaseEnabled() {
    return initFirebase() !== null;
}

function saveFirebaseConfig(config) {
    localStorage.setItem('arabsecurity_firebase_config', JSON.stringify(config));
    FIREBASE_CONFIG = config;
    firestoreDb = null;
    return initFirebase() !== null;
}
`;
}
