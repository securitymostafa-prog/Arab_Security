/**
 * ==============================================================================
 * لوحة تحكم الأدمن المؤمّنة لمنصة Arab_Security (js/admin.js)
 * ==============================================================================
 * - تعتمد على Firebase Authentication + التحقق من مستند admins/{uid} في Firestore.
 * - خالية تماماً من sessionStorage auth bypass ومن innerHTML و inline onclick.
 * - تتحقق من جميع المدخلات والروابط عبر ArabSecSecurity قبل الحفظ.
 * ==============================================================================
 */

let currentAdminUser = null;
let adminInitialized = false;

function showAdminToast(message, isError = false) {
    let toast = document.querySelector('.toast-notice');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast-notice';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        document.body.appendChild(toast);
    }
    while (toast.firstChild) toast.removeChild(toast.firstChild);
    const icon = ArabSecSecurity.createIcon(isError ? 'fas fa-exclamation-triangle' : 'fas fa-check-circle');
    icon.style.color = isError ? '#f87171' : 'var(--neon-purple)';
    const span = document.createElement('span');
    span.textContent = String(message ?? '');
    toast.appendChild(icon);
    toast.appendChild(span);
    toast.classList.toggle('toast-error', isError);
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3600);
}

// بديل آمن إذا استدعت ملفات أخرى showToast
window.showToast = showAdminToast;

function requireVerifiedAdmin() {
    const auth = (typeof initFirebaseAuth === 'function') ? initFirebaseAuth() : null;
    if (!auth || !auth.currentUser || !currentAdminUser || auth.currentUser.uid !== currentAdminUser.uid) {
        showAdminToast('انتهت جلسة المشرف. يرجى تسجيل الدخول مرة أخرى.', true);
        setTimeout(() => { window.location.href = 'admin-login.html'; }, 700);
        return false;
    }
    return true;
}

function redirectToLogin(reasonText) {
    const gate = document.getElementById('adminAuthGate');
    if (gate) {
        const msg = document.getElementById('adminAuthGateMsg');
        if (msg && reasonText) msg.textContent = reasonText;
    }
    setTimeout(() => { window.location.href = 'admin-login.html'; }, reasonText ? 1200 : 100);
}

document.addEventListener('DOMContentLoaded', () => {
    const dashboard = document.getElementById('adminDashboardRoot');
    const authGate = document.getElementById('adminAuthGate');
    const auth = (typeof initFirebaseAuth === 'function') ? initFirebaseAuth() : null;
    const db = (typeof initFirebase === 'function') ? initFirebase() : null;

    if (!auth || !db) {
        redirectToLogin('تعذر الاتصال بخدمة المصادقة. يرجى التحقق من اتصال الإنترنت.');
        return;
    }

    auth.onAuthStateChanged(async user => {
        if (!user) {
            currentAdminUser = null;
            if (dashboard) dashboard.style.display = 'none';
            if (authGate) authGate.style.display = 'flex';
            redirectToLogin('يرجى تسجيل الدخول للوصول إلى لوحة التحكم.');
            return;
        }

        try {
            const adminDoc = await db.collection('admins').doc(user.uid).get();
            if (!adminDoc.exists) {
                currentAdminUser = null;
                await auth.signOut();
                redirectToLogin('هذا الحساب لا يمتلك صلاحيات المشرف.');
                return;
            }

            currentAdminUser = user;
            const displayUser = document.getElementById('adminDisplayUser');
            if (displayUser) displayUser.textContent = user.email || 'Admin';

            if (authGate) authGate.style.display = 'none';
            if (dashboard) dashboard.style.display = 'grid';

            if (!adminInitialized) {
                adminInitialized = true;
                initAdminNavigation();
                initStatsView();
                initCoursesManagement();
                initToolsManagement();
                initThemeCustomizer();
                initGeneralSettings();
                initSecuritySettings();
                initBackupRestore();
                initCloudTab();
            }
        } catch (err) {
            currentAdminUser = null;
            redirectToLogin('تعذر التحقق من صلاحيات المشرف. تأكد من نشر قواعد Firestore.');
        }
    });
});

