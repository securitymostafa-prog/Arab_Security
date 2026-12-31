/**
 * ==============================================================================
 * Arab_Security - Security Utilities & Hardening Module (js/security.js)
 * ==============================================================================
 * يوفر دوال التحقق من المدخلات، تنظيف الروابط والألوان، منع XSS،
 * حماية منع التضمين (Anti-Clickjacking)، وتحديد معدل محاولات تسجيل الدخول.
 * ==============================================================================
 */
(function initSecurityShield() {
    'use strict';

    // حماية أساسية ضد التضمين داخل إطار خارجي (Clickjacking defense-in-depth)
    // ملاحظة: الترويسات الأصلية X-Frame-Options و frame-ancestors تتطلب استضافة تدعم HTTP Headers.
    try {
        if (window.top !== window.self) {
            const safeTop = false;
            try {
                if (window.top.location.origin === window.self.location.origin) {
                    // نفس النطاق مسموح
                } else {
                    throw new Error('Cross-origin framing blocked');
                }
            } catch (e) {
                if (!safeTop) {
                    document.documentElement.style.visibility = 'hidden';
                    try { window.top.location = window.self.location.href; } catch (navErr) {}
                }
            }
        }
    } catch (err) {
        document.documentElement.style.visibility = 'hidden';
    }
})();

