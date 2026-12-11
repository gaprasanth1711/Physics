/* Shared automatic simulation counter across all Prasanth Physics pages.
   Derives live count from window.__SIM_COUNT__ (set by index.html from Object.keys(simulations).length)
   or by parsing / (index.html) in the background and caching to localStorage. */
(function () {
  const STORAGE_KEY = 'physics_simulations_count';

  function parseCountFromHtml(html) {
    if (!html) return 0;
    const dataSimMatches = html.match(/data-sim=["']([^"']+)["']/g) || [];
    const uniqueDataSims = new Set(
      dataSimMatches
        .map((s) => s.replace(/data-sim=["']/, '').replace(/["']/, ''))
        .filter((id) => id && !id.includes('$') && !id.includes('{'))
    );
    let keysCount = 0;
    const objMatch = html.match(/const\s+simulations\s*=\s*\{([\s\S]*?)\};/);
    if (objMatch) {
      keysCount = objMatch[1]
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith('//') && s.includes(':')).length;
    }
    return Math.max(uniqueDataSims.size, keysCount);
  }

  function applySimCount(count) {
    if (!count || count < 1) return;
    window.__SIM_COUNT__ = count;

    document.querySelectorAll('.sim-count-number, .sim-count-badge, #simCountBadge').forEach((el) => {
      el.textContent = String(count);
    });

    document.querySelectorAll('[data-sim-template]').forEach((el) => {
      el.textContent = el.dataset.simTemplate.replace(/\{n\}/g, String(count));
    });

    document.querySelectorAll('[data-sim-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', el.dataset.simPlaceholder.replace(/\{n\}/g, String(count)));
    });

    const simSearch = document.getElementById('simSearch');
    if (simSearch) {
      simSearch.setAttribute('placeholder', `Search ${count} simulations...`);
    }

    if (document.title) {
      document.title = document.title
        .replace(/(\bAll\s+)\d+(\s+(?:Interactive\s+)?Physics\s+Simulation)/i, `$1${count}$2`)
        .replace(/(Prasanth\s+Physics\s+[—-]\s+)\d+(\s+(?:Free\s+)?(?:Interactive\s+)?Physics\s+Simulation)/i, `$1${count}$2`);
    }
  }

  function syncSimCount(explicitCount) {
    if (typeof explicitCount === 'number' && explicitCount > 0) {
      try { localStorage.setItem(STORAGE_KEY, String(explicitCount)); } catch (_) {}
      applySimCount(explicitCount);
      return;
    }

    if (typeof window.__SIM_COUNT__ === 'number' && window.__SIM_COUNT__ > 0) {
      try { localStorage.setItem(STORAGE_KEY, String(window.__SIM_COUNT__)); } catch (_) {}
      applySimCount(window.__SIM_COUNT__);
      return;
    }

    try {
      const cached = parseInt(localStorage.getItem(STORAGE_KEY) || '', 10);
      if (!isNaN(cached) && cached > 0) applySimCount(cached);
    } catch (_) {}

    if (typeof fetch !== 'function') return;
    fetch('/', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((html) => {
        const liveCount = parseCountFromHtml(html);
        if (liveCount > 0) {
          try { localStorage.setItem(STORAGE_KEY, String(liveCount)); } catch (_) {}
          applySimCount(liveCount);
        }
      })
      .catch(() => {});
  }

  window.syncSimCount = syncSimCount;

  function applyGlobalTheme(theme) {
    if (typeof document === 'undefined' || !document.body) return;
    const isLight = theme === 'light';
    document.documentElement.classList.toggle('arch-light', isLight);
    document.documentElement.classList.toggle('cosmic-dark', !isLight);
    document.body.classList.toggle('arch-light', isLight);
    document.body.classList.toggle('cosmic-dark', !isLight);
    document.documentElement.style.colorScheme = isLight ? 'light' : 'dark';
    const btn = document.getElementById('btnThemeToggle');
    if (btn) {
      btn.setAttribute('aria-label', isLight ? 'Switch to Cosmic Dark theme' : 'Switch to Light theme');
      btn.setAttribute('title', isLight ? 'Switch to Cosmic Dark' : 'Switch to Light Mode');
      const lbl = btn.querySelector('[data-theme-label]');
      if (lbl) lbl.textContent = isLight ? 'Dark' : 'Light';
      const icon = btn.querySelector('#iconThemeToggle');
      if (icon) {
        icon.setAttribute('data-lucide', isLight ? 'moon' : 'sun');
        if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
      }
    }
    try { localStorage.setItem('prasanth-theme', isLight ? 'light' : 'dark'); } catch (_) {}
  }
  window.applySiteTheme = applyGlobalTheme;

  // Common site-wide navigation bar & Dark/Light theme across all subpages
  function unifyHeaderNav() {
    if (typeof document === 'undefined' || !document.querySelector) return;

    let savedTheme = 'dark';
    try { savedTheme = localStorage.getItem('prasanth-theme') || 'dark'; } catch (_) {}
    applyGlobalTheme(savedTheme);

    if (document.getElementById('mainTopNav')) return; // index.html already has unified header
    const header = document.querySelector('header');
    if (!header) return;

    const p = (typeof window !== 'undefined' && window.location && window.location.pathname) ? window.location.pathname.toLowerCase() : '';
    const isLabs = p.startsWith('/labs');
    const isFormulas = p.startsWith('/formulas');
    const isPpts = p.startsWith('/presentations');
    const isBlog = p.startsWith('/blog');
    const isClass10 = p.includes('class10');
    const isExplore = p.startsWith('/explore');

    const rightUtils = [];
    ['btnToggleMobileSidebar', 'btnEducatorProfile', 'btnOpenHelp'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) rightUtils.push(el);
    });
    header.querySelectorAll('button[onclick*="print"]').forEach((el) => rightUtils.push(el));

    const brandHtml = `<a href="/" class="flex items-center gap-2.5 group text-left shrink-0" title="Prasanth Physics - Return to Home">
      <div class="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-400/35 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
        <svg viewBox="0 0 40 40" class="w-7 h-7 text-cyan-400" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <ellipse cx="20" cy="20" rx="16" ry="6.2" transform="rotate(30 20 20)"/>
          <ellipse cx="20" cy="20" rx="16" ry="6.2" transform="rotate(-30 20 20)"/>
          <ellipse cx="20" cy="20" rx="16" ry="6.2" transform="rotate(90 20 20)"/>
          <circle cx="20" cy="20" r="3.1" fill="currentColor" stroke="none"/>
        </svg>
      </div>
      <div class="leading-tight">
        <div class="font-extrabold text-sm md:text-base tracking-wide text-white group-hover:text-cyan-300 transition-colors">PRASANTH <span class="text-cyan-400">PHYSICS</span></div>
        <div class="text-[9.5px] text-slate-400 font-mono tracking-wider uppercase hidden sm:block">Interactive Lab &bull; XI &amp; XII</div>
      </div>
    </a>`;

    const lnk = (href, label, active) =>
      `<a href="${href}" class="ph-nav-link${active ? ' ph-nav-active' : ''}">${label}</a>`;

    const navHtml = `<nav id="mainTopNav" aria-label="Main navigation" class="flex flex-wrap items-center gap-4 md:gap-5 lg:gap-6">
      ${lnk('/', 'Home', false)}
      ${lnk('/?sim=circular', 'Simulations (<span class="sim-count-number">26</span>)', false)}
      ${lnk('/labs', 'Lab Guides', isLabs)}
      ${lnk('/formulas', 'Formulas', isFormulas)}
      ${lnk('/blog', 'Blog', isBlog)}
      ${lnk('/presentations', 'Presentations', isPpts)}
      ${lnk('/class10-science.html', 'Class 10', isClass10)}
      ${lnk('/explore', 'Explore', isExplore)}
    </nav>`;

    const wrap = document.createElement('div');
    wrap.className = 'max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-3';
    wrap.innerHTML = brandHtml + navHtml;

    const uBox = document.createElement('div');
    uBox.className = 'flex items-center gap-2 shrink-0';
    const themeBtn = document.createElement('button');
    themeBtn.id = 'btnThemeToggle';
    themeBtn.type = 'button';
    themeBtn.className = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800/80 hover:bg-slate-700/80 text-amber-300 border border-slate-700/60 transition';
    themeBtn.innerHTML = `<span data-theme-label>${savedTheme === 'light' ? 'Dark' : 'Light'}</span>`;
    themeBtn.addEventListener('click', () => {
      applyGlobalTheme(document.body.classList.contains('arch-light') ? 'dark' : 'light');
    });
    uBox.appendChild(themeBtn);

    if (!rightUtils.some((el) => el.id === 'btnEducatorProfile')) {
      const eduBtn = document.createElement('button');
      eduBtn.id = 'btnEducatorProfile';
      eduBtn.type = 'button';
      eduBtn.className = 'group flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-slate-800/85 hover:bg-slate-700/85 border border-slate-700/70 hover:border-indigo-400/60 transition shadow-sm';
      eduBtn.title = 'Meet Your Physics Educator — Prasanth';
      eduBtn.innerHTML = `<span class="w-7 h-7 block shrink-0 rounded-full p-[2px] bg-gradient-to-tr from-cyan-400 via-sky-500 to-indigo-500"><span class="block w-full h-full rounded-full overflow-hidden bg-slate-900"><img src="/assets/prasanth-educator.jpg" alt="Prasanth" class="w-full h-full object-cover object-top" /></span></span><span class="hidden xl:flex flex-col items-start leading-none text-left"><span class="text-[11px] font-semibold text-slate-100 group-hover:text-indigo-300 transition-colors">Prasanth</span><span class="text-[9px] font-mono text-indigo-400 uppercase tracking-wider mt-0.5">Educator</span></span>`;
      eduBtn.addEventListener('click', () => {
        const existing = document.getElementById('educatorModal');
        if (existing) { existing.classList.remove('hidden'); return; }
        let modal = document.getElementById('globalEducatorModal');
        if (!modal) {
          modal = document.createElement('div');
          modal.id = 'globalEducatorModal';
          modal.className = 'fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4';
          modal.innerHTML = `<div class="max-w-md w-full rounded-2xl bg-[#0d1424] border border-slate-700/80 shadow-2xl p-6 text-slate-100 relative">
            <button type="button" data-close-edu class="absolute top-3 right-3 px-2 py-1 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800">&times;</button>
            <div class="flex items-center gap-4 mb-4">
              <div class="w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-cyan-400 via-sky-500 to-indigo-500 shrink-0">
                <img src="/assets/prasanth-educator.jpg" alt="Prasanth Ganesan" class="w-full h-full rounded-full object-cover object-top bg-slate-900" />
              </div>
              <div>
                <div class="text-xs font-mono uppercase tracking-wider text-cyan-400">Physics Educator</div>
                <h3 class="text-lg font-bold text-white">Prasanth Ganesan</h3>
                <p class="text-xs text-slate-400">CBSE Class XI &amp; XII &bull; NEET &amp; JEE Concept Labs</p>
              </div>
            </div>
            <p class="text-sm text-slate-300 leading-relaxed mb-5">Building free interactive physics simulations, derivation sheets, animated slide decks, and concept blogs to make tough NCERT &amp; competitive-exam topics crystal clear.</p>
            <div class="flex flex-wrap gap-2">
              <a href="https://whatsapp.com/channel/0029Va9R1H94Spk8qG8S9x1x" target="_blank" rel="noopener" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition">WhatsApp Channel</a>
              <a href="/formulas" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/35 hover:bg-cyan-500/25 transition">Formula Sheets</a>
              <a href="/blog" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-200 border border-slate-700 hover:border-cyan-400/50 transition">Physics Blog</a>
            </div>
          </div>`;
          modal.addEventListener('click', (e) => {
            if (e.target === modal || e.target.closest('[data-close-edu]')) modal.classList.add('hidden');
          });
          document.body.appendChild(modal);
        } else {
          modal.classList.remove('hidden');
        }
      });
      uBox.appendChild(eduBtn);
    }

    rightUtils.forEach((btn) => uBox.appendChild(btn));
    wrap.appendChild(uBox);

    header.innerHTML = '';
    header.appendChild(wrap);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      unifyHeaderNav();
      syncSimCount();
    });
  } else {
    unifyHeaderNav();
    syncSimCount();
  }
})();
