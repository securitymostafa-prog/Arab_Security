/**
 * ==============================================================================
 * السكربت الرئيسي لتفاعلات منصة Arab_Security (js/main.js)
 * ==============================================================================
 * تم تأمينه بالكامل ضد Stored XSS باستخدام إنشاء عناصر DOM آمن (textContent /
 * createElement) بدون أي innerHTML لبيانات المستخدم أو قاعدة البيانات.
 * ==============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initSearchModal();
    initCopyButtons();
    initDynamicPagesContent();
});

/* ==================== القائمة المتجاوبة (Mobile Menu) ==================== */
function initNavigation() {
    const mobileBtn = document.querySelector('.mobile-menu-btn');
    const navLinks = document.querySelector('.nav-links');

    if (mobileBtn && navLinks) {
        mobileBtn.setAttribute('aria-expanded', 'false');
        mobileBtn.addEventListener('click', () => {
            const isOpen = navLinks.classList.toggle('active');
            mobileBtn.setAttribute('aria-expanded', String(isOpen));
            const icon = mobileBtn.querySelector('i');
            if (icon) {
                icon.classList.toggle('fa-bars', !isOpen);
                icon.classList.toggle('fa-times', isOpen);
            }
        });

        // إغلاق القائمة عند الضغط على رابط أو خارجها
        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('active');
                mobileBtn.setAttribute('aria-expanded', 'false');
                const icon = mobileBtn.querySelector('i');
                if (icon) {
                    icon.classList.add('fa-bars');
                    icon.classList.remove('fa-times');
                }
            });
        });

        document.addEventListener('click', (e) => {
            if (!navLinks.contains(e.target) && !mobileBtn.contains(e.target) && navLinks.classList.contains('active')) {
                navLinks.classList.remove('active');
                mobileBtn.setAttribute('aria-expanded', 'false');
                const icon = mobileBtn.querySelector('i');
                if (icon) {
                    icon.classList.add('fa-bars');
                    icon.classList.remove('fa-times');
                }
            }
        });
    }
}

