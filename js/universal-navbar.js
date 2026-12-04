(function () {
  "use strict";

  // =========================================================================
  // 🎨 UNIVERSAL THEME ENGINE (Synced Live with admin.html -> site_settings/site_theme)
  // =========================================================================
  var THEME_STORAGE_KEY = "forsko_universal_theme_v1";
  var FIRESTORE_THEME_REST_URL =
    "https://firestore.googleapis.com/v1/projects/forsko-app/databases/(default)/documents/site_settings/site_theme";

  function hexToRgbStr(hex) {
    if (!hex || typeof hex !== "string") return "59, 130, 246";
    var clean = hex.replace("#", "").trim();
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "59, 130, 246";
    var r = parseInt(clean.substring(0, 2), 16);
    var g = parseInt(clean.substring(2, 4), 16);
    var b = parseInt(clean.substring(4, 6), 16);
    return r + ", " + g + ", " + b;
  }

  function applyUniversalTheme(cfg) {
    var root = document.documentElement;
    var theme = (cfg && cfg.theme) ? cfg.theme : "ocean-blue";
    root.setAttribute("data-theme", theme);

    if (theme === "custom" && cfg.customAccent) {
      var accent = cfg.customAccent;
      var accent2 = cfg.customAccent2 || accent;
      var bg = cfg.customBg || "#0b1120";
      var rgb1 = hexToRgbStr(accent);
      var rgb2 = hexToRgbStr(accent2);

      root.style.setProperty("--fk-bg", bg);
      root.style.setProperty(
        "--fk-bg-gradient",
        "radial-gradient(circle at top center, rgba(" + rgb1 + ", 0.22) 0%, " + bg + " 75%)"
      );
      root.style.setProperty("--fk-accent", accent);
      root.style.setProperty("--fk-accent-2", accent2);
      root.style.setProperty("--fk-accent-hover", accent);
      root.style.setProperty("--fk-accent-rgb", rgb1);
      root.style.setProperty("--fk-accent2-rgb", rgb2);
    } else {
      root.style.removeProperty("--fk-bg");
      root.style.removeProperty("--fk-bg-gradient");
      root.style.removeProperty("--fk-accent");
      root.style.removeProperty("--fk-accent-2");
      root.style.removeProperty("--fk-accent-hover");
      root.style.removeProperty("--fk-accent-rgb");
      root.style.removeProperty("--fk-accent2-rgb");
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({
        theme: theme,
        customAccent: cfg && cfg.customAccent ? cfg.customAccent : "",
        customAccent2: cfg && cfg.customAccent2 ? cfg.customAccent2 : "",
        customBg: cfg && cfg.customBg ? cfg.customBg : ""
      }));
    } catch (e) {}
  }

  // 1. Page load par 0ms me cached theme lagao (no flicker)
  try {
    var cachedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (cachedTheme) {
      applyUniversalTheme(JSON.parse(cachedTheme));
    } else {
      applyUniversalTheme({ theme: "ocean-blue" });
    }
  } catch (e) {
    applyUniversalTheme({ theme: "ocean-blue" });
  }

  // 2. Firestore se live Admin theme sync karo (Firebase SDK ya REST API se)
  function syncThemeFromAdmin() {
    if (typeof firebase !== "undefined" && firebase.apps && firebase.apps.length && typeof firebase.firestore === "function") {
      try {
        firebase.firestore().collection("site_settings").doc("site_theme").onSnapshot(function (doc) {
          if (doc.exists) {
            applyUniversalTheme(doc.data() || {});
          }
        }, function () {});
        return;
      } catch (e) {}
    }

    // Jin pages par Firebase SDK load nahi hai (contact.html, syllabus.html, etc.)
    if (typeof fetch === "function") {
      fetch(FIRESTORE_THEME_REST_URL + "?t=" + Date.now(), { cache: "no-store" })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (json) {
          if (!json || !json.fields) return;
          var f = json.fields;
          applyUniversalTheme({
            theme: f.theme && f.theme.stringValue ? f.theme.stringValue : "ocean-blue",
            customAccent: f.customAccent && f.customAccent.stringValue ? f.customAccent.stringValue : "",
            customAccent2: f.customAccent2 && f.customAccent2.stringValue ? f.customAccent2.stringValue : "",
            customBg: f.customBg && f.customBg.stringValue ? f.customBg.stringValue : ""
          });
        })
        .catch(function () {});
    }
  }

  // =========================================================================
  // 🧭 UNIVERSAL FLOATING NAVBAR
  // =========================================================================
  var currentScript = document.currentScript;
  var scriptSrc = currentScript ? (currentScript.getAttribute("src") || "") : "";
  var basePath = scriptSrc.replace(/js\/universal-navbar\.js.*$/, "");

  var NAV_ITEMS = [
    { label: "Home", href: "index.html", match: ["index.html", ""] },
    { label: "Syllabus", href: "pages/syllabus.html", match: ["syllabus", "first-year", "second-year", "third-year", "semester1", "semester2", "semester3", "semester4", "semester5", "semester6"] },
    { label: "Notes", href: "pages/notes.html", match: ["notes"] },
    { label: "PYQs", href: "pages/pyqs.html", match: ["pyqs"] },
    { label: "Question Banks", href: "pages/question-bank.html", match: ["question-bank", "qb-"] },
    { label: "Sample Papers", href: "pages/paper-patterns.html", match: ["paper-patterns"] },
    { label: "Practicals", href: "pages/practical.html", match: ["practicals", "p-", "practicals"] },
    { label: "Contact", href: "pages/contact.html", match: ["contact"] }
  ];

  function getActiveHref() {
    var path = window.location.pathname.toLowerCase();
    var file = path.split("/").pop() || "index.html";

    // 1. Specific categories FIRST (taaki "first-year" ya "semester1" Syllabus se clash na kare)
    if (path.indexOf("/practical") !== -1 || file.indexOf("practical") !== -1 || file.indexOf("p-") === 0 || path.indexOf("/lab") !== -1) {
      return "pages/practical.html";
    }
    if (path.indexOf("/notes/") !== -1 || file.indexOf("notes") !== -1) {
      return "pages/notes.html";
    }
    if (path.indexOf("/pyqs/") !== -1 || file.indexOf("pyq") !== -1) {
      return "pages/pyqs.html";
    }
    if (file.indexOf("qb-") !== -1 || file.indexOf("question-bank") !== -1 || path.indexOf("/qb") !== -1) {
      return "pages/question-bank.html";
    }
    if (file.indexOf("paper-pattern") !== -1 || file.indexOf("sample-paper") !== -1) {
      return "pages/paper-patterns.html";
    }
    if (file.indexOf("contact") !== -1) {
      return "pages/contact.html";
    }

    // 2. Breadcrumb fallback (agar file name me category na likhi ho)
    var bc = document.querySelector(".breadcrumb");
    if (bc) {
      var bcText = bc.textContent.toLowerCase();
      if (bcText.indexOf("practical") !== -1) return "pages/practical.html";
      if (bcText.indexOf("question bank") !== -1) return "pages/question-bank.html";
      if (bcText.indexOf("pyq") !== -1) return "pages/pyqs.html";
      if (bcText.indexOf("notes") !== -1) return "pages/notes.html";
      if (bcText.indexOf("paper pattern") !== -1 || bcText.indexOf("sample paper") !== -1) return "pages/paper-patterns.html";
      if (bcText.indexOf("syllabus") !== -1) return "pages/syllabus.html";
    }

    // 3. Home & Syllabus fallback
    if (file === "" || file === "index.html") {
      return "index.html";
    }

    for (var i = 0; i < NAV_ITEMS.length; i++) {
      var item = NAV_ITEMS[i];
      for (var j = 0; j < item.match.length; j++) {
        var token = item.match[j];
        if (token !== "" && file.indexOf(token) !== -1) return item.href;
      }
    }
    return "";
  }

  function buildNavbarHTML() {
    var activeHref = getActiveHref();

    var linksHTML = NAV_ITEMS.map(function (item) {
      var isActive = item.href === activeHref ? " active" : "";
      return '<a href="' + basePath + item.href + '" class="nav-link' + isActive + '">' + item.label + "</a>";
    }).join("\n        ");

    return (
      '<header class="navbar fors-u-nav" id="forskoUniversalNav">' +
        '<div class="nav-container">' +
          '<a href="' + basePath + 'index.html" class="logo">' +
            '<img src="' + basePath + 'images/FORSKO2.png" alt="Forsko Logo" class="logo-image">' +
          "</a>" +
          '<nav class="nav-menu" id="forskoNavMenu">' +
            linksHTML +
          "</nav>" +
          '<button class="hamburger" id="forskoHamburger" type="button" aria-label="Toggle navigation">' +
            '<i class="fa-solid fa-bars"></i>' +
          "</button>" +
        "</div>" +
      "</header>"
    );
  }

  function applyHeroOffset(navEl) {
    // Body par kabhi paddingTop nahi lagayenge (warna upar dark rectangle dikhta hai)
    document.body.style.paddingTop = "";

    var firstTarget = document.querySelector(".hero, .page-hero");

    if (!firstTarget) {
      var container = document.querySelector("main") || document.body;
      var children = Array.prototype.slice.call(container.children);
      for (var i = 0; i < children.length; i++) {
        var el = children[i];
        var tag = el.tagName;
        if (
          el === navEl ||
          el.id === "forskoLiveNoticeBar" ||
          tag === "SCRIPT" ||
          tag === "STYLE" ||
          tag === "LINK"
        ) {
          continue;
        }
        var cs = window.getComputedStyle(el);
        if (cs.position === "fixed" || cs.display === "none") {
          continue;
        }
        firstTarget = el;
        break;
      }
    }

    if (firstTarget) {
      firstTarget.classList.add("fors-nav-offset");

      // Agar page ki apni CSS strong !important se padding-top kam rakhe to inline safeguard
      var currentPad = parseFloat(window.getComputedStyle(firstTarget).paddingTop) || 0;
      var minPad = window.innerWidth <= 768 ? 112 : 125;
      if (currentPad < minPad) {
        firstTarget.style.setProperty("padding-top", minPad + "px", "important");
      }
    }
  }

  function initUniversalNavbar() {
    var mountPoint = document.getElementById("forsko-navbar") || document.getElementById("navbar");
    var wrapper = document.createElement("div");
    wrapper.innerHTML = buildNavbarHTML();
    var navEl = wrapper.firstElementChild;

    if (mountPoint && mountPoint.parentNode) {
      mountPoint.parentNode.replaceChild(navEl, mountPoint);
    } else {
      document.body.insertBefore(navEl, document.body.firstChild);
    }

    applyHeroOffset(navEl);
    syncThemeFromAdmin();

    var hamburger = document.getElementById("forskoHamburger");
    var navMenu = document.getElementById("forskoNavMenu");

    function closeMenu() {
      if (!navMenu) return;
      navMenu.classList.remove("active");
      var icon = hamburger ? hamburger.querySelector("i") : null;
      if (icon) {
        icon.classList.remove("fa-xmark");
        icon.classList.add("fa-bars");
      }
    }

    if (hamburger && navMenu) {
      hamburger.addEventListener("click", function (e) {
        e.stopPropagation();
        var isOpen = navMenu.classList.toggle("active");
        var icon = hamburger.querySelector("i");
        if (icon) {
          if (isOpen) {
            icon.classList.remove("fa-bars");
            icon.classList.add("fa-xmark");
          } else {
            icon.classList.remove("fa-xmark");
            icon.classList.add("fa-bars");
          }
        }
      });

      navMenu.querySelectorAll(".nav-link").forEach(function (link) {
        link.addEventListener("click", closeMenu);
      });

      document.addEventListener("click", function (e) {
        if (navMenu.classList.contains("active") && !navEl.contains(e.target)) {
          closeMenu();
        }
      });

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeMenu();
      });
    }

    window.addEventListener("scroll", function () {
      if (window.scrollY > 20) {
        navEl.classList.add("scrolled");
      } else {
        navEl.classList.remove("scrolled");
      }
    }, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUniversalNavbar);
  } else {
    initUniversalNavbar();
  }
})();


