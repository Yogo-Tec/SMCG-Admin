"use strict";

/**
 * Sri Mahavishnu Colour Graphicz - Navbar & Header Controller
 * Handles header elevation/blur on scroll and mobile navigation drawer collapse.
 */
document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector(".site-header");
  const navMenu = document.querySelector("#siteNavigation");
  const toggler = document.querySelector(".nav-toggle, .mobile-menu-btn");

  // Sticky header elevation on scroll
  const setHeaderState = () => {
    if (header) {
      header.classList.toggle("is-scrolled", window.scrollY > 10);
    }
  };

  setHeaderState();
  window.addEventListener("scroll", setHeaderState, { passive: true });

  if (!navMenu) return;

  // Ensure backdrop element exists
  let backdrop = document.querySelector(".navbar-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.className = "navbar-backdrop";
    document.body.appendChild(backdrop);
  }

  // Helper to sync toggler button UI (icon, text, aria state)
  const updateTogglerUI = (isOpen) => {
    if (!toggler) return;
    toggler.setAttribute("aria-expanded", isOpen ? "true" : "false");
    toggler.classList.toggle("is-active", isOpen);

    const icon = toggler.querySelector("i");
    if (icon) {
      if (isOpen) {
        icon.className = "bi bi-x-lg";
      } else {
        icon.className = "bi bi-list";
      }
    }

    const textSpan = toggler.querySelector(".menu-text");
    if (textSpan) {
      textSpan.textContent = isOpen ? "Close" : "Menu";
    }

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

  // Close when clicking outside of the open mobile menu
  document.addEventListener("click", (e) => {
    if (window.innerWidth >= 992) return;
    if (!navMenu.classList.contains("show")) return;
    if (navMenu.contains(e.target) || (toggler && toggler.contains(e.target))) return;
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

  // Close when clicking any nav link or quote button on mobile
  navMenu.querySelectorAll(".nav-link, .quote-button").forEach((link) => {
    link.addEventListener("click", () => {
      if (window.innerWidth < 992) {
        closeMobileNav();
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
});