/* ==================== التنقل بين تبويبات لوحة التحكم ==================== */
function initAdminNavigation() {
    const navItems = document.querySelectorAll('.admin-nav-item');
    const tabPanes = document.querySelectorAll('.admin-tab-pane');
    const logoutBtn = document.getElementById('adminLogoutBtn');
    const sidebarToggle = document.getElementById('adminSidebarToggle');
    const navList = document.getElementById('adminNavList');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetTab = item.getAttribute('data-tab');
            navItems.forEach(i => i.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active'));

            item.classList.add('active');
            const activePane = document.getElementById(targetTab);
            if (activePane) activePane.classList.add('active');

            if (navList && window.innerWidth <= 900) {
                navList.classList.remove('open');
            }
        });
    });

    if (sidebarToggle && navList) {
        sidebarToggle.addEventListener('click', () => {
            navList.classList.toggle('open');
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            if (!confirm('هل تريد تسجيل الخروج من لوحة التحكم؟')) return;
            const auth = initFirebaseAuth();
            if (auth) await auth.signOut();
            currentAdminUser = null;
            window.location.href = 'admin-login.html';
        });
    }
}

/* ==================== 1. إحصائيات وزيارات الموقع ==================== */
function initStatsView() {
    const refreshBtn = document.getElementById('refreshStatsBtn');
    const resetBtn = document.getElementById('resetStatsBtn');

    function setStatText(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = Number(val || 0).toLocaleString('ar-EG');
    }

    function renderStats(stats) {
        const s = stats || (getSiteData().statistics) || {};
        setStatText('statTotalViews', s.totalViews);
        setStatText('statUniqueVisitors', s.uniqueVisitors);
        setStatText('statTodayViews', s.todayViews);
        setStatText('statRedViews', s.redTeamViews);
        setStatText('statBlueViews', s.blueTeamViews);
        setStatText('statBasicsViews', s.basicsViews);
        setStatText('statToolsViews', s.toolsViews);
        const updatedEl = document.getElementById('statLastUpdated');
        if (updatedEl) updatedEl.textContent = ArabSecSecurity.sanitizeText(s.lastUpdated || new Date().toLocaleTimeString('ar-EG'), 60);
    }

    async function loadCloudStats() {
        const db = initFirebase();
        if (!db || !currentAdminUser) {
            renderStats();
            return;
        }
        try {
            const doc = await db.collection('arabsecurity').doc('public_stats').get();
            if (doc.exists) {
                renderStats(doc.data());
            } else {
                renderStats();
            }
        } catch (err) {
            renderStats();
        }
    }

    loadCloudStats();
    window.addEventListener('cloudDataSynced', () => renderStats());

    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            if (!requireVerifiedAdmin()) return;
            refreshBtn.classList.add('rotating');
            await loadCloudStats();
            setTimeout(() => {
                refreshBtn.classList.remove('rotating');
                showAdminToast('تم تحديث عداد الزيارات بنجاح!');
            }, 400);
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener('click', async () => {
            if (!requireVerifiedAdmin()) return;
            if (!confirm('هل أنت متأكد من تصفير عداد الزيارات والإحصائيات؟')) return;

            const emptyStats = {
                totalViews: 0,
                uniqueVisitors: 0,
                todayViews: 0,
                redTeamViews: 0,
                blueTeamViews: 0,
                basicsViews: 0,
                toolsViews: 0,
                lastUpdated: new Date().toLocaleTimeString('ar-EG')
            };

            const data = getSiteData();
            data.statistics = emptyStats;
            await saveSiteData(data, false);

            const db = initFirebase();
            if (db) {
                try {
                    await db.collection('arabsecurity').doc('public_stats').set(emptyStats);
                } catch (err) {}
            }
            renderStats(emptyStats);
            showAdminToast('تم تصفير عداد الزيارات بنجاح!');
        });
    }
}

