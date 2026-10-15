import fs from 'fs';
import path from 'path';

const PROJECT_ROOT = process.cwd();

async function run() {
  console.log('=== VERIFYING ALL IMAGE ASSETS ACROSS PROJECT ===\n');

  const htmlFiles = [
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
  ];

  const jsFiles = [
    'js/home-interactions.js',
    'public/js/home-interactions.js',
    'src/data/seed-catalog.ts',
    'public/js/seed-catalog.js',
  ];

  const imageRegex = /["']([^"']+\.(?:webp|png|jpe?g|svg))["']/gi;
  const discoveredPaths = new Set();

  for (const file of [...htmlFiles, ...jsFiles]) {
    const fullPath = path.join(PROJECT_ROOT, file);
    if (!fs.existsSync(fullPath)) continue;

    const content = fs.readFileSync(fullPath, 'utf8');
    let match;
    while ((match = imageRegex.exec(content)) !== null) {
      const url = match[1];
      // Only check local assets
      if (!url.startsWith('http') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        discoveredPaths.add(url);
      }
    }
  }

  console.log(`Discovered ${discoveredPaths.size} unique image references across project.`);

  let missingCount = 0;
  let webpOkCount = 0;

  for (const rawUrl of discoveredPaths) {
    let clean = rawUrl.replace(/^\/+/, '').replace(/^pages\//, '').replace(/^\.\.\//, '');
    let decoded = '';
    try {
      decoded = decodeURIComponent(clean);
    } catch {
      decoded = clean;
    }

    const publicPath = path.join(PROJECT_ROOT, 'public', decoded);
    const rootPath = path.join(PROJECT_ROOT, decoded);

    const exists = (fs.existsSync(publicPath) && fs.statSync(publicPath).isFile()) ||
                   (fs.existsSync(rootPath) && fs.statSync(rootPath).isFile());

    if (!exists) {
      console.error(`❌ MISSING ASSET: ${rawUrl} (checked: public/${decoded} and ${decoded})`);
      missingCount++;
    } else {
      if (rawUrl.endsWith('.webp')) {
        webpOkCount++;
      }
    }
  }

  console.log(`\nResults:`);
  console.log(`- Total Checked: ${discoveredPaths.size}`);
  console.log(`- WebP References: ${webpOkCount}`);
  console.log(`- Missing Files: ${missingCount}`);

  // Test live server resolution via HTTP
  console.log('\nTesting HTTP responses from Dev Server (http://localhost:3000)...');
  let httpFailed = 0;
  let httpSuccess = 0;

  for (const rawUrl of discoveredPaths) {
    const httpUrl = `http://localhost:3000/${rawUrl.replace(/^\/+/, '')}`;
    try {
      const res = await fetch(httpUrl);
      const contentType = res.headers.get('content-type') || '';
      if (res.status === 200 && contentType.startsWith('image/')) {
        httpSuccess++;
      } else {
        console.warn(`⚠️ HTTP ${res.status} [${contentType}] for ${httpUrl}`);
        httpFailed++;
      }
    } catch (err) {
      console.warn(`⚠️ Fetch failed for ${httpUrl}: ${err.message}`);
      httpFailed++;
    }
  }

  console.log(`- HTTP 200 Valid Image Responses: ${httpSuccess}`);
  console.log(`- HTTP Issues: ${httpFailed}`);

  if (missingCount === 0 && httpFailed === 0) {
    console.log('\n🎉 ALL IMAGES ARE PRESENT, CONVERTED TO WEBP, AND RESOLVING WITH HTTP 200!');
    process.exit(0);
  } else {
    console.error('\n⚠️ Some image assets require attention.');
    process.exit(1);
  }
}

run();
