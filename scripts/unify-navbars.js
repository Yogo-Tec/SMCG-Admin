import fs from 'fs';
import path from 'path';

const PROJECT_ROOT = process.cwd();

function generateNavbarHtml(activeTab, isAdmin = false) {
  const isHome = activeTab === 'home';
  const isAbout = activeTab === 'about';
  const isServices = activeTab === 'services';
  const isCategories = activeTab === 'categories';
  const isPortfolio = activeTab === 'portfolio';
  const isGallery = activeTab === 'gallery';
  const isContact = activeTab === 'contact';
  const isAdminActive = activeTab === 'admin';

  const adminMenuHtml = isAdmin ? `
            <li class="nav-item"><a class="nav-link ${isHome ? 'active' : ''}" href="/index.html">Home</a></li>
            <li class="nav-item"><a class="nav-link ${isCategories ? 'active' : ''}" href="/pages/all-categories.html">All Categories</a></li>
            <li class="nav-item"><a class="nav-link ${isAdminActive ? 'active' : ''}" href="/pages/admin.html"><i class="bi bi-shield-lock-fill"></i> Admin Panel</a></li>
            <li class="nav-item"><a class="nav-link" href="/pages/orders-dashboard.html"><i class="bi bi-kanban"></i> Orders Hub</a></li>
  ` : `
            <li class="nav-item"><a class="nav-link ${isHome ? 'active' : ''}" ${isHome ? 'aria-current="page"' : ''} href="/index.html">Home</a></li>
            <li class="nav-item"><a class="nav-link ${isAbout ? 'active' : ''}" ${isAbout ? 'aria-current="page"' : ''} href="/pages/about.html">About</a></li>
            <li class="nav-item"><a class="nav-link ${isServices ? 'active' : ''}" ${isServices ? 'aria-current="page"' : ''} href="/pages/services.html">Services</a></li>
            <li class="nav-item"><a class="nav-link ${isCategories ? 'active' : ''}" ${isCategories ? 'aria-current="page"' : ''} href="/pages/all-categories.html">All Categories</a></li>
            <li class="nav-item"><a class="nav-link ${isPortfolio ? 'active' : ''}" ${isPortfolio ? 'aria-current="page"' : ''} href="/pages/portfolio.html">Portfolio</a></li>
            <li class="nav-item"><a class="nav-link ${isGallery ? 'active' : ''}" ${isGallery ? 'aria-current="page"' : ''} href="/pages/gallery.html">Gallery</a></li>
            <li class="nav-item"><a class="nav-link ${isContact ? 'active' : ''}" ${isContact ? 'aria-current="page"' : ''} href="/pages/contact.html">Contact Us</a></li>
  `;

  const adminTrayExtra = isAdmin ? `
        <!-- Admin Session Pill (visible only when authenticated) -->
        <div id="adminUserStatusPill" class="d-none align-items-center gap-2">
          <span class="badge bg-success-subtle text-success border border-success d-inline-flex align-items-center gap-1 py-2 px-3">
            <i class="bi bi-shield-check"></i>
            <span id="adminUserEmailDisplay" class="small fw-bold">admin</span>
          </span>
          <button type="button" id="btnAdminSignOut" class="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1 py-1 px-2" title="Sign Out of Admin Panel">
            <i class="bi bi-box-arrow-right"></i> <span class="d-none d-sm-inline">Sign Out</span>
          </button>
        </div>` : '';

  return `  <!-- Site Navigation Header -->
  <header class="site-header" id="top">
    <div class="site-container header-row">
      <a class="brand" href="/index.html" aria-label="Sri Mahavishnu Colour Graphicz home">
        <span class="brand-mark">
          <img src="/assets/images/logo/colour-graphicz.webp" alt="Sri Mahavishnu Colour Graphicz logo">
        </span>
        <span class="brand-copy">
          <span>Sri Mahavishnu</span>
          <strong>Colour Graphicz</strong>
        </span>
      </a>

      <div class="navbar-capsule navbar navbar-expand-lg" aria-label="Primary navigation">
        <div class="collapse navbar-collapse" id="siteNavigation">
          <ul class="navbar-nav nav-links">
${adminMenuHtml.trimEnd()}
          </ul>
          <a class="quote-button ${activeTab === 'quote' ? 'active' : ''}" href="/pages/quotation.html">Get a Free Quotation <i class="bi bi-arrow-up-right"></i></a>
        </div>
      </div>

      <div class="utility-tray header-actions" aria-label="Controls">
${adminTrayExtra}
        <!-- Cart Button (Outside Nav Bar) -->
        <button type="button" class="header-cart-btn nav-cart-btn" data-bs-toggle="offcanvas"
          data-bs-target="#smcgCartOffcanvas" aria-label="View Cart" title="View Cart">
          <i class="bi bi-bag-check-fill"></i>
          <span class="cart-label">Cart</span>
          <span class="nav-cart-badge" id="navCartBadge">0</span>
        </button>

        <button class="mobile-menu-btn nav-toggle" type="button" data-bs-toggle="collapse"
          data-bs-target="#siteNavigation" aria-controls="siteNavigation" aria-expanded="false"
          aria-label="Toggle navigation">
          <i class="bi bi-list"></i>
          <span class="menu-text">Menu</span>
        </button>

        <button class="theme-toggle" type="button" id="themeToggleBtn" aria-label="Toggle dark mode"
          title="Toggle dark mode">
          <i class="bi bi-moon-stars-fill"></i>
        </button>

        <div class="flip-clock" aria-label="Current India time">
          <span class="clock-zone">IST</span>
          <div class="clock-digits" id="indiaClock" data-value="095514">
            <span class="clock-digit">0</span><span class="clock-digit">9</span>
            <span class="clock-separator">:</span>
            <span class="clock-digit">5</span><span class="clock-digit">5</span>
            <span class="clock-separator">:</span>
            <span class="clock-digit">1</span><span class="clock-digit">4</span>
          </div>
          <span class="clock-meridiem" id="clockMeridiem">AM</span>
        </div>
      </div>
    </div>
  </header>`;
}

