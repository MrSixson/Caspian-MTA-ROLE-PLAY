import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const htmlFiles = fs.readdirSync(root).filter((name) => name.endsWith('.html'));
const errors = [];

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]);
  const idSet = new Set(ids);
  if (ids.length !== idSet.size) errors.push(`${file}: duplicate HTML id found`);
  for (const match of html.matchAll(/href=["']#([^"']+)["']/gi)) {
    if (!idSet.has(match[1])) errors.push(`${file}: missing in-page anchor target: #${match[1]}`);
  }
  for (const match of html.matchAll(/(?:href|src)=["']([^"'#]+)(?:#[^"']*)?["']/gi)) {
    const target = match[1].trim();
    if (!target || /^(https?:|mailto:|tel:|data:|javascript:|ts3server:|\/\/)/i.test(target)) continue;
    const clean = decodeURIComponent(target.split('?')[0]);
    const resolved = path.resolve(root, path.dirname(file), clean);
    if (!resolved.startsWith(root + path.sep) && resolved !== root) {
      errors.push(`${file}: path escapes repository: ${target}`);
      continue;
    }
    if (!fs.existsSync(resolved)) errors.push(`${file}: missing local reference: ${target}`);
  }
}

const support = fs.readFileSync(path.join(root, 'support.html'), 'utf8');
if (!support.includes('https://donito.me/dj_caspian')) errors.push('support.html: official Donito URL is missing');
if (/href=["']https?:\/\/(?!donito\.me\/dj_caspian)[^"']+["'][^>]*(?:پرداخت|حمایت)/i.test(support)) {
  errors.push('support.html: unexpected external payment destination found');
}

const config = fs.readFileSync(path.join(root, 'assets/js/config.js'), 'utf8');
if (/(?:service[_-]?role|secret)[_-]?key\s*[:=]\s*["'][^"']{12,}/i.test(config)) errors.push('config.js: possible secret/service-role key found');
if (!config.includes('sb_publishable_')) errors.push('config.js: expected Supabase publishable key is missing');

if (errors.length) {
  console.error('Caspian site checks failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Caspian site checks passed: ${htmlFiles.length} HTML pages and local references checked.`);
}
