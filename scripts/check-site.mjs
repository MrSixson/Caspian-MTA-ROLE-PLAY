import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const htmlFiles = fs.readdirSync(root).filter((name) => name.endsWith('.html'));
const errors = [];

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]);
  if (ids.length !== new Set(ids).size) errors.push(file + ': duplicate HTML id found');
  for (const match of html.matchAll(/href=["']#([^"']+)["']/gi)) {
    if (!ids.includes(match[1])) errors.push(file + ': missing in-page anchor target: #' + match[1]);
  }
  for (const match of html.matchAll(/<img\b([^>]*)>/gi)) {
    if (!/\balt=["'][^"']*["']/i.test(match[1])) errors.push(file + ': image is missing alt text');
  }
  for (const match of html.matchAll(/<a\b([^>]*)>/gi)) {
    const attrs = match[1];
    if (/\btarget=["']_blank["']/i.test(attrs) && !/\brel=["'][^"']*noopener/i.test(attrs)) {
      errors.push(file + ': target=_blank link is missing rel=noopener');
    }
  }
  if (!/name=["']referrer["']/i.test(html)) errors.push(file + ': referrer policy meta tag is missing');

  for (const navMatch of html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)) {
    const destinations = [...navMatch[1].matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)].map((match) => match[1]);
    if (destinations.length !== new Set(destinations).size) errors.push(file + ': duplicate destination in navigation');
  }

  for (const match of html.matchAll(/(?:href|src)=["']([^"'#]+)(?:#[^"']*)?["']/gi)) {
    const target = match[1].trim();
    if (!target || /^(https?:|mailto:|tel:|data:|javascript:|ts3server:|\/\/)/i.test(target)) continue;
    let clean;
    try { clean = decodeURIComponent(target.split('?')[0]); }
    catch { errors.push(file + ': invalid encoded local reference: ' + target); continue; }
    const resolved = path.resolve(root, path.dirname(file), clean);
    if (!resolved.startsWith(root + path.sep) && resolved !== root) {
      errors.push(file + ': path escapes repository: ' + target);
      continue;
    }
    if (!fs.existsSync(resolved)) errors.push(file + ': missing local reference: ' + target);
  }
}

const support = fs.readFileSync(path.join(root, 'support.html'), 'utf8');
if (!support.includes('https://donito.me/dj_caspian')) errors.push('support.html: official Donito URL is missing');
if (/href=["']https?:\/\/(?!donito\.me\/dj_caspian)[^"']+["'][^>]*(?:پرداخت|حمایت)/i.test(support)) {
  errors.push('support.html: unexpected external payment destination found');
}

for (const requiredPage of ['status.html', 'updates.html', 'offline.html']) {
  if (!fs.existsSync(path.join(root, requiredPage))) errors.push('missing required page: ' + requiredPage);
}

try {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  if (!manifest.name || !manifest.start_url || !manifest.scope || !Array.isArray(manifest.icons) || !manifest.icons.length) {
    errors.push('manifest.webmanifest: required PWA fields are missing');
  }
} catch {
  errors.push('manifest.webmanifest: invalid or missing JSON');
}

const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
if (!serviceWorker.includes('Never cache authenticated or personal portal pages') ||
    !serviceWorker.includes('url.pathname') ||
    !serviceWorker.includes('admin') ||
    !serviceWorker.includes('tickets') ||
    /['"]\.\/(?:admin|tickets)\.html['"]/.test(serviceWorker)) {
  errors.push('sw.js: authenticated portal pages are not safely excluded from cache');
}

const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
if (!robots.includes('Disallow: /admin.html') || !robots.includes('Disallow: /tickets.html')) {
  errors.push('robots.txt: private portal entry points should be excluded from crawlers');
}

const config = fs.readFileSync(path.join(root, 'assets/js/config.js'), 'utf8');
if (/(?:service[_-]?role|secret)[_-]?key\s*[:=]\s*["'][^"']{12,}/i.test(config)) {
  errors.push('config.js: possible secret/service-role key found');
}
if (!config.includes('sb_publishable_')) errors.push('config.js: expected Supabase publishable key is missing');

const portalUxPath = path.join(root, 'assets/js/portal-ux.js');
if (!fs.existsSync(portalUxPath)) errors.push('missing portal UX layer: assets/js/portal-ux.js');
else {
  const portalUx = fs.readFileSync(portalUxPath, 'utf8');
  for (const feature of ['addCounter','validateField','normalizeEmail','getModifierState','aria-busy','stopImmediatePropagation','https:']) {
    if (!portalUx.includes(feature)) errors.push('portal-ux.js: expected UX safeguard missing: ' + feature);
  }
}
for (const page of ['tickets.html','admin.html']) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  if (!html.includes('assets/js/portal-ux.js')) errors.push(page + ': portal UX layer is not loaded');
  const navStart = html.indexOf('<nav');
  const navEnd = html.indexOf('</nav>', navStart);
  const nav = navStart >= 0 && navEnd > navStart ? html.slice(navStart, navEnd) : '';
  for (const href of ['status.html','updates.html']) {
    const count = nav.split('href="' + href + '"').length - 1;
    if (count > 1) errors.push(page + ': duplicate navigation destination: ' + href);
  }
}


const accountPath = path.join(root, 'account.html');
if (!fs.existsSync(accountPath)) errors.push('missing account page: account.html');
else {
  const account = fs.readFileSync(accountPath, 'utf8');
  for (const required of ['assets/css/account.css','assets/js/account.js','noindex,nofollow','auth-email','auth-password','auth-confirm','forgot-password']) {
    if (!account.includes(required)) errors.push('account.html: missing required auth feature: ' + required);
  }
  if (!account.includes('name="referrer"')) errors.push('account.html: referrer policy is missing');
}
const accountJsPath = path.join(root, 'assets/js/account.js');
if (!fs.existsSync(accountJsPath)) errors.push('missing account auth script');
else {
  const accountJs = fs.readFileSync(accountJsPath, 'utf8');
  for (const required of ['signUp','signInWithPassword','resetPasswordForEmail','updateUser','emailRedirectTo','PASSWORD_RECOVERY']) {
    if (!accountJs.includes(required)) errors.push('account.js: missing auth flow: ' + required);
  }
}
const accountCssPath = path.join(root, 'assets/css/account.css');
if (!fs.existsSync(accountCssPath)) errors.push('missing account stylesheet');
else if (!fs.readFileSync(accountCssPath, 'utf8').includes('prefers-reduced-motion')) errors.push('account.css: reduced-motion support is missing');
if (!robots.includes('Disallow: /account.html')) errors.push('robots.txt: account page should not be indexed');


const adminHtml = fs.readFileSync(path.join(root, 'admin.html'), 'utf8');
if (!adminHtml.includes('id="upload-brand-logo"') || !adminHtml.includes('id="brand-logo-file"')) errors.push('admin.html: official logo upload controls are missing');
const portalJs = fs.readFileSync(path.join(root, 'assets/js/portal.js'), 'utf8');
if (!portalJs.includes("storage.from('brand-assets').upload") || !portalJs.includes("storage.from('staff-avatars').upload")) errors.push('portal.js: Supabase Storage upload flows are missing');

const deployWorkflow = path.join(root, '.github/workflows/deploy-pages.yml');
if (!fs.existsSync(deployWorkflow)) errors.push('missing GitHub Pages deployment workflow');
else {
  const workflow = fs.readFileSync(deployWorkflow, 'utf8');
  for (const required of ['actions/configure-pages@v5','actions/upload-pages-artifact@v4','actions/deploy-pages@v4','branches: [main]','pages: write','id-token: write']) {
    if (!workflow.includes(required)) errors.push('deploy-pages.yml: missing deployment configuration: ' + required);
  }
}
const storageMigration = path.join(root, 'supabase/migrations/20261130164404_caspian_public_asset_storage.sql');
if (!fs.existsSync(storageMigration)) errors.push('missing recorded Supabase storage migration');
else {
  const sql = fs.readFileSync(storageMigration, 'utf8');
  for (const required of ['brand-assets','staff-avatars','Caspian admins upload staff avatars','Caspian admins upload brand assets']) {
    if (!sql.includes(required)) errors.push('storage migration: missing bucket/policy: ' + required);
  }
}

if (errors.length) {
  console.error('Caspian site checks failed:');
  for (const error of errors) console.error('- ' + error);
  process.exitCode = 1;
} else {
  console.log('Caspian site checks passed: ' + htmlFiles.length + ' HTML pages, local references, accessibility hints, PWA assets and portal UX safeguards checked.');
}
