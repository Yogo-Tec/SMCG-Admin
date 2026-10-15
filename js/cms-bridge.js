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
    const trimmed = url.trim();
    if (trimmed.includes('google.com') && (trimmed.includes('/file/d/') || trimmed.includes('id='))) {
      let fileId = '';
      const match1 = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (match1 && match1[1]) fileId = match1[1];
      else {
        const match2 = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
        if (match2 && match2[1]) fileId = match2[1];
      }
      if (fileId) {
        return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`;
      }
    }
    return trimmed;
  }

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

  /**
   * Render High-Impact Interactive Hero Banner Slider on Homepage
   */
  function renderHeroBannerSlider(banners) {
    const existing = document.getElementById('smcgCmsHeroBannersWrapper');
    if (existing) existing.remove();

    if (!Array.isArray(banners)) return;
    const activeBanners = banners.filter(b => b.status === 'published' && b.active !== false);
    if (activeBanners.length === 0) return;

    // Target mounting location: just before #heroDeckSection or under header
    const heroSection = document.getElementById('heroDeckSection') || document.querySelector('main');
    if (!heroSection) return;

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
        <!-- Prev Button -->
        <button type="button" id="smcgBannerPrevBtn" aria-label="Previous Slide" style="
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

        <!-- Next Button -->
        <button type="button" id="smcgBannerNextBtn" aria-label="Next Slide" style="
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

    heroSection.parentNode.insertBefore(wrapper, heroSection);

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
   */
  function applyHomepageSections(sections) {
    if (!Array.isArray(sections)) return;
    sections.forEach(sec => {
      let el = null;
      if (sec.id === 'sec-hero' || sec.type === 'hero') el = document.getElementById('heroDeckSection');
      else if (sec.id === 'sec-promo-strip' || sec.type === 'promo_strip') el = document.getElementById('promoStripSection') || document.querySelector('.site-promo-strip');
      else if (sec.id === 'sec-featured-cats' || sec.type === 'featured_categories') el = document.getElementById('services');
      else if (sec.id) el = document.getElementById(sec.id);

      if (el) {
        if (sec.active === false) {
          el.style.display = 'none';
        } else {
          el.style.display = '';
          if (sec.headline) {
            const h = el.querySelector('h1, h2, .section-title');
            if (h && sec.headline) h.textContent = sec.headline;
          }
        }
      }
    });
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
      <div class="ribbon-text" style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:center;">
        <span>${escapeHtml(ann.text)}</span>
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
          ">
            <span>Explore Now</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </a>
        ` : ''}
      </div>
      <button type="button" aria-label="Dismiss Announcement" style="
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
        <span style="font-size: 1rem;">🎁</span>
        <span>Ongoing Offer: <strong style="color: #fef08a;">${escapeHtml(discountBadge)}</strong> [${escapeHtml(couponCode)}]</span>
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

    // Auto open modal on website launch after brief pause if not dismissed
    if (!isDismissed) {
      setTimeout(() => {
        openModal();
      }, 1200);
    } else {
      if (triggerPill) triggerPill.style.display = 'inline-flex';
    }
  }

  // Hydrate content
  async function hydrateCmsContent() {
    try {
      const res = await fetch(CMS_API_ENDPOINT);
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.success) return;

      // 1. Render Homepage Hero Banner Slider
      if (Array.isArray(data.banners)) {
        renderHeroBannerSlider(data.banners);
      }

      // 2. Render top announcement ribbon
      if (data.settings && data.settings.announcement_bar) {
        renderAnnouncementRibbon(data.settings.announcement_bar);
      }

      // 3. Render ongoing offer popup modal
      if (data.settings && data.settings.promo_popup) {
        renderOfferPopup(data.settings.promo_popup);
      }

      // 4. Hydrate Homepage Section Builder
      if (Array.isArray(data.sections)) {
        applyHomepageSections(data.sections);
      }

      // Dispatch loaded event
      window.dispatchEvent(new CustomEvent('smcg:cms-loaded', { detail: data }));
    } catch (err) {
      console.warn('[SMCG CMS Bridge] Hydration notice:', err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hydrateCmsContent);
  } else {
    hydrateCmsContent();
  }
})();
