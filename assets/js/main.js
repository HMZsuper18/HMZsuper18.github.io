(function () {
  "use strict";

  const doc = document;
  const body = doc.body;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Mobile menu ---------- */

  const menuToggle = doc.getElementById("menuToggle");
  const mobileMenu = doc.getElementById("mobileMenu");

  function closeMenu() {
    if (!menuToggle || !mobileMenu) return;
    menuToggle.setAttribute("aria-expanded", "false");
    mobileMenu.classList.remove("open");
    body.classList.remove("menu-open");
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", function () {
      const open = menuToggle.getAttribute("aria-expanded") === "true";
      menuToggle.setAttribute("aria-expanded", open ? "false" : "true");
      mobileMenu.classList.toggle("open", !open);
      body.classList.toggle("menu-open", !open);
    });

    mobileMenu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeMenu);
    });

    doc.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeMenu();
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 820) closeMenu();
    });
  }

  /* ---------- Header + scroll progress ---------- */

  const header = doc.querySelector(".site-header");
  const progress = doc.getElementById("scrollProgress");
  let ticking = false;

  function onScroll() {
    const scrollTop = window.scrollY || doc.documentElement.scrollTop;
    const height = doc.documentElement.scrollHeight - window.innerHeight;

    if (header) header.classList.toggle("scrolled", scrollTop > 16);
    if (progress) progress.style.width = (height > 0 ? Math.min(scrollTop / height, 1) * 100 : 0) + "%";
    ticking = false;
  }

  window.addEventListener("scroll", function () {
    if (!ticking) {
      window.requestAnimationFrame(onScroll);
      ticking = true;
    }
  }, { passive: true });
  onScroll();

  /* ---------- Reveal on scroll ---------- */

  const revealItems = doc.querySelectorAll(".reveal");
  if (revealItems.length && !reduceMotion.matches) {
    body.classList.add("reveal-enabled");

    function revealInView() {
      revealItems.forEach(function (item) {
        if (item.classList.contains("is-visible")) return;
        const rect = item.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.94) item.classList.add("is-visible");
      });
    }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.06, rootMargin: "0px 0px -2% 0px" });

      revealItems.forEach(function (item) { observer.observe(item); });
    }

    window.addEventListener("scroll", revealInView, { passive: true });
    window.addEventListener("resize", revealInView);
    window.setTimeout(revealInView, 120);
    revealInView();
  } else {
    revealItems.forEach(function (item) { item.classList.add("is-visible"); });
  }

  /* ---------- Active section nav ---------- */

  const sectionLinks = doc.querySelectorAll('.nav-links a[href^="#"]');
  if (sectionLinks.length && "IntersectionObserver" in window) {
    const sections = Array.from(sectionLinks).map(function (link) {
      return doc.querySelector(link.getAttribute("href"));
    }).filter(Boolean);

    const sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        sectionLinks.forEach(function (link) {
          const active = link.getAttribute("href") === "#" + entry.target.id;
          if (active) link.setAttribute("aria-current", "page");
          else link.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-35% 0px -55% 0px", threshold: 0 });

    sections.forEach(function (section) { sectionObserver.observe(section); });
  }

  /* ---------- Footer year ---------- */

  doc.querySelectorAll("[data-year]").forEach(function (node) {
    node.textContent = new Date().getFullYear();
  });

  /* ---------- 3D scene + effects toggle ---------- */

  const STORAGE_KEY = "hmz-effects";
  const toggle = doc.getElementById("effectsToggle");
  const sceneHost = doc.getElementById("scene");
  let sceneInstance = null;
  let scenePromise = null;

  function storedPreference() {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch (_) {
      return null;
    }
  }

  function savePreference(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch (_) { /* storage may be blocked */ }
  }

  let effectsOn = storedPreference();
  if (effectsOn === null) effectsOn = reduceMotion.matches ? "off" : "on";
  effectsOn = effectsOn !== "off";

  const effectParam = new URLSearchParams(window.location.search).get("effects");
  if (effectParam === "off") effectsOn = false;
  if (effectParam === "on") effectsOn = true;

  function updateToggle() {
    if (!toggle) return;
    toggle.setAttribute("aria-pressed", effectsOn ? "true" : "false");
    toggle.setAttribute("aria-label", effectsOn ? "Effects on — turn off 3D cave effects" : "Effects off — turn on 3D cave effects");
    const label = toggle.querySelector("[data-effects-label]");
    if (label) label.textContent = effectsOn ? "Effects on" : "Effects off";
  }

  function loadScene() {
    if (!sceneHost) return Promise.resolve(null);
    if (!scenePromise) {
      scenePromise = import("./scene.js")
        .then(function (module) {
          return module.initScene(sceneHost);
        })
        .catch(function (error) {
          console.warn("3D scene unavailable:", error);
          return null;
        });
    }
    return scenePromise;
  }

  function enableScene() {
    if (!sceneHost) return;
    body.classList.remove("no-3d");
    loadScene().then(function (instance) {
      if (!instance) return;
      if (!effectsOn) {
        instance.destroy();
        scenePromise = null;
        return;
      }
      sceneInstance = instance;
      body.classList.add("scene-ready");
    });
  }

  function disableScene() {
    body.classList.remove("scene-ready");
    body.classList.add("no-3d");
    if (sceneInstance) {
      sceneInstance.destroy();
      sceneInstance = null;
    }
    scenePromise = null;
  }

  function applyEffects() {
    updateToggle();
    if (!sceneHost) return;
    if (effectsOn) enableScene();
    else disableScene();
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      effectsOn = !effectsOn;
      savePreference(effectsOn ? "on" : "off");
      applyEffects();
    });
  }

  if (sceneHost) {
    applyEffects();
    const onMotionChange = function () {
      if (!storedPreference()) {
        effectsOn = !reduceMotion.matches;
        applyEffects();
      }
    };
    if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onMotionChange);
    else if (reduceMotion.addListener) reduceMotion.addListener(onMotionChange);
  }

  /* ---------- Copy email ---------- */

  doc.querySelectorAll("[data-copy-email]").forEach(function (button) {
    button.addEventListener("click", function () {
      const email = button.getAttribute("data-copy-email");
      if (!email || !navigator.clipboard) return;
      navigator.clipboard.writeText(email).then(function () {
        const original = button.textContent;
        button.textContent = "Copied";
        window.setTimeout(function () { button.textContent = original; }, 1600);
      }).catch(function () { /* ignore */ });
    });
  });
})();