const pageConfigs = [
  { file: 'index.html', tab: 'home', isAdmin: false },
  { file: 'pages/website-home.html', tab: 'home', isAdmin: false },
  { file: 'pages/about.html', tab: 'about', isAdmin: false },
  { file: 'pages/services.html', tab: 'services', isAdmin: false },
  { file: 'pages/all-categories.html', tab: 'categories', isAdmin: false },
  { file: 'pages/products.html', tab: 'categories', isAdmin: false },
  { file: 'pages/portfolio.html', tab: 'portfolio', isAdmin: false },
  { file: 'pages/gallery.html', tab: 'gallery', isAdmin: false },
  { file: 'pages/contact.html', tab: 'contact', isAdmin: false },
  { file: 'pages/quotation.html', tab: 'quote', isAdmin: false },
  { file: 'pages/invoice.html', tab: 'none', isAdmin: false },
  { file: 'pages/admin.html', tab: 'admin', isAdmin: true },
];

for (const { file, tab, isAdmin } of pageConfigs) {
  const filePath = path.join(PROJECT_ROOT, file);
  if (!fs.existsSync(filePath)) continue;

  let content = fs.readFileSync(filePath, 'utf8');

  // 1. Ensure <link rel="stylesheet" href="/css/navbar.css"> is included in <head>
  if (!content.includes('navbar.css')) {
    content = content.replace(
      /(<link\s+rel=["']stylesheet["'][^>]*responsive\.css["'][^>]*>)/i,
      `$1\n  <link rel="stylesheet" href="/css/navbar.css">`
    );
    if (!content.includes('navbar.css')) {
      content = content.replace('</head>', '  <link rel="stylesheet" href="/css/navbar.css">\n</head>');
    }
  }

  // 2. Ensure navbar.js and clock.js and theme.js are loaded
  if (!content.includes('navbar.js')) {
    content = content.replace('</body>', '  <script type="module" src="/js/navbar.js"></script>\n</body>');
  }
  if (!content.includes('clock.js')) {
    content = content.replace('</body>', '  <script type="module" src="/js/clock.js"></script>\n</body>');
  }

  // 3. Replace <header class="site-header" id="top">...</header>
  const headerRegex = /<header\s+class=["']site-header["'][^>]*>[\s\S]*?<\/header>/i;
  const newHeader = generateNavbarHtml(tab, isAdmin);

  if (headerRegex.test(content)) {
    content = content.replace(headerRegex, newHeader);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✅ Updated Home Page Navbar styles & markup in: ${file}`);
  } else {
    console.warn(`⚠️ Could not find <header class="site-header"> in: ${file}`);
  }
}

// 4. Update orders-dashboard.html top capsule navigation
const ordersDashPath = path.join(PROJECT_ROOT, 'pages/orders-dashboard.html');
if (fs.existsSync(ordersDashPath)) {
  let dashContent = fs.readFileSync(ordersDashPath, 'utf8');

  // Inject Home Page Frosted Glass styling for .capsule-nav-container
  const dashStyleInjection = `
    /* Home Page Frosted Glass Navbar Capsule Styles Applied to Dashboard */
    .capsule-nav-container {
      background: rgba(59, 59, 59, 0.85) !important;
      backdrop-filter: blur(16px) !important;
      -webkit-backdrop-filter: blur(16px) !important;
      border: 1px solid rgba(255, 255, 255, 0.15) !important;
      border-radius: 30px !important;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25) !important;
      padding: 5px 8px !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 4px !important;
    }
    .capsule-nav-pill {
      border-radius: 999px !important;
      padding: 7px 16px !important;
      font-size: 0.82rem !important;
      font-weight: 700 !important;
      color: #c4c4c5 !important;
      transition: all 180ms ease !important;
    }
    .capsule-nav-pill:hover {
      background: rgba(160, 237, 50, 0.15) !important;
      color: #A0ED32 !important;
    }
    .capsule-nav-pill.active {
      background: #A0ED32 !important;
      color: #111214 !important;
      font-weight: 800 !important;
      box-shadow: 0 4px 14px rgba(160, 237, 50, 0.4) !important;
    }
    .capsule-nav-pill.active .capsule-badge {
      background: #111214 !important;
      color: #A0ED32 !important;
    }
    .btn-home-return {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(160, 237, 50, 0.15);
      border: 1.5px solid rgba(160, 237, 50, 0.4);
      color: #A0ED32;
      font-size: 0.82rem;
      font-weight: 800;
      text-decoration: none;
      transition: all 180ms ease;
    }
    .btn-home-return:hover {
      background: #A0ED32;
      color: #111214;
    }
  `;

  if (!dashContent.includes('btn-home-return')) {
    dashContent = dashContent.replace('</style>', `${dashStyleInjection}\n  </style>`);

    // Add Website Home link button into the top action tray
    dashContent = dashContent.replace(
      '<div class="top-action-tray">',
      `<div class="top-action-tray">
      <a href="/index.html" class="btn-home-return" title="Back to Sri Mahavishnu Colour Graphicz Website">
        <i class="bi bi-house-door-fill"></i>
        <span>Store Website</span>
      </a>`
    );

    fs.writeFileSync(ordersDashPath, dashContent, 'utf8');
    console.log('✅ Updated orders-dashboard.html with Home Page Frosted Glass Capsule & Home Link');
  }
}

console.log('🎉 Successfully applied Home Page Navbar styles across all pages!');
