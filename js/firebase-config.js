/**
 * ==============================================================================
 * إعدادات الربط السحابي مع Google Firebase (Cloud Database)
 * ==============================================================================
 * تم الربط التلقائي! هذا الملف يربط الموقع المنشور بسحابة جوجل بحيث يرى جميع
 * الزوار أي تعديل أو إضافة تقوم بها من لوحة الأدمن فوراً في نفس اللحظة!
 * ==============================================================================
 */

let FIREBASE_CONFIG = {
    "apiKey": "AIzaSyBgieLTKwio2_qycUMk7uez-w1CM1j81hE",
    "authDomain": "security-e669a.firebaseapp.com",
    "projectId": "security-e669a",
    "storageBucket": "security-e669a.appspot.com",
    "messagingSenderId": "",
    "appId": "1:603472025753:web:e4b29a945524c44dc88008"
};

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