(() => {
  const nav = document.querySelector('header.navbar.fors-u-nav');
  if (!nav) return;

  // 1. Real Optical Glass Bending (SVG feDisplacementMap for Chromium Navbar)
  if (!document.getElementById('fk-liquid-refract')) {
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
  }

  // 2. Dynamic Capsule Scroll Morph
  const syncScroll = () => nav.classList.toggle('scrolled', window.scrollY > 30);
  window.addEventListener('scroll', syncScroll, { passive: true });
  syncScroll();

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 3. Single rAF Batch (Zero-Lag Navbar Reflection + Rubber Stretch)
  const navContainer = nav.querySelector('.nav-container');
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

  if (navContainer) {
    navContainer.addEventListener('pointermove', (e) => {
      const r = navContainer.getBoundingClientRect();
      schedule(navContainer, {
        '--fk-mx': `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`,
        '--fk-my': `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`
      });
    }, { passive: true });
  }

  nav.querySelectorAll('.nav-link, .logo, .hamburger').forEach((el) => {
    let pressed = false;

    const applyRubber = (e, isHold) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1.25, 1.25);
      const ny = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1.25, 1.25);

      const pullX = nx * (isHold ? 7 : 5);
      const pullY = ny * (isHold ? 5 : 3.5);
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);

      const sx = isHold ? 1.07 + ax * 0.04 : 1.045 + ax * 0.05 - ay * 0.02;
      const sy = isHold ? 0.87 + ay * 0.03 : 1.045 + ay * 0.05 - ax * 0.02;

      schedule(el, {
        '--fk-tx': `${pullX.toFixed(2)}px`,
        '--fk-ty': `${(pullY + (isHold ? 1.5 : -2.5)).toFixed(2)}px`,
        '--fk-sx': sx.toFixed(3),
        '--fk-sy': sy.toFixed(3)
      });
    };

    const resetRubber = () => {
      pressed = false;
      el.classList.remove('fk-rubber-pulling', 'fk-rubber-pressed');
      schedule(el, {
        '--fk-tx': null,
        '--fk-ty': null,
        '--fk-sx': null,
        '--fk-sy': null
      });
    };

    el.addEventListener('pointerdown', (e) => {
      pressed = true;
      el.classList.add('fk-rubber-pressed');
      applyRubber(e, true);
    }, { passive: true });

    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' && !pressed) return;
      el.classList.add('fk-rubber-pulling');
      applyRubber(e, pressed);
    }, { passive: true });

    el.addEventListener('pointerup', (e) => {
      if (!pressed) return;
      pressed = false;
      el.classList.remove('fk-rubber-pressed');
      if (e.pointerType === 'mouse') {
        el.classList.add('fk-rubber-pulling');
        applyRubber(e, false);
      } else {
        resetRubber();
      }
    }, { passive: true });

    el.addEventListener('pointerleave', resetRubber, { passive: true });
    el.addEventListener('pointercancel', resetRubber, { passive: true });
  });
})();