/* ==================== 2. إدارة الكورسات (CRUD آمن بدون innerHTML) ==================== */
function initCoursesManagement() {
    const tableBody = document.getElementById('coursesTableBody');
    const trackFilter = document.getElementById('courseTrackFilter');
    const addBtn = document.getElementById('addNewCourseBtn');
    const modal = document.getElementById('courseModal');
    const form = document.getElementById('courseForm');
    const closeModalBtn = document.getElementById('closeCourseModalBtn');

    function clearEl(el) {
        while (el.firstChild) el.removeChild(el.firstChild);
    }

    function openEditCourse(courseId) {
        if (!requireVerifiedAdmin()) return;
        const data = getSiteData();
        const course = data.courses.find(c => c.id === courseId);
        if (!course) return;

        document.getElementById('courseIdInput').value = course.id;
        document.getElementById('courseTrackInput').value = course.track;
        document.getElementById('courseLevelInput').value = course.level;
        document.getElementById('courseTitleInput').value = course.title;
        document.getElementById('courseAbbrevInput').value = course.abbreviation;
        document.getElementById('courseInstructorInput').value = course.instructor;
        document.getElementById('courseDurationInput').value = course.duration;
        document.getElementById('courseUrlInput').value = course.url;
        document.getElementById('courseDescInput').value = course.description;
        document.getElementById('courseBadgeInput').value = course.badge || '';

        document.getElementById('courseModalTitle').textContent = 'تعديل بيانات الكورس';
        modal.classList.add('active');
    }

    async function handleDeleteCourse(courseId) {
        if (!requireVerifiedAdmin()) return;
        if (!confirm('هل أنت متأكد من حذف هذا الكورس من المنصة نهائياً؟')) return;

        const data = getSiteData();
        data.courses = data.courses.filter(c => c.id !== courseId);
        const ok = await saveSiteData(data, true);
        renderCoursesTable(trackFilter ? trackFilter.value : 'all');
        showAdminToast(ok ? 'تم حذف الكورس بنجاح!' : 'تم الحذف محلياً وتعذرت المزامنة السحابية.', !ok);
    }

    function renderCoursesTable(selectedTrack = 'all') {
        if (!tableBody) return;
        clearEl(tableBody);

        const data = getSiteData();
        const filtered = selectedTrack === 'all'
            ? data.courses
            : data.courses.filter(c => c.track === selectedTrack);

        if (filtered.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 6;
            td.className = 'table-empty-cell';
            td.textContent = 'لا توجد كورسات مضافة في هذا المسار';
            tr.appendChild(td);
            tableBody.appendChild(tr);
            return;
        }

        filtered.forEach(c => {
            const tr = document.createElement('tr');

            const tdAbbrev = document.createElement('td');
            const strong = document.createElement('strong');
            strong.className = 'cell-strong';
            strong.textContent = c.abbreviation || '';
            tdAbbrev.appendChild(strong);

            const tdTitle = document.createElement('td');
            tdTitle.textContent = c.title || '';

            const tdTrack = document.createElement('td');
            const trackBadge = document.createElement('span');
            trackBadge.className = 'table-badge';
            trackBadge.textContent = c.track || '';
            tdTrack.appendChild(trackBadge);

            const tdInstructor = document.createElement('td');
            tdInstructor.textContent = c.instructor || '';

            const tdUrl = document.createElement('td');
            const safeUrl = ArabSecSecurity.sanitizeUrl(c.url, { fallback: '#' });
            const link = document.createElement('a');
            link.href = safeUrl;
            link.className = 'table-link';
            if (safeUrl !== '#') {
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
            }
            link.appendChild(ArabSecSecurity.createIcon('fas fa-arrow-up-right-from-square'));
            link.appendChild(document.createTextNode(' الرابط'));
            tdUrl.appendChild(link);

            const tdActions = document.createElement('td');
            const btnGroup = document.createElement('div');
            btnGroup.className = 'action-btn-group';

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'btn btn-sm btn-edit';
            editBtn.appendChild(ArabSecSecurity.createIcon('fas fa-edit'));
            editBtn.appendChild(document.createTextNode(' تعديل'));
            editBtn.addEventListener('click', () => openEditCourse(c.id));

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-sm btn-danger';
            delBtn.appendChild(ArabSecSecurity.createIcon('fas fa-trash'));
            delBtn.appendChild(document.createTextNode(' حذف'));
            delBtn.addEventListener('click', () => handleDeleteCourse(c.id));

            btnGroup.appendChild(editBtn);
            btnGroup.appendChild(delBtn);
            tdActions.appendChild(btnGroup);

            tr.appendChild(tdAbbrev);
            tr.appendChild(tdTitle);
            tr.appendChild(tdTrack);
            tr.appendChild(tdInstructor);
            tr.appendChild(tdUrl);
            tr.appendChild(tdActions);
            tableBody.appendChild(tr);
        });
    }

    renderCoursesTable();
    window.addEventListener('cloudDataSynced', () => {
        renderCoursesTable(trackFilter ? trackFilter.value : 'all');
    });

    if (trackFilter) trackFilter.addEventListener('change', e => renderCoursesTable(e.target.value));

    if (addBtn && modal) {
        addBtn.addEventListener('click', () => {
            if (!requireVerifiedAdmin()) return;
            form.reset();
            document.getElementById('courseIdInput').value = '';
            document.getElementById('courseModalTitle').textContent = 'إضافة كورس جديد للمنصة';
            modal.classList.add('active');
        });
    }

    if (closeModalBtn && modal) {
        closeModalBtn.addEventListener('click', () => modal.classList.remove('active'));
    }

    if (modal) {
        modal.addEventListener('click', e => {
            if (e.target === modal) modal.classList.remove('active');
        });
    }

    if (form) {
        form.addEventListener('submit', async e => {
            e.preventDefault();
            if (!requireVerifiedAdmin()) return;

            const validation = ArabSecSecurity.validateCourseInput({
                id: document.getElementById('courseIdInput').value,
                track: document.getElementById('courseTrackInput').value,
                level: document.getElementById('courseLevelInput').value,
                title: document.getElementById('courseTitleInput').value,
                abbreviation: document.getElementById('courseAbbrevInput').value,
                instructor: document.getElementById('courseInstructorInput').value,
                duration: document.getElementById('courseDurationInput').value,
                url: document.getElementById('courseUrlInput').value,
                description: document.getElementById('courseDescInput').value,
                badge: document.getElementById('courseBadgeInput').value
            });

            if (!validation.valid) {
                showAdminToast(validation.errors[0], true);
                return;
            }

            const courseObject = validation.data;
            const data = getSiteData();
            const existingIndex = data.courses.findIndex(c => c.id === courseObject.id);
            if (existingIndex > -1) {
                data.courses[existingIndex] = courseObject;
            } else {
                data.courses.push(courseObject);
            }

            const ok = await saveSiteData(data, true);
            modal.classList.remove('active');
            renderCoursesTable(trackFilter ? trackFilter.value : 'all');
            showAdminToast(ok ? (existingIndex > -1 ? 'تم تحديث بيانات الكورس وحفظها في السحابة!' : 'تمت إضافة الكورس الجديد وحفظه في السحابة!') : 'تم الحفظ محلياً وتعذرت المزامنة السحابية.', !ok);
        });
    }
}