/* ==================== نافذة البحث السريع والانتقال إلى /admin ==================== */
function initSearchModal() {
    const triggerBtn = document.querySelector('.search-trigger-btn');
    const modal = document.getElementById('searchModal');
    const searchInput = document.getElementById('siteSearchInput');
    const resultsContainer = document.getElementById('searchResults');
    const closeBtn = document.getElementById('closeSearchModal');

    if (!modal || !searchInput) return;

    function openModal() {
        modal.classList.add('active');
        searchInput.value = '';
        renderQuickSearchItems('');
        setTimeout(() => searchInput.focus(), 50);
    }

    function closeModal() {
        modal.classList.remove('active');
    }

    if (triggerBtn) triggerBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
            e.preventDefault();
            modal.classList.contains('active') ? closeModal() : openModal();
        }
        if (e.key === 'Escape' && modal.classList.contains('active')) {
            closeModal();
        }
    });

    searchInput.addEventListener('input', (e) => {
        const query = ArabSecSecurity.sanitizeText(e.target.value, 80).toLowerCase();
        renderQuickSearchItems(query);
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const val = ArabSecSecurity.sanitizeText(searchInput.value, 80).toLowerCase();
            if (val === '/admin' || val === 'admin') {
                window.location.href = 'admin-login.html';
            }
        }
    });

    function clearNode(node) {
        while (node.firstChild) node.removeChild(node.firstChild);
    }

    function renderQuickSearchItems(query) {
        if (!resultsContainer) return;
        clearNode(resultsContainer);

        if (query === '/admin' || query === 'admin' || query.startsWith('/ad')) {
            const adminItem = document.createElement('li');
            adminItem.className = 'search-result-item highlighted';

            const leftWrap = document.createElement('div');
            leftWrap.className = 'search-item-left';
            const icon = ArabSecSecurity.createIcon('fas fa-shield-alt search-item-icon-neon');
            const textWrap = document.createElement('div');
            const strong = document.createElement('strong');
            strong.className = 'search-item-title-white';
            strong.textContent = 'لوحة تحكم الإدارة (/admin)';
            const sub = document.createElement('div');
            sub.className = 'search-item-sub';
            sub.textContent = 'تسجيل دخول المشرف الموثّق';
            textWrap.appendChild(strong);
            textWrap.appendChild(sub);
            leftWrap.appendChild(icon);
            leftWrap.appendChild(textWrap);

            const kbd = document.createElement('span');
            kbd.className = 'search-kbd';
            kbd.textContent = 'Enter ↵';

            adminItem.appendChild(leftWrap);
            adminItem.appendChild(kbd);
            adminItem.addEventListener('click', () => {
                window.location.href = 'admin-login.html';
            });
            resultsContainer.appendChild(adminItem);
            return;
        }

        const quickLinks = [
            { title: 'مسار الريد تيم (Red Team)', url: 'red-team.html', icon: 'fa-user-ninja', category: 'مسارات' },
            { title: 'مسار البلو تيم (Blue Team)', url: 'blue-team.html', icon: 'fa-shield-halved', category: 'مسارات' },
            { title: 'مسار الأساسيات (البرمجة، الأنظمة، الشبكات)', url: 'basics.html', icon: 'fa-graduation-cap', category: 'مسارات' },
            { title: 'مكتبة أدوات الأمن السيبراني', url: 'tools.html', icon: 'fa-toolbox', category: 'أدوات' },
            { title: 'دعم المنصة والتواصل', url: 'support.html', icon: 'fa-headset', category: 'دعم' },
            { title: 'حول المنصة والمطور مصطفى أحمد', url: 'about.html', icon: 'fa-circle-info', category: 'معلومات' }
        ];

        const filtered = query
            ? quickLinks.filter(item => item.title.toLowerCase().includes(query) || item.category.toLowerCase().includes(query))
            : quickLinks;

        if (filtered.length === 0) {
            const empty = document.createElement('li');
            empty.className = 'search-empty-state';
            empty.textContent = 'لا توجد نتائج مطابقة، جرب كلمة أخرى أو اكتب /admin.';
            resultsContainer.appendChild(empty);
            return;
        }

        filtered.forEach(item => {
            const li = document.createElement('li');
            li.className = 'search-result-item';

            const leftWrap = document.createElement('div');
            leftWrap.className = 'search-item-left';
            leftWrap.appendChild(ArabSecSecurity.createIcon('fas ' + item.icon + ' search-item-icon'));
            const titleSpan = document.createElement('span');
            titleSpan.textContent = item.title;
            leftWrap.appendChild(titleSpan);

            const catSpan = document.createElement('span');
            catSpan.className = 'search-item-cat';
            catSpan.textContent = item.category;

            li.appendChild(leftWrap);
            li.appendChild(catSpan);
            li.addEventListener('click', () => {
                window.location.href = ArabSecSecurity.sanitizeUrl(item.url, { allowRelative: true, fallback: 'index.html' });
            });
            resultsContainer.appendChild(li);
        });
    }
}

/* ==================== زر النسخ التفاعلي (Copy Buttons) ==================== */
function initCopyButtons() {
    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const textToCopy = ArabSecSecurity.sanitizeText(btn.getAttribute('data-copy'), 254);
            if (!textToCopy) return;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(textToCopy)
                    .then(() => showToast('تم نسخ: ' + textToCopy))
                    .catch(() => showToast('تعذر النسخ تلقائياً، يرجى النسخ يدوياً.', true));
            } else {
                showToast('المتصفح لا يدعم النسخ التلقائي، يرجى النسخ يدوياً.', true);
            }
        });
    });
}

/* ==================== عرض الإشعارات المنبثقة الآمن (Toast) ==================== */
let toastTimer = null;
function showToast(message, isError = false) {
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
    const msgSpan = document.createElement('span');
    msgSpan.textContent = String(message ?? '');
    toast.appendChild(icon);
    toast.appendChild(msgSpan);

    toast.classList.toggle('toast-error', isError);
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, 3400);
}

