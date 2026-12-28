/**
 * ==============================================================================
 * إعدادات الربط السحابي مع Google Firebase (Cloud Database & Authentication)
 * ==============================================================================
 * ملاحظة أمنية:
 * مفاتيح Firebase Client SDK (apiKey, projectId, appId) مصممة لتكون عامة داخل
 * تطبيقات الويب وليست مفاتيح خاصة (ليست Service Account Keys).
 * الحماية الفعلية تتم عبر:
 * 1. Firebase Authentication (تسجيل دخول حقيقي بالبريد وكلمة المرور).
 * 2. Firestore Security Rules (منع الكتابة والتعديل إلا للمشرف الموثّق فقط).
 * 3. تقييد API Key في Google Cloud Console على نطاق الموقع فقط.
 * ==============================================================================
 */

const FIREBASE_CONFIG = Object.freeze({
    apiKey: 'AIzaSyBgieLTKwio2_qycUMk7uez-w1CM1j81hE',
    authDomain: 'security-e669a.firebaseapp.com',
    projectId: 'security-e669a',
    storageBucket: 'security-e669a.firebasestorage.app',
    messagingSenderId: '603472025753',
    appId: '1:603472025753:web:e4b29a945524c44dc88008',
    measurementId: 'G-510Z9TTYF0'
});

let firebaseApp = null;
let firestoreDb = null;
let firebaseAuth = null;

function ensureFirebaseApp() {
    if (firebaseApp) return firebaseApp;
    if (typeof firebase !== 'undefined' && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) {
        try {
            firebaseApp = firebase.apps.length
                ? firebase.app()
                : firebase.initializeApp(FIREBASE_CONFIG);
            return firebaseApp;
        } catch (err) {
            console.warn('تعذر تهيئة Firebase:', err.message);
            return null;
        }
    }
    return null;
}

function initFirebase() {
    if (firestoreDb) return firestoreDb;
    const app = ensureFirebaseApp();
    if (!app || typeof firebase.firestore !== 'function') return null;
    try {
        firestoreDb = firebase.firestore();
        return firestoreDb;
    } catch (err) {
        console.warn('تعذر الاتصال بـ Firestore:', err.message);
        return null;
    }
}

function initFirebaseAuth() {
    if (firebaseAuth) return firebaseAuth;
    const app = ensureFirebaseApp();
    if (!app || typeof firebase.auth !== 'function') return null;
    try {
        firebaseAuth = firebase.auth();
        return firebaseAuth;
    } catch (err) {
        console.warn('تعذر تهيئة Firebase Auth:', err.message);
        return null;
    }
}

function isFirebaseEnabled() {
    return initFirebase() !== null;
}