/* ==================== 3. إدارة الأدوات (CRUD آمن بدون innerHTML) ==================== */
function initToolsManagement() {
    const tableBody = document.getElementById('toolsTableBody');
    const categoryFilter = document.getElementById('toolCategoryFilter');
    const addBtn = document.getElementById('addNewToolBtn');
    const modal = document.getElementById('toolModal');
    const form = document.getElementById('toolForm');
    const closeModalBtn = document.getElementById('closeToolModalBtn');

    function clearEl(el) {
        while (el.firstChild) el.removeChild(el.firstChild);
    }

    function openEditTool(toolId) {
        if (!requireVerifiedAdmin()) return;
        const data = getSiteData();
        const tool = data.tools.find(t => t.id === toolId);
        if (!tool) return;

        document.getElementById('toolIdInput').value = tool.id;
        document.getElementById('toolCategoryInput').value = tool.category;
        document.getElementById('toolNameInput').value = tool.name;
        document.getElementById('toolDescInput').value = tool.description;
        document.getElementById('toolUrlInput').value = tool.url;
        document.getElementById('toolBadgeInput').value = tool.badge || '';

        document.getElementById('toolModalTitle').textContent = 'تعديل بيانات الأداة';
        modal.classList.add('active');
    }

    async function handleDeleteTool(toolId) {
        if (!requireVerifiedAdmin()) return;
        if (!confirm('هل أنت متأكد من حذف هذه الأداة من مكتبة الأدوات؟')) return;

        const data = getSiteData();
        data.tools = data.tools.filter(t => t.id !== toolId);
        const ok = await saveSiteData(data, true);
        renderToolsTable(categoryFilter ? categoryFilter.value : 'all');
        showAdminToast(ok ? 'تم حذف الأداة بنجاح!' : 'تم الحذف محلياً وتعذرت المزامنة السحابية.', !ok);
    }

    function renderToolsTable(selectedCategory = 'all') {
        if (!tableBody) return;
        clearEl(tableBody);

        const data = getSiteData();
        const filtered = selectedCategory === 'all'
            ? data.tools
            : data.tools.filter(t => t.category === selectedCategory);

        if (filtered.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 5;
            td.className = 'table-empty-cell';
            td.textContent = 'لا توجد أدوات مضافة في هذا التصنيف';
            tr.appendChild(td);
            tableBody.appendChild(tr);
            return;
        }

        filtered.forEach(t => {
            const tr = document.createElement('tr');

            const tdName = document.createElement('td');
            const strong = document.createElement('strong');
            strong.className = 'cell-strong';
            strong.textContent = t.name || '';
            tdName.appendChild(strong);

            const tdCat = document.createElement('td');
            const catBadge = document.createElement('span');
            catBadge.className = 'table-badge';
            catBadge.textContent = t.categoryName || t.category || '';
            tdCat.appendChild(catBadge);

            const tdDesc = document.createElement('td');
            tdDesc.className = 'table-desc-cell';
            tdDesc.textContent = t.description || '';

            const tdUrl = document.createElement('td');
            const safeUrl = ArabSecSecurity.sanitizeUrl(t.url, { fallback: '#' });
            const link = document.createElement('a');
            link.href = safeUrl;
            link.className = 'table-link';
            if (safeUrl !== '#') {
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
            }
            link.appendChild(ArabSecSecurity.createIcon('fas fa-external-link-alt'));
            link.appendChild(document.createTextNode(' الموقع'));
            tdUrl.appendChild(link);

            const tdActions = document.createElement('td');
            const btnGroup = document.createElement('div');
            btnGroup.className = 'action-btn-group';

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'btn btn-sm btn-edit';
            editBtn.appendChild(ArabSecSecurity.createIcon('fas fa-edit'));
            editBtn.appendChild(document.createTextNode(' تعديل'));
            editBtn.addEventListener('click', () => openEditTool(t.id));

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-sm btn-danger';
            delBtn.appendChild(ArabSecSecurity.createIcon('fas fa-trash'));
            delBtn.appendChild(document.createTextNode(' حذف'));
            delBtn.addEventListener('click', () => handleDeleteTool(t.id));

            btnGroup.appendChild(editBtn);
            btnGroup.appendChild(delBtn);
            tdActions.appendChild(btnGroup);

            tr.appendChild(tdName);
            tr.appendChild(tdCat);
            tr.appendChild(tdDesc);
            tr.appendChild(tdUrl);
            tr.appendChild(tdActions);
            tableBody.appendChild(tr);
        });
    }

    renderToolsTable();
    window.addEventListener('cloudDataSynced', () => {
        renderToolsTable(categoryFilter ? categoryFilter.value : 'all');
    });

    if (categoryFilter) categoryFilter.addEventListener('change', e => renderToolsTable(e.target.value));

    if (addBtn && modal) {
        addBtn.addEventListener('click', () => {
            if (!requireVerifiedAdmin()) return;
            form.reset();
            document.getElementById('toolIdInput').value = '';
            document.getElementById('toolModalTitle').textContent = 'إضافة أداة أمنية جديدة';
            modal.classList.add('active');
        });
    }

    if (closeModalBtn && modal) {
        closeModalBtn.addEventListener('click', () => modal.classList.remove('active'));
    }

    if (modal) {
        modal.addEventListener('click', e => {
            if (e.target === modal) modal.classList.remove('active');
        });
    }

    if (form) {
        form.addEventListener('submit', async e => {
            e.preventDefault();
            if (!requireVerifiedAdmin()) return;

            const categorySelect = document.getElementById('toolCategoryInput');
            const validation = ArabSecSecurity.validateToolInput({
                id: document.getElementById('toolIdInput').value,
                category: categorySelect.value,
                categoryName: categorySelect.options[categorySelect.selectedIndex].text,
                name: document.getElementById('toolNameInput').value,
                description: document.getElementById('toolDescInput').value,
                url: document.getElementById('toolUrlInput').value,
                badge: document.getElementById('toolBadgeInput').value
            });

            if (!validation.valid) {
                showAdminToast(validation.errors[0], true);
                return;
            }

            const toolObject = validation.data;
            const data = getSiteData();
            const existingIndex = data.tools.findIndex(t => t.id === toolObject.id);
            if (existingIndex > -1) {
                data.tools[existingIndex] = toolObject;
            } else {
                data.tools.push(toolObject);
            }

            const ok = await saveSiteData(data, true);
            modal.classList.remove('active');
            renderToolsTable(categoryFilter ? categoryFilter.value : 'all');
            showAdminToast(ok ? (existingIndex > -1 ? 'تم تحديث الأداة وحفظها في السحابة!' : 'تمت إضافة الأداة الجديدة وحفظها في السحابة!') : 'تم الحفظ محلياً وتعذرت المزامنة السحابية.', !ok);
        });
    }
}

