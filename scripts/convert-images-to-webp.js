import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const PROJECT_ROOT = process.cwd();
const ASSETS_DIR = path.join(PROJECT_ROOT, 'assets');
const PUBLIC_ASSETS_DIR = path.join(PROJECT_ROOT, 'public', 'assets');

async function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function convertImageToWebP(srcPath, destPath, options = {}) {
  try {
    const dir = path.dirname(destPath);
    await ensureDir(dir);

    // If destination exists and newer, skip
    if (fs.existsSync(destPath)) {
      const srcMtime = fs.statSync(srcPath).mtimeMs;
      const destMtime = fs.statSync(destPath).mtimeMs;
      if (destMtime >= srcMtime && fs.statSync(destPath).size > 0) {
        return true;
      }
    }
    
    const quality = options.quality || 85;

    await sharp(srcPath)
      .webp({ quality, effort: 3 })
      .toFile(destPath);

    const srcStat = fs.statSync(srcPath);
    const destStat = fs.statSync(destPath);
    const savings = (((srcStat.size - destStat.size) / srcStat.size) * 100).toFixed(1);
    console.log(`Converted: ${path.relative(PROJECT_ROOT, srcPath)} -> ${path.relative(PROJECT_ROOT, destPath)} (${srcStat.size}B -> ${destStat.size}B, ${savings}%)`);
    return true;
  } catch (err) {
    console.error(`Error converting ${srcPath}:`, err.message);
    return false;
  }
}

async function copyFile(src, dest) {
  try {
    const dir = path.dirname(dest);
    await ensureDir(dir);
    fs.copyFileSync(src, dest);
  } catch (err) {
    console.error(`Error copying ${src} to ${dest}:`, err.message);
  }
}

async function runPool(items, limit, workerFn) {
  const results = [];
  const executing = [];
  for (const item of items) {
    const p = Promise.resolve().then(() => workerFn(item));
    results.push(p);
    if (limit <= items.length) {
      const e = p.then(() => executing.splice(executing.indexOf(e), 1));
      executing.push(e);
      if (executing.length >= limit) {
        await Promise.race(executing);
      }
    }
  }
  return Promise.all(results);
}

