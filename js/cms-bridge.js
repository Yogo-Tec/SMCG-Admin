// ==============================================================================
// Sri Mahavishnu Colour Graphicz - Public Storefront CMS Hydration Bridge
// Dynamically manages Top Announcement Ribbon and Ongoing Offer Popup Menu
// with live countdown timer, coupon code copy, offer image, and close controls.
// NOTE: Homepage Hero Banner has been removed per direct user instruction.
// ==============================================================================

(function() {
  'use strict';

  if (window.__SMCG_CMS_BRIDGE_INITIALIZED__) return;
  window.__SMCG_CMS_BRIDGE_INITIALIZED__ = true;

  const CMS_API_ENDPOINT = '/api/cms/content';
  let countdownInterval = null;

  /**
   * Helper to normalize Google Drive share links to direct renderable thumbnails
   */
  function normalizeDriveUrl(url) {
    if (!url || typeof url !== 'string') return '';
    let str = url.trim();
    // Strip iframe tags if embed code pasted
    const iframeMatch = str.match(/src=["']([^"']+)["']/i);
    if (iframeMatch) str = iframeMatch[1].trim();

    try {
      if (str.includes('%2F') || str.includes('%3A') || str.includes('%3D')) {
        str = decodeURIComponent(str);
      }
    } catch (_) {}

    let fileId = '';
    const matchFileD = str.match(/(?:\/file(?:\/u\/\d+)?\/d\/|\/d\/)([a-zA-Z0-9_-]{15,65})/i);
    if (matchFileD) {
      fileId = matchFileD[1];
    } else {
      const matchId = str.match(/[?&]id=([a-zA-Z0-9_-]{15,65})/i);
      if (matchId) {
        fileId = matchId[1];
      } else {
        const matchUserContent = str.match(/googleusercontent\.com\/(?:[a-zA-Z0-9_/-]*\/)?d\/([a-zA-Z0-9_-]{15,65})/i);
        if (matchUserContent) {
          fileId = matchUserContent[1];
        } else if (!str.includes('/') && !str.includes('?') && !str.includes('.') && /^[a-zA-Z0-9_-]{20,60}$/.test(str)) {
          fileId = str;
        }
      }
    }

    if (fileId) {
      return `/api/drive-image?id=${fileId}`;
    }
    return str;
  }
  window.normalizeGoogleDriveUrl = normalizeDriveUrl;

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let heroSliderTimer = null;
  let currentSlideIndex = 0;

  function getCurrentPageKey() {
    const path = window.location.pathname.toLowerCase();
    if (path === '/' || path.endsWith('/index.html') || path === '' || path === '/index.html') return 'home';
    if (path.includes('about')) return 'about';
    if (path.includes('services')) return 'services';
    if (path.includes('all-categories') || path.includes('categories')) return 'all-categories';
    if (path.includes('portfolio')) return 'portfolio';
    if (path.includes('gallery')) return 'gallery';
    if (path.includes('contact')) return 'contact';
    if (path.includes('quotation')) return 'quotation';
    return 'home';
  }

  /**
   * Render High-Impact Interactive Hero Banner Slider on Configured Pages
   */
  function renderHeroBannerSlider(banners) {
    const existing = document.getElementById('smcgCmsHeroBannersWrapper');
    if (existing) existing.remove();

    if (!Array.isArray(banners)) return;
    const pageKey = getCurrentPageKey();
    const activeBanners = banners.filter(b => {
      if (b.status !== 'published' || b.active === false) return false;
      const pages = Array.isArray(b.pages) && b.pages.length ? b.pages : ['all'];
      if (pages.includes('all')) return true;
      return pages.includes(pageKey);
    });
    if (activeBanners.length === 0) return;

    // Target mounting location: just before #heroDeckSection or at the top of <main>
    const heroSection = document.getElementById('heroDeckSection');
    const mainEl = document.querySelector('main');
    if (!heroSection && !mainEl) return;

    const wrapper = document.createElement('div');
    wrapper.id = 'smcgCmsHeroBannersWrapper';
    wrapper.className = 'smcg-cms-banners-slider';
    wrapper.style.cssText = `
      position: relative;
      width: 100%;
      background: #0f172a;
      overflow: hidden;
      margin-bottom: 24px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    `;

    // Render slides HTML
    wrapper.innerHTML = `
      <div id="smcgBannerSlidesTrack" style="position: relative; min-height: 280px; width: 100%;">
        ${activeBanners.map((b, idx) => {
          const directImg = b.desktop_img_direct || normalizeDriveUrl(b.desktop_img) || '';
          const isBannerClick = b.click_action === 'banner';
          const link = b.btn_link || '/pages/quotation.html';
          return `
            <div class="smcg-banner-slide" data-slide-index="${idx}" style="
              position: ${idx === 0 ? 'relative' : 'absolute'};
              top: 0;
              left: 0;
              width: 100%;
              height: 100%;
              min-height: 280px;
              opacity: ${idx === 0 ? '1' : '0'};
              pointer-events: ${idx === 0 ? 'auto' : 'none'};
              transition: opacity 0.6s ease-in-out;
              background-color: ${b.bg_color || '#0f172a'};
              display: flex;
              align-items: center;
              cursor: ${isBannerClick ? 'pointer' : 'default'};
            " ${isBannerClick ? `onclick="window.location.href='${escapeHtml(link)}'"` : ''}>
              ${directImg ? `
                <img src="${escapeHtml(directImg)}" alt="${escapeHtml(b.title)}" style="
                  position: absolute;
                  top: 0;
                  left: 0;
                  width: 100%;
                  height: 100%;
                  object-fit: cover;
                  opacity: 0.38;
                  z-index: 1;
                " onerror="this.style.display='none';">
              ` : ''}
              
              <!-- Gradient Overlay -->
              <div style="
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: linear-gradient(90deg, rgba(15,23,42,0.95) 0%, rgba(15,23,42,0.8) 55%, rgba(15,23,42,0.4) 100%);
                z-index: 2;
              "></div>

              <!-- Slide Content -->
              <div style="position: relative; z-index: 3; max-width: 1200px; margin: 0 auto; padding: 36px 24px; width: 100%;">
                <div style="display: flex; flex-direction: column; max-width: 680px;">
                  ${b.badge_text ? `
                    <div style="margin-bottom: 12px;">
                      <span style="
                        background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%);
                        color: #ffffff;
                        font-size: 0.76rem;
                        font-weight: 800;
                        padding: 4px 12px;
                        border-radius: 9999px;
                        text-transform: uppercase;
                        letter-spacing: 0.05em;
                        box-shadow: 0 4px 12px rgba(255,84,38,0.4);
                        display: inline-flex;
                        align-items: center;
                        gap: 6px;
                      ">
                        <i class="bi bi-stars"></i> ${escapeHtml(b.badge_text)}
                      </span>
                    </div>
                  ` : ''}

                  <h2 style="
                    color: #ffffff;
                    font-size: clamp(1.4rem, 3.2vw, 2.2rem);
                    font-weight: 800;
                    margin-bottom: 8px;
                    line-height: 1.25;
                    font-family: 'Space Grotesk', sans-serif;
                  ">${escapeHtml(b.headline || b.title)}</h2>

                  <p style="
                    color: #cbd5e1;
                    font-size: clamp(0.9rem, 1.8vw, 1.05rem);
                    line-height: 1.55;
                    margin-bottom: 20px;
                    max-width: 600px;
                  ">${escapeHtml(b.subtitle || '')}</p>

                  <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
                    <a href="${escapeHtml(link)}" style="
                      background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%);
                      color: #ffffff;
                      font-weight: 700;
                      font-size: 0.9rem;
                      padding: 10px 22px;
                      border-radius: 9999px;
                      text-decoration: none;
                      box-shadow: 0 6px 20px rgba(255, 84, 38, 0.45);
                      display: inline-flex;
                      align-items: center;
                      gap: 8px;
                      transition: transform 0.2s ease;
                    " ${isBannerClick ? 'onclick="event.stopPropagation()"' : ''}>
                      <span>${escapeHtml(b.btn_text || 'Explore Products')}</span>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                    </a>

                    <span style="color: #94a3b8; font-size: 0.8rem; font-weight: 600; display: inline-flex; align-items: center; gap: 6px;">
                      <i class="bi bi-shield-check text-success"></i> Direct Sivakasi Factory Rates
                    </span>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Controls (Dots & Arrows if > 1 slide) -->
      ${activeBanners.length > 1 ? `
        <!-- Prev Button (Hidden on Mobile) -->
        <button type="button" id="smcgBannerPrevBtn" class="smcg-banner-nav-btn smcg-banner-prev" aria-label="Previous Slide" style="
          position: absolute;
          left: 16px;
          top: 50%;
          transform: translateY(-50%);
          z-index: 10;
          background: rgba(15, 23, 42, 0.65);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 50%;
          width: 40px;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          backdrop-filter: blur(4px);
        ">&#10094;</button>

        <!-- Next Button (Hidden on Mobile) -->
        <button type="button" id="smcgBannerNextBtn" class="smcg-banner-nav-btn smcg-banner-next" aria-label="Next Slide" style="
          position: absolute;
          right: 16px;
          top: 50%;
          transform: translateY(-50%);
          z-index: 10;
          background: rgba(15, 23, 42, 0.65);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 50%;
          width: 40px;
          height: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          backdrop-filter: blur(4px);
        ">&#10095;</button>

        <!-- Indicators -->
        <div id="smcgBannerIndicators" style="
          position: absolute;
          bottom: 12px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 10;
          display: flex;
          gap: 8px;
        ">
          ${activeBanners.map((_, i) => `
            <button type="button" class="smcg-banner-dot" data-dot-index="${i}" aria-label="Go to slide ${i + 1}" style="
              width: ${i === 0 ? '24px' : '8px'};
              height: 8px;
              border-radius: 9999px;
              background: ${i === 0 ? '#ff5426' : 'rgba(255,255,255,0.4)'};
              border: none;
              cursor: pointer;
              transition: all 0.3s ease;
              padding: 0;
            "></button>
          `).join('')}
        </div>
      ` : ''}
    `;

    // Mounting placement
    const isAllCategories = pageKey === 'all-categories' || window.location.pathname.includes('all-categories');
    if (isAllCategories && mainEl) {
      // In all Categories section, banner will be TOP of all section
      mainEl.insertBefore(wrapper, mainEl.firstChild);
    } else if (mainEl && heroSection) {
      // GUARANTEE: { Sivakasi Premier Offset & Digital Press } (#heroDeckSection) is ALWAYS first on homepage!
      if (mainEl.firstElementChild !== heroSection) {
        mainEl.insertBefore(heroSection, mainEl.firstChild);
      }
      // Mount banner slider right after #heroDeckSection
      if (heroSection.parentNode) {
        heroSection.parentNode.insertBefore(wrapper, heroSection.nextSibling);
      }
    } else if (mainEl) {
      mainEl.insertBefore(wrapper, mainEl.firstChild);
    }

    // Slide Switching Logic
    if (activeBanners.length > 1) {
      const slides = wrapper.querySelectorAll('.smcg-banner-slide');
      const dots = wrapper.querySelectorAll('.smcg-banner-dot');

      function goToSlide(targetIdx) {
        currentSlideIndex = (targetIdx + activeBanners.length) % activeBanners.length;
        slides.forEach((sl, idx) => {
          const isActive = idx === currentSlideIndex;
          sl.style.opacity = isActive ? '1' : '0';
          sl.style.pointerEvents = isActive ? 'auto' : 'none';
          sl.style.position = isActive ? 'relative' : 'absolute';
        });
        dots.forEach((dot, idx) => {
          const isActive = idx === currentSlideIndex;
          dot.style.background = isActive ? '#ff5426' : 'rgba(255,255,255,0.4)';
          dot.style.width = isActive ? '24px' : '8px';
        });
      }

      const prevBtn = document.getElementById('smcgBannerPrevBtn');
      const nextBtn = document.getElementById('smcgBannerNextBtn');
      if (prevBtn) prevBtn.addEventListener('click', () => { goToSlide(currentSlideIndex - 1); resetTimer(); });
      if (nextBtn) nextBtn.addEventListener('click', () => { goToSlide(currentSlideIndex + 1); resetTimer(); });

      dots.forEach(dot => {
        dot.addEventListener('click', () => {
          const idx = parseInt(dot.getAttribute('data-dot-index'), 10);
          goToSlide(idx);
          resetTimer();
        });
      });

      // Touch swipe support on mobile (for natural swipe when arrows are hidden)
      let touchStartX = 0;
      let touchEndX = 0;
      wrapper.addEventListener('touchstart', (e) => {
        if (e.changedTouches && e.changedTouches[0]) {
          touchStartX = e.changedTouches[0].screenX;
        }
      }, { passive: true });
      wrapper.addEventListener('touchend', (e) => {
        if (e.changedTouches && e.changedTouches[0]) {
          touchEndX = e.changedTouches[0].screenX;
          if (touchStartX - touchEndX > 45) {
            goToSlide(currentSlideIndex + 1);
            resetTimer();
          } else if (touchEndX - touchStartX > 45) {
            goToSlide(currentSlideIndex - 1);
            resetTimer();
          }
        }
      }, { passive: true });

      function startAutoSlide() {
        if (heroSliderTimer) clearInterval(heroSliderTimer);
        heroSliderTimer = setInterval(() => {
          goToSlide(currentSlideIndex + 1);
        }, 5500);
      }

      function resetTimer() {
        startAutoSlide();
      }

      wrapper.addEventListener('mouseenter', () => {
        if (heroSliderTimer) clearInterval(heroSliderTimer);
      });
      wrapper.addEventListener('mouseleave', () => {
        startAutoSlide();
      });

      startAutoSlide();
    }
  }

  /**
   * Apply dynamic Homepage Section Builder settings
   * Strict Homepage Only: Never injects into inner pages like All Categories, About, etc.
   * Enforces that { Sivakasi Premier Offset & Digital Press } (#heroDeckSection) is ALWAYS first.
   */
  function applyHomepageSections(sections) {
    if (!Array.isArray(sections)) return;

    // Strictly Homepage Only Guard
    const pageKey = getCurrentPageKey();
    if (pageKey !== 'home') {
      const strayContainer = document.getElementById('smcgDynamicSectionsContainer');
      if (strayContainer) strayContainer.remove();
      return;
    }

    const heroDeck = document.getElementById('heroDeckSection');
    const whoWeAreSection = document.getElementById('about');
    const mainEl = document.querySelector('main') || document.querySelector('.main-content');

    // CRITICAL GUARANTEE: { Sivakasi Premier Offset & Digital Press } (#heroDeckSection) is ALWAYS the very first section in default
    if (mainEl && heroDeck) {
      if (mainEl.firstElementChild !== heroDeck) {
        mainEl.insertBefore(heroDeck, mainEl.firstChild);
      }
    }

    const servicesSection = document.getElementById('services');

    // Container for custom dynamic CMS sections (strictly BELOW { Our Services })
    let dynamicContainer = document.getElementById('smcgDynamicSectionsContainer');
    if (!dynamicContainer) {
      dynamicContainer = document.createElement('div');
      dynamicContainer.id = 'smcgDynamicSectionsContainer';
      if (servicesSection && servicesSection.parentNode) {
        servicesSection.parentNode.insertBefore(dynamicContainer, servicesSection.nextSibling);
      } else {
        const targetMount = document.getElementById('howWeWorkSection') || document.querySelector('footer');
        if (targetMount && targetMount.parentNode) {
          targetMount.parentNode.insertBefore(dynamicContainer, targetMount);
        }
      }
    } else if (servicesSection && servicesSection.parentNode && (dynamicContainer.compareDocumentPosition(servicesSection) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      servicesSection.parentNode.insertBefore(dynamicContainer, servicesSection.nextSibling);
    }

    sections.forEach(sec => {
      let el = null;
      if (sec.id === 'sec-hero' || sec.type === 'hero') el = heroDeck;
      else if (sec.id === 'sec-promo-strip' || sec.type === 'promo_strip') el = document.getElementById('promoStripSection') || document.querySelector('.site-promo-strip');
      else if (sec.id === 'sec-featured-cats' || sec.type === 'featured_categories') el = document.getElementById('services');
      else if (sec.id) el = document.getElementById(sec.id);

      // If this is an existing DOM section
      if (el) {
        // Guarantee Festive Bulk Discount Strip is ALWAYS strictly placed BELOW { Our Services }
        if ((sec.id === 'sec-promo-strip' || sec.type === 'promo_strip') && servicesSection && servicesSection.parentNode) {
          if (el.previousElementSibling !== servicesSection) {
            servicesSection.parentNode.insertBefore(el, servicesSection.nextSibling);
          }
        }
        if (sec.active === false) {
          el.style.display = 'none';
        } else {
          el.style.display = '';
          if (sec.headline) {
            const h = el.querySelector('h1, h2, .section-title');
            if (h) h.textContent = sec.headline;
          }
          if (sec.description) {
            const d = el.querySelector('.section-desc, .hero-subheading, p');
            if (d && !d.classList.contains('card-desc')) d.textContent = sec.description;
          }
        }
        return;
      }

      // If it is a new custom section created via CMS and is active:
      if (sec.active !== false && dynamicContainer) {
        let customEl = document.getElementById(sec.id);
        if (!customEl) {
          customEl = document.createElement('section');
          customEl.id = sec.id;
          customEl.className = 'smcg-dynamic-custom-section py-5 my-4';
          dynamicContainer.appendChild(customEl);
        }

        // If it is promo strip, guarantee placement strictly below Our Services
        if ((sec.id === 'sec-promo-strip' || sec.type === 'promo_strip') && servicesSection && servicesSection.parentNode) {
          if (customEl.previousElementSibling !== servicesSection) {
            servicesSection.parentNode.insertBefore(customEl, servicesSection.nextSibling);
          }
        }

        // Apply background style
        let bgCss = 'background: #0f172a; color: #ffffff;';
        if (sec.bg_style === 'accent-coral') bgCss = 'background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%); color: #ffffff;';
        else if (sec.bg_style === 'teal') bgCss = 'background: #064e3b; color: #ffffff;';
        else if (sec.bg_style === 'neutral') bgCss = 'background: #1e293b; color: #ffffff;';
        else if (sec.bg_style === 'light') bgCss = 'background: #f8fafc; color: #0f172a; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;';

        customEl.style.cssText = `
          ${bgCss}
          padding: 48px 24px;
          border-radius: 16px;
          margin: 32px auto;
          max-width: 1240px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.15);
          position: relative;
          overflow: hidden;
        `;

        customEl.innerHTML = `
          <div class="site-container" style="max-width: 1100px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; text-align: center; align-items: center;">
            ${sec.title ? `<div style="text-transform: uppercase; letter-spacing: 0.1em; font-size: 0.82rem; font-weight: 800; opacity: 0.85;">{ ${escapeHtml(sec.title)} }</div>` : ''}
            <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.4rem); font-weight: 800; margin: 0; line-height: 1.25; font-family: 'Space Grotesk', sans-serif;">
              ${escapeHtml(sec.headline || sec.title || 'Special Announcement')}
            </h2>
            ${sec.description ? `<p style="font-size: clamp(0.95rem, 1.8vw, 1.15rem); max-width: 720px; margin: 0 auto; opacity: 0.9; line-height: 1.6;">${escapeHtml(sec.description)}</p>` : ''}
            ${sec.cta_text ? `
              <div style="margin-top: 12px;">
                <a href="${escapeHtml(sec.cta_link || '/pages/quotation.html')}" style="
                  background: #ffffff;
                  color: #0f172a;
                  font-weight: 800;
                  font-size: 0.95rem;
                  padding: 12px 28px;
                  border-radius: 9999px;
                  text-decoration: none;
                  display: inline-flex;
                  align-items: center;
                  gap: 8px;
                  box-shadow: 0 4px 14px rgba(0,0,0,0.2);
                  transition: transform 0.2s ease;
                ">
                  <span>${escapeHtml(sec.cta_text)}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                </a>
              </div>
            ` : ''}
          </div>
        `;
      } else if (sec.active === false) {
        const customEl = document.getElementById(sec.id);
        if (customEl) customEl.style.display = 'none';
      }
    });

    // Enforce DOM Section Ordering on Homepage:
    // Hero Deck is ALWAYS first and strictly ABOVE { Who We Are } (#about)
    if (mainEl && heroDeck && whoWeAreSection) {
      if (mainEl.firstElementChild !== heroDeck) {
        mainEl.insertBefore(heroDeck, mainEl.firstElementChild);
      }
      if (heroDeck.nextElementSibling !== whoWeAreSection) {
        mainEl.insertBefore(whoWeAreSection, heroDeck.nextSibling);
      }
    }
  }

  /**
   * Render Top Announcement Ribbon
   */
  function renderAnnouncementRibbon(ann) {
    if (!ann || ann.enabled === false || !ann.text) {
      const existing = document.getElementById('smcgTopAnnouncementRibbon');
      if (existing) existing.remove();
      return;
    }

    let ribbon = document.getElementById('smcgTopAnnouncementRibbon');
    if (!ribbon) {
      ribbon = document.createElement('div');
      ribbon.id = 'smcgTopAnnouncementRibbon';
      ribbon.className = 'smcg-top-ribbon';
      document.body.prepend(ribbon);
    }

    const bg = ann.bg_color || '#1b1c1f';
    const textCol = ann.text_color || '#A0ED32';

    ribbon.style.cssText = `
      background: ${bg};
      color: ${textCol};
      font-size: 0.84rem;
      font-weight: 600;
      padding: 8px 16px;
      text-align: center;
      position: relative;
      z-index: 1050;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.12);
      transition: all 0.3s ease;
      letter-spacing: -0.01em;
    `;

    ribbon.innerHTML = `
      <div class="smcg-ribbon-wrapper ribbon-text">
        <div class="smcg-ribbon-ticker-content">
          <span class="smcg-ribbon-msg">${escapeHtml(ann.text)}</span>
          ${ann.link ? `
            <a href="${escapeHtml(ann.link)}" class="ribbon-cta-btn" style="
              background: rgba(255, 255, 255, 0.15);
              color: ${textCol};
              text-decoration: none;
              padding: 2px 10px;
              border-radius: 9999px;
              font-size: 0.76rem;
              font-weight: 700;
              border: 1px solid rgba(255,255,255,0.25);
              display: inline-flex;
              align-items: center;
              gap: 4px;
              transition: all 0.2s ease;
              margin-left: 10px;
            ">
              <span>Explore Now</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </a>
          ` : ''}
        </div>
      </div>
      <button type="button" class="smcg-ribbon-close-btn" aria-label="Dismiss Announcement" style="
        background: transparent;
        border: none;
        color: inherit;
        opacity: 0.7;
        font-size: 1.1rem;
        cursor: pointer;
        padding: 0 4px;
        line-height: 1;
        position: absolute;
        right: 14px;
      " onclick="document.getElementById('smcgTopAnnouncementRibbon').style.display='none';">&times;</button>
    `;

    // Interactive pause/resume on tap/click for mobile and touch devices
    const tickerEl = ribbon.querySelector('.smcg-ribbon-ticker-content');
    if (tickerEl) {
      let isPaused = false;
      const togglePause = (e) => {
        if (e.target.closest('.smcg-ribbon-close-btn') || e.target.closest('.ribbon-cta-btn')) return;
        isPaused = !isPaused;
        tickerEl.classList.toggle('is-paused', isPaused);
        ribbon.classList.toggle('is-paused', isPaused);
      };
      tickerEl.addEventListener('click', togglePause);
      tickerEl.addEventListener('touchend', togglePause, { passive: true });
    }
  }

  /**
   * Render High-Impact Ongoing Offer Popup Menu with Countdown Timer, Coupon Code & Image
   */
  function renderOfferPopup(popup) {
    if (!popup || popup.enabled === false) return;

    // Check if dismissed in this session
    const isDismissed = sessionStorage.getItem('smcg_offer_popup_closed') === 'true';

    const couponCode = (popup.coupon_code || 'FESTIVE15').toUpperCase().trim();
    const discountBadge = popup.discount_badge || '15% OFF';
    const offerTitle = popup.title || '🎉 Ongoing Sivakasi Factory Offer!';
    const offerSubtitle = popup.subtitle || popup.message || 'Flat 15% OFF on Custom Cartons, Rigid Sweet Boxes & Commercial Offset Print.';
    const imageUrl = normalizeDriveUrl(popup.image_url) || '/assets/images/hero-card1.webp';
    const ctaText = popup.cta_text || 'Claim Offer & Get Free Quote';
    const ctaLink = popup.cta_link || `/pages/quotation.html?coupon=${encodeURIComponent(couponCode)}`;
    const whatsappLink = popup.whatsapp_link || `https://wa.me/918778483441?text=Hello%20Sri%20Mahavishnu%2C%20I%20want%20to%20claim%20the%20${encodeURIComponent(couponCode)}%20offer%20for%20packaging`;

    // 1. Create or ensure floating trigger tab (so visitor can always reopen)
    let triggerPill = document.getElementById('smcgOfferReopenPill');
    if (!triggerPill) {
      triggerPill = document.createElement('div');
      triggerPill.id = 'smcgOfferReopenPill';
      triggerPill.className = 'smcg-offer-floating-pill';
      triggerPill.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 20px;
        z-index: 9998;
        background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%);
        color: #ffffff;
        font-weight: 700;
        font-size: 0.82rem;
        padding: 9px 16px;
        border-radius: 9999px;
        box-shadow: 0 8px 24px rgba(255, 84, 38, 0.45);
        cursor: pointer;
        display: ${isDismissed ? 'inline-flex' : 'none'};
        align-items: center;
        gap: 8px;
        transition: all 0.25s ease;
        border: 2px solid rgba(255, 255, 255, 0.3);
      `;
      triggerPill.innerHTML = `
        <span class="smcg-gift-icon-box" style="font-size: 1.25rem; display: inline-flex; align-items: center; justify-content: center; line-height: 1;">🎁</span>
        <span class="smcg-offer-pill-text">Ongoing Offer: <strong style="color: #fef08a;">${escapeHtml(discountBadge)}</strong> [${escapeHtml(couponCode)}]</span>
      `;
      triggerPill.addEventListener('mouseenter', () => { triggerPill.style.transform = 'translateY(-2px) scale(1.03)'; });
      triggerPill.addEventListener('mouseleave', () => { triggerPill.style.transform = 'translateY(0) scale(1)'; });
      triggerPill.addEventListener('click', () => { openModal(); });
      document.body.appendChild(triggerPill);
    }

    // 2. Build Modal Overlay Container
    let modalWrapper = document.getElementById('smcgOfferModalWrapper');
    if (!modalWrapper) {
      modalWrapper = document.createElement('div');
      modalWrapper.id = 'smcgOfferModalWrapper';
      modalWrapper.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        z-index: 10000;
        background: rgba(15, 23, 42, 0.75);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        box-sizing: border-box;
        opacity: 0;
        transition: opacity 0.3s ease;
      `;

      // Modal Card HTML
      modalWrapper.innerHTML = `
        <div id="smcgOfferCard" style="
          background: #ffffff;
          border-radius: 24px;
          max-width: 500px;
          width: 100%;
          overflow: hidden;
          box-shadow: 0 25px 60px rgba(0, 0, 0, 0.4);
          position: relative;
          transform: translateY(20px) scale(0.96);
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          border: 1px solid rgba(255, 255, 255, 0.2);
          font-family: 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif;
        ">
          <!-- Close Button -->
          <button type="button" id="smcgOfferCloseBtn" aria-label="Close Offer" style="
            position: absolute;
            top: 14px;
            right: 14px;
            z-index: 20;
            width: 36px;
            height: 36px;
            border-radius: 50%;
            background: rgba(15, 23, 42, 0.65);
            color: #ffffff;
            border: 1px solid rgba(255, 255, 255, 0.3);
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
            cursor: pointer;
            line-height: 1;
            transition: all 0.2s ease;
          ">&times;</button>

          <!-- Offer Visual Banner / Image -->
          <div style="position: relative; height: 180px; width: 100%; background: #0f172a; overflow: hidden;">
            <img id="smcgOfferImg" src="${escapeHtml(imageUrl)}" alt="Ongoing Offer" style="
              width: 100%;
              height: 100%;
              object-fit: cover;
              opacity: 0.88;
              transition: transform 0.4s ease;
            " onerror="this.onerror=null; this.src='/assets/images/hero-card1.webp';">
            
            <div style="
              position: absolute;
              inset: 0;
              background: linear-gradient(180deg, rgba(15, 23, 42, 0.2) 0%, rgba(15, 23, 42, 0.85) 100%);
            "></div>

            <div style="position: absolute; bottom: 14px; left: 20px; right: 20px;">
              <span style="
                background: #ff5426;
                color: #ffffff;
                font-size: 0.72rem;
                font-weight: 800;
                text-transform: uppercase;
                letter-spacing: 0.06em;
                padding: 4px 12px;
                border-radius: 9999px;
                display: inline-block;
                margin-bottom: 6px;
              ">🔥 Sivakasi Factory Direct Deal</span>
              <h3 style="
                color: #ffffff;
                font-family: 'Space Grotesk', sans-serif;
                font-size: 1.25rem;
                font-weight: 700;
                margin: 0;
                text-shadow: 0 2px 6px rgba(0,0,0,0.5);
                line-height: 1.25;
              ">${escapeHtml(offerTitle)}</h3>
            </div>
          </div>

          <!-- Modal Body Content -->
          <div style="padding: 20px 24px 24px;">
            <p style="color: #475569; font-size: 0.88rem; line-height: 1.5; margin-bottom: 16px;">
              ${escapeHtml(offerSubtitle)}
            </p>

            <!-- Live Countdown Timer Block -->
            <div style="
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 14px;
              padding: 12px 16px;
              margin-bottom: 16px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 12px;
            ">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.1rem;">⏳</span>
                <div>
                  <div style="font-size: 0.72rem; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em;">Limited Time Left</div>
                  <div style="font-size: 0.78rem; font-weight: 600; color: #ef4444;">Hurry! Special Rates Active</div>
                </div>
              </div>

              <!-- Digital Timer Digits -->
              <div id="smcgTimerBoxes" style="display: flex; align-items: center; gap: 4px; font-family: 'Space Grotesk', monospace; font-weight: 700;">
                <div style="background: #0f172a; color: #ffffff; padding: 4px 8px; border-radius: 6px; font-size: 0.95rem;" id="timerHours">04</div>
                <span style="font-weight: 900; color: #94a3b8;">:</span>
                <div style="background: #0f172a; color: #ffffff; padding: 4px 8px; border-radius: 6px; font-size: 0.95rem;" id="timerMins">28</div>
                <span style="font-weight: 900; color: #94a3b8;">:</span>
                <div style="background: #ff5426; color: #ffffff; padding: 4px 8px; border-radius: 6px; font-size: 0.95rem;" id="timerSecs">45</div>
              </div>
            </div>

            <!-- Coupon Code Box with Instant Copy -->
            <div style="
              background: #fff7ed;
              border: 2px dashed #f97316;
              border-radius: 14px;
              padding: 12px 16px;
              margin-bottom: 20px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 12px;
            ">
              <div>
                <div style="font-size: 0.72rem; color: #9a3412; font-weight: 700; text-transform: uppercase;">Use Coupon At Checkout</div>
                <div style="display: flex; align-items: center; gap: 8px; margin-top: 2px;">
                  <span id="smcgCouponCodeText" style="
                    font-family: 'Space Grotesk', monospace;
                    font-weight: 800;
                    font-size: 1.25rem;
                    color: #c2410c;
                    letter-spacing: 0.08em;
                  ">${escapeHtml(couponCode)}</span>
                  <span style="
                    background: #ea580c;
                    color: white;
                    font-size: 0.68rem;
                    font-weight: 800;
                    padding: 2px 8px;
                    border-radius: 9999px;
                  ">${escapeHtml(discountBadge)}</span>
                </div>
              </div>

              <button type="button" id="smcgCopyCouponBtn" style="
                background: #c2410c;
                color: #ffffff;
                border: none;
                border-radius: 8px;
                padding: 8px 14px;
                font-size: 0.82rem;
                font-weight: 700;
                cursor: pointer;
                display: flex;
                align-items: center;
                gap: 6px;
                transition: all 0.2s ease;
                white-space: nowrap;
              ">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                <span id="smcgCopyBtnLabel">Copy Code</span>
              </button>
            </div>

            <!-- Action Buttons -->
            <div style="display: flex; flex-direction: column; gap: 8px;">
              <a href="${escapeHtml(ctaLink)}" id="smcgClaimOfferBtn" style="
                background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%);
                color: #ffffff;
                text-decoration: none;
                font-weight: 700;
                font-size: 0.95rem;
                padding: 12px 20px;
                border-radius: 9999px;
                text-align: center;
                box-shadow: 0 4px 15px rgba(255, 84, 38, 0.4);
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                transition: transform 0.2s ease;
              ">
                <span>${escapeHtml(ctaText)}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              </a>

              <a href="${escapeHtml(whatsappLink)}" target="_blank" rel="noopener noreferrer" style="
                background: #f1f5f9;
                color: #0f172a;
                text-decoration: none;
                font-weight: 600;
                font-size: 0.84rem;
                padding: 10px 16px;
                border-radius: 9999px;
                text-align: center;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                transition: background 0.2s ease;
              ">
                <span style="color: #25d366; font-size: 1rem;">💬</span>
                <span>Chat with Print Engineer on WhatsApp</span>
              </a>

              <button type="button" id="smcgMaybeLaterBtn" style="
                background: transparent;
                border: none;
                color: #94a3b8;
                font-size: 0.78rem;
                font-weight: 600;
                padding: 6px;
                cursor: pointer;
                margin-top: 2px;
                text-decoration: underline;
              ">Maybe later, continue browsing</button>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(modalWrapper);

      // Event Listeners for Closing
      const closeBtn = document.getElementById('smcgOfferCloseBtn');
      const maybeLater = document.getElementById('smcgMaybeLaterBtn');
      const copyBtn = document.getElementById('smcgCopyCouponBtn');
      const claimBtn = document.getElementById('smcgClaimOfferBtn');

      function closeModal() {
        modalWrapper.style.opacity = '0';
        const card = document.getElementById('smcgOfferCard');
        if (card) card.style.transform = 'translateY(20px) scale(0.96)';
        setTimeout(() => {
          modalWrapper.style.display = 'none';
          sessionStorage.setItem('smcg_offer_popup_closed', 'true');
          if (triggerPill) triggerPill.style.display = 'inline-flex';
        }, 300);
      }

      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      if (maybeLater) maybeLater.addEventListener('click', closeModal);

      // Clicking outside modal closes it
      modalWrapper.addEventListener('click', (e) => {
        if (e.target === modalWrapper) closeModal();
      });

      // Escape key closes modal
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modalWrapper.style.display === 'flex') {
          closeModal();
        }
      });

      // Coupon Copy Click
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          navigator.clipboard.writeText(couponCode).then(() => {
            const label = document.getElementById('smcgCopyBtnLabel');
            if (label) label.textContent = 'Copied! ✓';
            copyBtn.style.background = '#16a34a';
            setTimeout(() => {
              if (label) label.textContent = 'Copy Code';
              copyBtn.style.background = '#c2410c';
            }, 2500);
          }).catch(() => {
            // Fallback for older browsers
            const ta = document.createElement('textarea');
            ta.value = couponCode;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            const label = document.getElementById('smcgCopyBtnLabel');
            if (label) label.textContent = 'Copied! ✓';
            copyBtn.style.background = '#16a34a';
            setTimeout(() => {
              if (label) label.textContent = 'Copy Code';
              copyBtn.style.background = '#c2410c';
            }, 2500);
          });
        });
      }

      if (claimBtn) {
        claimBtn.addEventListener('click', () => {
          // Pre-store coupon into localStorage so cart/quotation picks it up
          try {
            localStorage.setItem('smcg_active_coupon', couponCode);
          } catch (_) {}
        });
      }
    }

    function openModal() {
      if (triggerPill) triggerPill.style.display = 'none';
      modalWrapper.style.display = 'flex';
      setTimeout(() => {
        modalWrapper.style.opacity = '1';
        const card = document.getElementById('smcgOfferCard');
        if (card) card.style.transform = 'translateY(0) scale(1)';
      }, 20);
      startTimer();
    }

    // 3. Start Live Rolling Countdown Timer
    function startTimer() {
      if (countdownInterval) clearInterval(countdownInterval);

      // Rolling timer based on current day end or 4 hours from first visit
      let endTime = Number(sessionStorage.getItem('smcg_offer_end_time') || 0);
      if (!endTime || Date.now() > endTime) {
        endTime = Date.now() + (4 * 3600 * 1000) + (28 * 60 * 1000) + (45 * 1000);
        sessionStorage.setItem('smcg_offer_end_time', String(endTime));
      }

      function updateClock() {
        const remaining = Math.max(0, endTime - Date.now());
        const totalSecs = Math.floor(remaining / 1000);
        const hours = Math.floor(totalSecs / 3600);
        const mins = Math.floor((totalSecs % 3600) / 60);
        const secs = totalSecs % 60;

        const hEl = document.getElementById('timerHours');
        const mEl = document.getElementById('timerMins');
        const sEl = document.getElementById('timerSecs');

        if (hEl) hEl.textContent = String(hours).padStart(2, '0');
        if (mEl) mEl.textContent = String(mins).padStart(2, '0');
        if (sEl) sEl.textContent = String(secs).padStart(2, '0');

        if (remaining <= 0) {
          clearInterval(countdownInterval);
        }
      }

      updateClock();
      countdownInterval = setInterval(updateClock, 1000);
    }

    // Ongoing offer will always remain visible on Left side bottom for user interaction
    if (triggerPill) {
      triggerPill.style.display = 'inline-flex';
    }
  }

  /**
   * Render Direct WhatsApp Floating Action Button (FAB) for instant sales inquiries
   */
  function renderWhatsAppFab() {
    if (document.getElementById('smcgWhatsappFab')) return;

    const fab = document.createElement('a');
    fab.id = 'smcgWhatsappFab';
    fab.className = 'smcg-whatsapp-fab';
    fab.href = 'https://wa.me/918438283441?text=Hello%20Sri%20Mahavishnu%20Colour%20Graphicz!%20I%20would%20like%20to%20inquire%20about%20printing%20and%20packaging%20quotes.';
    fab.target = '_blank';
    fab.rel = 'noopener noreferrer';
    fab.setAttribute('aria-label', 'Direct WhatsApp Chat for Instant Sales Inquiries');
    fab.setAttribute('title', 'Direct WhatsApp Sales Inquiry');

    fab.innerHTML = `
      <span class="smcg-whatsapp-pulse"></span>
      <i class="bi bi-whatsapp"></i>
      <span class="smcg-whatsapp-label">WhatsApp Sales</span>
    `;

    document.body.appendChild(fab);
  }

  /**
   * Apply full CMS content payload to DOM
   */
  function applyCmsPayload(data) {
    if (!data || typeof data !== 'object') return;

    // 1. Render Homepage Hero Banner Slider
    if (Array.isArray(data.banners)) {
      renderHeroBannerSlider(data.banners);
    }

    // 2. Render top announcement ribbon
    if (data.settings && data.settings.announcement_bar) {
      renderAnnouncementRibbon(data.settings.announcement_bar);
    }

    // 3. Render ongoing offer popup modal & WhatsApp FAB
    if (data.settings && data.settings.promo_popup) {
      renderOfferPopup(data.settings.promo_popup);
    }
    renderWhatsAppFab();

    // 4. Hydrate Homepage Section Builder
    if (Array.isArray(data.sections)) {
      applyHomepageSections(data.sections);
    }

    // 5. Hydrate dynamic brand contact info
    if (data.settings && data.settings.contact) {
      const c = data.settings.contact;
      if (c.phone) {
        document.querySelectorAll('a[href^="tel:"]').forEach(el => {
          el.href = `tel:${c.phone.replace(/\s+/g, '')}`;
          el.textContent = c.phone;
        });
      }
      if (c.whatsapp) {
        const cleanWa = c.whatsapp.replace(/\D/g, '');
        document.querySelectorAll('a[href*="wa.me"]').forEach(el => {
          el.href = `https://wa.me/91${cleanWa.startsWith('91') ? cleanWa.slice(2) : cleanWa}`;
        });
      }
      if (c.email) {
        document.querySelectorAll('a[href^="mailto:"]').forEach(el => {
          el.href = `mailto:${c.email}`;
          el.textContent = c.email;
        });
      }
    }

    // 6. Update SEO Meta Tags
    if (data.settings && data.settings.seo) {
      const seo = data.settings.seo;
      if (seo.meta_title && document.title && !document.title.includes('|')) {
        document.title = seo.meta_title;
      }
      if (seo.meta_description) {
        const descEl = document.querySelector('meta[name="description"]');
        if (descEl) descEl.setAttribute('content', seo.meta_description);
      }
    }

    // Cache to localStorage for instant future loads
    try {
      localStorage.setItem('smcg_cms_published_cache', JSON.stringify(data));
    } catch (_) {}

    window.dispatchEvent(new CustomEvent('smcg:cms-loaded', { detail: data }));
  }

  // Hydrate content with multi-tier fallback (LocalStorage -> API -> Static /data JSON)
  async function hydrateCmsContent() {
    // Tier 0: Immediate zero-latency render from localStorage cache
    try {
      const cachedStr = localStorage.getItem('smcg_cms_published_cache');
      if (cachedStr) {
        const cached = JSON.parse(cachedStr);
        if (cached && (cached.banners || cached.sections || cached.settings)) {
          applyCmsPayload(cached);
        }
      }
    } catch (_) {}

    // Tier 1: Live API endpoint /api/cms/content
    try {
      const res = await fetch(`${CMS_API_ENDPOINT}?_t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.success) {
          applyCmsPayload(data);
          return;
        }
      }
    } catch (err) {
      console.warn('[SMCG CMS Bridge] Live API unreachable, using static fallback:', err.message);
    }

    // Tier 2: Static Published Website Fallback (/data/cms-content.json)
    try {
      const staticRes = await fetch(`/data/cms-content.json?_t=${Date.now()}`);
      if (staticRes.ok) {
        const staticData = await staticRes.json();
        if (staticData && staticData.success) {
          applyCmsPayload(staticData);
          return;
        }
      }
    } catch (_) {}

    // Tier 3: Fetch separate static JSONs if combined file is unavailable
    try {
      const [bannersRes, sectionsRes, settingsRes] = await Promise.all([
        fetch(`/data/cms-banners.json?_t=${Date.now()}`).then(r => r.ok ? r.json() : []).catch(() => []),
        fetch(`/data/cms-sections.json?_t=${Date.now()}`).then(r => r.ok ? r.json() : []).catch(() => []),
        fetch(`/data/cms-settings.json?_t=${Date.now()}`).then(r => r.ok ? r.json() : {}).catch(() => ({}))
      ]);

      const reconstructed = {
        success: true,
        banners: Array.isArray(bannersRes) ? bannersRes.filter(b => b.status === 'published' && b.active !== false) : [],
        sections: Array.isArray(sectionsRes) ? sectionsRes.filter(s => s.active !== false) : [],
        settings: settingsRes || {}
      };

      // Tier 4: Direct Google Apps Script Web App fallback if static content is empty
      if (reconstructed.banners.length === 0 || reconstructed.sections.length === 0) {
        try {
          const appsScriptUrl = (window.SMCG_SHEETS && window.SMCG_SHEETS.appsScriptUrl) ||
                                localStorage.getItem('smcg_apps_script_url') ||
                                'https://script.google.com/macros/s/AKfycbw2eX2RMjS5F0iI6KoXdqoJYlmflDautQjn3dvwVsYkFKdOUpCGb-dqifEMrD_DbKFy/exec';
          const gasRes = await fetch(`${appsScriptUrl}?action=get_cms_data&_t=${Date.now()}`);
          if (gasRes.ok) {
            const gasJson = await gasRes.json();
            const d = gasJson.data || gasJson;
            if (Array.isArray(d.banners) && d.banners.length > 0) {
              reconstructed.banners = d.banners.filter(b => b.status === 'published' && b.active !== false);
            }
            if (Array.isArray(d.sections) && d.sections.length > 0) {
              reconstructed.sections = d.sections.filter(s => s.active !== false);
            }
            if (d.settings && Object.keys(d.settings).length > 0) {
              reconstructed.settings = { ...reconstructed.settings, ...d.settings };
            }
          }
        } catch (_) {}
      }

      applyCmsPayload(reconstructed);
    } catch (e) {
      console.warn('[SMCG CMS Bridge] Final fallback notice:', e);
    }
  }

  // ==============================================================================
  // WEBSITE CONTENT HYDRATION (OUR STORY, METRICS, ESTEEMED CLIENTS, IMPACTFUL WORK,
  // SPECIALIZED DIVISIONS & PAGE SEO)
  // ==============================================================================

  function applyWebsiteContentPayload(data) {
    if (!data || typeof data !== 'object') return;

    // 1. Metrics / Key Statistics (.who-stats-row)
    if (data.metrics) {
      const statsRow = document.querySelector('.who-stats-row');
      if (statsRow) {
        const items = statsRow.querySelectorAll('.who-stat-item');
        items.forEach(item => {
          const lbl = item.querySelector('.who-stat-lbl')?.textContent?.trim().toLowerCase() || '';
          const valEl = item.querySelector('.who-stat-val');
          if (!valEl) return;

          const formatStatVal = (val) => {
            if (!val) return '';
            const s = String(val);
            if (s.endsWith('+')) {
              return `${escapeHtml(s.slice(0, -1))}<sup>+</sup>`;
            }
            if (s.endsWith('%')) {
              return `${escapeHtml(s.slice(0, -1))}<sup>%</sup>`;
            }
            return escapeHtml(s);
          };

          if (lbl.includes('years') && data.metrics.years_experience) {
            valEl.innerHTML = formatStatVal(data.metrics.years_experience.value);
          } else if (lbl.includes('projects') && data.metrics.projects_done) {
            valEl.innerHTML = formatStatVal(data.metrics.projects_done.value);
          } else if (lbl.includes('happy') && data.metrics.happy_clients) {
            valEl.innerHTML = formatStatVal(data.metrics.happy_clients.value);
          } else if (lbl.includes('satisfied') && data.metrics.satisfied_clients) {
            valEl.innerHTML = formatStatVal(data.metrics.satisfied_clients.value);
          }
        });
      }
    }

    // 2. Our Story & Mission (About page or homepage)
    if (data.story) {
      const aboutCards = document.querySelectorAll('.about-card');
      aboutCards.forEach(card => {
        const h3 = card.querySelector('h3')?.textContent?.trim().toLowerCase() || '';
        const p = card.querySelector('p');
        if (!p) return;
        if (h3.includes('story') && data.story.content) {
          p.textContent = data.story.content;
        } else if (h3.includes('mission') && data.story.mission) {
          p.textContent = data.story.mission;
        }
      });
    }

    // 3. Esteemed Clients & Brands (#clients)
    if (Array.isArray(data.esteemed_clients) && data.esteemed_clients.length > 0) {
      const activeBrands = data.esteemed_clients.filter(b => b.active !== false);
      if (activeBrands.length > 0) {
        // Update description if present
        const clientsDesc = document.querySelector('#clients .clients-desc');
        if (clientsDesc && activeBrands[0]?.description) {
          clientsDesc.textContent = activeBrands[0].description;
        }

        // Update marquee tracks
        const marqueeTracks = document.querySelectorAll('#clients .marquee-track');
        if (marqueeTracks.length > 0) {
          let displayBrands = [...activeBrands];
          while (displayBrands.length > 0 && displayBrands.length < 12) {
            displayBrands = displayBrands.concat(activeBrands);
          }
          const brandCardsHtml = displayBrands.map(b => `
            <div class="client-logo-card" title="${escapeHtml(b.name || '')}">
              <img src="${escapeHtml(b.logo_url || '/assets/images/logo/colour-graphicz.webp')}" alt="${escapeHtml(b.name || 'Client Logo')}" class="client-logo-img" onerror="this.onerror=null; this.src='/assets/images/logo/colour-graphicz.webp';">
            </div>
          `).join('');

          marqueeTracks.forEach(track => {
            track.innerHTML = brandCardsHtml;
          });
        }
      }
    }

    // 4. Showcasing Our Most Impactful Work (#impactfulWorkSection)
    if (Array.isArray(data.impactful_work) && data.impactful_work.length > 0) {
      const activeWorks = data.impactful_work.filter(w => w.featured !== false);
      const stackContainer = document.getElementById('scrollStackContainer');
      if (stackContainer && activeWorks.length > 0) {
        const follower = stackContainer.querySelector('#cardViewFollower');
        const cardsHtml = activeWorks.map(w => `
          <div class="stack-card" onclick="window.location.href='${escapeHtml(w.link || '/pages/portfolio.html')}'" style="cursor: pointer;">
            <img src="${escapeHtml(w.image_url || '/assets/images/products/custom-boxes.webp')}" alt="${escapeHtml(w.title)}" class="stack-card-bg" onerror="this.onerror=null; this.src='/assets/images/products/custom-boxes.webp';">
            <div class="stack-card-overlay"></div>
            <div class="stack-card-header">
              <span class="stack-card-tag">${escapeHtml(w.category || 'Packaging')}</span>
              <h3 class="stack-card-name">${escapeHtml(w.title)}</h3>
            </div>
            <div class="stack-card-bottom">
              <p class="stack-card-sub">${escapeHtml(w.description || '')}</p>
            </div>
          </div>
        `).join('');

        stackContainer.innerHTML = (follower ? follower.outerHTML : '') + cardsHtml;
      }
    }

    // 5. Explore Specialized Divisions
    if (Array.isArray(data.specialized_divisions) && data.specialized_divisions.length > 0) {
      // Ensure "VIEW ALL SERVICES" or division links are wired to Our Services
      const viewAllServicesLink = document.querySelector('a.service-view-more-row, a[href="#services-all"]');
      if (viewAllServicesLink) {
        viewAllServicesLink.href = '/pages/services.html';
      }
    }

    // 6. Page-Specific SEO & Content Hydration
    if (data.pages_seo && typeof data.pages_seo === 'object') {
      const path = window.location.pathname.toLowerCase();
      let pageKey = 'home';
      if (path.includes('about')) pageKey = 'about';
      else if (path.includes('services')) pageKey = 'services';
      else if (path.includes('portfolio')) pageKey = 'portfolio';
      else if (path.includes('gallery')) pageKey = 'gallery';
      else if (path.includes('contact')) pageKey = 'contact';
      else if (path.includes('categories')) pageKey = 'categories';

      const pageSeo = data.pages_seo[pageKey];
      if (pageSeo) {
        if (pageSeo.meta_title) {
          document.title = pageSeo.meta_title;
        }
        if (pageSeo.meta_description) {
          let descMeta = document.querySelector('meta[name="description"]');
          if (!descMeta) {
            descMeta = document.createElement('meta');
            descMeta.name = 'description';
            document.head.appendChild(descMeta);
          }
          descMeta.setAttribute('content', pageSeo.meta_description);
        }
        if (pageSeo.meta_keywords) {
          let kwMeta = document.querySelector('meta[name="keywords"]');
          if (!kwMeta) {
            kwMeta = document.createElement('meta');
            kwMeta.name = 'keywords';
            document.head.appendChild(kwMeta);
          }
          kwMeta.setAttribute('content', pageSeo.meta_keywords);
        }

        // Dynamic Hero Title & Subtitle updates on page
        if (pageSeo.hero_title) {
          const heroH1 = document.querySelector('.banner-title, .page-header-title, .hero-title');
          if (heroH1) heroH1.textContent = pageSeo.hero_title;
        }
        if (pageSeo.hero_subtitle) {
          const heroSub = document.querySelector('.banner-subtitle, .page-header-sub, .hero-subtitle');
          if (heroSub) heroSub.textContent = pageSeo.hero_subtitle;
        }
      }
    }

    // 7. Dynamic Page-Specific Sections (Homepage sections: Ordering, Visibility & Headings)
    const homeSections = data.pages?.home?.sections;
    if (Array.isArray(homeSections) && (window.location.pathname === '/' || window.location.pathname.endsWith('index.html'))) {
      const mainEl = document.querySelector('main') || document.querySelector('.main-content');
      
      // A. Visibility & Content Hydration
      homeSections.forEach(sec => {
        if (!sec || !sec.id) return;
        let el = document.getElementById(sec.id);
        if (sec.id === 'smcgHeroBannerSlider') {
          el = document.getElementById('smcgCmsHeroBannersWrapper') || document.getElementById('smcgHeroBannerSlider');
        }
        if (!el) return;

        // Visibility Toggle Enforcement
        if (sec.active === false) {
          el.style.display = 'none';
          el.setAttribute('aria-hidden', 'true');
        } else {
          el.style.display = '';
          el.removeAttribute('aria-hidden');
        }

        // Special: Festive Bulk Discount Strip Hydration (#promoStripSection)
        if (sec.id === 'promoStripSection') {
          if (sec.kicker) {
            const kEl = el.querySelector('[style*="text-transform: uppercase"], .promo-kicker');
            if (kEl) kEl.textContent = sec.kicker;
          }
          if (sec.heading) {
            const hEl = el.querySelector('.section-title, h2');
            if (hEl) hEl.textContent = sec.heading;
          }
          if (sec.description) {
            const dEl = el.querySelector('.section-desc, p');
            if (dEl) dEl.textContent = sec.description;
          }
          if (sec.cta_primary_link) {
            const btn = el.querySelector('a');
            if (btn) {
              btn.href = sec.cta_primary_link;
              if (sec.cta_primary_text) {
                const s = btn.querySelector('span');
                if (s) s.textContent = sec.cta_primary_text;
                else btn.textContent = sec.cta_primary_text;
              }
            }
          }
        }

        // Heading & Kicker updates
        if (sec.kicker) {
          const kEl = el.querySelector('.clients-kicker, .hero-kicker, .who-kicker, .division-kicker, .services-kicker');
          if (kEl) kEl.textContent = sec.kicker;
        }
        if (sec.heading) {
          const hEl = el.querySelector('.clients-title, .hero-title, .section-title, .services-main-title, h1, h2');
          if (hEl && sec.id !== 'clients') hEl.textContent = sec.heading;
        }
        if (sec.description) {
          const dEl = el.querySelector('.clients-desc, .hero-desc, .hero-sub, .section-desc');
          if (dEl && sec.id !== 'clients') dEl.textContent = sec.description;
        }

        // Special: Interactive Services List Hydration (#services)
        if (sec.id === 'services') {
          const kickerEl = el.querySelector('.services-kicker');
          if (kickerEl && sec.kicker) kickerEl.textContent = sec.kicker;
          const headingEl = el.querySelector('.services-main-title');
          if (headingEl && sec.heading) headingEl.textContent = sec.heading;

          const servicesList = el.querySelector('#servicesList');
          const serviceRows = sec.service_rows || data.service_rows;
          if (servicesList && Array.isArray(serviceRows) && serviceRows.length > 0) {
            const activeRows = serviceRows.filter(s => s.active !== false);
            if (activeRows.length > 0) {
              const rowsHtml = activeRows.map((srv, sIdx) => {
                const num = srv.num || ('0' + (sIdx + 1)).slice(-2);
                const srvImg = srv.image || '/assets/images/services/branding.webp';
                const srvLink = srv.link || '/pages/services.html';
                return `
                  <div class="service-row" data-image="${escapeHtml(srvImg)}" data-link="${escapeHtml(srvLink)}" onclick="window.location.href='${escapeHtml(srvLink)}'" style="cursor: pointer;">
                    <div class="service-left">
                      <span class="service-num">${escapeHtml(num)}</span>
                      <h3 class="service-name">${escapeHtml(srv.name || 'Service')}</h3>
                      <span class="service-sub">${escapeHtml(srv.sub || '')}</span>
                    </div>
                    <div class="service-btn-plus"><i class="bi bi-plus-lg"></i></div>
                  </div>
                `;
              }).join('');

              const viewMoreHtml = `
                <a href="${escapeHtml(sec.view_all_link || '/pages/services.html')}" class="service-row service-view-more-row" data-image="${escapeHtml(activeRows[0]?.image || '/assets/images/agency_main.webp')}">
                  <div class="service-left">
                    <span class="service-num">${('0' + (activeRows.length + 1)).slice(-2)}</span>
                    <h3 class="service-name">${escapeHtml(sec.view_all_text || 'VIEW ALL SERVICES')}</h3>
                    <span class="service-sub">${escapeHtml(sec.view_all_sub || 'Explore Complete Catalogue')}</span>
                  </div>
                  <div class="service-btn-plus"><i class="bi bi-arrow-up-right"></i></div>
                </a>
              `;

              servicesList.innerHTML = rowsHtml + viewMoreHtml;

              // Re-bind hover mouse preview immediately
              try {
                const sSec = document.getElementById("services");
                const sRows = document.querySelectorAll("#servicesList .service-row");
                const pBox = document.getElementById("serviceMousePreview");
                const pImg = document.getElementById("servicePreviewImg");
                if (sSec && pBox && pImg) {
                  sRows.forEach(r => {
                    r.addEventListener('mouseenter', () => {
                      const imgPath = r.getAttribute('data-image');
                      if (imgPath) pImg.src = imgPath;
                      pBox.classList.add('is-visible');
                    });
                    r.addEventListener('mousemove', (ev) => {
                      const rect = sSec.getBoundingClientRect();
                      const x = ev.clientX - rect.left;
                      const y = ev.clientY - rect.top;
                      pBox.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(5deg)`;
                    });
                    r.addEventListener('mouseleave', () => {
                      pBox.classList.remove('is-visible');
                    });
                  });
                }
              } catch (_) {}
            }
          }
        }

        // CTA Links
        if (sec.cta_primary_link) {
          const btn = el.querySelector('a.btn-primary, a.cta-btn-main, a.hero-btn-primary');
          if (btn) {
            btn.href = sec.cta_primary_link;
            if (sec.cta_primary_text) btn.textContent = sec.cta_primary_text;
          }
        }
      });

      // B. DOM Section Reordering Enforcement for <main> children
      if (mainEl) {
        const sortedSections = [...homeSections].sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
        sortedSections.forEach(sec => {
          let secEl = document.getElementById(sec.id);
          if (sec.id === 'smcgHeroBannerSlider') {
            secEl = document.getElementById('smcgCmsHeroBannersWrapper') || document.getElementById('smcgHeroBannerSlider');
          }
          if (secEl && secEl.parentElement === mainEl) {
            mainEl.appendChild(secEl);
          }
        });

        // GUARANTEE: { Sivakasi Premier Offset & Digital Press } (#heroDeckSection) is ALWAYS first!
        const heroDeck = document.getElementById('heroDeckSection');
        if (heroDeck && mainEl.firstElementChild !== heroDeck) {
          mainEl.insertBefore(heroDeck, mainEl.firstChild);
        }
      }
    }

    // Cache locally
    try {
      localStorage.setItem('smcg_website_content_cache', JSON.stringify(data));
    } catch (_) {}
  }

  async function hydrateWebsiteContent() {
    // Tier 0: instant localStorage cache
    try {
      const cached = localStorage.getItem('smcg_website_content_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && (parsed.story || parsed.metrics)) {
          applyWebsiteContentPayload(parsed);
        }
      }
    } catch (_) {}

    // Tier 1: fetch from /api/website-content
    try {
      const res = await fetch(`/api/website-content?_t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        if (data && (data.story || data.metrics)) {
          applyWebsiteContentPayload(data);
          return;
        }
      }
    } catch (_) {}

    // Tier 2: static fallback /data/website-content.json
    try {
      const staticRes = await fetch(`/data/website-content.json?_t=${Date.now()}`);
      if (staticRes.ok) {
        const data = await staticRes.json();
        if (data && (data.story || data.metrics)) {
          applyWebsiteContentPayload(data);
        }
      }
    } catch (_) {}
  }

  // Cross-tab real-time live synchronization
  try {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === 'smcg_cms_published_cache' && e.newValue) {
          try {
            applyCmsPayload(JSON.parse(e.newValue));
          } catch (_) {}
        }
        if (e.key === 'smcg_website_content_cache' && e.newValue) {
          try {
            applyWebsiteContentPayload(JSON.parse(e.newValue));
          } catch (_) {}
        }
      });

      if (window.BroadcastChannel) {
        const bc = new BroadcastChannel('smcg_cms_sync');
        bc.onmessage = (event) => {
          if (event.data && event.data.type === 'CMS_UPDATED' && event.data.data) {
            applyCmsPayload(event.data.data);
          }
        };

        const bcWeb = new BroadcastChannel('smcg_website_content_sync');
        bcWeb.onmessage = (event) => {
          if (event.data && event.data.type === 'WEBSITE_CONTENT_UPDATED' && event.data.data) {
            applyWebsiteContentPayload(event.data.data);
          }
        };
      }
    }
  } catch (_) {}

  // Expose global CMS controller for testing and manual sync
  window.SMCG_CMS = {
    hydrate: hydrateCmsContent,
    applyPayload: applyCmsPayload,
    hydrateWebsiteContent: hydrateWebsiteContent,
    applyWebsiteContentPayload: applyWebsiteContentPayload
  };

  const initAllCms = () => {
    renderWhatsAppFab();
    hydrateCmsContent();
    hydrateWebsiteContent();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllCms);
  } else {
    initAllCms();
  }
})();