/* ==================== 4. تخصيص المظهر والألوان وخلفية كالي لينكس ==================== */
function initThemeCustomizer() {
    const primaryInput = document.getElementById('primaryColorInput');
    const secondaryInput = document.getElementById('secondaryColorInput');
    const bgInput = document.getElementById('bgColorInput');
    const customBgUrlInput = document.getElementById('customBgUrlInput');
    const saveThemeBtn = document.getElementById('saveThemeBtn');
    const bgPresets = document.querySelectorAll('.bg-preset-item');

    const settings = getSiteData().settings || DEFAULT_SITE_DATA.settings;
    if (primaryInput) primaryInput.value = settings.primaryColor || '#8b5cf6';
    if (secondaryInput) secondaryInput.value = settings.secondaryColor || '#6d28d9';
    if (bgInput) bgInput.value = settings.bgColor || '#07040d';
    if (customBgUrlInput) customBgUrlInput.value = settings.customBgUrl || '';

    let selectedBgType = settings.bgType || 'kali-blend';
    bgPresets.forEach(preset => {
        if (preset.getAttribute('data-bg-preset') === selectedBgType) {
            preset.classList.add('selected');
        }
        preset.addEventListener('click', () => {
            bgPresets.forEach(p => p.classList.remove('selected'));
            preset.classList.add('selected');
            selectedBgType = preset.getAttribute('data-bg-preset');
        });
    });

    if (saveThemeBtn) {
        saveThemeBtn.addEventListener('click', async () => {
            if (!requireVerifiedAdmin()) return;

            const rawCustomUrl = customBgUrlInput ? customBgUrlInput.value.trim() : '';
            if (selectedBgType === 'custom' && rawCustomUrl && !ArabSecSecurity.sanitizeImageUrl(rawCustomUrl)) {
                showAdminToast('رابط صورة الخلفية غير صالح. استخدم رابط https:// مباشر بدون رموز خاصة.', true);
                return;
            }

            const data = getSiteData();
            data.settings = ArabSecSecurity.sanitizeSettingsObject({
                ...data.settings,
                primaryColor: primaryInput ? primaryInput.value : data.settings.primaryColor,
                secondaryColor: secondaryInput ? secondaryInput.value : data.settings.secondaryColor,
                bgColor: bgInput ? bgInput.value : data.settings.bgColor,
                bgType: selectedBgType,
                customBgUrl: rawCustomUrl
            }, DEFAULT_SITE_DATA.settings);

            const ok = await saveSiteData(data, true);
            applyThemeCustomizations();
            showAdminToast(ok ? 'تم حفظ وتطبيق المظهر والألوان بنجاح!' : 'تم الحفظ محلياً وتعذرت المزامنة السحابية.', !ok);
        });
    }
}