async function run() {
  console.log('--- Fast Parallel WebP Conversion and Asset Mirroring ---');

  await ensureDir(PUBLIC_ASSETS_DIR);

  const imageExtensions = ['.png', '.jpg', '.jpeg'];

  function findImages(dir) {
    let results = [];
    if (!fs.existsSync(dir)) return results;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results = results.concat(findImages(fullPath));
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (imageExtensions.includes(ext) || ext === '.webp') {
          results.push(fullPath);
        }
      }
    }
    return results;
  }

  const assetsImages = findImages(ASSETS_DIR);
  console.log(`Found ${assetsImages.length} images in assets/`);

  // Parallel copy and convert
  await runPool(assetsImages, 6, async (imgPath) => {
    const ext = path.extname(imgPath).toLowerCase();
    const relativeToAssets = path.relative(ASSETS_DIR, imgPath);
    const publicTargetPath = path.join(PUBLIC_ASSETS_DIR, relativeToAssets);
    
    // Always sync original file to public/assets/
    await copyFile(imgPath, publicTargetPath);

    // If png or jpg, convert to webp in both assets/ and public/assets/
    if (ext !== '.webp') {
      const webpPathInAssets = imgPath.slice(0, -ext.length) + '.webp';
      const webpPathInPublic = publicTargetPath.slice(0, -ext.length) + '.webp';

      await convertImageToWebP(imgPath, webpPathInAssets);
      await copyFile(webpPathInAssets, webpPathInPublic);
    }
  });

  // Specific fixes for Hero Card UI and special character paths
  console.log('Syncing Hero Card UI...');
  const heroCardOriginal = path.join(ASSETS_DIR, 'images', 'hero cards', 'UI- Card.png');
  if (fs.existsSync(heroCardOriginal)) {
    const cleanHeroWebpAssets = path.join(ASSETS_DIR, 'images', 'hero-cards', 'ui-card.webp');
    const cleanHeroWebpPublic = path.join(PUBLIC_ASSETS_DIR, 'images', 'hero-cards', 'ui-card.webp');
    const cleanHeroPngAssets = path.join(ASSETS_DIR, 'images', 'hero-cards', 'ui-card.png');
    const cleanHeroPngPublic = path.join(PUBLIC_ASSETS_DIR, 'images', 'hero-cards', 'ui-card.png');
    const spacedHeroWebpAssets = path.join(ASSETS_DIR, 'images', 'hero cards', 'UI- Card.webp');
    const spacedHeroWebpPublic = path.join(PUBLIC_ASSETS_DIR, 'images', 'hero cards', 'UI- Card.webp');

    await convertImageToWebP(heroCardOriginal, cleanHeroWebpAssets);
    await copyFile(cleanHeroWebpAssets, cleanHeroWebpPublic);
    await copyFile(cleanHeroWebpAssets, spacedHeroWebpAssets);
    await copyFile(cleanHeroWebpAssets, spacedHeroWebpPublic);
    await copyFile(heroCardOriginal, cleanHeroPngAssets);
    await copyFile(heroCardOriginal, cleanHeroPngPublic);
    await copyFile(heroCardOriginal, path.join(PUBLIC_ASSETS_DIR, 'images', 'hero cards', 'UI- Card.png'));
  }

  // Normalize Clients LOGO:
  console.log('Syncing Clients LOGO...');
  const clientsLogoDir = path.join(ASSETS_DIR, 'images', 'Clients LOGO');
  if (fs.existsSync(clientsLogoDir)) {
    const clientLogos = fs.readdirSync(clientsLogoDir);
    for (const logoFile of clientLogos) {
      const srcLogo = path.join(clientsLogoDir, logoFile);
      if (fs.statSync(srcLogo).isFile() && !logoFile.endsWith('.html') && !logoFile.endsWith('.css') && !logoFile.endsWith('.download')) {
        const cleanName = logoFile.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9\.\-_]/g, '');
        const targetCleanAssets = path.join(ASSETS_DIR, 'images', 'clients-logo', cleanName);
        const targetCleanPublic = path.join(PUBLIC_ASSETS_DIR, 'images', 'clients-logo', cleanName);
        
        await copyFile(srcLogo, targetCleanAssets);
        await copyFile(srcLogo, targetCleanPublic);

        const ext = path.extname(srcLogo).toLowerCase();
        if (ext !== '.webp') {
          const webpName = cleanName.slice(0, -ext.length) + '.webp';
          const targetWebpAssets = path.join(ASSETS_DIR, 'images', 'clients-logo', webpName);
          const targetWebpPublic = path.join(PUBLIC_ASSETS_DIR, 'images', 'clients-logo', webpName);
          await convertImageToWebP(srcLogo, targetWebpAssets);
          await copyFile(targetWebpAssets, targetWebpPublic);
        }
      }
    }
  }

  // Generate missing seed catalog product images from existing product images
  console.log('Generating seed catalog product images...');
  const productSourceMap = {
    'rigid-box.webp': 'custom-boxes.jpg',
    'mailer-box.webp': 'custom-boxes.jpg',
    'monocarton.webp': 'custom-boxes.jpg',
    'food-box.webp': 'paper-bags.jpg',
    'gold-sticker.webp': 'custom-stickers.jpg',
    'diecut-vinyl.webp': 'stickers-by-shape.jpg',
    'transparent-label.webp': 'stickers-by-shape.jpg',
    'letterhead.webp': 'brochures-flyers.jpg',
    'envelopes.webp': 'brochures-flyers.jpg',
    'brochure.webp': 'brochures-flyers.jpg',
    'catalog.webp': 'brochures-flyers.jpg',
    'standee.webp': 'expo-banner.jpg',
    'led-frame.webp': 'led-sign-board.jpg',
    'wedding-card.webp': 'embossed-stone-print.jpg',
    'desk-calendar.webp': 'embossed-stone-print.jpg',
  };

  const productsDirAssets = path.join(ASSETS_DIR, 'images', 'products');
  const productsDirPublic = path.join(PUBLIC_ASSETS_DIR, 'images', 'products');
  await ensureDir(productsDirAssets);
  await ensureDir(productsDirPublic);

  for (const [targetWebp, sourceFile] of Object.entries(productSourceMap)) {
    const sourcePath = path.join(productsDirAssets, sourceFile);
    if (fs.existsSync(sourcePath)) {
      const destWebpAssets = path.join(productsDirAssets, targetWebp);
      const destWebpPublic = path.join(productsDirPublic, targetWebp);
      await convertImageToWebP(sourcePath, destWebpAssets);
      await copyFile(destWebpAssets, destWebpPublic);

      // Also create .jpg fallback for backward compatibility
      const targetJpg = targetWebp.replace('.webp', '.jpg');
      const destJpgAssets = path.join(productsDirAssets, targetJpg);
      const destJpgPublic = path.join(productsDirPublic, targetJpg);
      await copyFile(sourcePath, destJpgAssets);
      await copyFile(sourcePath, destJpgPublic);
    }
  }

  // Ensure logos are mirrored in standard locations
  console.log('Mirroring logos...');
  const logoOriginal = path.join(ASSETS_DIR, 'images', 'logo', 'colour-graphicz.png');
  if (fs.existsSync(logoOriginal)) {
    const webpAssets = path.join(ASSETS_DIR, 'images', 'logo', 'colour-graphicz.webp');
    const webpPublic = path.join(PUBLIC_ASSETS_DIR, 'images', 'logo', 'colour-graphicz.webp');
    const webpFlatAssets = path.join(ASSETS_DIR, 'images', 'colour-graphicz.webp');
    const webpFlatPublic = path.join(PUBLIC_ASSETS_DIR, 'images', 'colour-graphicz.webp');
    const publicImagesDir = path.join(PROJECT_ROOT, 'public', 'images');
    await ensureDir(publicImagesDir);
    const webpPublicLogo = path.join(publicImagesDir, 'logo.webp');
    const pngPublicLogo = path.join(publicImagesDir, 'logo.png');

    await convertImageToWebP(logoOriginal, webpAssets);
    await copyFile(webpAssets, webpPublic);
    await copyFile(webpAssets, webpFlatAssets);
    await copyFile(webpAssets, webpFlatPublic);
    await copyFile(webpAssets, webpPublicLogo);
    await copyFile(logoOriginal, pngPublicLogo);
    await copyFile(logoOriginal, path.join(PUBLIC_ASSETS_DIR, 'images', 'colour-graphicz.png'));
    await copyFile(logoOriginal, path.join(PUBLIC_ASSETS_DIR, 'images', 'logo.png'));
  }

  console.log('--- WebP Conversion and Asset Mirroring Complete! ---');
}

run().catch((err) => {
  console.error('Script failed:', err);
  process.exit(1);
});
