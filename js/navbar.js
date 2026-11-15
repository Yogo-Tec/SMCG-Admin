"use strict";

/**
 * Sri Mahavishnu Colour Graphicz - Navbar & Header Controller
 * Handles header elevation/blur on scroll, mobile navigation drawer collapse,
 * ensures no duplicate button elements exist in the internal menu view,
 * and announcement ribbon interactive pause/resume controls.
 */
(function bootstrapNavbar() {
  const initNavbar = () => {
    if (window.__SMCG_NAVBAR_INIT__) return;
    window.__SMCG_NAVBAR_INIT__ = true;

    const header = document.querySelector(".site-header");
    const navMenu = document.querySelector("#siteNavigation");

    // Sticky header elevation on scroll
    const setHeaderState = () => {
      if (header) {
        header.classList.toggle("is-scrolled", window.scrollY > 10);
      }
    };

    setHeaderState();
    window.addEventListener("scroll", setHeaderState, { passive: true });

    if (!navMenu) return;

    // 1. Remove navigation/toggle button from internal menu view to prevent duplicate button elements
    const purgeInternalButtons = () => {
      const strayButtons = navMenu.querySelectorAll("button, .nav-toggle, .mobile-menu-btn, .mobile-drawer-header, .mobile-drawer-close");
      strayButtons.forEach((btn) => btn.remove());
    };
    purgeInternalButtons();

    // Watch for dynamic insertions to guarantee no duplicate buttons exist in the internal menu view
    const menuObserver = new MutationObserver(() => {
      purgeInternalButtons();
    });
    menuObserver.observe(navMenu, { childList: true, subtree: true });

    // Helper to dynamically calculate and update mobile menu top offset based on header
    const syncMenuPosition = () => {
      if (!header || window.innerWidth >= 992) return;
      const rect = header.getBoundingClientRect();
      const bottomPos = Math.round(rect.bottom);
      document.documentElement.style.setProperty("--mobile-menu-top", `${bottomPos + 6}px`);
    };

    syncMenuPosition();
    window.addEventListener("resize", syncMenuPosition, { passive: true });
    window.addEventListener("scroll", syncMenuPosition, { passive: true });

    // Ensure backdrop element exists
    let backdrop = document.querySelector(".navbar-backdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.className = "navbar-backdrop";
      document.body.appendChild(backdrop);
    }

    // Helper to sync all toggler button UI (icon, text, aria state)
    const updateTogglerUI = (isOpen) => {
      syncMenuPosition();
      document.body.classList.toggle("mobile-nav-open", isOpen);

      const allTogglers = document.querySelectorAll(".site-header .mobile-menu-btn, .site-header .nav-toggle, .mobile-menu-btn, .nav-toggle");
      allTogglers.forEach((btn) => {
        btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
        btn.classList.toggle("is-active", isOpen);

        const icon = btn.querySelector("i");
        if (icon) {
          icon.className = isOpen ? "bi bi-x-lg" : "bi bi-list";
        }

        const textSpan = btn.querySelector(".menu-text");
        if (textSpan) {
          textSpan.textContent = isOpen ? "Close" : "Menu";
        }
      });

      if (backdrop) {
        backdrop.classList.toggle("active", isOpen);
      }
    };

    // Close mobile navigation drawer cleanly
    const closeMobileNav = () => {
      if (window.bootstrap?.Collapse) {
        const bsCollapse = window.bootstrap.Collapse.getOrCreateInstance(navMenu, { toggle: false });
        bsCollapse.hide();
      } else {
        navMenu.classList.remove("show");
        updateTogglerUI(false);
      }
    };

    // Open mobile navigation drawer cleanly
    const openMobileNav = () => {
      if (window.bootstrap?.Collapse) {
        const bsCollapse = window.bootstrap.Collapse.getOrCreateInstance(navMenu, { toggle: false });
        bsCollapse.show();
      } else {
        navMenu.classList.add("show");
        updateTogglerUI(true);
      }
    };

    // Handle header toggler click directly and reliably
    const allTogglers = document.querySelectorAll(".site-header .mobile-menu-btn, .site-header .nav-toggle, .mobile-menu-btn, .nav-toggle");
    allTogglers.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (!window.bootstrap?.Collapse) {
          e.preventDefault();
          const isOpen = navMenu.classList.contains("show");
          if (isOpen) {
            closeMobileNav();
          } else {
            openMobileNav();
          }
        } else {
          // Allow Bootstrap to toggle, then verify state
          setTimeout(() => {
            const isOpen = navMenu.classList.contains("show") || navMenu.classList.contains("collapsing");
            updateTogglerUI(isOpen);
          }, 50);
        }
      });
    });

    // Observe class mutations on navMenu to keep UI perfectly synchronized
    const classObserver = new MutationObserver(() => {
      const isShown = navMenu.classList.contains("show");
      updateTogglerUI(isShown);
    });
    classObserver.observe(navMenu, { attributes: true, attributeFilter: ["class"] });

    // Listen to Bootstrap collapse events on the nav menu
    navMenu.addEventListener("show.bs.collapse", () => {
      updateTogglerUI(true);
    });

    navMenu.addEventListener("shown.bs.collapse", () => {
      updateTogglerUI(true);
    });

    navMenu.addEventListener("hide.bs.collapse", () => {
      updateTogglerUI(false);
    });

    navMenu.addEventListener("hidden.bs.collapse", () => {
      updateTogglerUI(false);
    });

    // Ensure touches and clicks inside the menu drawer do NOT bubble up to trigger outside-click close
    navMenu.addEventListener("click", (e) => {
      e.stopPropagation();
    });
    navMenu.addEventListener("touchstart", (e) => {
      e.stopPropagation();
    }, { passive: true });

    // Close when clicking outside of the open mobile menu
    document.addEventListener("click", (e) => {
      if (window.innerWidth >= 992) return;
      if (!navMenu.classList.contains("show")) return;

      let isToggler = false;
      allTogglers.forEach((btn) => {
        if (btn.contains(e.target)) isToggler = true;
      });
      if (navMenu.contains(e.target) || isToggler) return;

      closeMobileNav();
    });

    // Close on backdrop click
    if (backdrop) {
      backdrop.addEventListener("click", () => {
        closeMobileNav();
      });
    }

    // Close on Escape key press
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && navMenu.classList.contains("show")) {
        closeMobileNav();
      }
    });

    // Close when clicking any nav link or quote button on mobile AFTER allowing navigation
    navMenu.querySelectorAll(".nav-link, .quote-button").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (window.innerWidth < 992) {
          e.stopPropagation();
          setTimeout(() => {
            closeMobileNav();
          }, 120);
        }
      });
    });

    // Auto-close if resizing viewport from mobile to desktop
    window.addEventListener("resize", () => {
      if (window.innerWidth >= 992) {
        if (navMenu.classList.contains("show")) {
          closeMobileNav();
        }
        updateTogglerUI(false);
      }
    });

    // Initial state validation
    const initialOpen = navMenu.classList.contains("show");
    updateTogglerUI(initialOpen);

    // Announcement ribbon interactive pause/resume on hover or tap
    const initRibbonInteraction = () => {
      const ribbon = document.getElementById("smcgTopAnnouncementRibbon");
      if (!ribbon) return;
      const ticker = ribbon.querySelector(".smcg-ribbon-ticker-content, .smcg-ribbon-wrapper");
      if (!ticker || ticker.dataset.tapBound) return;
      ticker.dataset.tapBound = "true";

      let isPaused = false;
      const togglePause = (e) => {
        if (e.target.closest(".smcg-ribbon-close-btn") || e.target.closest(".ribbon-cta-btn")) return;
        isPaused = !isPaused;
        ticker.classList.toggle("is-paused", isPaused);
        ribbon.classList.toggle("is-paused", isPaused);
      };

      ticker.addEventListener("click", togglePause);
      ticker.addEventListener("touchend", togglePause, { passive: true });
    };

    initRibbonInteraction();
    const ribbonObserver = new MutationObserver(() => {
      initRibbonInteraction();
    });
    ribbonObserver.observe(document.body, { childList: true });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initNavbar);
  } else {
    initNavbar();
  }
})();