/* ==================== 5. إعدادات الموقع العامة ==================== */
function initGeneralSettings() {
    const headlineInput = document.getElementById('heroHeadlineInput');
    const designerInput = document.getElementById('designerNameInput');
    const email1Input = document.getElementById('supportEmail1Input');
    const email2Input = document.getElementById('supportEmail2Input');
    const saveBtn = document.getElementById('saveGeneralSettingsBtn');

    const settings = getSiteData().settings || DEFAULT_SITE_DATA.settings;
    if (headlineInput) headlineInput.value = settings.heroHeadline || 'تعلم الأمن السيبراني';
    if (designerInput) designerInput.value = settings.designerName || 'Mostafa Ahmed';
    if (email1Input) email1Input.value = settings.supportEmail1 || '';
    if (email2Input) email2Input.value = settings.supportEmail2 || '';

    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            if (!requireVerifiedAdmin()) return;

            const validation = ArabSecSecurity.validateSettingsInput({
                heroHeadline: headlineInput ? headlineInput.value : '',
                designerName: designerInput ? designerInput.value : '',
                supportEmail1: email1Input ? email1Input.value : '',
                supportEmail2: email2Input ? email2Input.value : ''
            });

            if (!validation.valid) {
                showAdminToast(validation.errors[0], true);
                return;
            }

            const data = getSiteData();
            data.settings = Object.assign({}, data.settings, validation.data);
            const ok = await saveSiteData(data, true);
            applyThemeCustomizations();
            showAdminToast(ok ? 'تم تحديث نصوص وإعدادات الموقع بنجاح!' : 'تم الحفظ محلياً وتعذرت المزامنة السحابية.', !ok);
        });
    }
}