const ArabSecSecurity = (function () {
    'use strict';

    const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
    const EMAIL_RE = /^[^\s@<>()[\]\\,;:'"]+@[^\s@<>()[\]\\,;:'"]+\.[^\s@<>()[\]\\,;:'"]{2,}$/;
    const ALLOWED_TRACKS = new Set(['red-team', 'blue-team', 'basics']);
    const ALLOWED_LEVELS = new Set(['beginner', 'intermediate', 'advanced', 'step-1', 'step-2', 'step-3', 'step-4']);
    const ALLOWED_TOOL_CATS = new Set(['web', 'network', 'osint', 'wireless', 'passwords']);
    const ALLOWED_BG_TYPES = new Set(['websec', 'kali-blend', 'kali-emblem', 'cyber-grid', 'custom']);
    const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sanitizeText(value, maxLen = 500, allowNewlines = false) {
        let str = String(value ?? '').replace(CONTROL_CHARS_RE, '');
        if (!allowNewlines) {
            str = str.replace(/[\r\n\t]+/g, ' ');
        }
        str = str.trim();
        if (str.length > maxLen) {
            str = str.slice(0, maxLen);
        }
        return str;
    }

    function sanitizeUrl(rawUrl, options = {}) {
        const allowRelative = Boolean(options.allowRelative);
        const allowMailto = Boolean(options.allowMailto);
        const fallback = options.fallback ?? '#';

        if (typeof rawUrl !== 'string') return fallback;
        const cleaned = rawUrl.replace(CONTROL_CHARS_RE, '').trim();
        if (!cleaned) return fallback;

        // رفض البروتوكولات الخطيرة والمسارات النسبية للبروتوكول (//evil.com)
        if (/^\/\//.test(cleaned)) return fallback;
        if (/^(javascript|vbscript|data|file|blob):/i.test(cleaned)) return fallback;

        if (allowRelative && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleaned)) {
            if (/^[\w\-./?#=&%]+$/.test(cleaned)) {
                return cleaned;
            }
            return fallback;
        }

        try {
            const parsed = new URL(cleaned, window.location.origin);
            const protocol = parsed.protocol.toLowerCase();
            if (protocol === 'https:' || protocol === 'http:') {
                return parsed.href;
            }
            if (allowMailto && protocol === 'mailto:') {
                const emailPart = parsed.pathname.trim();
                return validateEmail(emailPart) ? 'mailto:' + emailPart : fallback;
            }
            return fallback;
        } catch (e) {
            return fallback;
        }
    }

    function sanitizeImageUrl(rawUrl) {
        const safe = sanitizeUrl(rawUrl, { allowRelative: false, allowMailto: false, fallback: '' });
        if (!safe) return '';
        // منع الهروب من داخل CSS url('...')
        if (/['"()\\\r\n<>]/.test(safe)) return '';
        return safe;
    }

    function sanitizeCssColor(value, fallback = '#8b5cf6') {
        const cleaned = String(value ?? '').trim();
        return HEX_COLOR_RE.test(cleaned) ? cleaned : fallback;
    }

    function validateEmail(email) {
        const cleaned = sanitizeText(email, 254, false);
        return EMAIL_RE.test(cleaned);
    }

    function validateStrongPassword(password) {
        const pw = String(password ?? '');
        if (pw.length < 10) {
            return { valid: false, message: 'كلمة المرور يجب أن تكون 10 أحرف على الأقل.' };
        }
        if (!/[a-z]/.test(pw)) {
            return { valid: false, message: 'يجب أن تحتوي كلمة المرور على حرف صغير (a-z).' };
        }
        if (!/[A-Z]/.test(pw)) {
            return { valid: false, message: 'يجب أن تحتوي كلمة المرور على حرف كبير (A-Z).' };
        }
        if (!/[0-9]/.test(pw)) {
            return { valid: false, message: 'يجب أن تحتوي كلمة المرور على رقم (0-9).' };
        }
        if (!/[^a-zA-Z0-9]/.test(pw)) {
            return { valid: false, message: 'يجب أن تحتوي كلمة المرور على رمز خاص مثل (!@#$%^&*).' };
        }
        return { valid: true, message: '' };
    }

    function sanitizeId(rawId, prefix = 'item') {
        const cleaned = String(rawId ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
        return cleaned || (prefix + '-' + Date.now());
    }

    function validateCourseInput(input) {
        const errors = [];
        const id = sanitizeId(input.id, 'course');
        const track = ALLOWED_TRACKS.has(input.track) ? input.track : '';
        const level = ALLOWED_LEVELS.has(input.level) ? input.level : '';
        const title = sanitizeText(input.title, 180);
        const abbreviation = sanitizeText(input.abbreviation, 60);
        const instructor = sanitizeText(input.instructor, 140);
        const duration = sanitizeText(input.duration, 120);
        const description = sanitizeText(input.description, 1500, true);
        const badge = sanitizeText(input.badge || 'كورس معتمد', 60);
        const url = sanitizeUrl(input.url, { fallback: '' });

        if (!track) errors.push('يرجى اختيار مسار صحيح.');
        if (!level) errors.push('يرجى اختيار مستوى أو خطوة صحيحة.');
        if (title.length < 2) errors.push('اسم الكورس مطلوب (حرفان على الأقل).');
        if (abbreviation.length < 1) errors.push('الاسم المختصر مطلوب.');
        if (instructor.length < 2) errors.push('اسم المدرب أو المنصة مطلوب.');
        if (duration.length < 2) errors.push('مدة الكورس مطلوبة.');
        if (description.length < 5) errors.push('وصف الكورس قصير جداً.');
        if (!url) errors.push('رابط الكورس يجب أن يبدأ بـ https:// أو http:// بشكل صحيح.');

        const tags = Array.isArray(input.tags)
            ? input.tags.map(t => sanitizeText(t, 40)).filter(Boolean).slice(0, 8)
            : [track, abbreviation, 'أمن سيبراني'].map(t => sanitizeText(t, 40)).filter(Boolean);

        return {
            valid: errors.length === 0,
            errors,
            data: { id, track, level, title, abbreviation, instructor, duration, url, description, badge, tags }
        };
    }

    function validateToolInput(input) {
        const errors = [];
        const id = sanitizeId(input.id, 'tool');
        const category = ALLOWED_TOOL_CATS.has(input.category) ? input.category : '';
        const categoryName = sanitizeText(input.categoryName, 80);
        const name = sanitizeText(input.name, 100);
        const description = sanitizeText(input.description, 1000, true);
        const badge = sanitizeText(input.badge || 'أداة معتمدة', 60);
        const url = sanitizeUrl(input.url, { fallback: '' });

        if (!category) errors.push('يرجى اختيار فئة أداة صحيحة.');
        if (name.length < 2) errors.push('اسم الأداة مطلوب.');
        if (description.length < 5) errors.push('وصف الأداة قصير جداً.');
        if (!url) errors.push('رابط الأداة يجب أن يبدأ بـ https:// أو http:// بشكل صحيح.');

        const tags = Array.isArray(input.tags)
            ? input.tags.map(t => sanitizeText(t, 40)).filter(Boolean).slice(0, 8)
            : [category, name].map(t => sanitizeText(t, 40)).filter(Boolean);

        return {
            valid: errors.length === 0,
            errors,
            data: { id, category, categoryName: categoryName || category, name, description, url, badge, tags }
        };
    }

    function validateSettingsInput(input) {
        const errors = [];
        const heroHeadline = sanitizeText(input.heroHeadline, 120);
        const designerName = sanitizeText(input.designerName, 80);
        const supportEmail1 = sanitizeText(input.supportEmail1, 254);
        const supportEmail2 = sanitizeText(input.supportEmail2, 254);

        if (heroHeadline.length < 2) errors.push('عنوان البوابة مطلوب.');
        if (designerName.length < 2) errors.push('اسم المصمم مطلوب.');
        if (supportEmail1 && !validateEmail(supportEmail1)) errors.push('البريد الإلكتروني للدعم 1 غير صالح.');
        if (supportEmail2 && !validateEmail(supportEmail2)) errors.push('البريد الإلكتروني للدعم 2 غير صالح.');

        return {
            valid: errors.length === 0,
            errors,
            data: { heroHeadline, designerName, supportEmail1, supportEmail2 }
        };
    }

    function sanitizeSettingsObject(settings, fallback = {}) {
        const src = (settings && typeof settings === 'object') ? settings : {};
        const fb = (fallback && typeof fallback === 'object') ? fallback : {};
        const bgType = ALLOWED_BG_TYPES.has(src.bgType) ? src.bgType : (ALLOWED_BG_TYPES.has(fb.bgType) ? fb.bgType : 'websec');
        const customBgUrl = sanitizeImageUrl(src.customBgUrl || '');
        const email1 = sanitizeText(src.supportEmail1 ?? fb.supportEmail1 ?? '', 254);
        const email2 = sanitizeText(src.supportEmail2 ?? fb.supportEmail2 ?? '', 254);

        return {
            siteName: sanitizeText(src.siteName ?? fb.siteName ?? 'Arab_Security', 80),
            siteTitle: sanitizeText(src.siteTitle ?? fb.siteTitle ?? 'Arab_Security | تعلم الأمن السيبراني', 140),
            heroHeadline: sanitizeText(src.heroHeadline ?? fb.heroHeadline ?? 'تعلم الأمن السيبراني', 120),
            heroSubheadline: sanitizeText(src.heroSubheadline ?? fb.heroSubheadline ?? '', 600),
            designerName: sanitizeText(src.designerName ?? fb.designerName ?? 'Mostafa Ahmed', 80),
            supportEmail1: validateEmail(email1) ? email1 : (fb.supportEmail1 || ''),
            supportEmail2: validateEmail(email2) ? email2 : (fb.supportEmail2 || ''),
            primaryColor: sanitizeCssColor(src.primaryColor, fb.primaryColor || '#8b5cf6'),
            secondaryColor: sanitizeCssColor(src.secondaryColor, fb.secondaryColor || '#6d28d9'),
            accentColor: sanitizeCssColor(src.accentColor, fb.accentColor || '#a855f7'),
            bgColor: sanitizeCssColor(src.bgColor, fb.bgColor || '#07040d'),
            bgType,
            customBgUrl
        };
    }

    function sanitizeSiteData(data, defaults) {
        const def = (defaults && typeof defaults === 'object') ? defaults : {};
        const src = (data && typeof data === 'object') ? data : {};

        const rawCourses = Array.isArray(src.courses) ? src.courses : (Array.isArray(def.courses) ? def.courses : []);
        const courses = rawCourses
            .map(c => {
                if (!c || typeof c !== 'object') return null;
                const track = ALLOWED_TRACKS.has(c.track) ? c.track : 'basics';
                const level = ALLOWED_LEVELS.has(c.level) ? c.level : 'beginner';
                return {
                    id: sanitizeId(c.id, 'course'),
                    track,
                    level,
                    title: sanitizeText(c.title, 180),
                    abbreviation: sanitizeText(c.abbreviation || 'Course', 60),
                    instructor: sanitizeText(c.instructor, 140),
                    duration: sanitizeText(c.duration, 120),
                    url: sanitizeUrl(c.url, { fallback: '#' }),
                    description: sanitizeText(c.description, 1500, true),
                    badge: sanitizeText(c.badge || 'معتمد', 60),
                    tags: Array.isArray(c.tags) ? c.tags.map(t => sanitizeText(t, 40)).filter(Boolean).slice(0, 8) : []
                };
            })
            .filter(Boolean);

        const rawTools = Array.isArray(src.tools) ? src.tools : (Array.isArray(def.tools) ? def.tools : []);
        const tools = rawTools
            .map(t => {
                if (!t || typeof t !== 'object') return null;
                const category = ALLOWED_TOOL_CATS.has(t.category) ? t.category : 'web';
                return {
                    id: sanitizeId(t.id, 'tool'),
                    category,
                    categoryName: sanitizeText(t.categoryName || category, 80),
                    name: sanitizeText(t.name, 100),
                    description: sanitizeText(t.description, 1000, true),
                    url: sanitizeUrl(t.url, { fallback: '#' }),
                    badge: sanitizeText(t.badge || 'أداة معتمدة', 60),
                    tags: Array.isArray(t.tags) ? t.tags.map(tag => sanitizeText(tag, 40)).filter(Boolean).slice(0, 8) : []
                };
            })
            .filter(Boolean);

        const rawStats = (src.statistics && typeof src.statistics === 'object')
            ? src.statistics
            : ((def.statistics && typeof def.statistics === 'object') ? def.statistics : {});

        const safeNum = (v) => {
            const n = Number(v);
            return (Number.isFinite(n) && n >= 0) ? Math.floor(n) : 0;
        };

        return {
            version: sanitizeText(src.version || def.version || '1.0.0', 20),
            lastUpdated: sanitizeText(src.lastUpdated || def.lastUpdated || new Date().toISOString(), 60),
            _codeHash: sanitizeText(src._codeHash || '', 40),
            _fromCloud: Boolean(src._fromCloud),
            settings: sanitizeSettingsObject(src.settings, def.settings),
            statistics: {
                totalViews: safeNum(rawStats.totalViews),
                uniqueVisitors: safeNum(rawStats.uniqueVisitors),
                todayViews: safeNum(rawStats.todayViews),
                redTeamViews: safeNum(rawStats.redTeamViews),
                blueTeamViews: safeNum(rawStats.blueTeamViews),
                basicsViews: safeNum(rawStats.basicsViews),
                toolsViews: safeNum(rawStats.toolsViews),
                lastUpdated: sanitizeText(rawStats.lastUpdated || '', 60)
            },
            courses,
            tools
        };
    }

    // تحديد معدل محاولات تسجيل الدخول في الواجهة الأمامية (بالإضافة لحماية Firebase Auth السيرفرية)
    function createLoginRateLimiter(storageKey = 'arabsec_login_rl_v1') {
        const MAX_ATTEMPTS = 5;
        const LOCK_DURATIONS_MS = [30 * 1000, 120 * 1000, 300 * 1000, 900 * 1000];

        function readState() {
            try {
                const raw = localStorage.getItem(storageKey);
                if (!raw) return { attempts: 0, lockCount: 0, lockedUntil: 0 };
                const parsed = JSON.parse(raw);
                return {
                    attempts: Number(parsed.attempts) || 0,
                    lockCount: Number(parsed.lockCount) || 0,
                    lockedUntil: Number(parsed.lockedUntil) || 0
                };
            } catch (e) {
                return { attempts: 0, lockCount: 0, lockedUntil: 0 };
            }
        }

        function writeState(state) {
            try {
                localStorage.setItem(storageKey, JSON.stringify(state));
            } catch (e) {}
        }

        return {
            getRemainingLockSeconds() {
                const state = readState();
                const diff = state.lockedUntil - Date.now();
                return diff > 0 ? Math.ceil(diff / 1000) : 0;
            },
            recordFailure() {
                const state = readState();
                state.attempts += 1;
                if (state.attempts >= MAX_ATTEMPTS) {
                    const duration = LOCK_DURATIONS_MS[Math.min(state.lockCount, LOCK_DURATIONS_MS.length - 1)];
                    state.lockedUntil = Date.now() + duration;
                    state.lockCount += 1;
                    state.attempts = 0;
                }
                writeState(state);
                return state;
            },
            reset() {
                try { localStorage.removeItem(storageKey); } catch (e) {}
            },
            getRemainingAttempts() {
                const state = readState();
                return Math.max(0, MAX_ATTEMPTS - state.attempts);
            }
        };
    }

    function createIcon(classNames) {
        const icon = document.createElement('i');
        icon.className = classNames;
        icon.setAttribute('aria-hidden', 'true');
        return icon;
    }

    return {
        escapeHtml,
        sanitizeText,
        sanitizeUrl,
        sanitizeImageUrl,
        sanitizeCssColor,
        validateEmail,
        validateStrongPassword,
        validateCourseInput,
        validateToolInput,
        validateSettingsInput,
        sanitizeSettingsObject,
        sanitizeSiteData,
        createLoginRateLimiter,
        createIcon
    };
})();
