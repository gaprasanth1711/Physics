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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => syncSimCount());
  } else {
    syncSimCount();
  }
})();