/* ==================== عرض المحتوى الديناميكي الآمن ==================== */
function initDynamicPagesContent() {
    const siteData = getSiteData();
    const courses = Array.isArray(siteData.courses) ? siteData.courses : [];
    const tools = Array.isArray(siteData.tools) ? siteData.tools : [];

    const redTeamContainer = document.getElementById('redTeamCoursesContainer');
    if (redTeamContainer) {
        renderCourseSections(redTeamContainer, courses.filter(c => c.track === 'red-team'), [
            { key: 'beginner', title: 'المستوى الأول: المبتدئ (Beginner)', icon: 'fa-layer-group' },
            { key: 'intermediate', title: 'المستوى الثاني: المتوسط (Intermediate)', icon: 'fa-layer-group' },
            { key: 'advanced', title: 'المستوى الثالث: المتقدم (Advanced)', icon: 'fa-layer-group' }
        ]);
    }

    const blueTeamContainer = document.getElementById('blueTeamCoursesContainer');
    if (blueTeamContainer) {
        renderCourseSections(blueTeamContainer, courses.filter(c => c.track === 'blue-team'), [
            { key: 'beginner', title: 'المستوى الأول: المبتدئ (Blue Team Fundamentals & SOC)', icon: 'fa-shield-halved' },
            { key: 'intermediate', title: 'المستوى الثاني: المتوسط (Digital Forensics & Incident Response)', icon: 'fa-shield-halved' },
            { key: 'advanced', title: 'المستوى الثالث: المتقدم (Advanced Threat Hunting & SIEM)', icon: 'fa-shield-halved' }
        ]);
    }

    const basicsContainer = document.getElementById('basicsCoursesContainer');
    if (basicsContainer) {
        renderCourseSections(basicsContainer, courses.filter(c => c.track === 'basics'), [
            { key: 'step-1', title: 'الخطوة الأولى: البرمجة (Programming)', icon: 'fa-code' },
            { key: 'step-2', title: 'الخطوة الثانية: أنظمة التشغيل (Operating Systems)', icon: 'fa-terminal' },
            { key: 'step-3', title: 'الخطوة الثالثة: الشبكات (Networks)', icon: 'fa-network-wired' },
            { key: 'step-4', title: 'الخطوة الرابعة: أساسيات الأمن السيبراني (Cybersecurity Basics)', icon: 'fa-lock' }
        ]);
    }

    const toolsContainer = document.getElementById('toolsContainer');
    if (toolsContainer) {
        const activeFilterBtn = document.querySelector('.filter-btn.active');
        const activeCat = activeFilterBtn ? activeFilterBtn.getAttribute('data-filter') : 'all';
        const filteredTools = activeCat === 'all' ? tools : tools.filter(t => t.category === activeCat);
        renderTools(toolsContainer, filteredTools);
        initToolsFilter(toolsContainer);
    }
}

function createDetailItem(iconClass, labelText, valueText) {
    const item = document.createElement('div');
    item.className = 'course-detail-item';
    item.appendChild(ArabSecSecurity.createIcon(iconClass));

    const wrap = document.createElement('div');
    const label = document.createElement('div');
    label.className = 'detail-label';
    label.textContent = labelText;
    const value = document.createElement('div');
    value.className = 'detail-value';
    value.textContent = valueText || '';
    wrap.appendChild(label);
    wrap.appendChild(value);

    item.appendChild(wrap);
    return item;
}

function createCourseCardElement(course) {
    const card = document.createElement('div');
    card.className = 'course-card';
    card.setAttribute('data-course-id', course.id || '');

    const header = document.createElement('div');
    header.className = 'course-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'course-title-wrap';

    const abbrev = document.createElement('span');
    abbrev.className = 'course-abbrev-badge';
    abbrev.textContent = course.abbreviation || 'Course';

    const title = document.createElement('h3');
    title.className = 'course-title';
    title.textContent = course.title || '';

    titleWrap.appendChild(abbrev);
    titleWrap.appendChild(title);

    const badge = document.createElement('span');
    badge.className = 'course-status-badge';
    badge.textContent = course.badge || 'معتمد';

    header.appendChild(titleWrap);
    header.appendChild(badge);

    const detailsGrid = document.createElement('div');
    detailsGrid.className = 'course-details-grid';
    detailsGrid.appendChild(createDetailItem('fas fa-chalkboard-user', 'المدرب / المهندس:', course.instructor));
    detailsGrid.appendChild(createDetailItem('fas fa-clock', 'مدة ومستوى الكورس:', course.duration));
    detailsGrid.appendChild(createDetailItem('fas fa-bookmark', 'الاسم المختصر:', course.abbreviation));

    const desc = document.createElement('p');
    desc.className = 'course-desc';
    desc.textContent = course.description || '';

    const actions = document.createElement('div');
    actions.className = 'course-actions';

    const tagsWrap = document.createElement('div');
    tagsWrap.className = 'course-tags';
    (course.tags || []).forEach(t => {
        const tag = document.createElement('span');
        tag.className = 'course-tag';
        tag.textContent = t;
        tagsWrap.appendChild(tag);
    });

    const safeHref = ArabSecSecurity.sanitizeUrl(course.url, { fallback: '#' });
    const link = document.createElement('a');
    link.className = 'btn btn-primary';
    link.href = safeHref;
    if (safeHref !== '#') {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
    }
    link.appendChild(ArabSecSecurity.createIcon('fas fa-play-circle'));
    link.appendChild(document.createTextNode(' بدء دراسة الكورس الآن'));

    actions.appendChild(tagsWrap);
    actions.appendChild(link);

    card.appendChild(header);
    card.appendChild(detailsGrid);
    card.appendChild(desc);
    card.appendChild(actions);
    return card;
}

