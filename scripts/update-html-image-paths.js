import fs from 'fs';
import path from 'path';

const PROJECT_ROOT = process.cwd();

const filesToUpdate = [
  'index.html',
  'pages/website-home.html',
  'pages/about.html',
  'pages/admin.html',
  'pages/all-categories.html',
  'pages/contact.html',
  'pages/gallery.html',
  'pages/invoice.html',
  'pages/orders-dashboard.html',
  'pages/portfolio.html',
  'pages/products.html',
  'pages/quotation.html',
  'pages/services.html',
  'src/data/seed-catalog.ts',
  'src/data/seed-catalog.js',
  'public/js/seed-catalog.js',
  'public/sample_products_sheet.csv',
  'js/admin-controller.js',
  'public/js/admin-controller.js',
];

const replacements = [
  // Logos
  { from: /(?:\.\.\/)?assets\/images\/logo\/colour-graphicz\.png/g, to: '/assets/images/logo/colour-graphicz.webp' },
  { from: /(?:\.\.\/)?assets\/images\/colour-graphicz\.png/g, to: '/assets/images/colour-graphicz.webp' },

  // Hero Card UI
  { from: /(?:\.\.\/)?assets\/images\/hero cards\/UI- Card\.png/g, to: '/assets/images/hero-cards/ui-card.webp' },
  { from: /(?:\.\.\/)?assets\/images\/hero%20cards\/UI-%20Card\.png/g, to: '/assets/images/hero-cards/ui-card.webp' },

  // Agency
  { from: /(?:\.\.\/)?assets\/images\/agency_main\.png/g, to: '/assets/images/agency_main.webp' },
  { from: /(?:\.\.\/)?assets\/images\/agency_desk\.png/g, to: '/assets/images/agency_desk.webp' },

  // Services
  { from: /(?:\.\.\/)?assets\/images\/services\/commercial\.png/g, to: '/assets/images/services/commercial.webp' },
  { from: /(?:\.\.\/)?assets\/images\/services\/branding\.png/g, to: '/assets/images/services/branding.webp' },
  { from: /(?:\.\.\/)?assets\/images\/services\/packaging\.png/g, to: '/assets/images/services/packaging.webp' },

  // Client Logos
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/GoogleLogoSept12015\.png/g, to: '/assets/images/Clients LOGO/GoogleLogoSept12015.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/Meta-Logo\.png/g, to: '/assets/images/Clients LOGO/Meta-Logo.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/YouTube-Logo-2015\.png/g, to: '/assets/images/Clients LOGO/YouTube-Logo-2015.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/Instagram emblema\.png/g, to: '/assets/images/Clients LOGO/Instagram emblema.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/Zomato-Logo\.png/g, to: '/assets/images/Clients LOGO/Zomato-Logo.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/Flipkart-Logo\.png/g, to: '/assets/images/Clients LOGO/Flipkart-Logo.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/Dominos-logo\.png/g, to: '/assets/images/Clients LOGO/Dominos-logo.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/kfc_PNG53\.png/g, to: '/assets/images/Clients LOGO/kfc_PNG53.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/29404-4-colours-image\.png/g, to: '/assets/images/Clients LOGO/29404-4-colours-image.webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/pngwing\.com \(2\)\.png/g, to: '/assets/images/Clients LOGO/pngwing.com (2).webp' },
  { from: /(?:\.\.\/)?assets\/images\/Clients LOGO\/Amazon_logo\.svg\.webp/g, to: '/assets/images/Clients LOGO/Amazon_logo.svg.webp' },

  // Products
  { from: /(?:\.\.\/)?assets\/images\/products\/custom-boxes\.jpg/g, to: '/assets/images/products/custom-boxes.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/stickers-by-shape\.jpg/g, to: '/assets/images/products/stickers-by-shape.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/custom-stickers\.jpg/g, to: '/assets/images/products/custom-stickers.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/foil-business-cards\.jpg/g, to: '/assets/images/products/foil-business-cards.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/led-sign-board\.jpg/g, to: '/assets/images/products/led-sign-board.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/brochures-flyers\.jpg/g, to: '/assets/images/products/brochures-flyers.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/expo-banner\.jpg/g, to: '/assets/images/products/expo-banner.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/embossed-stone-print\.jpg/g, to: '/assets/images/products/embossed-stone-print.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/paper-bags\.jpg/g, to: '/assets/images/products/paper-bags.webp' },

  // Seed Catalog Product Images
  { from: /(?:\.\.\/)?assets\/images\/products\/rigid-box\.jpg/g, to: '/assets/images/products/rigid-box.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/mailer-box\.jpg/g, to: '/assets/images/products/mailer-box.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/monocarton\.jpg/g, to: '/assets/images/products/monocarton.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/food-box\.jpg/g, to: '/assets/images/products/food-box.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/gold-sticker\.jpg/g, to: '/assets/images/products/gold-sticker.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/diecut-vinyl\.jpg/g, to: '/assets/images/products/diecut-vinyl.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/transparent-label\.jpg/g, to: '/assets/images/products/transparent-label.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/letterhead\.jpg/g, to: '/assets/images/products/letterhead.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/envelopes\.jpg/g, to: '/assets/images/products/envelopes.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/brochure\.jpg/g, to: '/assets/images/products/brochure.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/catalog\.jpg/g, to: '/assets/images/products/catalog.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/standee\.jpg/g, to: '/assets/images/products/standee.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/led-frame\.jpg/g, to: '/assets/images/products/led-frame.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/wedding-card\.jpg/g, to: '/assets/images/products/wedding-card.webp' },
  { from: /(?:\.\.\/)?assets\/images\/products\/desk-calendar\.jpg/g, to: '/assets/images/products/desk-calendar.webp' },
];

for (const relFile of filesToUpdate) {
  const fullPath = path.join(PROJECT_ROOT, relFile);
  if (!fs.existsSync(fullPath)) continue;

  let content = fs.readFileSync(fullPath, 'utf8');
  let changed = false;

  for (const { from, to } of replacements) {
    if (from.test(content)) {
      content = content.replace(from, to);
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(fullPath, content, 'utf8');
    console.log(`Updated image paths in: ${relFile}`);
  }
}

console.log('Finished updating image paths to WebP!');