/* ==================== 6. تغيير كلمة مرور المشرف عبر Firebase Authentication ==================== */
function initSecuritySettings() {
    const emailDisplay = document.getElementById('adminEmailReadonly');
    const currentPassInput = document.getElementById('adminCurrentPasswordInput');
    const newPassInput = document.getElementById('adminNewPasswordInput');
    const saveBtn = document.getElementById('saveSecurityBtn');

    if (emailDisplay && currentAdminUser) {
        emailDisplay.value = currentAdminUser.email || '';
    }

    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            if (!requireVerifiedAdmin()) return;

            const currentPass = currentPassInput ? String(currentPassInput.value || '') : '';
            const newPass = newPassInput ? String(newPassInput.value || '') : '';

            if (!currentPass) {
                showAdminToast('يرجى إدخال كلمة المرور الحالية للتأكيد.', true);
                return;
            }

            const pwCheck = ArabSecSecurity.validateStrongPassword(newPass);
            if (!pwCheck.valid) {
                showAdminToast(pwCheck.message, true);
                return;
            }

            saveBtn.disabled = true;
            try {
                const credential = firebase.auth.EmailAuthProvider.credential(currentAdminUser.email, currentPass);
                await currentAdminUser.reauthenticateWithCredential(credential);
                await currentAdminUser.updatePassword(newPass);
                if (currentPassInput) currentPassInput.value = '';
                if (newPassInput) newPassInput.value = '';
                showAdminToast('تم تغيير كلمة المرور بنجاح في Firebase Authentication!');
            } catch (err) {
                const code = (err && err.code) ? err.code : '';
                if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
                    showAdminToast('كلمة المرور الحالية غير صحيحة.', true);
                } else if (code === 'auth/weak-password') {
                    showAdminToast('كلمة المرور ضعيفة، اختر كلمة أقوى.', true);
                } else {
                    showAdminToast('تعذر تغيير كلمة المرور حالياً. أعد تسجيل الدخول وحاول مجدداً.', true);
                }
            } finally {
                saveBtn.disabled = false;
            }
        });
    }
}