function renderCourseSections(container, courses, groups) {
    while (container.firstChild) container.removeChild(container.firstChild);

    let renderedCount = 0;
    groups.forEach(group => {
        const groupCourses = courses.filter(c => c.level === group.key);
        if (groupCourses.length === 0) return;

        const section = document.createElement('div');
        section.className = 'courses-level-section';

        const levelBadge = document.createElement('div');
        levelBadge.className = 'section-level-badge';
        levelBadge.appendChild(ArabSecSecurity.createIcon('fas ' + group.icon));
        levelBadge.appendChild(document.createTextNode(' ' + group.title));
        section.appendChild(levelBadge);

        groupCourses.forEach(course => {
            section.appendChild(createCourseCardElement(course));
        });

        container.appendChild(section);
        renderedCount += groupCourses.length;
    });

    if (renderedCount === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-grid-state';
        empty.textContent = 'لا توجد كورسات متاحة حالياً في هذا المسار.';
        container.appendChild(empty);
    }
}

function renderTools(container, tools) {
    while (container.firstChild) container.removeChild(container.firstChild);

    if (!Array.isArray(tools) || tools.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-grid-state';
        empty.textContent = 'لا توجد أدوات متطابقة مع التصنيف المحدد';
        container.appendChild(empty);
        return;
    }

    tools.forEach(tool => {
        const card = document.createElement('div');
        card.className = 'tool-card';
        card.setAttribute('data-category', tool.category || '');

        const bodyWrap = document.createElement('div');
        const top = document.createElement('div');
        top.className = 'tool-top';

        const name = document.createElement('h3');
        name.className = 'tool-name';
        name.textContent = tool.name || '';

        const catBadge = document.createElement('span');
        catBadge.className = 'tool-category-badge';
        catBadge.textContent = tool.categoryName || tool.category || '';

        top.appendChild(name);
        top.appendChild(catBadge);

        const desc = document.createElement('p');
        desc.className = 'tool-desc';
        desc.textContent = tool.description || '';

        bodyWrap.appendChild(top);
        bodyWrap.appendChild(desc);

        const footer = document.createElement('div');
        footer.className = 'tool-card-footer';

        const badge = document.createElement('span');
        badge.className = 'tool-card-badge-text';
        badge.textContent = tool.badge || 'أداة معتمدة';

        const safeHref = ArabSecSecurity.sanitizeUrl(tool.url, { fallback: '#' });
        const link = document.createElement('a');
        link.className = 'btn btn-outline tool-card-link';
        link.href = safeHref;
        if (safeHref !== '#') {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
        link.appendChild(ArabSecSecurity.createIcon('fas fa-external-link-alt'));
        link.appendChild(document.createTextNode(' الموقع الرسمي'));

        footer.appendChild(badge);
        footer.appendChild(link);

        card.appendChild(bodyWrap);
        card.appendChild(footer);
        container.appendChild(card);
    });
}

function initToolsFilter(container) {
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
        if (btn.dataset.filterBound === 'true') return;
        btn.dataset.filterBound = 'true';
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const cat = btn.getAttribute('data-filter');
            const latestTools = Array.isArray(getSiteData().tools) ? getSiteData().tools : [];
            const filtered = cat === 'all' ? latestTools : latestTools.filter(t => t.category === cat);
            renderTools(container, filtered);
        });
    });
}
