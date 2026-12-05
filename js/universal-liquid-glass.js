/* ==========================================================================
   FORSKO UNIVERSAL AGENTIC LIQUID GLASS ENGINE (AUTO-DETECTOR + 120FPS JS)
   ========================================================================== */
(() => {
  if (window.__fkLiquidGlassLoaded) return;
  window.__fkLiquidGlassLoaded = true;

  // 1. Auto Detect Light vs Dark Webpage
  const detectThemeBrightness = () => {
    const bg = getComputedStyle(document.body).backgroundColor.match(/\d+/g);
    if (bg && bg.length >= 3) {
      const alpha = bg[3] !== undefined ? parseFloat(bg[3]) : 1;
      const lum = 0.299 * +bg[0] + 0.587 * +bg[1] + 0.114 * +bg[2];
      if (alpha > 0.2 && lum > 145) {
        document.documentElement.classList.add('fk-lg-light');
      }
    }
  };

  // 2. Inject Optical Refraction SVG Filter (Chromium)
  const injectSVGFilter = () => {
    if (document.getElementById('fk-liquid-refract')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;opacity:0;';
    svg.innerHTML = `
      <defs>
        <filter id="fk-liquid-refract" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.007 0.014" numOctaves="2" seed="7" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="3.5" result="smoothMap" />
          <feDisplacementMap in="SourceGraphic" in2="smoothMap" scale="16" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    `;
    document.body.appendChild(svg);

    const isChromium = !!window.chrome || /Chrome|Chromium|Edg|OPR|Brave/i.test(navigator.userAgent);
    if (isChromium && !/Firefox/i.test(navigator.userAgent)) {
      document.documentElement.classList.add('fk-liquid-ready');
    }
  };

  // 3. Universal Auto-Scanner (Applies Liquid Glass & Rubber Physics to ANY page)
  const OPT_OUT = '.no-glass, [data-no-glass], [class*="paid"]';

  const scanDOM = (root = document) => {
    if (!(root instanceof Element || root instanceof Document)) return;

    // A. Navbars (Agar apni custom .fors-u-nav pehle se nahi hai toh universal navbar apply karega)
    root.querySelectorAll('header, nav, .navbar').forEach((nav) => {
      if (nav.matches(OPT_OUT) || nav.closest(OPT_OUT)) return;
      if (nav.classList.contains('fors-u-nav')) return;
      const pos = getComputedStyle(nav).position;
      if (pos === 'fixed' || pos === 'sticky' || nav.tagName === 'HEADER') {
        nav.classList.add('fk-lg-nav');
        const inner = nav.querySelector('.nav-container, .container, nav') || nav;
        if (!inner.classList.contains('fk-lg-nav-core')) inner.classList.add('fk-lg-nav-core');
      }
    });

    // B. Cards, Panels, Modals, Boxes
    const cardCandidates = root.querySelectorAll(
      '[class*="card"], [class*="panel"], [class*="modal"], [class*="box"], article, .glass'
    );
    cardCandidates.forEach((el) => {
      if (
        el.matches(OPT_OUT) ||
        el.closest(OPT_OUT) ||
        el.closest('.fk-lg-nav') ||
        el.classList.contains('fk-lg-surface')
      ) return;

      // Nested double-blur avoid karne ke liye
      if (el.parentElement && el.parentElement.closest('.fk-lg-surface')) return;

      const rect = el.getBoundingClientRect();
      if (rect.width >= 90 && rect.height >= 50 && rect.width < window.innerWidth * 0.98) {
        el.classList.add('fk-lg-surface');
      }
    });

    // C. Buttons, Pills, Badges, Nav Links
    const rubberCandidates = root.querySelectorAll(
      'button, [role="button"], input[type="submit"], input[type="button"], .nav-link, [class*="btn"], [class*="badge"], [class*="pill"], [class*="tag"]'
    );
    rubberCandidates.forEach((el) => {
      if (el.matches(OPT_OUT) || el.closest(OPT_OUT) || el.classList.contains('fk-lg-rubber')) return;
      el.classList.add('fk-lg-rubber');
    });

    // D. Search Bars & Inputs
    const inputCandidates = root.querySelectorAll(
      'input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select'
    );
    inputCandidates.forEach((el) => {
      if (el.matches(OPT_OUT) || el.closest(OPT_OUT) || el.classList.contains('fk-lg-input')) return;
      el.classList.add('fk-lg-input');
    });
  };

  // 4. Single Global rAF Event Delegation (0% Idle CPU, 120fps)
  const initPhysics = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const pendingWrites = new Map();
    let rafId = 0;

    const flush = () => {
      rafId = 0;
      pendingWrites.forEach((props, el) => {
        for (const [k, v] of Object.entries(props)) {
          if (v === null) el.style.removeProperty(k);
          else el.style.setProperty(k, v);
        }
      });
      pendingWrites.clear();
    };

    const schedule = (el, props) => {
      pendingWrites.set(el, { ...(pendingWrites.get(el) || {}), ...props });
      if (!rafId) rafId = requestAnimationFrame(flush);
    };

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    let lastRubber = null;
    let lastSurface = null;
    let pressedRubber = null;
    let pressedSurface = null;

    const resetRubber = (el) => {
      if (!el) return;
      el.classList.remove('fk-rubber-pulling', 'fk-rubber-pressed');
      schedule(el, { '--fk-tx': null, '--fk-ty': null, '--fk-sx': null, '--fk-sy': null });
    };

    const resetSurface = (el) => {
      if (!el) return;
      el.classList.remove('fk-rubber-pulling', 'fk-rubber-pressed');
      schedule(el, { '--fk-rx': null, '--fk-ry': null, '--fk-tx': null, '--fk-ty': null, '--fk-sx': null, '--fk-sy': null });
    };

    const applyRubber = (el, e, isHold) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1.2, 1.2);
      const ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1.2, 1.2);
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);

      schedule(el, {
        '--fk-tx': `${(nx * (isHold ? 7 : 5)).toFixed(2)}px`,
        '--fk-ty': `${(ny * (isHold ? 5 : 3.5) + (isHold ? 1.5 : -2.5)).toFixed(2)}px`,
        '--fk-sx': (isHold ? 1.07 + ax * 0.04 : 1.045 + ax * 0.05 - ay * 0.02).toFixed(3),
        '--fk-sy': (isHold ? 0.87 + ay * 0.03 : 1.045 + ay * 0.05 - ax * 0.02).toFixed(3)
      });
    };

    const applySurface = (el, e, isHold) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const mx = ((e.clientX - r.left) / r.width) * 100;
      const my = ((e.clientY - r.top) / r.height) * 100;
      const props = { '--fk-mx': `${mx.toFixed(1)}%`, '--fk-my': `${my.toFixed(1)}%` };

      if (el.classList.contains('fk-lg-surface')) {
        const nx = clamp((mx - 50) / 50, -1, 1);
        const ny = clamp((my - 50) / 50, -1, 1);
        props['--fk-rx'] = `${(-ny * 2.8).toFixed(2)}deg`;
        props['--fk-ry'] = `${(nx * 2.8).toFixed(2)}deg`;
        props['--fk-ty'] = isHold ? '-1px' : '-5px';
        props['--fk-sx'] = isHold ? '1.012' : '1.016';
        props['--fk-sy'] = isHold ? '0.97' : '1.016';
      }
      schedule(el, props);
    };

    document.addEventListener('pointerdown', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      const rubber = target.closest('.fk-lg-rubber');
      if (rubber) {
        pressedRubber = rubber;
        rubber.classList.add('fk-rubber-pressed');
        applyRubber(rubber, e, true);
        return;
      }

      const surface = target.closest('.fk-lg-surface');
      if (surface) {
        pressedSurface = surface;
        surface.classList.add('fk-rubber-pressed');
        applySurface(surface, e, true);
      }
    }, { passive: true });

    document.addEventListener('pointermove', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      const isTouch = e.pointerType === 'touch';

      // Rubber Elements
      const rubber = target.closest('.fk-lg-rubber');
      if (lastRubber && lastRubber !== rubber && lastRubber !== pressedRubber) {
        resetRubber(lastRubber);
      }
      lastRubber = rubber;

      if (rubber && (!isTouch || pressedRubber === rubber)) {
        rubber.classList.add('fk-rubber-pulling');
        applyRubber(rubber, e, pressedRubber === rubber);
      }

      // Surface / Nav Glass Elements
      const surface = target.closest('.fk-lg-surface, .fk-lg-nav-core, .fors-u-nav .nav-container');
      if (lastSurface && lastSurface !== surface && lastSurface !== pressedSurface) {
        resetSurface(lastSurface);
      }
      lastSurface = surface;

      if (surface && (!isTouch || pressedSurface === surface)) {
        if (surface.classList.contains('fk-lg-surface')) surface.classList.add('fk-rubber-pulling');
        applySurface(surface, e, pressedSurface === surface);
      }
    }, { passive: true });

    const releaseAll = () => {
      if (pressedRubber) { resetRubber(pressedRubber); pressedRubber = null; }
      if (pressedSurface) { resetSurface(pressedSurface); pressedSurface = null; }
    };

    document.addEventListener('pointerup', releaseAll, { passive: true });
    document.addEventListener('pointercancel', releaseAll, { passive: true });
    window.addEventListener('blur', () => {
      releaseAll();
      resetRubber(lastRubber);
      resetSurface(lastSurface);
      lastRubber = null;
      lastSurface = null;
    });
  };

  // 5. Boot + Dynamic MutationObserver
  const boot = () => {
    detectThemeBrightness();
    injectSVGFilter();
    scanDOM(document);
    initPhysics();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node instanceof Element) scanDOM(node);
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();