/* ==================== 7. تصدير واستعادة البيانات ==================== */
function initBackupRestore() {
    const exportBtn = document.getElementById('exportDataBtn');
    const restoreBtn = document.getElementById('resetToFactoryBtn');

    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            if (!requireVerifiedAdmin()) return;
            const data = getSiteData();
            const safeExport = {
                version: data.version,
                exportedAt: new Date().toISOString(),
                settings: data.settings,
                courses: data.courses,
                tools: data.tools
            };
            const blob = new Blob([JSON.stringify(safeExport, null, 2)], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `arabsecurity_backup_${Date.now()}.json`;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 150);
            showAdminToast('تم تصدير النسخة الاحتياطية بنجاح (بدون أي بيانات اعتماد).');
        });
    }

    if (restoreBtn) {
        restoreBtn.addEventListener('click', async () => {
            if (!requireVerifiedAdmin()) return;
            const typed = prompt('تحذير: سيتم استعادة البيانات الافتراضية الأصلية.\nللتأكيد اكتب الكلمة: RESET');
            if (typed !== 'RESET') {
                showAdminToast('تم إلغاء عملية الاستعادة.', true);
                return;
            }
            const ok = await saveSiteData(JSON.parse(JSON.stringify(DEFAULT_SITE_DATA)), true);
            showAdminToast(ok ? 'تمت استعادة الإعدادات الأصلية بنجاح!' : 'تمت الاستعادة محلياً فقط.', !ok);
            setTimeout(() => location.reload(), 600);
        });
    }
}

/* ==================== 8. تبويب حالة الربط السحابي (Firebase) ==================== */
function initCloudTab() {
    const syncBtn = document.getElementById('syncInitialDataToCloudBtn');
    const badge = document.getElementById('firebaseConnectionBadge');
    const projectEl = document.getElementById('fbProjectIdDisplay');
    const authDomainEl = document.getElementById('fbAuthDomainDisplay');

    if (projectEl && typeof FIREBASE_CONFIG !== 'undefined') projectEl.textContent = FIREBASE_CONFIG.projectId;
    if (authDomainEl && typeof FIREBASE_CONFIG !== 'undefined') authDomainEl.textContent = FIREBASE_CONFIG.authDomain;

    if (badge) {
        while (badge.firstChild) badge.removeChild(badge.firstChild);
        if (typeof isFirebaseEnabled === 'function' && isFirebaseEnabled() && currentAdminUser) {
            badge.className = 'status-badge-online';
            badge.appendChild(ArabSecSecurity.createIcon('fas fa-circle-check'));
            badge.appendChild(document.createTextNode(' متصل بـ Firebase Auth و Firestore'));
        } else {
            badge.className = 'status-badge-offline';
            badge.appendChild(ArabSecSecurity.createIcon('fas fa-circle-dot'));
            badge.appendChild(document.createTextNode(' غير متصل'));
        }
    }

    if (syncBtn) {
        syncBtn.addEventListener('click', async () => {
            if (!requireVerifiedAdmin()) return;
            syncBtn.disabled = true;
            syncBtn.textContent = 'جاري المزامنة...';

            const ok = await saveSiteData(getSiteData(), true);
            if (ok) {
                showAdminToast('تم رفع ومزامنة بيانات الموقع في السحابة بنجاح!');
            }
            syncBtn.disabled = false;
            while (syncBtn.firstChild) syncBtn.removeChild(syncBtn.firstChild);
            syncBtn.appendChild(ArabSecSecurity.createIcon('fas fa-cloud-arrow-up'));
            syncBtn.appendChild(document.createTextNode(' مزامنة البيانات الحالية إلى السحابة'));
        });
    }
}
