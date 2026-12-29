(function () {
  const C = window.CVP_SITE_CONTENT || {};
  const LANG_KEY = 'cvp_lang';
  const FONT_KEY = 'cvp_large_text';
  const BLOG_CACHE_KEY = 'cvp_cached_blogs';
  const GAL_CACHE_KEY = 'cvp_cached_gallery';
  const EVENTS_CACHE_KEY = 'cvp_cached_events';

  const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_MR = ['जाने', 'फेब्रु', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें'];

  function safeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function t(mr, en) { return currentLang === 'en' ? en : mr; }

  function readCachedList(key) {
    try {
      const raw = safeGet(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : null;
    } catch (e) { return null; }
  }

  let currentLang = safeGet(LANG_KEY) === 'en' ? 'en' : 'mr';
  const cachedBlogs = readCachedList(BLOG_CACHE_KEY);
  const cachedGallery = readCachedList(GAL_CACHE_KEY);
  let liveBlogs = cachedBlogs || [];
  let liveGallery = cachedGallery || [];
  let blogsReady = !!cachedBlogs;
  let galleryReady = !!cachedGallery;
  let cachedEvents = null;
  try {
    const rawEv = safeGet(EVENTS_CACHE_KEY);
    if (rawEv) {
      const parsedEv = JSON.parse(rawEv);
      if (Array.isArray(parsedEv)) cachedEvents = parsedEv;
    }
  } catch (e) {}
  let eventsReady = cachedEvents !== null;
  let liveProgress = null;
  let liveAnnouncement = '';
  let lastModalTrigger = null;

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtDate(iso) {
    const parts = String(iso || '').split('-');
    if (parts.length !== 3) return String(iso || '');
    const m = parseInt(parts[1], 10) - 1;
    if (isNaN(m) || m < 0 || m > 11) return String(iso || '');
    const d = parseInt(parts[2], 10) || parts[2];
    return d + ' ' + (currentLang === 'en' ? MONTHS_EN[m] : MONTHS_MR[m]) + ' ' + parts[0];
  }

  function splitDateParts(iso) {
    const parts = String(iso || '').split('-');
    if (parts.length !== 3) return { day: '—', mon: String(iso || '') };
    const mIdx = parseInt(parts[1], 10) - 1;
    const day = String(parseInt(parts[2], 10) || parts[2]);
    const mon = (mIdx >= 0 && mIdx <= 11 ? (currentLang === 'en' ? MONTHS_EN[mIdx] : MONTHS_MR[mIdx]) : '') + ' ' + parts[0];
    return { day: day, mon: mon };
  }

  function safeUrl(raw) {
    const u = String(raw || '').trim();
    if (!u) return '';
    if (/^\.\//.test(u) || /^\/(?!\/)/.test(u) || /^https?:\/\//i.test(u)) return u;
    return '';
  }

  function isRealEmail(email) {
    const e = String(email || '').trim().toLowerCase();
    return !!e && e !== 'info@example.org';
  }

  function activePage() {
    let p = (window.location.pathname || '').split('/').pop() || 'index.html';
    p = p.toLowerCase();
    if (p && p.indexOf('.') === -1) p += '.html';
    return p;
  }

  function makeExcerpt(text, maxLen) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLen) return clean;
    const cut = clean.slice(0, maxLen);
    const lastSpace = cut.lastIndexOf(' ');
    return (lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut) + '…';
  }

  function calcReadTime(text) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(1, Math.round(words / 180));
    return currentLang === 'en' ? (mins + ' min read') : (mins + ' मिनिट वाचन');
  }

  const ICON_FB = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z"/></svg>';
  const ICON_IG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>';
  const ICON_MSG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.477 2 2 6.145 2 11.243c0 2.91 1.454 5.504 3.727 7.197V22l3.405-1.869c.909.252 1.871.387 2.868.387 5.523 0 10-4.145 10-9.275S17.523 2 12 2Zm1.06 12.44-2.55-2.72-4.97 2.72 5.47-5.8 2.61 2.72 4.91-2.72-5.47 5.8Z"/></svg>';
  const ICON_MENU = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

  const NAV_ITEMS = [
    { href: 'index.html', mr: 'मुख्यपृष्ठ', en: 'Home' },
    { href: 'about.html', mr: 'पीठम् बद्दल', en: 'About' },
    { href: 'guru-parampara.html', mr: 'गुरु परंपरा', en: 'Guru Parampara' },
    { href: 'upasana.html', mr: 'उपासना व संकल्प', en: 'Upasana' },
    { href: 'events.html', mr: 'उत्सव', en: 'Events' },
    { href: 'blog.html', mr: 'लेख / ब्लॉग', en: 'Posts' },
    { href: 'gallery.html', mr: 'छायाचित्रे', en: 'Gallery' },
    { href: 'resources.html', mr: 'स्तोत्र संग्रह', en: 'Stotras' },
    { href: 'contact.html', mr: 'संपर्क', en: 'Contact' }
  ];

  function getRegAvailability() {
    return {
      parayanOpen: safeGet('cvp_reg_open') === '1',
      eventOpen: safeGet('cvp_event_reg_open') === '1',
      eventTitleMr: safeGet('cvp_event_reg_title_mr') || '',
      eventTitleEn: safeGet('cvp_event_reg_title_en') || ''
    };
  }

  function renderChrome() {
    const header = document.getElementById('site-header');
    const footer = document.getElementById('site-footer');
    const page = activePage();
    const b = C.brand || {};
    const ct = C.contact || {};
    const soc = C.social || {};
    const regAv = getRegAvailability();
    const showRegNav = regAv.parayanOpen || regAv.eventOpen;
    const activeNavItems = showRegNav
      ? NAV_ITEMS.slice(0, -1).concat([{ href: 'register.html', mr: 'नोंदणी', en: 'Register' }, NAV_ITEMS[NAV_ITEMS.length - 1]])
      : NAV_ITEMS;

    if (header) {
      const linksHtml = activeNavItems.map(function (it) {
        const cur = page === it.href ? ' aria-current="page"' : '';
        return '<a href="./' + it.href + '" class="nav-link"' + cur + '>' + t(it.mr, it.en) + '</a>';
      }).join('') + '<a href="./counter.html" class="nav-cta"' + (page === 'counter.html' ? ' aria-current="page"' : '') + '>' + t('उपासना नोंद', 'Daily Entry') + '</a>';

      const topSoc = [
        soc.instagram ? '<a href="' + escapeHtml(safeUrl(soc.instagram)) + '" target="_blank" rel="noopener noreferrer" aria-label="Instagram">' + ICON_IG + '</a>' : '',
        soc.facebook ? '<a href="' + escapeHtml(safeUrl(soc.facebook)) + '" target="_blank" rel="noopener noreferrer" aria-label="Facebook">' + ICON_FB + '</a>' : '',
        soc.messenger ? '<a href="' + escapeHtml(safeUrl(soc.messenger)) + '" target="_blank" rel="noopener noreferrer" aria-label="Messenger">' + ICON_MSG + '</a>' : ''
      ].join('');

      const largeOn = document.body.classList.contains('large-text');
      header.innerHTML =
        '<a href="#main-content" class="skip-link">' + t('मुख्य भागावर जा', 'Skip to content') + '</a>' +
        '<div class="topbar">' +
          '<div class="container topbar-inner">' +
            '<div class="topbar-left">' +
              '<span class="topbar-invocation notranslate">' + escapeHtml(b.invocation || '॥ श्री मात्रे नमः ॥') + '</span>' +
              (topSoc ? '<div class="topbar-social">' + topSoc + '</div>' : '') +
            '</div>' +
            '<div class="utility-tools">' +
              '<button type="button" id="site-font-btn" class="tool-btn" aria-pressed="' + (largeOn ? 'true' : 'false') + '">' +
                t(largeOn ? 'अ- सामान्य' : 'अ+ मोठे अक्षर', largeOn ? 'A- Normal' : 'A+ Larger') +
              '</button>' +
              '<div class="lang-seg" role="group" aria-label="Language">' +
                '<button type="button" id="site-lang-mr" class="lang-seg-btn notranslate' + (currentLang === 'mr' ? ' active' : '') + '" aria-pressed="' + (currentLang === 'mr' ? 'true' : 'false') + '">मराठी</button>' +
                '<button type="button" id="site-lang-en" class="lang-seg-btn notranslate' + (currentLang === 'en' ? ' active' : '') + '" aria-pressed="' + (currentLang === 'en' ? 'true' : 'false') + '">EN</button>' +
              '</div>' +
              '<div class="tr-wrap notranslate">' +
                '<button type="button" id="site-tr-btn" class="tool-btn tr-btn" aria-expanded="false" aria-label="Translate page">🌐</button>' +
                '<div id="site-tr-menu" class="tr-menu hidden" role="menu"></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="navbar-wrap">' +
          '<div class="container nav-row">' +
            '<a href="./index.html" class="brand-link">' +
              '<img class="brand-logo" src="' + escapeHtml(safeUrl(C.faviconUrl) || './assets/images/brand/logo-mark.png') + '" alt="" onerror="this.onerror=null;this.src=\'./assets/images/brand/logo-emblem-transparent.png\';" />' +
              '<div>' +
                '<div class="brand-title notranslate">' + escapeHtml(t(b.nameMr || '', b.nameEn || '')) + '</div>' +
                '<div class="brand-sub">' + escapeHtml(t(b.cityMr || '', b.cityEn || '')) + '</div>' +
              '</div>' +
            '</a>' +
            '<button type="button" id="site-menu-btn" class="menu-toggle" aria-label="Menu" aria-expanded="false" aria-controls="site-nav-links">' + ICON_MENU + '</button>' +
            '<nav id="site-nav-links" class="nav-links" aria-label="Main navigation">' + linksHtml + '</nav>' +
          '</div>' +
        '</div>' +
        '<div id="site-announce" class="announce-bar' + (liveAnnouncement ? '' : ' hidden') + '">' +
          '<div class="container"><span class="chip" style="margin-right:8px;">' + t('सूचना', 'Notice') + '</span>' + escapeHtml(liveAnnouncement) + '</div>' +
        '</div>';

      const menuBtn = document.getElementById('site-menu-btn');
      const navLinks = document.getElementById('site-nav-links');
      if (menuBtn && navLinks) menuBtn.addEventListener('click', function () {
        const isOpen = navLinks.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
      const fontBtn = document.getElementById('site-font-btn');
      if (fontBtn) fontBtn.addEventListener('click', function () {
        const next = !document.body.classList.contains('large-text');
        document.body.classList.toggle('large-text', next);
        safeSet(FONT_KEY, next ? '1' : '0');
        renderChrome();
        syncCounterPrefs();
      });
      const mrBtn = document.getElementById('site-lang-mr');
      const enBtn = document.getElementById('site-lang-en');
      if (mrBtn) mrBtn.addEventListener('click', function () { setLang('mr'); });
      if (enBtn) enBtn.addEventListener('click', function () { setLang('en'); });
      initTranslateControl();
    }

    if (footer) {
      const phoneClean = String(ct.phone || '').replace(/[^\d+]/g, '');
      const socBtns = [
        soc.instagram ? '<a class="footer-soc-btn" href="' + escapeHtml(safeUrl(soc.instagram)) + '" target="_blank" rel="noopener noreferrer">' + ICON_IG + ' Instagram</a>' : '',
        soc.facebook ? '<a class="footer-soc-btn" href="' + escapeHtml(safeUrl(soc.facebook)) + '" target="_blank" rel="noopener noreferrer">' + ICON_FB + ' Facebook</a>' : '',
        soc.messenger ? '<a class="footer-soc-btn" href="' + escapeHtml(safeUrl(soc.messenger)) + '" target="_blank" rel="noopener noreferrer">' + ICON_MSG + ' Messenger</a>' : ''
      ].join('');
      footer.innerHTML =
        '<div class="container">' +
          '<div class="footer-grid">' +
            '<div>' +
              '<img class="footer-brand-logo" src="' + escapeHtml(safeUrl(C.logoFullUrl) || './assets/images/brand/logo-full-transparent.png') + '" alt="' + escapeHtml(t(b.nameMr || '', b.nameEn || '')) + '" onerror="this.style.display=\'none\';" />' +
              '<p class="body-md" style="color:var(--color-on-surface-muted);max-width:360px;">' + escapeHtml(t(b.addressMr || '', b.addressEn || '')) + '</p>' +
              (socBtns ? '<div class="footer-social">' + socBtns + '</div>' : '') +
            '</div>' +
            '<div>' +
              '<div class="footer-title">' + t('द्रुत दुवे', 'Quick Links') + '</div>' +
              '<ul class="footer-links">' +
                '<li><a href="./about.html">' + t('पीठम् बद्दल', 'About Peetham') + '</a></li>' +
                '<li><a href="./guru-parampara.html">' + t('गुरु परंपरा', 'Guru Parampara') + '</a></li>' +
                '<li><a href="./upasana.html">' + t('उपासना व संकल्प', 'Upasana & Sankalpa') + '</a></li>' +
                '<li><a href="./resources.html">' + t('स्तोत्र संग्रह', 'Stotra Sangraha') + '</a></li>' +
                '<li><a href="./blog.html">' + t('लेख / ब्लॉग', 'Posts & Updates') + '</a></li>' +
                '<li><a href="./gallery.html">' + t('छायाचित्रे', 'Photo Gallery') + '</a></li>' +
              '</ul>' +
            '</div>' +
            '<div>' +
              '<div class="footer-title">' + t('संपर्क', 'Contact') + '</div>' +
              '<ul class="footer-links">' +
                (ct.phone ? '<li><a href="tel:' + escapeHtml(phoneClean) + '">' + escapeHtml(ct.phone) + '</a></li>' : '') +
                (isRealEmail(ct.email) ? '<li><a href="mailto:' + escapeHtml(ct.email) + '">' + escapeHtml(ct.email) + '</a></li>' : '') +
                (showRegNav ? '<li><a href="./register.html">' + t('नोंदणी →', 'Register →') + '</a></li>' : '') +
                '<li><a href="./contact.html">' + t('संपर्क व संवाद →', 'Connect With Us →') + '</a></li>' +
                '<li><a href="./counter.html">' + t('दैनंदिन उपासना नोंद →', 'Daily Upasana Entry →') + '</a></li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="footer-bottom">' +
            '<span id="footer-secret-trigger" style="user-select:none;-webkit-tap-highlight-color:transparent;">' + escapeHtml(b.invocation || '॥ श्री मात्रे नमः ॥') + '</span> · © ' + new Date().getFullYear() + ' ' + escapeHtml(t(b.nameMr || '', b.nameEn || '')) + ' · <button type="button" id="footer-privacy-btn" class="footer-privacy-btn">' + t('गोपनीयता सूचना', 'Privacy Note') + '</button>' +
          '</div>' +
        '</div>';
      const privacyBtn = document.getElementById('footer-privacy-btn');
      if (privacyBtn) {
        privacyBtn.addEventListener('click', function () {
          let pm = document.getElementById('site-privacy-modal');
          if (!pm) {
            pm = document.createElement('div');
            pm.id = 'site-privacy-modal';
            pm.className = 'modal-backdrop';
            pm.addEventListener('click', function (e) { if (e.target === pm) closeModal(pm); });
            document.body.appendChild(pm);
          }
          pm.innerHTML =
            '<div class="modal-box" role="dialog" aria-modal="true" style="max-width:520px;">' +
              '<div class="modal-head">' +
                '<h2 class="headline-md">' + t('गोपनीयता सूचना', 'Privacy Note') + '</h2>' +
                '<button type="button" class="modal-close" aria-label="Close">&times;</button>' +
              '</div>' +
              '<div class="modal-body">' +
                '<p>' + t('श्री चित्कला विमर्शन पीठम्, वाशीम यांच्या वेबसाइटवर नोंदवलेली तुमची माहिती (नाव, मोबाईल क्रमांक, पत्ता, ईमेल व उपासना नोंद) केवळ दैनंदिन पारायण समन्वय, उत्सव सूचना व आवश्यक संपर्कासाठीच वापरली जाते.', 'Information shared on the Shri Chitkala Vimarshan Peetham website (name, mobile, address, email, and daily Parayan entries) is used solely for Upasana coordination, festival updates, and direct communication.') + '</p>' +
                '<p>' + t('तुमची कोणतीही वैयक्तिक माहिती कोणत्याही बाह्य संस्थेशी किंवा जाहिरातदाराशी शेअर किंवा विकली जात नाही.', 'Your personal details are never sold or shared with any third party or advertiser.') + '</p>' +
                '<p>' + t('माहिती दुरुस्त करायची किंवा काढून टाकायची असल्यास कृपया संपर्क पृष्ठावरून किंवा +91 97664 13525 वर कळवा.', 'To update or remove your details, please reach out via the Contact page or call +91 97664 13525.') + '</p>' +
              '</div>' +
            '</div>';
          pm.querySelector('.modal-close').addEventListener('click', function () { closeModal(pm); });
          openModal(pm);
        });
      }
      const secretEl = document.getElementById('footer-secret-trigger');
      if (secretEl) {
        let tapCount = 0;
        let tapTimer = 0;
        secretEl.addEventListener('click', function () {
          tapCount++;
          clearTimeout(tapTimer);
          if (tapCount >= 3) {
            tapCount = 0;
            const url = safeUrl(C.counterUrl) || './app/index.html';
            const backPage = /^[a-z0-9-]+\.html$/i.test(page) ? page : 'counter.html';
            window.location.href = url + (url.indexOf('?') === -1 ? '?' : '&') + 'admin=1&back=' + encodeURIComponent(backPage);
            return;
          }
          tapTimer = setTimeout(function () { tapCount = 0; }, 1200);
        });
      }
    }
  }

  function renderMobileQuickBar() {
    let bar = document.getElementById('mobile-quickbar');
    if (!bar) {
      bar = document.createElement('nav');
      bar.id = 'mobile-quickbar';
      bar.className = 'mobile-quickbar';
      bar.setAttribute('aria-label', 'Quick actions');
      document.body.appendChild(bar);
    }
    const page = activePage();
    const icCounter = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>';
    const icBook = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
    const icPhone = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
    bar.innerHTML =
      '<a href="./counter.html"' + (page === 'counter.html' ? ' aria-current="page"' : '') + '>' + icCounter + '<span>' + t('उपासना नोंद', 'Entry') + '</span></a>' +
      '<a href="./resources.html"' + (page === 'resources.html' ? ' aria-current="page"' : '') + '>' + icBook + '<span>' + t('स्तोत्र संग्रह', 'Stotras') + '</span></a>' +
      '<a href="./contact.html"' + (page === 'contact.html' ? ' aria-current="page"' : '') + '>' + icPhone + '<span>' + t('संपर्क', 'Contact') + '</span></a>';
  }

  function applyStaticDataEn() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll('[data-en]').forEach(function (el) {
      if (el.dataset.mr === undefined) el.dataset.mr = el.textContent;
      el.textContent = currentLang === 'en' ? el.getAttribute('data-en') : el.dataset.mr;
    });
    document.querySelectorAll('[data-en-placeholder]').forEach(function (el) {
      if (el.dataset.mrPh === undefined) el.dataset.mrPh = el.placeholder || '';
      el.placeholder = currentLang === 'en' ? el.getAttribute('data-en-placeholder') : el.dataset.mrPh;
    });
  }

  function setLang(next) {
    currentLang = next === 'en' ? 'en' : 'mr';
    safeSet(LANG_KEY, currentLang);
    applyStaticDataEn();
    renderChrome();
    renderMobileQuickBar();
    renderPageContent();
    syncCounterPrefs();
  }

  function openModal(modal) {
    lastModalTrigger = document.activeElement;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    const closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeModal(modal) {
    if (!modal || modal.classList.contains('hidden')) return;
    const fr = modal.querySelector('iframe');
    if (fr) fr.src = 'about:blank';
    modal.classList.add('hidden');
    document.body.style.overflow = '';
    if (lastModalTrigger && typeof lastModalTrigger.focus === 'function') {
      lastModalTrigger.focus();
      lastModalTrigger = null;
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    const fsBox = document.querySelector('.stotra-frame-box.is-pdf-fs');
    if (fsBox) {
      fsBox.classList.remove('is-pdf-fs');
      const fsBtn = fsBox.querySelector('[data-act="fs"]');
      if (fsBtn) { fsBtn.textContent = '⛶'; fsBtn.setAttribute('aria-label', 'Fullscreen'); }
      document.body.style.overflow = '';
      return;
    }
    const openModals = document.querySelectorAll('.modal-backdrop:not(.hidden)');
    if (openModals.length) closeModal(openModals[openModals.length - 1]);
  });

  function skeletonCardsHtml(count) {
    let out = '';
    for (let i = 0; i < count; i++) {
      out += '<div class="skeleton-card" aria-hidden="true">' +
        '<div class="sk-box"></div><div class="sk-line short"></div><div class="sk-line"></div>' +
      '</div>';
    }
    return out;
  }

  function renderDailyQuote() {
    const bar = document.getElementById('daily-quote-bar');
    const txt = document.getElementById('daily-quote-text');
    const list = Array.isArray(C.dailyQuotes) ? C.dailyQuotes : [];
    if (!bar || !txt || !list.length) return;
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - start) / 86400000);
    const q = list[dayOfYear % list.length];
    txt.textContent = t(q.mr, q.en);
    bar.classList.remove('hidden');
  }

  function renderLiveStats(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    const tot = liveProgress && liveProgress.totals ? liveProgress.totals : null;
    const v = function (val) { return tot ? escapeHtml(String(Number(val) || 0)) : '—'; };
    el.innerHTML =
      '<div class="kpi-card"><div class="kpi-val">' + v(tot && tot.sadhaks) + '</div><div class="kpi-lbl">' + t('सहभागी साधक', 'Participants') + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-val">' + v(tot && tot.lsTotal) + '</div><div class="kpi-lbl">' + t('श्री ललिता सहस्त्रनाम', 'Shri Lalita Sahasranama') + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-val">' + v(tot && tot.durgaTotal) + '</div><div class="kpi-lbl">' + t('श्री दुर्गा सप्तश्लोकी स्तोत्र', 'Shri Durga Saptashloki') + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-val">' + v(tot && tot.mahamantraYes) + '</div><div class="kpi-lbl">' + t('महामंत्र दिवस', 'Mahamantra Days') + '</div></div>';
  }

  let liveEvents = cachedEvents || [];

  function makeGCalUrl(ev) {
    const cleanDate = String(ev.date || '').replace(/\D+/g, '').slice(0, 8);
    if (cleanDate.length !== 8) return '';
    const y = Number(cleanDate.slice(0, 4)), m = Number(cleanDate.slice(4, 6)) - 1, d = Number(cleanDate.slice(6, 8));
    const nxt = new Date(Date.UTC(y, m, d + 1));
    const endDate = String(nxt.getUTCFullYear()) + String(nxt.getUTCMonth() + 1).padStart(2, '0') + String(nxt.getUTCDate()).padStart(2, '0');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      '&text=' + encodeURIComponent(t(ev.titleMr, ev.titleEn)) +
      '&dates=' + cleanDate + '/' + endDate +
      '&details=' + encodeURIComponent(t(ev.descMr, ev.descEn)) +
      '&location=' + encodeURIComponent(t(ev.locationMr, ev.locationEn));
  }

  function getLocalTodayIso() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    } catch (e) {
      const now = new Date();
      return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }
  }

  function eventCountdownLabel(dateIso) {
    const m = String(dateIso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return '';
    const todayIso = getLocalTodayIso().split('-').map(Number);
    const evMs = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const tdMs = Date.UTC(todayIso[0], todayIso[1] - 1, todayIso[2]);
    const diff = Math.round((evMs - tdMs) / 86400000);
    if (diff < 0 || diff > 14) return '';
    if (diff === 0) return t('आज!', 'Today!');
    if (diff === 1) return t('उद्या', 'Tomorrow');
    return currentLang === 'en' ? (diff + ' days left') : (diff + ' दिवस बाकी');
  }

  function renderOneEventRow(ev) {
    const link = safeUrl(ev.url);
    const calUrl = makeGCalUrl(ev);
    const dp = splitDateParts(ev.date);
    const cd = eventCountdownLabel(ev.date);
    return '<div class="event-row">' +
      '<div class="event-date"><strong>' + escapeHtml(dp.day) + '</strong><span>' + escapeHtml(dp.mon) + '</span></div>' +
      '<div class="event-info">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">' +
          '<span class="body-sm" style="color:var(--color-primary-ink);font-weight:600;">' + escapeHtml(t(ev.locationMr, ev.locationEn)) + '</span>' +
          (cd ? '<span class="event-countdown-pill">' + escapeHtml(cd) + '</span>' : '') +
        '</div>' +
        '<h3 class="headline-md">' + escapeHtml(t(ev.titleMr, ev.titleEn)) + '</h3>' +
        '<p>' + escapeHtml(t(ev.descMr, ev.descEn)) + '</p>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;flex-shrink:0;">' +
        (link ? '<a class="btn btn-secondary" href="' + escapeHtml(link) + '">' + t('सहभागी व्हा', 'Join') + '</a>' : '') +
        (calUrl ? '<a class="btn-link" href="' + escapeHtml(calUrl) + '" target="_blank" rel="noopener noreferrer" style="font-size:12.5px;white-space:nowrap;">' + t('Calendar मध्ये जोडा', 'Add to Calendar') + '</a>' : '') +
      '</div>' +
    '</div>';
  }

  function renderEventRows(targetId, limit) {
    const wrap = document.getElementById(targetId);
    if (!wrap) return;
    const all = Array.isArray(liveEvents) ? liveEvents.slice() : [];
    if (!all.length) {
      wrap.innerHTML = !eventsReady
        ? skeletonCardsHtml(limit ? 2 : 2)
        : '<div class="notice-box">' + t('लवकरच पुढील उत्सव जाहीर होतील.', 'Upcoming festivals and gatherings will be announced soon.') + '</div>';
      return;
    }
    const todayIso = getLocalTodayIso();
    const upcoming = all.filter(function (ev) { return !ev.date || String(ev.date) >= todayIso; });
    const past = all.filter(function (ev) { return ev.date && String(ev.date) < todayIso; });
    if (limit) {
      const pick = upcoming.slice(0, limit);
      wrap.innerHTML = pick.length
        ? pick.map(renderOneEventRow).join('')
        : '<div class="notice-box">' + t('लवकरच पुढील उत्सव जाहीर होतील.', 'Upcoming festivals and gatherings will be announced soon.') + '</div>';
      return;
    }
    let html = upcoming.length
      ? upcoming.map(renderOneEventRow).join('')
      : '<div class="notice-box">' + t('लवकरच पुढील उत्सव जाहीर होतील.', 'Upcoming festivals and gatherings will be announced soon.') + '</div>';
    if (past.length) {
      html += '<h3 class="headline-md" style="margin:36px 0 12px;color:var(--color-on-surface-muted);">' + t('मागील कार्यक्रम', 'Past Events') + '</h3>' +
        '<div style="opacity:0.78;">' + past.map(renderOneEventRow).join('') + '</div>';
    }
    wrap.innerHTML = html;
  }

  function bindBlogCards(root) {
    root.querySelectorAll('.read-blog-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const post = liveBlogs.find(function (x) { return x.id === btn.dataset.blogId; });
        if (post) openBlogModal(post);
      });
    });
  }

  function openBlogModal(post) {
    let modal = document.getElementById('site-blog-modal');
    const clearPostQuery = function () {
      try {
        if (window.history && history.replaceState && /post=/.test(window.location.search || '')) {
          history.replaceState(null, '', window.location.pathname);
        }
      } catch (e) {}
    };
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'site-blog-modal';
      modal.className = 'modal-backdrop';
      modal.addEventListener('click', function (e) { if (e.target === modal) { clearPostQuery(); closeModal(modal); } });
      document.body.appendChild(modal);
    }
    const title = t(post.titleMr, post.titleEn);
    const img = safeUrl(post.image);
    const paragraphs = String(t(post.bodyMr, post.bodyEn) || '').split(/\n{1,}/).filter(Boolean).map(function (ln) {
      return '<p>' + escapeHtml(ln) + '</p>';
    }).join('');
    const shareBase = /^https?:/i.test(window.location.protocol || '')
      ? (window.location.origin + window.location.pathname.replace(/[^/]*$/, '') + 'blog.html')
      : 'https://chitkalavimarshan.in/blog.html';
    const shareUrl = shareBase + '?post=' + encodeURIComponent(post.id || '');
    const waShareUrl = 'https://wa.me/?text=' + encodeURIComponent(title + '\n' + shareUrl);
    try {
      if (window.history && history.replaceState && activePage() === 'blog.html' && post.id) {
        history.replaceState(null, '', 'blog.html?post=' + encodeURIComponent(post.id));
      }
    } catch (e) {}
    modal.innerHTML =
      '<div class="modal-box" role="dialog" aria-modal="true">' +
        '<div class="modal-head">' +
          '<div>' +
            '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">' +
              '<span class="chip">' + escapeHtml(post.category || 'Article') + '</span>' +
              '<span class="body-sm" style="color:var(--color-on-surface-muted);">' + escapeHtml(fmtDate(post.date)) + '</span>' +
            '</div>' +
            '<h2 class="headline-md">' + escapeHtml(title) + '</h2>' +
          '</div>' +
          '<button type="button" class="modal-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<div class="modal-body">' +
          (img ? '<img src="' + escapeHtml(img) + '" alt="' + escapeHtml(title) + '" style="width:100%;height:auto;max-height:70vh;object-fit:contain;background:var(--color-surface);border:1px solid var(--color-muted);border-radius:var(--radius-md);margin-bottom:20px;" onerror="this.onerror=null;this.src=\'./assets/images/temple-altar.jpg\';" />' : '') +
          paragraphs +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:24px;padding-top:16px;border-top:1px solid var(--color-muted);">' +
            '<a class="btn btn-primary" href="' + escapeHtml(waShareUrl) + '" target="_blank" rel="noopener noreferrer" style="background:#188145;">' + t('WhatsApp वर शेअर', 'Share on WhatsApp') + '</a>' +
            '<button type="button" class="btn btn-secondary copy-blog-link-btn">' + t('लिंक कॉपी करा', 'Copy Link') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    modal.querySelector('.modal-close').addEventListener('click', function () { clearPostQuery(); closeModal(modal); });
    const copyBtn = modal.querySelector('.copy-blog-link-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(function () {
            copyBtn.textContent = t('कॉपी झाली!', 'Copied!');
            setTimeout(function () { copyBtn.textContent = t('लिंक कॉपी करा', 'Copy Link'); }, 1800);
          }).catch(function () {});
        }
      });
    }
    openModal(modal);
  }

  let deepBlogOpened = false;
  function maybeOpenDeepLinkedBlog() {
    if (deepBlogOpened || activePage() !== 'blog.html') return;
    try {
      const pid = new URLSearchParams(window.location.search || '').get('post');
      if (!pid) return;
      const found = liveBlogs.find(function (p) { return p.id === pid; });
      if (found) {
        deepBlogOpened = true;
        openBlogModal(found);
      }
    } catch (e) {}
  }

  function renderHome() {
    renderDailyQuote();
    renderLiveStats('home-stats');
    renderEventRows('home-events', 3);
    const blogWrap = document.getElementById('home-blogs');
    if (blogWrap) {
      blogWrap.innerHTML = liveBlogs.slice(0, 2).map(function (p) {
        const title = t(p.titleMr, p.titleEn);
        const excerpt = makeExcerpt(t(p.bodyMr, p.bodyEn), 130);
        const img = safeUrl(p.image) || './assets/images/temple-altar.jpg';
        return '<article class="card card-flush">' +
          '<div class="card-media"><img src="' + escapeHtml(img) + '" alt="' + escapeHtml(title) + '" loading="lazy" onerror="this.onerror=null;this.src=\'./assets/images/temple-altar.jpg\';" /></div>' +
          '<div class="card-body">' +
            '<div class="mag-meta">' + escapeHtml(fmtDate(p.date)) + ' / ' + escapeHtml(p.category || 'Article') + '</div>' +
            '<h3 class="headline-md">' + escapeHtml(title) + '</h3>' +
            '<p class="body-md" style="color:var(--color-on-surface-muted);flex:1;">' + escapeHtml(excerpt) + '</p>' +
            '<div><button type="button" class="btn-link read-blog-btn" data-blog-id="' + escapeHtml(p.id) + '">' + t('पूर्ण लेख वाचा', 'Read the story') + '</button></div>' +
          '</div>' +
        '</article>';
      }).join('');
      bindBlogCards(blogWrap);
    }
  }

  function renderAbout() {
    const intro = document.getElementById('about-intro');
    if (intro) intro.textContent = t(C.about.introMr, C.about.introEn);
    const pillarsEl = document.getElementById('about-pillars');
    if (pillarsEl && Array.isArray(C.about.pillars)) {
      pillarsEl.innerHTML = C.about.pillars.map(function (p, i) {
        return '<div class="card">' +
          '<span class="overline">0' + (i + 1) + '</span>' +
          '<h3 class="headline-md">' + escapeHtml(t(p.titleMr, p.titleEn)) + '</h3>' +
          '<p class="body-md" style="color:var(--color-on-surface-muted);">' + escapeHtml(t(p.descMr, p.descEn)) + '</p>' +
        '</div>';
      }).join('');
    }
  }

  function renderGuruParampara() {
    const gp = C.guruParampara || {};
    const intro = document.getElementById('guru-intro');
    if (intro) intro.textContent = t(gp.introMr || '', gp.introEn || '');
    const wrap = document.getElementById('guru-timeline');
    if (!wrap || !Array.isArray(gp.lineage)) return;
    wrap.innerHTML = gp.lineage.map(function (g, i) {
      const img = safeUrl(g.image) || './assets/images/sri-yantra.jpg';
      const period = t(g.periodMr || '', g.periodEn || '');
      return '<article class="lineage-node" data-order="' + escapeHtml(String(g.order || (i + 1))) + '">' +
        '<img class="lineage-thumb" src="' + escapeHtml(img) + '" alt="' + escapeHtml(t(g.nameMr, g.nameEn)) + '" loading="lazy" />' +
        '<div>' +
          (period ? '<span class="overline">' + escapeHtml(period) + '</span>' : '') +
          '<h3 class="headline-md" style="margin-bottom:6px;">' + escapeHtml(t(g.nameMr, g.nameEn)) + '</h3>' +
          '<p class="body-md" style="color:var(--color-on-surface-muted);">' + escapeHtml(t(g.descMr, g.descEn)) + '</p>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function renderUpasana() {
    const wrap = document.getElementById('upasana-rows');
    if (wrap && Array.isArray(C.upasanaPractices)) {
      wrap.innerHTML = C.upasanaPractices.map(function (p, i) {
        const rev = i % 2 === 1 ? ' reverse' : '';
        return '<div class="split' + rev + '" style="margin-bottom:56px;">' +
          '<div class="split-frame"><img src="' + escapeHtml(safeUrl(p.image)) + '" alt="' + escapeHtml(t(p.titleMr, p.titleEn)) + '" loading="lazy" /></div>' +
          '<div>' +
            '<span class="overline">0' + (i + 1) + ' · ' + t('नित्य साधना', 'Daily Practice') + '</span>' +
            '<h2 class="headline-lg" style="margin-bottom:14px;">' + escapeHtml(t(p.titleMr, p.titleEn)) + '</h2>' +
            '<p class="body-lg" style="color:var(--color-on-surface-muted);margin-bottom:20px;">' + escapeHtml(t(p.descMr, p.descEn)) + '</p>' +
            '<a href="./counter.html" class="btn-link">' + t('दैनंदिन नोंद करा', 'Record daily entry') + '</a>' +
          '</div>' +
        '</div>';
      }).join('');
    }
    renderLiveStats('upasana-stats');
    const campEl = document.getElementById('upasana-campaigns');
    if (!campEl) return;
    const list = liveProgress && Array.isArray(liveProgress.campaigns) ? liveProgress.campaigns : [];
    if (!list.length) {
      campEl.innerHTML = '<div class="notice-box">' + t('सध्या कोणताही विशेष उत्सव संकल्प सुरू नाही. नियमित दैनंदिन उपासना सुरू ठेवा.', 'No special festival campaign is active right now. Continue daily upasana.') + '</div>';
      return;
    }
    campEl.innerHTML = '<div class="grid-2">' + list.map(function (c) {
      const lsPct = c.lsTarget > 0 ? Math.min(100, Math.round((c.lsTotal / c.lsTarget) * 100)) : 0;
      const dPct = c.durgaTarget > 0 ? Math.min(100, Math.round((c.durgaTotal / c.durgaTarget) * 100)) : 0;
      const link = safeUrl(c.url);
      return '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">' +
          '<h3 class="headline-md">' + escapeHtml(c.title) + '</h3>' +
          '<span class="chip">' + escapeHtml(c.status === 'active' ? t('सुरू आहे', 'Active') : (c.status === 'upcoming' ? t('आगामी', 'Upcoming') : t('पूर्ण', 'Completed'))) + '</span>' +
        '</div>' +
        '<div class="body-sm" style="color:var(--color-on-surface-muted);">' + escapeHtml(fmtDate(c.startDate) + ' – ' + fmtDate(c.endDate)) + '</div>' +
        (c.lsTarget > 0 ? '<div class="body-md">' + t('श्री ललिता सहस्त्रनाम: ', 'Shri Lalita Sahasranama: ') + '<strong>' + escapeHtml(String(Number(c.lsTotal) || 0)) + ' / ' + escapeHtml(String(Number(c.lsTarget) || 0)) + '</strong></div><div class="progress-track"><div class="progress-fill" style="width:' + lsPct + '%"></div></div>' : '') +
        (c.durgaTarget > 0 ? '<div class="body-md">' + t('श्री दुर्गा सप्तश्लोकी स्तोत्र: ', 'Shri Durga Saptashloki Stotra: ') + '<strong>' + escapeHtml(String(Number(c.durgaTotal) || 0)) + ' / ' + escapeHtml(String(Number(c.durgaTarget) || 0)) + '</strong></div><div class="progress-track"><div class="progress-fill" style="width:' + dPct + '%"></div></div>' : '') +
        (link ? '<div><a class="btn btn-secondary" href="' + escapeHtml(link) + '" target="_blank" rel="noopener noreferrer">' + t('अधिक माहिती', 'More info') + '</a></div>' : '') +
      '</div>';
    }).join('') + '</div>';
  }

  function renderEvents() { renderEventRows('events-list', 0); }

  let selectedBlogCat = 'All';
  function renderBlogPage() {
    const feat = document.getElementById('blog-featured');
    const grid = document.getElementById('blog-grid');
    const catsEl = document.getElementById('blog-cats');
    const searchEl = document.getElementById('blog-search');
    if (!grid) return;

    const counts = { All: liveBlogs.length };
    const cats = ['All'];
    liveBlogs.forEach(function (p) {
      const cat = p.category || 'Article';
      if (cats.indexOf(cat) === -1) cats.push(cat);
      counts[cat] = (counts[cat] || 0) + 1;
    });
    if (catsEl) {
      catsEl.innerHTML = cats.map(function (c) {
        const label = c === 'All' ? t('सर्व लेख', 'All Posts') : c;
        return '<button type="button" class="mag-theme-item' + (selectedBlogCat === c ? ' active' : '') + '" data-cat="' + escapeHtml(c) + '">' +
          '<span>' + escapeHtml(label) + '</span>' +
          '<span class="mag-theme-count">' + counts[c] + '</span>' +
        '</button>';
      }).join('');
      catsEl.querySelectorAll('.mag-theme-item').forEach(function (btn) {
        btn.addEventListener('click', function () { selectedBlogCat = btn.dataset.cat; renderBlogPage(); });
      });
    }

    const q = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';
    const filtered = liveBlogs.filter(function (p) {
      const cat = p.category || 'Article';
      if (selectedBlogCat !== 'All' && cat !== selectedBlogCat) return false;
      if (!q) return true;
      return (p.titleMr + ' ' + p.titleEn + ' ' + p.bodyMr + ' ' + p.bodyEn).toLowerCase().indexOf(q) !== -1;
    });

    const useFeatured = selectedBlogCat === 'All' && !q && filtered.length >= 1;
    if (feat) {
      if (useFeatured) {
        const p = filtered[0];
        const title = t(p.titleMr, p.titleEn);
        const rawBody = t(p.bodyMr, p.bodyEn);
        const body = makeExcerpt(rawBody, 240);
        const img = safeUrl(p.image) || './assets/images/temple-altar.jpg';
        feat.innerHTML =
          '<div class="mag-feat-media">' +
            '<img src="' + escapeHtml(img) + '" alt="' + escapeHtml(title) + '" onerror="this.onerror=null;this.src=\'./assets/images/temple-altar.jpg\';" />' +
            '<span class="mag-feat-tag">' + t('मुख्य लेख', 'Featured Story') + '</span>' +
          '</div>' +
          '<div>' +
            '<span class="overline">' + escapeHtml(p.category || 'Article') + '</span>' +
            '<h2 class="headline-lg" style="margin-bottom:14px;">' + escapeHtml(title) + '</h2>' +
            '<p class="body-lg" style="color:var(--color-on-surface-muted);margin-bottom:16px;">' + escapeHtml(body) + '</p>' +
            '<div class="mag-meta">' + escapeHtml(fmtDate(p.date)) + ' / ' + escapeHtml(calcReadTime(rawBody)) + '</div>' +
            '<button type="button" class="btn-link read-blog-btn" data-blog-id="' + escapeHtml(p.id) + '">' + t('पूर्ण लेख वाचा', 'Read the story') + '</button>' +
          '</div>';
        feat.classList.remove('hidden');
        bindBlogCards(feat);
      } else {
        feat.innerHTML = '';
        feat.classList.add('hidden');
      }
    }

    const rest = useFeatured ? filtered.slice(1) : filtered;
    if (!filtered.length) {
      grid.innerHTML = !blogsReady ? skeletonCardsHtml(2) : '<div class="notice-box">' + t('जुळणारे लेख आढळले नाहीत.', 'No matching articles found.') + '</div>';
      return;
    }
    grid.innerHTML = rest.map(function (p) {
      const title = t(p.titleMr, p.titleEn);
      const rawBody = t(p.bodyMr, p.bodyEn);
      const excerpt = makeExcerpt(rawBody, 130);
      const img = safeUrl(p.image) || './assets/images/temple-altar.jpg';
      return '<article class="mag-card">' +
        '<div class="mag-card-media">' +
          '<img src="' + escapeHtml(img) + '" alt="' + escapeHtml(title) + '" loading="lazy" onerror="this.onerror=null;this.src=\'./assets/images/temple-altar.jpg\';" />' +
        '</div>' +
        '<div class="mag-meta">' + escapeHtml(fmtDate(p.date)) + ' / ' + escapeHtml(p.category || 'Article') + '</div>' +
        '<h3 class="headline-md">' + escapeHtml(title) + '</h3>' +
        '<p>' + escapeHtml(excerpt) + '</p>' +
        '<div><button type="button" class="btn-link read-blog-btn" data-blog-id="' + escapeHtml(p.id) + '">' + t('पूर्ण लेख वाचा', 'Read the story') + '</button></div>' +
      '</article>';
    }).join('');
    bindBlogCards(grid);
    if (searchEl && !searchEl.dataset.bound) {
      searchEl.dataset.bound = '1';
      searchEl.addEventListener('input', renderBlogPage);
    }
  }

  function toDisplayImageUrl(raw) {
    const clean = safeUrl(raw);
    if (!clean) return '';
    const driveMatch = clean.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
      clean.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i);
    if (driveMatch) return 'https://drive.google.com/thumbnail?id=' + driveMatch[1] + '&sz=w1600';
    return clean;
  }

  let selectedGalCat = 'All';
  function renderGalleryPage() {
    const grid = document.getElementById('gallery-grid');
    const catsEl = document.getElementById('gallery-cats');
    const fbAlbums = document.getElementById('gallery-fb-albums');
    if (fbAlbums) {
      const url = safeUrl((C.social || {}).facebookAlbums);
      if (url) { fbAlbums.href = url; fbAlbums.style.display = ''; }
      else fbAlbums.style.display = 'none';
    }
    if (!grid) return;

    const cats = ['All'];
    liveGallery.forEach(function (g) { if (g.category && cats.indexOf(g.category) === -1) cats.push(g.category); });
    if (catsEl) {
      catsEl.innerHTML = cats.map(function (c) {
        return '<button type="button" class="pill-btn' + (selectedGalCat === c ? ' active' : '') + '" data-cat="' + escapeHtml(c) + '">' + escapeHtml(c === 'All' ? t('सर्व', 'All') : c) + '</button>';
      }).join('');
      catsEl.querySelectorAll('.pill-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { selectedGalCat = btn.dataset.cat; renderGalleryPage(); });
      });
    }

    const filtered = liveGallery.filter(function (g) { return selectedGalCat === 'All' || g.category === selectedGalCat; });
    if (!filtered.length) {
      grid.innerHTML = galleryReady
        ? '<div class="notice-box">' + t('या विभागात सध्या छायाचित्रे नाहीत.', 'No photos in this category yet.') + '</div>'
        : skeletonCardsHtml(3);
      return;
    }
    grid.innerHTML = filtered.map(function (g) {
      const cap = t(g.captionMr, g.captionEn);
      const imgUrl = toDisplayImageUrl(g.image) || './assets/images/temple-altar.jpg';
      return '<figure class="card card-flush gallery-item" data-gal-id="' + escapeHtml(g.id) + '" tabindex="0" role="button" aria-label="' + escapeHtml(cap) + '">' +
        '<img src="' + escapeHtml(imgUrl) + '" alt="' + escapeHtml(cap) + '" loading="lazy" onerror="this.onerror=null;this.src=\'./assets/images/temple-altar.jpg\';" />' +
        '<figcaption class="card-body">' +
          '<div style="display:flex;align-items:center;gap:8px;"><span class="chip">' + escapeHtml(g.category || 'Darshan') + '</span><span class="body-sm" style="color:var(--color-on-surface-muted);">' + escapeHtml(fmtDate(g.date)) + '</span></div>' +
          '<div class="headline-sm">' + escapeHtml(cap) + '</div>' +
        '</figcaption>' +
      '</figure>';
    }).join('');
    grid.querySelectorAll('.gallery-item').forEach(function (fig) {
      const open = function () {
        const item = filtered.find(function (x) { return x.id === fig.dataset.galId; });
        if (item) openLightbox(item, filtered);
      };
      fig.addEventListener('click', open);
      fig.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
  }

  let activeGalList = [];
  let activeGalIdx = 0;

  function openLightbox(item, listRef) {
    if (Array.isArray(listRef) && listRef.length) activeGalList = listRef;
    else if (!activeGalList.length) activeGalList = liveGallery;
    const foundIdx = activeGalList.findIndex(function (x) { return x.id === item.id; });
    activeGalIdx = foundIdx >= 0 ? foundIdx : 0;

    let modal = document.getElementById('site-lightbox');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'site-lightbox';
      modal.className = 'modal-backdrop';
      modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(modal); });
      let touchStartX = 0;
      modal.addEventListener('touchstart', function (e) {
        if (e.touches && e.touches[0]) touchStartX = e.touches[0].clientX;
      }, { passive: true });
      modal.addEventListener('touchend', function (e) {
        if (!e.changedTouches || !e.changedTouches[0] || activeGalList.length < 2) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) >= 44) stepLightbox(dx < 0 ? 1 : -1);
      }, { passive: true });
      document.body.appendChild(modal);
    }
    if (!window._cvpGalKeysBound) {
      window._cvpGalKeysBound = true;
      document.addEventListener('keydown', function (e) {
        const lb = document.getElementById('site-lightbox');
        if (!lb || lb.classList.contains('hidden') || activeGalList.length < 2) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
      });
    }
    renderLightboxContent(modal);
    openModal(modal);
  }

  function stepLightbox(dir) {
    if (activeGalList.length < 2) return;
    activeGalIdx = (activeGalIdx + dir + activeGalList.length) % activeGalList.length;
    const modal = document.getElementById('site-lightbox');
    if (modal) renderLightboxContent(modal);
  }

  function renderLightboxContent(modal) {
    const item = activeGalList[activeGalIdx];
    if (!item) return;
    const cap = t(item.captionMr, item.captionEn);
    const hasNav = activeGalList.length > 1;
    modal.innerHTML =
      '<div class="modal-box" role="dialog" aria-modal="true" style="max-width:880px;">' +
        '<div class="modal-head">' +
          '<div><h2 class="headline-md">' + escapeHtml(cap) + '</h2><div class="body-sm" style="color:var(--color-on-surface-muted);">' + escapeHtml(fmtDate(item.date)) + (hasNav ? ' · ' + (activeGalIdx + 1) + ' / ' + activeGalList.length : '') + '</div></div>' +
          '<button type="button" class="modal-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<div class="modal-body" oncontextmenu="return false">' +
          '<div class="lightbox-stage">' +
            (hasNav ? '<button type="button" class="lightbox-nav prev" aria-label="Previous">&#8249;</button>' : '') +
            '<img class="lightbox-img" src="' + escapeHtml(toDisplayImageUrl(item.image) || './assets/images/temple-altar.jpg') + '" alt="' + escapeHtml(cap) + '" onerror="this.onerror=null;this.src=\'./assets/images/temple-altar.jpg\';" />' +
            (hasNav ? '<button type="button" class="lightbox-nav next" aria-label="Next">&#8250;</button>' : '') +
            '<span class="lightbox-watermark">' + escapeHtml(t((C.brand || {}).nameMr || 'CVP', (C.brand || {}).nameEn || 'CVP')) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
    modal.querySelector('.modal-close').addEventListener('click', function () { closeModal(modal); });
    const prevBtn = modal.querySelector('.lightbox-nav.prev');
    const nextBtn = modal.querySelector('.lightbox-nav.next');
    if (prevBtn) prevBtn.addEventListener('click', function (e) { e.stopPropagation(); stepLightbox(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function (e) { e.stopPropagation(); stepLightbox(1); });
  }

  function toEmbedPdfUrl(raw) {
    const clean = safeUrl(raw);
    if (!clean) return '';
    const driveMatch = clean.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
      clean.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i);
    if (driveMatch) return 'https://drive.google.com/file/d/' + driveMatch[1] + '/preview';
    if (/\.pdf($|[?#])/i.test(clean) && clean.indexOf('#') === -1) return clean + '#toolbar=0&navpanes=0&scrollbar=1';
    return clean;
  }

  let pdfjsPromise = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfjsPromise) return pdfjsPromise;
    pdfjsPromise = new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      // shortcut: stays on PDF.js 3.11.174 UMD for older WebView support with SRI + isEvalSupported:false; upgrade to 4.x .mjs when dropping pre-ES2020 browsers
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.integrity = 'sha512-q+4liFwdPC/bNdhUpZx6aXDx/h77yEQtn4I1slHydcbZK34nLaR3cAeYSJshoxIOq3mjEf7xJE8YWIUHMn+oCQ==';
      s.crossOrigin = 'anonymous';
      s.onload = function () {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('pdf.js unavailable'));
        }
      };
      s.onerror = function () { pdfjsPromise = null; reject(new Error('pdf.js load failed')); };
      document.head.appendChild(s);
    });
    return pdfjsPromise;
  }

  let pdfRenderSeq = 0;
  let activePdfWakeSentinel = null;
  function renderPdfWithCanvas(box, pdfUrl, titleText) {
    const seq = ++pdfRenderSeq;
    if (box.classList.contains('is-pdf-fs')) document.body.style.overflow = '';
    box.classList.remove('is-pdf-fs');
    if (activePdfWakeSentinel) {
      try { activePdfWakeSentinel.release().catch(function () {}); } catch (e) {}
      activePdfWakeSentinel = null;
    }
    box.innerHTML =
      '<div class="stotra-pdf-bar">' +
        '<span class="stotra-pdf-info">' + t('लोड होत आहे...', 'Loading...') + '</span>' +
        '<div class="stotra-pdf-ctrls">' +
          (('wakeLock' in navigator) ? '<button type="button" class="stotra-pdf-btn" data-act="wake" aria-pressed="false" title="Keep screen awake">' + t('स्क्रीन चालू', 'Keep Awake') + '</button>' : '') +
          '<button type="button" class="stotra-pdf-btn" data-act="out" aria-label="Zoom out">&minus;</button>' +
          '<button type="button" class="stotra-pdf-btn" data-act="reset" aria-label="Reset zoom">100%</button>' +
          '<button type="button" class="stotra-pdf-btn" data-act="in" aria-label="Zoom in">+</button>' +
          '<button type="button" class="stotra-pdf-btn" data-act="fs" aria-label="Fullscreen">⛶</button>' +
        '</div>' +
      '</div>' +
      '<div class="stotra-pdf-pages"><div class="stotra-pdf-status">' + t('स्तोत्र लोड होत आहे...', 'Loading stotra...') + '</div></div>';
    const infoEl = box.querySelector('.stotra-pdf-info');
    const resetBtn = box.querySelector('[data-act="reset"]');
    const fsBtn = box.querySelector('[data-act="fs"]');
    const wrap = box.querySelector('.stotra-pdf-pages');
    let zoom = 1;
    let totalPages = 0;

    const getFitW = function () {
      const avail = (wrap && wrap.clientWidth) ? wrap.clientWidth - 8 : ((box.clientWidth || 720) - 16);
      return Math.min(820, Math.max(280, avail));
    };

    const applyZoom = function () {
      if (resetBtn) resetBtn.textContent = Math.round(zoom * 100) + '%';
      const fitW = getFitW();
      const wPx = Math.round(fitW * zoom);
      box.querySelectorAll('.stotra-pdf-slot').forEach(function (sl) {
        if (zoom <= 1) {
          sl.style.width = Math.round(zoom * 100) + '%';
          sl.style.maxWidth = '820px';
        } else {
          sl.style.width = wPx + 'px';
          sl.style.maxWidth = 'none';
        }
      });
    };

    const pdfPageKey = 'cvp_pdf_page_' + pdfUrl;
    box.dataset.pdfPageKey = pdfPageKey;
    const updatePageLabel = function () {
      const curSel = box.querySelector('.stotra-pdf-jump');
      const curTotal = parseInt(box.dataset.totalPages || '0', 10);
      if (!curTotal) return;
      const slots = box.querySelectorAll('.stotra-pdf-slot');
      if (!slots.length) return;
      const midY = box.scrollTop + box.clientHeight * 0.35;
      let cur = 1;
      for (let i = 0; i < slots.length; i++) {
        if (slots[i].offsetTop <= midY) cur = i + 1;
      }
      if (curSel && curSel.value !== String(cur)) curSel.value = String(cur);
      if (box.dataset.pdfReady === '1' && box.dataset.pdfPageKey) safeSet(box.dataset.pdfPageKey, String(cur));
    };

    box.querySelector('[data-act="out"]').addEventListener('click', function () {
      zoom = Math.max(0.7, Math.round((zoom - 0.1) * 10) / 10);
      applyZoom();
    });
    box.querySelector('[data-act="in"]').addEventListener('click', function () {
      zoom = Math.min(2.4, Math.round((zoom + 0.1) * 10) / 10);
      applyZoom();
    });
    resetBtn.addEventListener('click', function () {
      zoom = 1;
      applyZoom();
    });
    fsBtn.addEventListener('click', function () {
      const fs = box.classList.toggle('is-pdf-fs');
      fsBtn.textContent = fs ? '✕' : '⛶';
      fsBtn.setAttribute('aria-label', fs ? 'Exit fullscreen' : 'Fullscreen');
      document.body.style.overflow = fs ? 'hidden' : '';
      applyZoom();
      updatePageLabel();
    });
    const wakeBtn = box.querySelector('[data-act="wake"]');
    if (wakeBtn) {
      let wakeSentinel = null;
      const setWakeUi = function (on) {
        wakeBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        wakeBtn.textContent = on ? t('स्क्रीन सुरू ✓', 'Awake ✓') : t('स्क्रीन चालू', 'Keep Awake');
      };
      wakeBtn.addEventListener('click', function () {
        if (wakeSentinel) {
          wakeSentinel.release().catch(function () {});
          wakeSentinel = null;
          activePdfWakeSentinel = null;
          setWakeUi(false);
          return;
        }
        navigator.wakeLock.request('screen').then(function (sent) {
          if (seq !== pdfRenderSeq) { sent.release().catch(function () {}); return; }
          wakeSentinel = sent;
          activePdfWakeSentinel = sent;
          setWakeUi(true);
          sent.addEventListener('release', function () {
            wakeSentinel = null;
            if (activePdfWakeSentinel === sent) activePdfWakeSentinel = null;
            setWakeUi(false);
          });
        }).catch(function () { setWakeUi(false); });
      });
    }
    if (!box.dataset.scrollBound) {
      box.dataset.scrollBound = '1';
      box.addEventListener('scroll', updatePageLabel, { passive: true });
    }

    box.dataset.pdfReady = '0';
    let renderSlot = function () {};
    loadPdfJs().then(function (pdfjs) {
      return pdfjs.getDocument({ url: pdfUrl, isEvalSupported: false }).promise;
    }).then(function (doc) {
      if (seq !== pdfRenderSeq) return;
      totalPages = doc.numPages;
      box.dataset.totalPages = String(totalPages);
      wrap.innerHTML = '';
      if (infoEl) {
        let opts = '';
        for (let p = 1; p <= totalPages; p++) {
          opts += '<option value="' + p + '">' + p + '</option>';
        }
        infoEl.innerHTML = t('पृष्ठ ', 'Page ') + '<select class="stotra-pdf-jump" aria-label="Jump to page">' + opts + '</select> / ' + totalPages;
        const jumpSel = infoEl.querySelector('.stotra-pdf-jump');
        if (jumpSel) {
          jumpSel.addEventListener('change', function () {
            const target = wrap.querySelector('.stotra-pdf-slot[data-page="' + jumpSel.value + '"]');
            if (target) {
              renderSlot(target);
              box.scrollTo({ top: Math.max(0, target.offsetTop - 56), behavior: 'smooth' });
            }
          });
        }
      }
      // Render crisp high-DPI canvas (min 1400px, capped at 2000px for mobile RAM safety) lazily as user scrolls
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const renderW = Math.min(2000, Math.max(1400, Math.round(getFitW() * Math.max(dpr, 2.2))));
      return doc.getPage(1).then(function (p1) {
        if (seq !== pdfRenderSeq) return;
        const p1Vp = p1.getViewport({ scale: 1 });
        const ratio = p1Vp.height / p1Vp.width;
        const slots = [];
        for (let num = 1; num <= totalPages; num++) {
          const sl = document.createElement('div');
          sl.className = 'stotra-pdf-slot';
          sl.dataset.page = String(num);
          sl.style.aspectRatio = '1 / ' + ratio.toFixed(4);
          wrap.appendChild(sl);
          slots.push(sl);
        }
        applyZoom();
        renderSlot = function (sl) {
          if (seq !== pdfRenderSeq || sl.dataset.state === 'done' || sl.dataset.state === 'busy') return;
          sl.dataset.state = 'busy';
          const pageNum = parseInt(sl.dataset.page, 10);
          doc.getPage(pageNum).then(function (pg) {
            if (seq !== pdfRenderSeq) return;
            const baseVp = pg.getViewport({ scale: 1 });
            const vp = pg.getViewport({ scale: renderW / baseVp.width });
            const cv = document.createElement('canvas');
            cv.className = 'stotra-pdf-canvas';
            cv.width = Math.floor(vp.width);
            cv.height = Math.floor(vp.height);
            cv.setAttribute('aria-label', titleText + ' - ' + pageNum);
            cv.oncontextmenu = function () { return false; };
            return pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise.then(function () {
              if (seq !== pdfRenderSeq) return;
              sl.innerHTML = '';
              sl.appendChild(cv);
              sl.style.aspectRatio = 'auto';
              sl.dataset.state = 'done';
            });
          }).catch(function () { sl.dataset.state = ''; });
        };
        if (typeof IntersectionObserver === 'function') {
          if (box._pdfObs) box._pdfObs.disconnect();
          const obs = new IntersectionObserver(function (entries) {
            if (seq !== pdfRenderSeq) { obs.disconnect(); return; }
            entries.forEach(function (ent) {
              if (ent.isIntersecting) {
                renderSlot(ent.target);
                obs.unobserve(ent.target);
              }
            });
          }, { root: box, rootMargin: '600px 0px' });
          box._pdfObs = obs;
          slots.forEach(function (sl) { obs.observe(sl); });
          if (slots[0]) renderSlot(slots[0]);
        } else {
          slots.forEach(renderSlot);
        }
        // Restore last-read page for this stotra PDF
        const savedPg = parseInt(safeGet(pdfPageKey) || '0', 10);
        if (savedPg > 1 && savedPg <= totalPages && slots[savedPg - 1]) {
          renderSlot(slots[savedPg - 1]);
          setTimeout(function () {
            if (seq !== pdfRenderSeq) return;
            box.scrollTop = Math.max(0, slots[savedPg - 1].offsetTop - 56);
            box.dataset.pdfReady = '1';
            const sel = box.querySelector('.stotra-pdf-jump');
            if (sel) sel.value = String(savedPg);
          }, 120);
        } else {
          box.dataset.pdfReady = '1';
        }
      });
    }).catch(function () {
      if (seq !== pdfRenderSeq) return;
      box.innerHTML = '<iframe src="' + escapeHtml(toEmbedPdfUrl(pdfUrl)) + '" title="' + escapeHtml(titleText) + '" referrerpolicy="no-referrer"></iframe>';
    });
  }

  let activeStotraIdx = -1;
  function renderResources() {
    const readerWrap = document.getElementById('stotra-reader');
    const tabsEl = document.getElementById('stotra-tabs');
    const frameBox = document.getElementById('stotra-frame-box');
    const grid = document.getElementById('resources-grid');
    if (!grid || !Array.isArray(C.resources)) return;

    const pdfItems = C.resources.map(function (r, idx) { return { r: r, idx: idx }; })
      .filter(function (x) { return Object.prototype.hasOwnProperty.call(x.r, 'pdf'); });

    const readerActive = !!(readerWrap && tabsEl && frameBox && pdfItems.length);
    if (readerActive) {
      if (activeStotraIdx === -1) {
        const firstReady = pdfItems.find(function (x) { return !!safeUrl(x.r.pdf); });
        activeStotraIdx = firstReady ? firstReady.idx : pdfItems[0].idx;
      }
      tabsEl.innerHTML = pdfItems.map(function (x) {
        const isAct = x.idx === activeStotraIdx;
        return '<button type="button" role="tab" aria-selected="' + (isAct ? 'true' : 'false') + '" class="stotra-tab' + (isAct ? ' active' : '') + '" data-stotra-idx="' + x.idx + '">' +
          escapeHtml(t(x.r.titleMr, x.r.titleEn)) +
        '</button>';
      }).join('');
      const current = C.resources[activeStotraIdx];
      const audioBox = document.getElementById('stotra-audio-box');
      if (audioBox) {
        const rawAudio = String((current && current.audio) || '').trim();
        const isDirectAudio = /\.(mp3|m4a|ogg|wav|aac)($|[?#])/i.test(rawAudio) && (rawAudio.indexOf('./') === 0 || !!safeUrl(rawAudio));
        const audioUrl = isDirectAudio ? rawAudio : (current ? toEmbedPdfUrl(rawAudio) : '');
        if (isDirectAudio) {
          audioBox.innerHTML =
            '<div class="stotra-audio-head stotra-audio-head--inline">' +
              '<div class="stotra-audio-meta">' +
                '<span class="stotra-audio-icon" aria-hidden="true">' +
                  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>' +
                '</span>' +
                '<span class="stotra-audio-lbl">' + t('पठण ऑडिओ सोबत ऐका', 'Listen While Reading') + '</span>' +
              '</div>' +
              '<audio class="stotra-native-audio" controls controlsList="nodownload noplaybackrate" preload="none" oncontextmenu="return false" src="' + escapeHtml(audioUrl) + '"></audio>' +
              '<button type="button" class="stotra-loop-btn" aria-pressed="false">' + t('पुनरावृत्ती', 'Repeat') + '</button>' +
            '</div>';
          const audEl = audioBox.querySelector('.stotra-native-audio');
          const loopBtn = audioBox.querySelector('.stotra-loop-btn');
          if (audEl && loopBtn) {
            loopBtn.addEventListener('click', function () {
              audEl.loop = !audEl.loop;
              loopBtn.setAttribute('aria-pressed', audEl.loop ? 'true' : 'false');
              loopBtn.textContent = audEl.loop ? t('पुनरावृत्ती ✓', 'Repeat ✓') : t('पुनरावृत्ती', 'Repeat');
            });
          }
          audioBox.classList.remove('hidden');
        } else if (audioUrl) {
          audioBox.innerHTML =
            '<div class="stotra-audio-head">' +
              '<div class="stotra-audio-meta">' +
                '<span class="stotra-audio-icon" aria-hidden="true">' +
                  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>' +
                '</span>' +
                '<span class="stotra-audio-lbl">' + t('पठण ऑडिओ सोबत ऐका', 'Listen While Reading') + '</span>' +
              '</div>' +
              '<button type="button" class="stotra-audio-toggle" aria-expanded="false">' + t('▶ ऑडिओ ऐका', '▶ Play Audio') + '</button>' +
            '</div>' +
            '<div class="stotra-audio-frame hidden"></div>';
          const toggleBtn = audioBox.querySelector('.stotra-audio-toggle');
          const frameWrap = audioBox.querySelector('.stotra-audio-frame');
          toggleBtn.addEventListener('click', function () {
            const open = toggleBtn.getAttribute('aria-expanded') === 'true';
            if (open) {
              frameWrap.classList.add('hidden');
              toggleBtn.setAttribute('aria-expanded', 'false');
              toggleBtn.textContent = t('▶ ऑडिओ ऐका', '▶ Play Audio');
            } else {
              if (!frameWrap.firstChild) {
                frameWrap.innerHTML = '<iframe src="' + escapeHtml(audioUrl) + '" title="' + escapeHtml(t(current.titleMr, current.titleEn) + ' Audio') + '" allow="autoplay" referrerpolicy="no-referrer"></iframe>';
              }
              frameWrap.classList.remove('hidden');
              toggleBtn.setAttribute('aria-expanded', 'true');
              toggleBtn.textContent = t('लपवा', 'Hide Player');
            }
          });
          audioBox.classList.remove('hidden');
        } else {
          audioBox.innerHTML = '';
          audioBox.classList.add('hidden');
        }
      }
      const rawPdf = current ? safeUrl(current.pdf) : '';
      const isDirectPdf = !!rawPdf && /\.pdf($|[?#])/i.test(rawPdf) && !/drive\.google\.com/i.test(rawPdf);
      const currentUrl = current ? toEmbedPdfUrl(current.pdf) : '';
      if (isDirectPdf && /^https?:/i.test(window.location.protocol || '')) {
        renderPdfWithCanvas(frameBox, rawPdf, t(current.titleMr, current.titleEn));
      } else if (currentUrl) {
        pdfRenderSeq++;
        frameBox.innerHTML = '<iframe src="' + escapeHtml(currentUrl) + '" title="' + escapeHtml(t(current.titleMr, current.titleEn)) + '" allow="autoplay" referrerpolicy="no-referrer"></iframe>';
      } else {
        pdfRenderSeq++;
        frameBox.innerHTML = '<div class="stotra-empty"><strong class="headline-md">' +
          escapeHtml(current ? t(current.titleMr, current.titleEn) : '') + '</strong><span>' +
          t('लवकरच उपलब्ध होईल.', 'Coming soon.') + '</span></div>';
      }
      tabsEl.querySelectorAll('.stotra-tab').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeStotraIdx = parseInt(btn.dataset.stotraIdx, 10);
          renderResources();
        });
      });
      readerWrap.classList.remove('hidden');
    }

    const gridItems = C.resources
      .map(function (r, idx) { return { r: r, idx: idx }; })
      .filter(function (x) { return !readerActive || !Object.prototype.hasOwnProperty.call(x.r, 'pdf'); });

    if (!gridItems.length) {
      grid.innerHTML = '';
      grid.classList.add('hidden');
      return;
    }
    grid.classList.remove('hidden');
    grid.innerHTML = gridItems.map(function (x) {
      const r = x.r;
      const idx = x.idx;
      const pdfUrl = safeUrl(r.pdf);
      const hasPdf = Object.prototype.hasOwnProperty.call(r, 'pdf');
      return '<div class="card">' +
        '<div><span class="chip">' + escapeHtml(r.category) + '</span></div>' +
        '<h3 class="headline-md">' + escapeHtml(t(r.titleMr, r.titleEn)) + '</h3>' +
        (t(r.descMr || '', r.descEn || '') ? '<p class="body-md" style="color:var(--color-on-surface-muted);flex:1;">' + escapeHtml(t(r.descMr || '', r.descEn || '')) + '</p>' : '<div style="flex:1;"></div>') +
        (pdfUrl
          ? '<button type="button" class="btn btn-primary open-pdf-btn" data-res-idx="' + idx + '">' + t('वाचा (PDF)', 'Read PDF') + '</button>'
          : (hasPdf ? '<button type="button" class="btn btn-secondary" disabled>' + t('लवकरच उपलब्ध', 'Coming Soon') + '</button>' : '')) +
      '</div>';
    }).join('');
    grid.querySelectorAll('.open-pdf-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeStotraIdx = parseInt(btn.dataset.resIdx, 10);
        renderResources();
        if (readerWrap) readerWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  let contactFormBound = false;
  function renderContact() {
    const ct = C.contact || {};
    const b = C.brand || {};
    const set = function (id, val) { const el = document.getElementById(id); if (el) el.textContent = val; };
    const addr = String(t(b.addressMr, b.addressEn) || '').replace(/ :\s*/g, '\u00a0:\u00a0');
    set('ct-address', addr);
    set('ct-hours', t(ct.hoursMr, ct.hoursEn));
    const phoneEl = document.getElementById('ct-phone');
    if (phoneEl && ct.phone) {
      const phoneClean = String(ct.phone).replace(/[^\d+]/g, '');
      phoneEl.innerHTML = '<a href="tel:' + escapeHtml(phoneClean) + '">' + escapeHtml(ct.phone) + '</a>';
    }
    const emailRow = document.getElementById('ct-email-row');
    const emailEl = document.getElementById('ct-email');
    if (isRealEmail(ct.email)) {
      if (emailEl) emailEl.innerHTML = '<a href="mailto:' + escapeHtml(ct.email) + '">' + escapeHtml(ct.email) + '</a>';
      if (emailRow) emailRow.classList.remove('hidden');
    } else if (emailRow) {
      emailRow.classList.add('hidden');
    }
    const map = document.getElementById('ct-map');
    if (map && ct.mapUrl) map.href = safeUrl(ct.mapUrl) || '#';
    const wa = document.getElementById('ct-whatsapp');
    if (wa) {
      const num = String(ct.whatsappNumber || '').trim();
      if (num && !/^910+$/.test(num)) { wa.href = 'https://wa.me/' + encodeURIComponent(num); wa.classList.remove('hidden'); }
      else wa.classList.add('hidden');
    }

    const form = document.getElementById('contact-form');
    if (form && !contactFormBound) {
      contactFormBound = true;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const statusEl = document.getElementById('cf-status');
        const submitBtn = document.getElementById('cf-submit-btn');
        const showStatus = function (msg, kind) {
          if (!statusEl) return;
          statusEl.textContent = msg;
          statusEl.className = 'contact-status ' + (kind === 'ok' ? 'ok' : 'err');
        };
        const name = (document.getElementById('cf-name') || {}).value || '';
        const mobile = (document.getElementById('cf-mobile') || {}).value || '';
        const email = (document.getElementById('cf-email') || {}).value || '';
        const topic = (document.getElementById('cf-topic') || {}).value || 'General';
        const message = (document.getElementById('cf-message') || {}).value || '';
        const website = (document.getElementById('cf-website') || {}).value || '';
        const digits = mobile.replace(/\D+/g, '');

        if (name.trim().length < 2) {
          showStatus(t('कृपया आपले पूर्ण नाव प्रविष्ट करा.', 'Please enter your full name.'), 'err');
          return;
        }
        if (digits.length < 10 || digits.length > 15) {
          showStatus(t('कृपया वैध १०–१५ अंकी मोबाईल क्रमांक प्रविष्ट करा.', 'Please enter a valid 10–15 digit mobile number.'), 'err');
          return;
        }
        if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
          showStatus(t('कृपया वैध ईमेल पत्ता प्रविष्ट करा किंवा रिकामा सोडा.', 'Please enter a valid email address or leave it blank.'), 'err');
          return;
        }
        if (message.trim().length < 5) {
          showStatus(t('कृपया आपला संदेश लिहा (किमान ५ अक्षरे).', 'Please enter a message (at least 5 characters).'), 'err');
          return;
        }
        if (!C.apiUrl) {
          showStatus(t('संपर्क सर्व्हर उपलब्ध नाही.', 'Contact server is not configured.'), 'err');
          return;
        }
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = t('पाठवत आहे...', 'Sending...');
        }
        fetch(C.apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            fn: 'submitContactMessage',
            args: [{
              name: name.trim(),
              mobile: mobile.trim(),
              email: email.trim(),
              topic: topic,
              message: message.trim(),
              website: website
            }]
          }),
          redirect: 'follow'
        }).then(function (r) { return r.json(); })
          .then(function (env) {
            const res = env && env.result ? env.result : env;
            if (res && res.success) {
              form.reset();
              showStatus(
                currentLang === 'en' ? (res.message || 'Thank you! Your message has been received.') : (res.messageMr || res.message || 'धन्यवाद! आपला संदेश प्राप्त झाला आहे.'),
                'ok'
              );
            } else {
              showStatus(
                currentLang === 'en' ? ((res && res.message) || 'Could not send message.') : ((res && res.messageMr) || (res && res.message) || 'संदेश पाठवता आला नाही.'),
                'err'
              );
            }
          }).catch(function () {
            showStatus(t('तांत्रिक त्रुटी आली. कृपया पुन्हा प्रयत्न करा.', 'Network error. Please try again.'), 'err');
          }).finally(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = t('संदेश पाठवा', 'Send Message');
            }
          });
      });
    }

    // Registration form (Country toggle, State/District/Taluka searchable dropdowns, +91/E.164 phone, pincode auto-fill, family members)
    const regForm = document.getElementById('reg-form');
    if (regForm && !regForm.dataset.bound) {
      regForm.dataset.bound = '1';
      const LOC = window.CVP_LOCATIONS || { states: [], maharashtraTalukas: {}, countries: [] };
      const indiaFields = document.getElementById('rf-india-fields');
      const intlFields = document.getElementById('rf-intl-fields');
      const stateSel = document.getElementById('rf-state');
      const distInput = document.getElementById('rf-district');
      const distList = document.getElementById('rf-district-list');
      const talukaInput = document.getElementById('rf-taluka');
      const talukaList = document.getElementById('rf-taluka-list');
      const talukaLbl = document.getElementById('rf-taluka-lbl');
      const pinInput = document.getElementById('rf-pincode');
      const pinHint = document.getElementById('rf-pin-hint');
      const intlCountryInput = document.getElementById('rf-intl-country');
      const intlCountryList = document.getElementById('rf-intl-country-list');
      const intlStateInput = document.getElementById('rf-intl-state');
      const intlCityInput = document.getElementById('rf-intl-city');
      const dialFixed = document.getElementById('rf-dial-fixed');
      const dialSelect = document.getElementById('rf-dial-code');
      const dialCustom = document.getElementById('rf-dial-custom');
      const mobileInput = document.getElementById('rf-mobile');
      const phoneHint = document.getElementById('rf-phone-hint');
      const extraList = document.getElementById('rf-extra-members');
      const addMemberBtn = document.getElementById('rf-add-member-btn');

      const getCountryMode = function () {
        const picked = regForm.querySelector('input[name="rf-country-type"]:checked');
        return picked && picked.value === 'other' ? 'other' : 'india';
      };

      const closeAllCombos = function () {
        [distList, talukaList, intlCountryList].forEach(function (l) {
          if (l) l.classList.add('hidden');
        });
      };

      const attachCombo = function (inputEl, listEl, getItems, onSelect, emptyText) {
        if (!inputEl || !listEl) return;
        const render = function (filter) {
          const q = String(filter || '').trim().toLowerCase();
          const items = getItems() || [];
          const matches = q
            ? items.filter(function (it) {
              return String(it.label || it).toLowerCase().indexOf(q) !== -1 ||
                String(it.sub || '').toLowerCase().indexOf(q) !== -1;
            })
            : items;
          listEl.innerHTML = '';
          if (!matches.length) {
            if (emptyText) {
              const emp = document.createElement('div');
              emp.className = 'rf-combo-empty';
              emp.textContent = emptyText;
              listEl.appendChild(emp);
            } else {
              listEl.classList.add('hidden');
              return;
            }
          } else {
            matches.slice(0, 80).forEach(function (it) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'rf-combo-item';
              const span = document.createElement('span');
              span.textContent = it.label !== undefined ? it.label : String(it);
              btn.appendChild(span);
              if (it.sub) {
                const sm = document.createElement('small');
                sm.textContent = it.sub;
                btn.appendChild(sm);
              }
              btn.addEventListener('mousedown', function (ev) {
                ev.preventDefault();
                inputEl.value = it.value !== undefined ? it.value : (it.label !== undefined ? it.label : String(it));
                listEl.classList.add('hidden');
                if (typeof onSelect === 'function') onSelect(it);
              });
              listEl.appendChild(btn);
            });
          }
          listEl.classList.remove('hidden');
        };
        inputEl.addEventListener('focus', function () {
          if ((getItems() || []).length) render(inputEl.value);
        });
        inputEl.addEventListener('input', function () {
          if ((getItems() || []).length) render(inputEl.value);
          else listEl.classList.add('hidden');
        });
        inputEl.addEventListener('blur', function () {
          setTimeout(function () { listEl.classList.add('hidden'); }, 150);
        });
      };

      // Populate States / UTs
      if (stateSel && Array.isArray(LOC.states)) {
        stateSel.innerHTML = '';
        LOC.states.forEach(function (st) {
          const opt = document.createElement('option');
          opt.value = st.en;
          opt.textContent = currentLang === 'en' ? st.en : (st.mr + ' (' + st.en + ')');
          stateSel.appendChild(opt);
        });
        stateSel.value = 'Maharashtra';
      }

      // Populate International Dial Codes
      if (dialSelect && Array.isArray(LOC.countries)) {
        dialSelect.innerHTML = '';
        const seenDial = {};
        LOC.countries.forEach(function (c) {
          if (seenDial[c.dial]) return;
          seenDial[c.dial] = true;
          const opt = document.createElement('option');
          opt.value = c.dial;
          opt.textContent = c.dial + ' (' + c.code + ')';
          dialSelect.appendChild(opt);
        });
        const customOpt = document.createElement('option');
        customOpt.value = 'custom';
        customOpt.textContent = 'Other (+...)';
        dialSelect.appendChild(customOpt);
        dialSelect.value = '+1';
        dialSelect.addEventListener('change', function () {
          if (dialCustom) dialCustom.classList.toggle('hidden', dialSelect.value !== 'custom');
          if (dialSelect.value === 'custom' && dialCustom) dialCustom.focus();
        });
      }

      const getCurrentStateDistricts = function () {
        const chosen = stateSel ? stateSel.value : 'Maharashtra';
        const match = (LOC.states || []).find(function (s) { return s.en === chosen; });
        return match ? match.districts : [];
      };

      const getCurrentTalukas = function () {
        const st = stateSel ? stateSel.value : '';
        const d = distInput ? distInput.value.trim() : '';
        if (st !== 'Maharashtra' || !d) return [];
        const exact = LOC.maharashtraTalukas[d];
        if (exact) return exact;
        const lower = d.toLowerCase();
        const foundKey = Object.keys(LOC.maharashtraTalukas).find(function (k) { return k.toLowerCase() === lower; });
        return foundKey ? LOC.maharashtraTalukas[foundKey] : [];
      };

      const updateTalukaHint = function () {
        const isMh = stateSel && stateSel.value === 'Maharashtra';
        if (talukaInput) {
          talukaInput.placeholder = isMh
            ? t('तालुका शोधा किंवा निवडा...', 'Search or select taluka...')
            : t('तालुका / शहर लिहा', 'Enter taluka or city');
        }
        if (talukaLbl) {
          talukaLbl.textContent = isMh ? t('तालुका *', 'Taluka *') : t('तालुका / शहर *', 'Taluka / City *');
        }
      };

      attachCombo(
        distInput,
        distList,
        function () { return getCurrentStateDistricts().map(function (d) { return { label: d, value: d }; }); },
        function () { if (talukaInput) talukaInput.value = ''; },
        t('जुळणारा जिल्हा नाही — स्वतःचे नाव लिहू शकता', 'No match — you can type manually')
      );
      attachCombo(
        talukaInput,
        talukaList,
        function () { return getCurrentTalukas().map(function (tk) { return { label: tk, value: tk }; }); },
        null,
        null
      );
      attachCombo(
        intlCountryInput,
        intlCountryList,
        function () {
          return (LOC.countries || []).map(function (c) {
            return { label: c.name, value: c.name, sub: c.dial, dial: c.dial };
          });
        },
        function (it) {
          if (dialSelect && it.dial) {
            dialSelect.value = it.dial;
            if (dialCustom) dialCustom.classList.add('hidden');
          }
        },
        t('देश आढळला नाही — स्वतःचे नाव लिहा', 'Country not listed — type manually')
      );

      if (stateSel) {
        stateSel.addEventListener('change', function () {
          if (distInput) distInput.value = '';
          if (talukaInput) talukaInput.value = '';
          updateTalukaHint();
        });
      }

      // Clean pasted Indian +91 / leading 0 automatically
      if (mobileInput) {
        mobileInput.addEventListener('input', function () {
          if (getCountryMode() === 'india') {
            let d = mobileInput.value.replace(/\D+/g, '');
            if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
            else if (d.length === 11 && d.indexOf('0') === 0) d = d.slice(1);
            mobileInput.value = d.slice(0, 10);
          } else {
            mobileInput.value = mobileInput.value.replace(/[^\d]/g, '').slice(0, 14);
          }
        });
      }

      // Smart Suggestion #1: Indian Pincode Auto-fill (graceful offline fallback)
      let pinTimer = null;
      let pinReqSeq = 0;
      if (pinInput) {
        pinInput.addEventListener('input', function () {
          const digits = pinInput.value.replace(/\D+/g, '').slice(0, 6);
          pinInput.value = digits;
          clearTimeout(pinTimer);
          pinReqSeq += 1;
          if (digits.length < 6) {
            if (pinHint) { pinHint.textContent = ''; pinHint.className = 'rf-hint'; }
            return;
          }
          if (pinHint) {
            pinHint.textContent = t('पिनकोडवरून जिल्हा शोधत आहे...', 'Looking up pincode...');
            pinHint.className = 'rf-hint';
          }
          const reqId = pinReqSeq;
          pinTimer = setTimeout(function () {
            fetch('https://api.postalpincode.in/pincode/' + digits)
              .then(function (r) { return r.json(); })
              .then(function (arr) {
                if (reqId !== pinReqSeq) return;
                const info = Array.isArray(arr) && arr[0];
                const po = info && info.Status === 'Success' && Array.isArray(info.PostOffice) && info.PostOffice[0];
                if (!po) {
                  if (pinHint) { pinHint.textContent = t('पिनकोड आढळला नाही — राज्य व जिल्हा स्वतः निवडा.', 'Pincode not found — pick State & District below.'); pinHint.className = 'rf-hint err'; }
                  return;
                }
                if (stateSel && po.State) {
                  const stLower = String(po.State).toLowerCase();
                  const stMatch = (LOC.states || []).find(function (s) {
                    return s.en.toLowerCase() === stLower || stLower.indexOf(s.en.toLowerCase()) !== -1;
                  });
                  if (stMatch) {
                    stateSel.value = stMatch.en;
                    updateTalukaHint();
                  }
                }
                if (distInput && po.District) {
                  const dRaw = String(po.District).trim();
                  const dMap = { 'Ahmadnagar': 'Ahilyanagar (Ahmednagar)', 'Ahmednagar': 'Ahilyanagar (Ahmednagar)', 'Aurangabad': 'Chhatrapati Sambhajinagar (Aurangabad)', 'Osmanabad': 'Dharashiv (Osmanabad)' };
                  distInput.value = dMap[dRaw] || dRaw;
                }
                if (talukaInput && po.Block && po.Block !== 'NA' && !talukaInput.value) {
                  talukaInput.value = String(po.Block).trim();
                }
                if (pinHint) {
                  pinHint.textContent = t('पिनकोडवरून भरले: ', 'Auto-filled: ') + [po.District, po.State].filter(Boolean).join(', ');
                  pinHint.className = 'rf-hint ok';
                }
              })
              .catch(function () {
                if (pinHint) { pinHint.textContent = t('ऑटो-फिल उपलब्ध नाही — खाली राज्य व जिल्हा निवडा.', 'Auto-fill unavailable — choose State & District below.'); pinHint.className = 'rf-hint'; }
              });
          }, 300);
        });
      }

      const syncCountryMode = function () {
        const isIndia = getCountryMode() === 'india';
        if (indiaFields) indiaFields.classList.toggle('hidden', !isIndia);
        if (intlFields) intlFields.classList.toggle('hidden', isIndia);
        if (dialFixed) dialFixed.classList.toggle('hidden', !isIndia);
        if (dialSelect) dialSelect.classList.toggle('hidden', isIndia);
        if (dialCustom) dialCustom.classList.toggle('hidden', isIndia || (dialSelect && dialSelect.value !== 'custom'));
        if (mobileInput) {
          mobileInput.placeholder = isIndia ? '9876543210' : '4155551234';
          mobileInput.maxLength = isIndia ? 10 : 14;
        }
        if (phoneHint) {
          phoneHint.textContent = isIndia
            ? t('१०-अंकी भारतीय मोबाईल क्रमांक टाका (+91 आपोआप जोडले जाते).', 'Enter 10-digit Indian mobile number (+91 is added automatically).')
            : t('देश कोड निवडून उरलेले अंक टाका (एकूण १०–१५ अंक).', 'Select country code and enter local digits (10–15 digits total).');
        }
        closeAllCombos();
        updateTalukaHint();
      };
      regForm.querySelectorAll('input[name="rf-country-type"]').forEach(function (radio) {
        radio.addEventListener('change', syncCountryMode);
      });
      syncCountryMode();

      // Smart Suggestion #7: Dynamic Family Member Cards
      let memberSeq = 0;
      const addExtraMember = function () {
        if (!extraList) return;
        const count = extraList.querySelectorAll('.rf-member-card').length;
        if (count >= 9) return;
        memberSeq++;
        const card = document.createElement('div');
        card.className = 'rf-member-card';
        card.dataset.mid = String(memberSeq);

        const head = document.createElement('div');
        head.className = 'rf-member-head';
        const title = document.createElement('span');
        title.className = 'rf-member-title';
        title.textContent = t('कुटुंबातील सदस्य #', 'Family Member #') + (count + 2);
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'rf-member-rm';
        rm.textContent = t('काढा', 'Remove');
        rm.addEventListener('click', function () {
          card.remove();
          extraList.querySelectorAll('.rf-member-title').forEach(function (el, idx) {
            el.textContent = t('कुटुंबातील सदस्य #', 'Family Member #') + (idx + 2);
          });
        });
        head.appendChild(title);
        head.appendChild(rm);
        card.appendChild(head);

        const grid = document.createElement('div');
        grid.className = 'contact-form-row';
        const nf = document.createElement('div');
        nf.className = 'contact-field';
        const nl = document.createElement('label');
        nl.textContent = t('पूर्ण नाव *', 'Full Name *');
        const ni = document.createElement('input');
        ni.type = 'text';
        ni.className = 'input rf-mem-name';
        ni.maxLength = 100;
        ni.placeholder = t('सदस्याचे पूर्ण नाव', 'Member full name');
        nf.appendChild(nl);
        nf.appendChild(ni);

        const mf = document.createElement('div');
        mf.className = 'contact-field';
        const ml = document.createElement('label');
        ml.textContent = t('स्वतंत्र मोबाईल (ऐच्छिक)', 'Separate Mobile (optional)');
        const mi = document.createElement('input');
        mi.type = 'tel';
        mi.inputMode = 'numeric';
        mi.className = 'input rf-mem-mobile';
        mi.maxLength = 14;
        mi.placeholder = t('रिकामा सोडल्यास मुख्य नंबर वापरला जाईल', 'Uses primary number if blank');
        mf.appendChild(ml);
        mf.appendChild(mi);

        grid.appendChild(nf);
        grid.appendChild(mf);
        card.appendChild(grid);

        const srvWrap = document.createElement('div');
        srvWrap.className = 'chk-grid rf-mem-services' + (regForm.dataset.regMode === 'event' ? ' hidden' : '');
        ['श्री ललिता सहस्त्रनाम स्तोत्र', 'श्री दुर्गा सप्तश्लोकी स्तोत्र', 'महामंत्र नामस्मरण'].forEach(function (valStr, idx) {
          const lbl = document.createElement('label');
          lbl.className = 'chk-pill';
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.className = 'rf-mem-service';
          cb.value = valStr;
          const sp = document.createElement('span');
          const enLabels = ['Shri Lalita Sahasranama Stotra', 'Shri Durga Saptashloki Stotra', 'Mahamantra Chanting'];
          sp.textContent = currentLang === 'en' ? enLabels[idx] : valStr;
          lbl.appendChild(cb);
          lbl.appendChild(sp);
          srvWrap.appendChild(lbl);
        });
        card.appendChild(srvWrap);
        extraList.appendChild(card);
        ni.focus();
      };
      if (addMemberBtn) addMemberBtn.addEventListener('click', addExtraMember);

      regForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const statusEl = document.getElementById('rf-status');
        const waBox = document.getElementById('rf-wa-box');
        const submitBtn = document.getElementById('rf-submit-btn');
        const showRegStatus = function (msg, kind) {
          if (!statusEl) return;
          statusEl.textContent = msg;
          statusEl.className = 'contact-status ' + (kind === 'ok' ? 'ok' : 'err');
        };
        const val = function (id) { return String((document.getElementById(id) || {}).value || '').trim(); };
        const isIndia = getCountryMode() === 'india';
        const name = val('rf-name');
        const gotra = val('rf-gotra');
        const pincode = isIndia ? val('rf-pincode').replace(/\D+/g, '') : '';
        const state = isIndia ? (stateSel ? stateSel.value : '') : val('rf-intl-state');
        const district = isIndia ? val('rf-district') : val('rf-intl-city');
        const taluka = isIndia ? val('rf-taluka') : '';
        const country = isIndia ? 'भारत' : val('rf-intl-country');
        const address = val('rf-address');
        const dialCode = isIndia
          ? '+91'
          : (dialSelect && dialSelect.value === 'custom'
            ? ('+' + val('rf-dial-custom').replace(/\D+/g, ''))
            : (dialSelect ? dialSelect.value : '+1'));
        const mobileRaw = val('rf-mobile').replace(/\D+/g, '');
        const email = val('rf-email');
        const website = val('rf-website');
        const services = regForm.dataset.regMode === 'event'
          ? []
          : Array.from(regForm.querySelectorAll('input[name="rf-service"]:checked')).map(function (el) { return el.value; });

        if (waBox) waBox.classList.add('hidden');
        if (name.length < 2) { showRegStatus(t('कृपया आपले पूर्ण नाव प्रविष्ट करा.', 'Please enter your full name.'), 'err'); return; }
        if (!country) { showRegStatus(t('कृपया देश निवडा किंवा लिहा.', 'Please select or enter your country.'), 'err'); return; }
        if (!state || !district || (isIndia && !taluka) || address.length < 4) {
          showRegStatus(t('कृपया राज्य, जिल्हा, तालुका/शहर आणि पूर्ण पत्ता भरा.', 'Please fill state, district, taluka/city, and full address.'), 'err');
          return;
        }
        if (isIndia && pincode && !/^\d{6}$/.test(pincode)) {
          showRegStatus(t('कृपया वैध ६-अंकी पिनकोड भरा किंवा रिकामा सोडा.', 'Please enter a valid 6-digit pincode or leave it blank.'), 'err');
          return;
        }
        if (isIndia && !/^[6-9]\d{9}$/.test(mobileRaw)) {
          showRegStatus(t('कृपया वैध १०-अंकी भारतीय मोबाईल क्रमांक प्रविष्ट करा.', 'Please enter a valid 10-digit Indian mobile number.'), 'err');
          return;
        }
        if (!isIndia) {
          const totalDigits = dialCode.replace(/\D+/g, '') + mobileRaw;
          if (!/^\+\d{1,4}$/.test(dialCode) || totalDigits.length < 10 || totalDigits.length > 15) {
            showRegStatus(t('कृपया वैध देश कोड व संपर्क क्रमांक (एकूण १०–१५ अंक) प्रविष्ट करा.', 'Please enter a valid country dial code and number (10–15 digits total).'), 'err');
            return;
          }
        }
        if (regForm.dataset.regMode !== 'event' && !services.length) { showRegStatus(t('कृपया किमान एक पारायण सेवा निवडा.', 'Please select at least one Parayan seva.'), 'err'); return; }
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showRegStatus(t('कृपया वैध ईमेल पत्ता प्रविष्ट करा किंवा रिकामा सोडा.', 'Please enter a valid email address or leave it blank.'), 'err'); return; }

        // Gather primary + any added family members (Parayan mode only)
        const members = [{ name: name, gotra: gotra, mobile: mobileRaw, dialCode: dialCode, services: services }];
        const extraCards = (regForm.dataset.regMode !== 'event' && extraList) ? Array.from(extraList.querySelectorAll('.rf-member-card')) : [];
        for (let i = 0; i < extraCards.length; i++) {
          const card = extraCards[i];
          const mName = String((card.querySelector('.rf-mem-name') || {}).value || '').trim();
          let mMob = String((card.querySelector('.rf-mem-mobile') || {}).value || '').replace(/\D+/g, '');
          if (isIndia) {
            if (mMob.length === 12 && mMob.indexOf('91') === 0) mMob = mMob.slice(2);
            else if (mMob.length === 11 && mMob.indexOf('0') === 0) mMob = mMob.slice(1);
          }
          const mSrvs = Array.from(card.querySelectorAll('.rf-mem-service:checked')).map(function (cb) { return cb.value; });
          if (mName.length < 2) {
            showRegStatus(t('कृपया कुटुंबातील सदस्य #' + (i + 2) + ' चे पूर्ण नाव भरा किंवा तो काढा.', 'Please enter full name for Family Member #' + (i + 2) + ' or remove it.'), 'err');
            return;
          }
          if (mMob && isIndia && !/^[6-9]\d{9}$/.test(mMob)) {
            showRegStatus(t('कृपया ' + mName + ' साठी वैध १०-अंकी मोबाईल क्रमांक भरा.', 'Please enter a valid 10-digit mobile for ' + mName + '.'), 'err');
            return;
          }
          if (mMob && !isIndia && (mMob.length < 7 || mMob.length > 15)) {
            showRegStatus(t('कृपया ' + mName + ' साठी वैध मोबाईल क्रमांक भरा (७–१५ अंक).', 'Please enter a valid mobile number (7–15 digits) for ' + mName + '.'), 'err');
            return;
          }
          members.push({
            name: mName,
            gotra: gotra,
            mobile: mMob || mobileRaw,
            dialCode: dialCode,
            services: mSrvs.length ? mSrvs : services
          });
        }

        if (!C.apiUrl) { showRegStatus(t('नोंदणी सर्व्हर उपलब्ध नाही.', 'Registration server is not configured.'), 'err'); return; }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = t('नोंदणी पाठवत आहे...', 'Submitting...');
        }
        fetch(C.apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            fn: regForm.dataset.regMode === 'event' ? 'submitEventRegistration' : 'submitRegistration',
            args: [{
              name: name,
              gotra: gotra,
              state: state,
              district: district,
              taluka: taluka,
              pincode: pincode,
              address: address,
              country: country,
              dialCode: dialCode,
              mobile: mobileRaw,
              services: services,
              members: members,
              email: email,
              website: website
            }]
          }),
          redirect: 'follow'
        }).then(function (r) { return r.json(); })
          .then(function (env) {
            const res = env && env.result ? env.result : env;
            if (res && res.success) {
              regForm.reset();
              if (stateSel) stateSel.value = 'Maharashtra';
              if (extraList) extraList.innerHTML = '';
              if (pinHint) { pinHint.textContent = ''; pinHint.className = 'rf-hint'; }
              syncCountryMode();
              showRegStatus(
                currentLang === 'en' ? (res.message || 'Registration complete!') : (res.messageMr || res.message || 'नोंदणी पूर्ण झाली आहे!'),
                'ok'
              );
              if (waBox) {
                const grpUrl = safeUrl(ct.parayanWhatsappGroupUrl);
                waBox.innerHTML = '';
                if (res.refId) {
                  const refPill = document.createElement('span');
                  refPill.className = 'rf-ref-pill notranslate';
                  refPill.textContent = t('संदर्भ क्रमांक: ', 'Reference ID: ') + res.refId;
                  waBox.appendChild(refPill);
                }
                const p = document.createElement('p');
                if (regForm.dataset.regMode === 'event') {
                  p.textContent = t('या कार्यक्रमासाठी तुमची नोंदणी जतन झाली आहे. पुढील सूचना समन्वयकांकडून लवकरच मिळतील.', 'Your event registration has been recorded. Our coordinator will share further details shortly.');
                  waBox.appendChild(p);
                } else if (grpUrl) {
                  p.textContent = t('खालील बटनावर क्लिक करून WhatsApp ग्रुपमध्ये सहभागी व्हा. ग्रुपमधील संदेश व सूचना पूर्ण वाचून मान्य करा.', 'Tap below to join the WhatsApp group and review the welcome guidelines.');
                  const a = document.createElement('a');
                  a.href = grpUrl;
                  a.target = '_blank';
                  a.rel = 'noopener noreferrer';
                  a.className = 'btn reg-wa-btn';
                  a.textContent = t('WhatsApp ग्रुपमध्ये सहभागी व्हा', 'Join WhatsApp Group');
                  waBox.appendChild(p);
                  waBox.appendChild(a);
                } else {
                  p.textContent = t('आमचे समन्वयक लवकरच तुम्हाला WhatsApp ग्रुप लिंक व सूचना पाठवतील. मदतीसाठी +91 97664 13525 वर संपर्क साधा.', 'Our coordinator will share the WhatsApp group link shortly. For help, call +91 97664 13525.');
                  waBox.appendChild(p);
                }
                waBox.classList.remove('hidden');
              }
            } else {
              if (res && res.closed) {
                if (regForm.dataset.regMode === 'event') {
                  try { localStorage.setItem('cvp_event_reg_open', '0'); } catch (e) {}
                } else {
                  try { localStorage.setItem('cvp_reg_open', '0'); } catch (e) {}
                }
                renderChrome();
                applyRegisterPageState(true);
                return;
              }
              showRegStatus(
                currentLang === 'en' ? ((res && res.message) || 'Could not submit registration.') : ((res && res.messageMr) || (res && res.message) || 'नोंदणी सबमिट करता आली नाही.'),
                'err'
              );
            }
          }).catch(function () {
            showRegStatus(t('तांत्रिक त्रुटी आली. कृपया पुन्हा प्रयत्न करा.', 'Network error. Please try again.'), 'err');
          }).finally(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = t('नोंदणी सबमिट करा', 'Submit Registration');
            }
          });
      });
    }
  }

  function syncCounterPrefs() {
    const frame = document.getElementById('counter-iframe');
    if (!frame || !frame.contentWindow) return;
    const targetOrigin = /^https?:/i.test(window.location && window.location.origin || '')
      ? window.location.origin
      : '*';
    try {
      frame.contentWindow.postMessage({
        type: 'cvp-prefs',
        lang: currentLang,
        largeText: document.body.classList.contains('large-text')
      }, targetOrigin);
    } catch (e) {}
  }

  let counterBound = false;
  function renderCounter() {
    const frame = document.getElementById('counter-iframe');
    const link = document.getElementById('counter-direct-link');
    const url = safeUrl(C.counterUrl) || './app/index.html';
    const embedUrl = url + (url.indexOf('?') === -1 ? '?' : '&') + 'embed=1';
    if (frame && !frame.getAttribute('src')) frame.setAttribute('src', embedUrl);
    if (link) link.href = url;
    if (frame && !counterBound) {
      counterBound = true;
      frame.addEventListener('load', syncCounterPrefs);
      window.addEventListener('message', function (ev) {
        if (!ev || ev.source !== frame.contentWindow || !ev.data) return;
        const myOrigin = (window.location && window.location.origin) || '';
        if (/^https?:/i.test(myOrigin) && ev.origin !== myOrigin) return;
        if (ev.data.type === 'cvp-embed-height') {
          const h = parseInt(ev.data.height, 10);
          if (!isNaN(h) && h > 0) {
            frame.style.height = Math.min(14000, Math.max(480, h)) + 'px';
          }
        } else if (ev.data.type === 'cvp-scroll-top') {
          const top = Math.max(0, frame.getBoundingClientRect().top + window.scrollY - 96);
          window.scrollTo({ top: top, behavior: 'smooth' });
        }
      });
    }
    syncCounterPrefs();
  }

  function renderPageContent() {
    const page = activePage();
    if (page === 'index.html' || page === '') renderHome();
    else if (page === 'about.html') renderAbout();
    else if (page === 'guru-parampara.html') renderGuruParampara();
    else if (page === 'upasana.html') renderUpasana();
    else if (page === 'events.html') {
      renderEvents();
      syncEventsRegCta();
    }
    else if (page === 'blog.html') renderBlogPage();
    else if (page === 'gallery.html') renderGalleryPage();
    else if (page === 'resources.html') renderResources();
    else if (page === 'contact.html') renderContact();
    else if (page === 'register.html') {
      renderContact();
      applyRegisterPageState(false);
    }
    else if (page === 'counter.html') renderCounter();
  }

  function initMotion() {
    if (!document.getElementById('scroll-progress')) {
      const bar = document.createElement('div');
      bar.id = 'scroll-progress';
      bar.className = 'scroll-progress';
      document.body.appendChild(bar);

      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.id = 'top-btn';
      topBtn.className = 'top-btn';
      topBtn.setAttribute('aria-label', 'Back to top');
      topBtn.textContent = '↑';
      topBtn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
      document.body.appendChild(topBtn);

      let ticking = false;
      window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          const doc = document.documentElement;
          const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
          bar.style.transform = 'scaleX(' + Math.min(1, window.scrollY / max) + ')';
          topBtn.classList.toggle('show', window.scrollY > 320);
          document.body.classList.toggle('scrolled', window.scrollY > 56);
          ticking = false;
        });
      }, { passive: true });
    }

    if (typeof IntersectionObserver !== 'function') return;
    document.documentElement.classList.add('motion-ready');
    const targets = document.querySelectorAll('.section-head, .split, .pathway-card, .kpi-card, .quote-block, .event-row, .lineage-node, .social-card, .card');
    const io = new IntersectionObserver(function (entries) {
      let idx = 0;
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          const el = entry.target;
          el.style.transitionDelay = Math.min(idx * 55, 220) + 'ms';
          idx++;
          el.classList.add('is-visible');
          io.unobserve(el);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
    targets.forEach(function (el) {
      el.classList.add('reveal');
      io.observe(el);
    });
  }

  function hydrateLiveData() {
    if (!C.apiUrl || typeof fetch !== 'function') return;
    const sep = C.apiUrl.indexOf('?') === -1 ? '?' : '&';
    fetch(C.apiUrl + sep + 'api=boot', { method: 'GET', redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        const boot = d && d.success && d.boot ? d.boot : null;
        if (!boot) {
          if (activePage() === 'register.html') applyRegisterPageState(true);
          return;
        }
        if (boot.announcementText) liveAnnouncement = boot.announcementText;
        if (typeof boot.registrationOpen === 'boolean') safeSet('cvp_reg_open', boot.registrationOpen ? '1' : '0');
        if (typeof boot.eventRegOpen === 'boolean') safeSet('cvp_event_reg_open', boot.eventRegOpen ? '1' : '0');
        if (typeof boot.eventRegTitleMr === 'string') safeSet('cvp_event_reg_title_mr', boot.eventRegTitleMr);
        if (typeof boot.eventRegTitleEn === 'string') safeSet('cvp_event_reg_title_en', boot.eventRegTitleEn);
        renderChrome();
        const curPage = activePage();
        if (curPage === 'events.html') syncEventsRegCta();
        if (curPage === 'register.html') applyRegisterPageState(true);
      }).catch(function () {
        if (activePage() === 'register.html') applyRegisterPageState(true);
      });

    const page = activePage();
    if (page === 'index.html' || page === '' || page === 'upasana.html') {
      fetch(C.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn: 'getProgressData', args: ['all', currentLang] }),
        redirect: 'follow'
      }).then(function (r) { return r.json(); })
        .then(function (env) {
          if (env && env.success !== false && env.result && env.result.success) {
            liveProgress = env.result;
            renderPageContent();
          }
        }).catch(function () {});
    }

    if (page === 'index.html' || page === '' || page === 'blog.html') {
      fetch(C.apiUrl + sep + 'api=blogs', { method: 'GET', redirect: 'follow' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          blogsReady = true;
          if (d && d.success && Array.isArray(d.posts) && d.posts.length) {
            liveBlogs = d.posts;
            try { safeSet(BLOG_CACHE_KEY, JSON.stringify(d.posts)); } catch (e) {}
          } else if (!liveBlogs.length) {
            liveBlogs = Array.isArray(C.blogs) ? C.blogs.slice() : [];
          }
          renderPageContent();
          maybeOpenDeepLinkedBlog();
        }).catch(function () {
          blogsReady = true;
          if (!liveBlogs.length) liveBlogs = Array.isArray(C.blogs) ? C.blogs.slice() : [];
          renderPageContent();
          maybeOpenDeepLinkedBlog();
        });
    }

    if (page === 'index.html' || page === '' || page === 'events.html') {
      fetch(C.apiUrl + sep + 'api=events', { method: 'GET', redirect: 'follow' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          eventsReady = true;
          if (d && d.success && Array.isArray(d.events)) {
            liveEvents = d.events;
            try { safeSet(EVENTS_CACHE_KEY, JSON.stringify(d.events)); } catch (e) {}
          } else if (!liveEvents.length) {
            liveEvents = Array.isArray(C.events) ? C.events.slice() : [];
          }
          renderPageContent();
        }).catch(function () {
          eventsReady = true;
          if (!liveEvents.length) liveEvents = Array.isArray(C.events) ? C.events.slice() : [];
          renderPageContent();
        });
    }
    if (page === 'gallery.html') {
      fetch(C.apiUrl + sep + 'api=gallery', { method: 'GET', redirect: 'follow' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          galleryReady = true;
          if (d && d.success && Array.isArray(d.items) && d.items.length) {
            liveGallery = d.items;
            try { safeSet(GAL_CACHE_KEY, JSON.stringify(d.items)); } catch (e) {}
          } else if (!liveGallery.length) {
            liveGallery = Array.isArray(C.gallery) ? C.gallery.slice() : [];
          }
          renderPageContent();
        }).catch(function () {
          galleryReady = true;
          if (!liveGallery.length) liveGallery = Array.isArray(C.gallery) ? C.gallery.slice() : [];
          renderPageContent();
        });
    }
  }

  function syncEventsRegCta() {
    const wrap = document.getElementById('events-reg-cta');
    const btn = document.getElementById('events-reg-cta-btn');
    if (!wrap || !btn) return;
    const av = getRegAvailability();
    wrap.classList.toggle('hidden', !av.eventOpen);
    if (av.eventOpen) {
      const label = currentLang === 'en'
        ? ((av.eventTitleEn || av.eventTitleMr) ? (av.eventTitleEn || av.eventTitleMr) + ' — Register →' : 'Event Registration →')
        : ((av.eventTitleMr || av.eventTitleEn) ? (av.eventTitleMr || av.eventTitleEn) + ' — नोंदणी करा →' : 'विशेष कार्यक्रम नोंदणी →');
      btn.textContent = label;
    }
  }

  function setRegisterMode(mode) {
    const regForm = document.getElementById('reg-form');
    const tabP = document.getElementById('reg-tab-parayan');
    const tabE = document.getElementById('reg-tab-event');
    const overline = document.getElementById('reg-overline');
    const heading = document.getElementById('reg-heading');
    const notice = document.getElementById('reg-parayan-notice');
    const srvField = document.getElementById('reg-services-field');
    const famBox = document.getElementById('reg-family-box');
    const privacy = document.getElementById('reg-privacy-note');
    const av = getRegAvailability();
    const isEv = mode === 'event';
    if (regForm) regForm.dataset.regMode = isEv ? 'event' : 'parayan';
    if (srvField) srvField.classList.toggle('hidden', isEv);
    if (famBox) famBox.classList.toggle('hidden', isEv);
    document.querySelectorAll('#rf-extra-members .rf-mem-services').forEach(function (el) { el.classList.toggle('hidden', isEv); });
    if (tabP) { tabP.classList.toggle('active', !isEv); tabP.setAttribute('aria-selected', isEv ? 'false' : 'true'); }
    if (tabE) { tabE.classList.toggle('active', isEv); tabE.setAttribute('aria-selected', isEv ? 'true' : 'false'); }
    const evTitle = currentLang === 'en'
      ? (av.eventTitleEn || av.eventTitleMr || 'Event Registration')
      : (av.eventTitleMr || av.eventTitleEn || 'विशेष कार्यक्रम नोंदणी');
    if (tabE) tabE.textContent = evTitle;
    if (overline) overline.textContent = isEv ? t('विशेष कार्यक्रम नोंदणी', 'Special Event Registration') : t('नवीन साधक सहभाग', 'New Sadhak Registration');
    if (heading) heading.textContent = isEv ? evTitle : t('पारायण नाव नोंदणी', 'Parayan Registration');
    if (notice) notice.classList.toggle('hidden', isEv);
    if (privacy) privacy.textContent = isEv
      ? t('आपली माहिती फक्त कार्यक्रम समन्वयासाठीच वापरली जाईल.', 'Your details are used strictly for event coordination.')
      : t('आपली माहिती फक्त पारायण समन्वयासाठीच वापरली जाईल.', 'Your details are used strictly for Parayan coordination.');
  }

  function applyRegisterPageState(fromLiveBoot) {
    const card = document.getElementById('register-card');
    const tabsBar = document.getElementById('reg-mode-tabs');
    const tabP = document.getElementById('reg-tab-parayan');
    const tabE = document.getElementById('reg-tab-event');
    if (!card) return;
    const av = getRegAvailability();
    if (!av.parayanOpen && !av.eventOpen) {
      card.classList.add('hidden');
      if (fromLiveBoot) window.location.replace('./index.html');
      return;
    }
    card.classList.remove('hidden');
    if (tabsBar) tabsBar.classList.toggle('hidden', !(av.parayanOpen && av.eventOpen));
    if (tabP && !tabP.dataset.bound) {
      tabP.dataset.bound = '1';
      tabP.addEventListener('click', function () { setRegisterMode('parayan'); });
    }
    if (tabE && !tabE.dataset.bound) {
      tabE.dataset.bound = '1';
      tabE.addEventListener('click', function () { setRegisterMode('event'); });
    }
    const wantEvent = /[?&]tab=event(?:&|$)/i.test(window.location.search || '');
    const curForm = document.getElementById('reg-form');
    const curMode = curForm ? curForm.dataset.regMode : '';
    let nextMode = 'parayan';
    if (av.parayanOpen && av.eventOpen) {
      nextMode = (curMode === 'event' || curMode === 'parayan') ? curMode : (wantEvent ? 'event' : 'parayan');
    } else if (av.eventOpen) {
      nextMode = 'event';
    }
    setRegisterMode(nextMode);
  }

  /* ---- Option A: GDPR-Safe Lazy Google Translate (EN -> target) ---- */
  const TR_LANGS = [
    ['mr', 'मराठी (Original)'], ['en', 'English'],
    ['ta', 'தமிழ் (Tamil)'], ['te', 'తెలుగు (Telugu)'], ['ml', 'മലയാളം (Malayalam)'],
    ['kn', 'ಕನ್ನಡ (Kannada)'], ['gom', 'कोंकणी (Konkani)'], ['tcy', 'ತುಳು (Tulu)'],
    ['sa', 'संस्कृतम् (Sanskrit)'], ['hi', 'हिन्दी (Hindi)'], ['gu', 'ગુજરાતી (Gujarati)'],
    ['bn', 'বাংলা (Bengali)'], ['or', 'ଓଡ଼ିଆ (Odia)'],
    ['de', 'Deutsch (German)'], ['ru', 'Русский (Russian)'], ['fr', 'Français (French)'],
    ['es', 'Español (Spanish)'], ['ja', '日本語 (Japanese)']
  ];
  let gtLoading = false;
  let gtPendingLang = '';

  function clearGoogTransCookie() {
    const exp = 'expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/';
    document.cookie = 'googtrans=; ' + exp;
    const h = window.location.hostname || '';
    if (h.indexOf('.') !== -1) {
      const parts = h.split('.');
      for (let i = 0; i < parts.length - 1; i++) {
        document.cookie = 'googtrans=; ' + exp + '; domain=.' + parts.slice(i).join('.');
      }
    }
  }

  function applyGoogleTranslateLang(code) {
    if (code === 'mr' || code === 'en') {
      clearGoogTransCookie();
      setLang(code);
      if (document.querySelector('.goog-te-combo')) window.location.reload();
      return;
    }
    if (currentLang !== 'en') setLang('en');
    document.cookie = 'googtrans=/en/' + code + '; path=/';
    const trigger = function () {
      const sel = document.querySelector('.goog-te-combo');
      if (sel) { sel.value = code; sel.dispatchEvent(new Event('change')); return true; }
      return false;
    };
    if (trigger()) return;
    gtPendingLang = code;
    if (gtLoading) return;
    gtLoading = true;
    let holder = document.getElementById('google_translate_element');
    if (!holder) {
      holder = document.createElement('div');
      holder.id = 'google_translate_element';
      holder.style.display = 'none';
      document.body.appendChild(holder);
    }
    window.cvpGoogleTranslateInit = function () {
      if (window.google && window.google.translate) {
        new window.google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'google_translate_element');
        let tries = 0;
        const poll = setInterval(function () {
          tries++;
          if (gtPendingLang && trigger()) { gtPendingLang = ''; clearInterval(poll); }
          else if (tries > 25) clearInterval(poll);
        }, 180);
      }
    };
    const sc = document.createElement('script');
    sc.src = 'https://translate.google.com/translate_a/element.js?cb=cvpGoogleTranslateInit';
    sc.async = true;
    sc.onerror = function () { gtLoading = false; gtPendingLang = ''; };
    document.head.appendChild(sc);
  }

  function initTranslateControl() {
    const btn = document.getElementById('site-tr-btn');
    const menu = document.getElementById('site-tr-menu');
    if (btn && menu && !btn.dataset.bound) {
      btn.dataset.bound = '1';
      menu.innerHTML = TR_LANGS.map(function (item) {
        return '<button type="button" class="tr-item" role="menuitem" data-tr-code="' + item[0] + '">' + escapeHtml(item[1]) + '</button>';
      }).join('');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const open = !menu.classList.toggle('hidden');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      menu.querySelectorAll('.tr-item').forEach(function (it) {
        it.addEventListener('click', function () {
          menu.classList.add('hidden');
          btn.setAttribute('aria-expanded', 'false');
          safeSet('cvp_tr_dismissed', '1');
          applyGoogleTranslateLang(it.dataset.trCode);
        });
      });
      if (!window._cvpTrDocBound) {
        window._cvpTrDocBound = true;
        document.addEventListener('click', function () {
          const curMenu = document.getElementById('site-tr-menu');
          const curBtn = document.getElementById('site-tr-btn');
          if (curMenu && !curMenu.classList.contains('hidden')) {
            curMenu.classList.add('hidden');
            if (curBtn) curBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }
    }
    // Dismissible prompt for foreign browser locales (GDPR-safe: zero external call until clicked)
    if (!safeGet(LANG_KEY) && safeGet('cvp_tr_dismissed') !== '1' && !document.getElementById('site-tr-prompt')) {
      const navLang = String((navigator.language || '').slice(0, 2)).toLowerCase();
      const match = TR_LANGS.find(function (l) { return l[0] === navLang && ['mr', 'en', 'hi', 'gu', 'kn', 'bn', 'or', 'sa'].indexOf(navLang) === -1; });
      if (match) {
        const bar = document.createElement('div');
        bar.id = 'site-tr-prompt';
        bar.className = 'tr-prompt notranslate';
        bar.innerHTML = '<div class="container tr-prompt-inner"><span>Read this page in <strong>' + escapeHtml(match[1]) + '</strong>?</span>' +
          '<div style="display:flex;gap:8px;"><button type="button" id="tr-prompt-yes" class="mini-btn" style="background:var(--color-primary);color:#fff;border-color:var(--color-primary);">Translate</button>' +
          '<button type="button" id="tr-prompt-no" class="mini-btn" aria-label="Dismiss">✕</button></div></div>';
        const hdr = document.getElementById('site-header');
        if (hdr && hdr.parentNode) hdr.parentNode.insertBefore(bar, hdr.nextSibling);
        const yes = document.getElementById('tr-prompt-yes');
        const no = document.getElementById('tr-prompt-no');
        if (yes) yes.addEventListener('click', function () { bar.remove(); safeSet('cvp_tr_dismissed', '1'); applyGoogleTranslateLang(match[0]); });
        if (no) no.addEventListener('click', function () { bar.remove(); safeSet('cvp_tr_dismissed', '1'); });
      }
    }
  }

  /* ---- All-Pages Mahamantra Loop Pill (resume position + anti-overlap) ---- */
  function initHomepageMantraAudio() {
    if (document.getElementById('mantra-pill')) return;
    const prefOn = safeGet('cvp_mantra_pref') === '1';
    const audio = document.createElement('audio');
    audio.id = 'mantra-audio';
    audio.src = './assets/audio/mahamantra.mp3';
    audio.loop = true;
    audio.preload = prefOn ? 'auto' : 'none';
    audio.volume = 0;
    document.body.appendChild(audio);

    const saveMantraTime = function () {
      try {
        if (audio.currentTime > 0 && isFinite(audio.currentTime)) {
          window.sessionStorage.setItem('cvp_mantra_time', String(audio.currentTime));
        }
      } catch (e) {}
    };
    audio.addEventListener('loadedmetadata', function () {
      try {
        const saved = parseFloat(window.sessionStorage.getItem('cvp_mantra_time') || '');
        if (isFinite(saved) && saved > 0 && (!isFinite(audio.duration) || saved < audio.duration - 0.5)) {
          audio.currentTime = saved;
        }
      } catch (e) {}
    });
    window.addEventListener('pagehide', saveMantraTime);
    setInterval(function () { if (playing) saveMantraTime(); }, 2000);

    const pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'mantra-pill';
    pill.className = 'mantra-pill notranslate';
    pill.title = t('ऐकण्यासाठी टॅप करा', 'Tap to listen');
    const ICON_ON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    const ICON_OFF = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    let playing = false;
    let fadeTimer = null;

    function syncPill() {
      pill.setAttribute('aria-pressed', playing ? 'true' : 'false');
      pill.setAttribute('aria-label', playing ? t('महामंत्र म्यूट करा', 'Mute Mahamantra') : t('महामंत्र सुरू करा', 'Play Mahamantra'));
      pill.classList.toggle('is-playing', playing);
      pill.innerHTML = (playing ? ICON_ON : ICON_OFF) + '<span>महामंत्र</span>';
    }

    function fadeTo(target) {
      clearInterval(fadeTimer);
      fadeTimer = setInterval(function () {
        const diff = target - audio.volume;
        if (Math.abs(diff) <= 0.05) { audio.volume = target; clearInterval(fadeTimer); if (target === 0) audio.pause(); }
        else audio.volume = Math.max(0, Math.min(1, audio.volume + (diff > 0 ? 0.05 : -0.05)));
      }, 60);
    }

    function startAudio() {
      document.querySelectorAll('audio').forEach(function (el) {
        if (el !== audio && !el.paused) el.pause();
      });
      audio.play().then(function () {
        playing = true;
        fadeTo(0.35);
        syncPill();
      }).catch(function () {
        playing = false;
        syncPill();
        if (safeGet('cvp_mantra_pref') === '1') {
          const resumeOnce = function (e) {
            if (e && e.target && e.target.closest && e.target.closest('#mantra-pill')) return;
            document.removeEventListener('pointerdown', resumeOnce);
            document.removeEventListener('keydown', resumeOnce);
            if (safeGet('cvp_mantra_pref') === '1' && !playing) startAudio();
          };
          document.addEventListener('pointerdown', resumeOnce);
          document.addEventListener('keydown', resumeOnce);
        }
      });
    }

    // Pause floating pill automatically if another inline <audio> (e.g. resources.html) plays
    document.addEventListener('play', function (e) {
      if (e.target && e.target.tagName === 'AUDIO' && e.target !== audio && playing) {
        clearInterval(fadeTimer);
        audio.pause();
        playing = false;
        syncPill();
      }
    }, true);

    pill.addEventListener('click', function (e) {
      e.stopPropagation();
      if (playing) {
        safeSet('cvp_mantra_pref', '0');
        saveMantraTime();
        playing = false;
        fadeTo(0);
        syncPill();
      } else {
        safeSet('cvp_mantra_pref', '1');
        startAudio();
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && playing) { saveMantraTime(); audio.pause(); }
      else if (!document.hidden && playing && safeGet('cvp_mantra_pref') === '1') audio.play().catch(function () {});
    });

    syncPill();
    document.body.appendChild(pill);
    if (prefOn) startAudio();
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (safeGet(FONT_KEY) === '1') document.body.classList.add('large-text');
    applyStaticDataEn();
    renderChrome();
    renderMobileQuickBar();
    renderPageContent();
    initHomepageMantraAudio();
    initMotion();
    hydrateLiveData();
    if ('serviceWorker' in navigator && /^https?:/i.test(window.location.protocol || '')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
  });
})();
