(function () {
  const C = window.CVP_SITE_CONTENT || {};
  const LANG_KEY = 'cvp_lang';
  const FONT_KEY = 'cvp_large_text';
  const BLOG_CACHE_KEY = 'cvp_cached_blogs';
  const GAL_CACHE_KEY = 'cvp_cached_gallery';

  const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_MR = ['जाने', 'फेब्रु', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें'];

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
  let liveProgress = null;
  let liveAnnouncement = '';

  function safeGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function t(mr, en) { return currentLang === 'en' ? en : mr; }

  function fmtDate(iso) {
    const parts = String(iso || '').split('-');
    if (parts.length !== 3) return String(iso || '');
    const m = parseInt(parts[1], 10) - 1;
    if (isNaN(m) || m < 0 || m > 11) return String(iso || '');
    const d = parseInt(parts[2], 10) || parts[2];
    return d + ' ' + (currentLang === 'en' ? MONTHS_EN[m] : MONTHS_MR[m]) + ' ' + parts[0];
  }

  function safeUrl(raw) {
    const u = String(raw || '').trim();
    if (!u) return '';
    if (/^\.\//.test(u) || /^\/(?!\/)/.test(u) || /^https?:\/\//i.test(u)) return u;
    return '';
  }

  function activePage() {
    let p = (window.location.pathname || '').split('/').pop() || 'index.html';
    p = p.toLowerCase();
    if (p && p.indexOf('.') === -1) p += '.html';
    return p;
  }

  const NAV_ITEMS = [
    { href: 'index.html', mr: 'मुख्यपृष्ठ', en: 'Home' },
    { href: 'about.html', mr: 'पीठम् बद्दल', en: 'About' },
    { href: 'guru-parampara.html', mr: 'गुरु परंपरा', en: 'Guru Parampara' },
    { href: 'upasana.html', mr: 'उपासना व संकल्प', en: 'Upasana' },
    { href: 'events.html', mr: 'उत्सव', en: 'Events' },
    { href: 'blog.html', mr: 'लेख / ब्लॉग', en: 'Blog' },
    { href: 'gallery.html', mr: 'छायाचित्रे', en: 'Gallery' },
    { href: 'resources.html', mr: 'स्तोत्र संग्रह', en: 'Stotra Sangraha' },
    { href: 'contact.html', mr: 'संपर्क', en: 'Contact' }
  ];

  function renderChrome() {
    const header = document.getElementById('site-header');
    const footer = document.getElementById('site-footer');
    const page = activePage();
    const b = C.brand || {};
    const ct = C.contact || {};

    if (header) {
      const linksHtml = NAV_ITEMS.map(function (it) {
        const cls = page === it.href ? 'nav-link active' : 'nav-link';
        return '<a href="./' + it.href + '" class="' + cls + '">' + t(it.mr, it.en) + '</a>';
      }).join('') + '<a href="./counter.html" class="nav-link nav-cta">' + t('उपासना नोंद', 'Daily Entry') + '</a>';

      const largeOn = document.body.classList.contains('large-text');
      header.innerHTML =
        '<div class="container">' +
          '<div class="utility-row">' +
            '<span class="utility-invocation">' + (b.invocation || '॥ श्री मात्रे नमः ॥') + '</span>' +
            '<div class="utility-tools">' +
              '<button type="button" id="site-font-btn" class="tool-btn" aria-pressed="' + (largeOn ? 'true' : 'false') + '">' +
                t(largeOn ? 'अ- सामान्य' : 'अ+ मोठे अक्षर', largeOn ? 'A- Normal' : 'A+ Larger') +
              '</button>' +
              '<div class="lang-seg" role="group" aria-label="Language">' +
                '<button type="button" id="site-lang-mr" class="lang-seg-btn' + (currentLang === 'mr' ? ' active' : '') + '">मराठी</button>' +
                '<button type="button" id="site-lang-en" class="lang-seg-btn' + (currentLang === 'en' ? ' active' : '') + '">EN</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="nav-row">' +
            '<a href="./index.html" class="brand-link">' +
              '<img class="brand-logo" src="' + (C.faviconUrl || './assets/images/sri-yantra.jpg') + '" alt="CVP" />' +
              '<div>' +
                '<div class="brand-title">' + t(b.nameMr || '', b.nameEn || '') + '</div>' +
                '<div class="brand-sub">' + t(b.cityMr || '', b.cityEn || '') + '</div>' +
              '</div>' +
            '</a>' +
            '<button type="button" id="site-menu-btn" class="menu-toggle" aria-label="Menu">☰</button>' +
            '<nav id="site-nav-links" class="nav-links" aria-label="Main navigation">' + linksHtml + '</nav>' +
          '</div>' +
        '</div>' +
        '<div id="site-announce" class="announce-bar' + (liveAnnouncement ? '' : ' hidden') + '">' +
          '<div class="container">📢 ' + t('सूचना: ', 'Notice: ') + escapeHtml(liveAnnouncement) + '</div>' +
        '</div>';

      const menuBtn = document.getElementById('site-menu-btn');
      const navLinks = document.getElementById('site-nav-links');
      if (menuBtn && navLinks) menuBtn.addEventListener('click', function () { navLinks.classList.toggle('open'); });
      const fontBtn = document.getElementById('site-font-btn');
      if (fontBtn) fontBtn.addEventListener('click', function () {
        const next = !document.body.classList.contains('large-text');
        document.body.classList.toggle('large-text', next);
        safeSet(FONT_KEY, next ? '1' : '0');
        renderChrome();
      });
      const mrBtn = document.getElementById('site-lang-mr');
      const enBtn = document.getElementById('site-lang-en');
      if (mrBtn) mrBtn.addEventListener('click', function () { setLang('mr'); });
      if (enBtn) enBtn.addEventListener('click', function () { setLang('en'); });
    }

    if (footer) {
      const soc = C.social || {};
      const socLinks = [
        soc.facebook ? '<li><a href="' + escapeHtml(safeUrl(soc.facebook)) + '" target="_blank" rel="noopener noreferrer">Facebook ↗</a></li>' : '',
        soc.instagram ? '<li><a href="' + escapeHtml(safeUrl(soc.instagram)) + '" target="_blank" rel="noopener noreferrer">Instagram (@chitkalavimarshan) ↗</a></li>' : '',
        soc.messenger ? '<li><a href="' + escapeHtml(safeUrl(soc.messenger)) + '" target="_blank" rel="noopener noreferrer">Messenger ↗</a></li>' : ''
      ].join('');
      footer.innerHTML =
        '<div class="container">' +
          '<div class="footer-grid">' +
            '<div>' +
              '<div class="footer-title">' + t(b.nameMr || '', b.nameEn || '') + '</div>' +
              '<p style="font-size:0.9rem;opacity:0.9;">' + t(b.addressMr || '', b.addressEn || '') + '</p>' +
            '</div>' +
            '<div>' +
              '<div class="footer-title">' + t('द्रुत दुवे', 'Quick Links') + '</div>' +
              '<ul class="footer-links">' +
                '<li><a href="./about.html">' + t('पीठम् बद्दल', 'About Peetham') + '</a></li>' +
                '<li><a href="./guru-parampara.html">' + t('गुरु परंपरा', 'Guru Parampara') + '</a></li>' +
                '<li><a href="./upasana.html">' + t('उपासना व संकल्प', 'Upasana & Sankalpa') + '</a></li>' +
                '<li><a href="./blog.html">' + t('लेख / ब्लॉग', 'Daily / Weekly Blog') + '</a></li>' +
                '<li><a href="./gallery.html">' + t('छायाचित्रे', 'Photo Gallery') + '</a></li>' +
              '</ul>' +
            '</div>' +
            '<div>' +
              '<div class="footer-title">' + t('संपर्क', 'Contact') + '</div>' +
              '<ul class="footer-links">' +
                '<li>' + escapeHtml(ct.phone || '') + '</li>' +
                '<li>' + escapeHtml(ct.email || '') + '</li>' +
                socLinks +
                '<li><a href="./counter.html">' + t('दैनंदिन उपासना नोंद →', 'Open Upasana Counter →') + '</a></li>' +
              '</ul>' +
            '</div>' +
          '</div>' +
          '<div class="footer-bottom">' +
            (b.invocation || '॥ श्री मात्रे नमः ॥') + ' · © ' + new Date().getFullYear() + ' ' + t(b.nameMr || '', b.nameEn || '') +
          '</div>' +
        '</div>';
    }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
    renderPageContent();
  }

  function renderPageContent() {
    const page = activePage();
    if (page === 'index.html' || page === '') renderHome();
    else if (page === 'about.html') renderAbout();
    else if (page === 'guru-parampara.html') renderGuruParampara();
    else if (page === 'upasana.html') renderUpasana();
    else if (page === 'events.html') renderEvents();
    else if (page === 'blog.html') renderBlogPage();
    else if (page === 'gallery.html') renderGalleryPage();
    else if (page === 'resources.html') renderResources();
    else if (page === 'contact.html') renderContact();
    else if (page === 'counter.html') renderCounter();
  }

  function renderHome() {
    const bannerEl = document.getElementById('home-banner');
    if (bannerEl && C.bannerUrl) bannerEl.src = C.bannerUrl;
    renderLiveStats('home-stats');
    const evWrap = document.getElementById('home-events');
    if (evWrap && Array.isArray(C.events)) {
      evWrap.innerHTML = C.events.slice(0, 3).map(function (ev) {
        const link = safeUrl(ev.url);
        const parts = String(ev.date || '').split('-');
        const mIdx = parts.length === 3 ? parseInt(parts[1], 10) - 1 : -1;
        const dayStr = parts.length === 3 ? String(parseInt(parts[2], 10) || parts[2]) : '—';
        const monStr = (mIdx >= 0 && mIdx <= 11 ? (currentLang === 'en' ? MONTHS_EN[mIdx] : MONTHS_MR[mIdx]) : '') + (parts[0] ? ' ' + parts[0] : '');
        return '<div class="v2-event-row">' +
          '<div class="v2-event-date"><strong>' + escapeHtml(dayStr) + '</strong><span>' + escapeHtml(monStr) + '</span></div>' +
          '<div class="v2-event-info">' +
            '<div class="card-meta" style="margin-bottom:2px;">' + escapeHtml(t(ev.locationMr, ev.locationEn)) + '</div>' +
            '<h3>' + escapeHtml(t(ev.titleMr, ev.titleEn)) + '</h3>' +
            '<p>' + escapeHtml(t(ev.descMr, ev.descEn)) + '</p>' +
          '</div>' +
          (link ? '<a class="btn btn-gold" href="' + escapeHtml(link) + '">' + t('सहभागी व्हा →', 'Join →') + '</a>' : '') +
        '</div>';
      }).join('');
    }
    const blogWrap = document.getElementById('home-blogs');
    if (blogWrap) {
      const latest = liveBlogs.slice(0, 2);
      blogWrap.innerHTML = latest.map(blogCardHtml).join('');
      bindBlogCards(blogWrap);
    }
  }

  function renderAbout() {
    const intro = document.getElementById('about-intro');
    if (intro) intro.textContent = t(C.about.introMr, C.about.introEn);
    const pillarsEl = document.getElementById('about-pillars');
    if (pillarsEl && Array.isArray(C.about.pillars)) {
      pillarsEl.innerHTML = C.about.pillars.map(function (p) {
        return '<div class="card"><div class="card-body">' +
          '<h3 class="card-title">' + escapeHtml(t(p.titleMr, p.titleEn)) + '</h3>' +
          '<p class="card-text" style="margin:0;">' + escapeHtml(t(p.descMr, p.descEn)) + '</p>' +
        '</div></div>';
      }).join('');
    }
    const note = document.getElementById('about-note');
    if (note) note.textContent = t(C.about.lineageNoteMr, C.about.lineageNoteEn);
  }

  function renderUpasana() {
    const grid = document.getElementById('upasana-grid');
    if (grid && Array.isArray(C.upasanaPractices)) {
      grid.innerHTML = C.upasanaPractices.map(function (p) {
        return '<div class="card">' +
          '<img class="card-img" src="' + escapeHtml(safeUrl(p.image)) + '" alt="' + escapeHtml(t(p.titleMr, p.titleEn)) + '" loading="lazy" />' +
          '<div class="card-body">' +
            '<h3 class="card-title">' + escapeHtml(t(p.titleMr, p.titleEn)) + '</h3>' +
            '<p class="card-text" style="margin:0;">' + escapeHtml(t(p.descMr, p.descEn)) + '</p>' +
          '</div>' +
        '</div>';
      }).join('');
    }
    renderLiveStats('upasana-stats');
    renderCampaigns('upasana-campaigns');
  }

  function renderLiveStats(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    if (!liveProgress || !liveProgress.totals) {
      el.innerHTML =
        '<div class="kpi-card"><div class="kpi-val">—</div><div class="kpi-lbl">' + t('सहभागी साधक', 'Participants') + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-val">—</div><div class="kpi-lbl">' + t('श्री ललिता सहस्त्रनाम', 'Shri Lalita Sahasranama') + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-val">—</div><div class="kpi-lbl">' + t('श्री दुर्गा सप्तश्लोकी स्तोत्र', 'Shri Durga Saptashloki') + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-val">—</div><div class="kpi-lbl">' + t('महामंत्र दिवस', 'Mahamantra Days') + '</div></div>';
      return;
    }
    const tot = liveProgress.totals;
    el.innerHTML =
      '<div class="kpi-card"><div class="kpi-val">' + tot.sadhaks + '</div><div class="kpi-lbl">' + t('सहभागी साधक', 'Participants') + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-val">' + tot.lsTotal + '</div><div class="kpi-lbl">' + t('श्री ललिता सहस्त्रनाम', 'Shri Lalita Sahasranama') + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-val">' + tot.durgaTotal + '</div><div class="kpi-lbl">' + t('श्री दुर्गा सप्तश्लोकी स्तोत्र', 'Shri Durga Saptashloki') + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-val">' + tot.mahamantraYes + '</div><div class="kpi-lbl">' + t('महामंत्र दिवस', 'Mahamantra Days') + '</div></div>';
  }

  function renderCampaigns(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    const list = liveProgress && Array.isArray(liveProgress.campaigns) ? liveProgress.campaigns : [];
    if (!list.length) {
      el.innerHTML = '<div class="info-note">' + t('सध्या कोणताही विशेष उत्सव संकल्प सुरू नाही. नियमित दैनंदिन उपासना सुरू ठेवा.', 'No special festival campaign is active right now. Continue daily upasana.') + '</div>';
      return;
    }
    el.innerHTML = '<div class="grid-2">' + list.map(function (c) {
      const lsPct = c.lsTarget > 0 ? Math.min(100, Math.round((c.lsTotal / c.lsTarget) * 100)) : 0;
      const dPct = c.durgaTarget > 0 ? Math.min(100, Math.round((c.durgaTotal / c.durgaTarget) * 100)) : 0;
      const link = safeUrl(c.url);
      return '<div class="card"><div class="card-body">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:6px;">' +
          '<h3 class="card-title" style="margin:0;">' + escapeHtml(c.title) + '</h3>' +
          '<span class="badge">' + escapeHtml(c.status === 'active' ? t('सुरू आहे', 'Active') : (c.status === 'upcoming' ? t('आगामी', 'Upcoming') : t('पूर्ण', 'Completed'))) + '</span>' +
        '</div>' +
        '<div class="card-meta">' + escapeHtml(fmtDate(c.startDate) + ' – ' + fmtDate(c.endDate)) + '</div>' +
        (c.lsTarget > 0 ? '<div style="font-size:0.84rem;">' + t('श्री ललिता सहस्त्रनाम: ', 'Shri Lalita Sahasranama: ') + '<b>' + c.lsTotal + ' / ' + c.lsTarget + '</b></div><div class="progress-track"><div class="progress-fill" style="width:' + lsPct + '%"></div></div>' : '') +
        (c.durgaTarget > 0 ? '<div style="font-size:0.84rem;margin-top:8px;">' + t('श्री दुर्गा सप्तश्लोकी स्तोत्र: ', 'Shri Durga Saptashloki Stotra: ') + '<b>' + c.durgaTotal + ' / ' + c.durgaTarget + '</b></div><div class="progress-track"><div class="progress-fill" style="width:' + dPct + '%"></div></div>' : '') +
        (link ? '<div style="margin-top:12px;"><a class="btn btn-gold" href="' + escapeHtml(link) + '" target="_blank" rel="noopener noreferrer">' + t('अधिक माहिती ↗', 'More Info ↗') + '</a></div>' : '') +
      '</div></div>';
    }).join('') + '</div>';
  }

  function renderEvents() {
    const el = document.getElementById('events-grid');
    if (!el || !Array.isArray(C.events)) return;
    el.innerHTML = C.events.map(function (ev) {
      const link = safeUrl(ev.url);
      return '<div class="card"><div class="card-body">' +
        '<div class="card-meta">' + escapeHtml(fmtDate(ev.date)) + ' · ' + escapeHtml(t(ev.locationMr, ev.locationEn)) + '</div>' +
        '<h3 class="card-title">' + escapeHtml(t(ev.titleMr, ev.titleEn)) + '</h3>' +
        '<p class="card-text">' + escapeHtml(t(ev.descMr, ev.descEn)) + '</p>' +
        (link ? '<a class="btn btn-gold" href="' + escapeHtml(link) + '">' + t('सहभागी व्हा / अधिक माहिती', 'Participate / Details') + '</a>' : '') +
      '</div></div>';
    }).join('');
  }

  function blogCardHtml(p) {
    const title = t(p.titleMr, p.titleEn);
    const body = t(p.bodyMr, p.bodyEn);
    const excerpt = body.replace(/\n+/g, ' ').slice(0, 130) + (body.length > 130 ? '…' : '');
    const img = safeUrl(p.image) || './assets/images/temple-altar.jpg';
    return '<article class="card">' +
      '<img class="card-img" src="' + escapeHtml(img) + '" alt="' + escapeHtml(title) + '" loading="lazy" />' +
      '<div class="card-body">' +
        '<div class="card-meta"><span class="badge">' + escapeHtml(p.category || 'Article') + '</span> · ' + escapeHtml(fmtDate(p.date)) + '</div>' +
        '<h3 class="card-title">' + escapeHtml(title) + '</h3>' +
        '<p class="card-text">' + escapeHtml(excerpt) + '</p>' +
        '<button type="button" class="btn btn-gold read-blog-btn" data-blog-id="' + escapeHtml(p.id) + '">' + t('पूर्ण लेख वाचा', 'Read Full Article') + '</button>' +
      '</div>' +
    '</article>';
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
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'site-blog-modal';
      modal.className = 'modal-backdrop';
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.add('hidden'); });
      document.body.appendChild(modal);
    }
    const title = t(post.titleMr, post.titleEn);
    const img = safeUrl(post.image);
    const paragraphs = String(t(post.bodyMr, post.bodyEn) || '').split(/\n{1,}/).filter(Boolean).map(function (ln) {
      return '<p>' + escapeHtml(ln) + '</p>';
    }).join('');
    modal.innerHTML =
      '<div class="modal-box" role="dialog" aria-modal="true">' +
        '<div class="modal-head">' +
          '<div>' +
            '<div class="card-meta"><span class="badge">' + escapeHtml(post.category || 'Article') + '</span> · ' + escapeHtml(fmtDate(post.date)) + '</div>' +
            '<h2 class="card-title" style="font-size:1.25rem;margin:4px 0 0;">' + escapeHtml(title) + '</h2>' +
          '</div>' +
          '<button type="button" class="modal-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<div class="modal-body">' +
          (img ? '<img src="' + escapeHtml(img) + '" alt="' + escapeHtml(title) + '" style="width:100%;height:auto;max-height:70vh;object-fit:contain;background:#fff8ea;border-radius:10px;margin-bottom:16px;" />' : '') +
          paragraphs +
        '</div>' +
      '</div>';
    modal.querySelector('.modal-close').addEventListener('click', function () { modal.classList.add('hidden'); });
    modal.classList.remove('hidden');
  }

  let selectedBlogCat = 'All';
  function renderBlogPage() {
    const grid = document.getElementById('blog-grid');
    const catsEl = document.getElementById('blog-cats');
    const searchEl = document.getElementById('blog-search');
    if (!grid) return;

    const cats = ['All'];
    liveBlogs.forEach(function (p) { if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category); });
    if (catsEl) {
      catsEl.innerHTML = cats.map(function (c) {
        return '<button type="button" class="pill-btn' + (selectedBlogCat === c ? ' active' : '') + '" data-cat="' + escapeHtml(c) + '">' + escapeHtml(c === 'All' ? t('सर्व', 'All') : c) + '</button>';
      }).join('');
      catsEl.querySelectorAll('.pill-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { selectedBlogCat = btn.dataset.cat; renderBlogPage(); });
      });
    }

    const q = searchEl ? String(searchEl.value || '').trim().toLowerCase() : '';
    const filtered = liveBlogs.filter(function (p) {
      if (selectedBlogCat !== 'All' && p.category !== selectedBlogCat) return false;
      if (!q) return true;
      return (p.titleMr + ' ' + p.titleEn + ' ' + p.bodyMr + ' ' + p.bodyEn).toLowerCase().indexOf(q) !== -1;
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="info-note">' + (blogsReady ? t('जुळणारे लेख आढळले नाहीत.', 'No matching articles found.') : t('लेख लोड होत आहेत...', 'Loading articles...')) + '</div>';
      return;
    }
    grid.innerHTML = filtered.map(blogCardHtml).join('');
    bindBlogCards(grid);
    if (searchEl && !searchEl.dataset.bound) {
      searchEl.dataset.bound = '1';
      searchEl.addEventListener('input', renderBlogPage);
    }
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
      grid.innerHTML = '<div class="info-note">' + (galleryReady ? t('या विभागात सध्या छायाचित्रे नाहीत.', 'No photos in this category yet.') : t('छायाचित्रे लोड होत आहेत...', 'Loading photos...')) + '</div>';
      return;
    }
    grid.innerHTML = filtered.map(function (g) {
      const cap = t(g.captionMr, g.captionEn);
      return '<figure class="card gallery-item" data-gal-id="' + escapeHtml(g.id) + '">' +
        '<img src="' + escapeHtml(safeUrl(g.image)) + '" alt="' + escapeHtml(cap) + '" loading="lazy" />' +
        '<figcaption class="gallery-caption">' +
          '<div class="card-meta"><span class="badge">' + escapeHtml(g.category || 'Darshan') + '</span> · ' + escapeHtml(fmtDate(g.date)) + '</div>' +
          '<div style="font-weight:600;color:var(--maroon);font-size:0.92rem;">' + escapeHtml(cap) + '</div>' +
        '</figcaption>' +
      '</figure>';
    }).join('');
    grid.querySelectorAll('.gallery-item').forEach(function (fig) {
      fig.addEventListener('click', function () {
        const item = liveGallery.find(function (x) { return x.id === fig.dataset.galId; });
        if (item) openLightbox(item);
      });
    });
  }

  function openLightbox(item) {
    let modal = document.getElementById('site-lightbox');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'site-lightbox';
      modal.className = 'modal-backdrop';
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.add('hidden'); });
      document.body.appendChild(modal);
    }
    const cap = t(item.captionMr, item.captionEn);
    modal.innerHTML =
      '<div class="modal-box" role="dialog" aria-modal="true" style="max-width:860px;">' +
        '<div class="modal-head">' +
          '<div><div class="card-title" style="margin:0;">' + escapeHtml(cap) + '</div><div class="card-meta" style="margin:2px 0 0;">' + escapeHtml(fmtDate(item.date)) + '</div></div>' +
          '<button type="button" class="modal-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding:14px;">' +
          '<img class="lightbox-img" src="' + escapeHtml(safeUrl(item.image)) + '" alt="' + escapeHtml(cap) + '" />' +
        '</div>' +
      '</div>';
    modal.querySelector('.modal-close').addEventListener('click', function () { modal.classList.add('hidden'); });
    modal.classList.remove('hidden');
  }

  function renderGuruParampara() {
    const gp = C.guruParampara || {};
    const intro = document.getElementById('guru-intro');
    if (intro) intro.textContent = t(gp.introMr || '', gp.introEn || '');
    const grid = document.getElementById('guru-grid');
    if (!grid || !Array.isArray(gp.lineage)) return;
    grid.innerHTML = gp.lineage.map(function (g, i) {
      const img = safeUrl(g.image) || './assets/images/sri-yantra.jpg';
      const period = t(g.periodMr || '', g.periodEn || '');
      return '<article class="card">' +
        '<img class="card-img" src="' + escapeHtml(img) + '" alt="' + escapeHtml(t(g.nameMr, g.nameEn)) + '" loading="lazy" />' +
        '<div class="card-body">' +
          '<div class="card-meta"><span class="badge">' + escapeHtml(String(g.order || (i + 1))) + '</span>' + (period ? ' · ' + escapeHtml(period) : '') + '</div>' +
          '<h3 class="card-title">' + escapeHtml(t(g.nameMr, g.nameEn)) + '</h3>' +
          '<p class="card-text" style="margin:0;">' + escapeHtml(t(g.descMr, g.descEn)) + '</p>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function toEmbedPdfUrl(raw) {
    const clean = safeUrl(raw);
    if (!clean) return '';
    // Convert Google Drive share links to /preview so PDF renders inline without the download UI
    const driveMatch = clean.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
      clean.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i);
    if (driveMatch) return 'https://drive.google.com/file/d/' + driveMatch[1] + '/preview';
    if (/\.pdf($|[?#])/i.test(clean) && clean.indexOf('#') === -1) return clean + '#toolbar=0&navpanes=0&scrollbar=1';
    return clean;
  }

  function openPdfModal(title, rawPdfUrl) {
    const embed = toEmbedPdfUrl(rawPdfUrl);
    if (!embed) return;
    let modal = document.getElementById('site-pdf-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'site-pdf-modal';
      modal.className = 'modal-backdrop';
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.add('hidden'); });
      document.body.appendChild(modal);
    }
    modal.innerHTML =
      '<div class="modal-box" role="dialog" aria-modal="true" style="max-width:960px;width:96%;height:88vh;display:flex;flex-direction:column;">' +
        '<div class="modal-head">' +
          '<div>' +
            '<h2 class="card-title" style="font-size:1.1rem;margin:0;">' + escapeHtml(title) + '</h2>' +
            '<div class="card-meta" style="margin:2px 0 0;">' + t('केवळ वाचनासाठी (डाउनलोड बंद)', 'View-only reading mode') + '</div>' +
          '</div>' +
          '<button type="button" class="modal-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<div class="modal-body" style="padding:0;flex:1;overflow:hidden;" oncontextmenu="return false">' +
          '<iframe src="' + escapeHtml(embed) + '" title="' + escapeHtml(title) + '" style="width:100%;height:100%;border:0;background:#fff;" allow="autoplay" referrerpolicy="no-referrer"></iframe>' +
        '</div>' +
      '</div>';
    modal.querySelector('.modal-close').addEventListener('click', function () {
      const fr = modal.querySelector('iframe');
      if (fr) fr.src = 'about:blank';
      modal.classList.add('hidden');
    });
    modal.classList.remove('hidden');
  }

  function renderResources() {
    const grid = document.getElementById('resources-grid');
    if (!grid || !Array.isArray(C.resources)) return;
    grid.innerHTML = C.resources.map(function (r, idx) {
      const hasPdf = Object.prototype.hasOwnProperty.call(r, 'pdf');
      const pdfUrl = safeUrl(r.pdf);
      const link = safeUrl(r.url);
      let actionHtml = '';
      if (pdfUrl) {
        actionHtml = '<button type="button" class="btn btn-primary open-pdf-btn" data-res-idx="' + idx + '">' + t('वाचा (PDF)', 'Read PDF') + '</button>';
      } else if (hasPdf) {
        actionHtml = '<button type="button" class="btn btn-gold" disabled style="opacity:0.65;cursor:not-allowed;">' + t('लवकरच उपलब्ध', 'Coming Soon') + '</button>';
      } else if (link) {
        actionHtml = '<a class="btn btn-gold" href="' + escapeHtml(link) + '">' + t('उघडा →', 'Open →') + '</a>';
      }
      return '<div class="card"><div class="card-body">' +
        '<div class="card-meta"><span class="badge">' + escapeHtml(r.category) + '</span></div>' +
        '<h3 class="card-title">' + escapeHtml(t(r.titleMr, r.titleEn)) + '</h3>' +
        '<p class="card-text">' + escapeHtml(t(r.descMr, r.descEn)) + '</p>' +
        actionHtml +
      '</div></div>';
    }).join('');
    grid.querySelectorAll('.open-pdf-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const item = C.resources[parseInt(btn.dataset.resIdx, 10)];
        if (item && item.pdf) openPdfModal(t(item.titleMr, item.titleEn), item.pdf);
      });
    });
  }

  function renderContact() {
    const ct = C.contact || {};
    const b = C.brand || {};
    const set = function (id, val) { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('ct-address', t(b.addressMr, b.addressEn));
    set('ct-phone', ct.phone || '');
    set('ct-email', ct.email || '');
    set('ct-hours', t(ct.hoursMr, ct.hoursEn));
    const wa = document.getElementById('ct-whatsapp');
    if (wa && ct.whatsappNumber) wa.href = 'https://wa.me/' + encodeURIComponent(ct.whatsappNumber);
    const map = document.getElementById('ct-map');
    if (map && ct.mapUrl) map.href = safeUrl(ct.mapUrl) || '#';
    const soc = C.social || {};
    const bindHref = function (id, url) {
      const el = document.getElementById(id);
      if (!el) return;
      const clean = safeUrl(url);
      if (clean) { el.href = clean; el.style.display = ''; }
      else el.style.display = 'none';
    };
    bindHref('ct-facebook', soc.facebook);
    bindHref('ct-instagram', soc.instagram);
    bindHref('ct-messenger', soc.messenger);
  }

  function renderCounter() {
    const frame = document.getElementById('counter-iframe');
    const link = document.getElementById('counter-direct-link');
    const url = safeUrl(C.counterUrl) || './app/index.html';
    if (frame && !frame.getAttribute('src')) frame.setAttribute('src', url);
    if (link) link.href = url;
  }

  function hydrateLiveData() {
    if (!C.apiUrl || typeof fetch !== 'function') return;
    const sep = C.apiUrl.indexOf('?') === -1 ? '?' : '&';
    fetch(C.apiUrl + sep + 'api=boot', { method: 'GET', redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.success && d.boot && d.boot.announcementText) {
          liveAnnouncement = d.boot.announcementText;
          renderChrome();
        }
      }).catch(function () {});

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
        }).catch(function () {
          blogsReady = true;
          if (!liveBlogs.length) liveBlogs = Array.isArray(C.blogs) ? C.blogs.slice() : [];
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

  function initV2Motion() {
    if (!document.body.classList.contains('v2-editorial')) return;
    if (!document.getElementById('v2-scroll-progress')) {
      const bar = document.createElement('div');
      bar.id = 'v2-scroll-progress';
      bar.className = 'v2-scroll-progress';
      document.body.appendChild(bar);

      const topBtn = document.createElement('button');
      topBtn.type = 'button';
      topBtn.id = 'v2-top-btn';
      topBtn.className = 'v2-top-btn';
      topBtn.setAttribute('aria-label', 'Back to top');
      topBtn.textContent = '↑';
      topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      document.body.appendChild(topBtn);

      window.addEventListener('scroll', function () {
        const doc = document.documentElement;
        const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
        bar.style.width = Math.min(100, (window.scrollY / max) * 100) + '%';
        topBtn.classList.toggle('show', window.scrollY > 360);
      }, { passive: true });
    }

    const targets = document.querySelectorAll('.v2-section-head, .v2-split, .v2-banner-card, .v2-path-card, .v2-quote-inner, .v2-event-row, .card');
    if (typeof IntersectionObserver !== 'function') {
      targets.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    targets.forEach(function (el) {
      el.classList.add('v2-reveal');
      io.observe(el);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (safeGet(FONT_KEY) === '1') document.body.classList.add('large-text');
    applyStaticDataEn();
    renderChrome();
    renderPageContent();
    initV2Motion();
    hydrateLiveData();
  });
})();
