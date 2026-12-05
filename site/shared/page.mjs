import { readFileSync } from 'node:fs';
import { BRAND, esc } from './data.mjs';

// Граф статических import первого экрана → <link rel="modulepreload">: браузер запрашивает все модули сразу,
// а не цепочкой (страница → persiana.js → lead.js/consent.js → lib/*). Динамические import() не трогаем.
const ROOTS = { '/shared/': new URL('./', import.meta.url), '/persiana/': new URL('../persiana/', import.meta.url), '/assets/': new URL('../../showcase/assets/', import.meta.url) };
const fileOf = url => { const root = Object.keys(ROOTS).find(r => url.startsWith(r)); return root ? new URL(url.slice(root.length), ROOTS[root]) : null; };
const graphs = new Map();
export function moduleGraph(entry) {
  if (graphs.has(entry)) return graphs.get(entry);
  const seen = new Set();
  const walk = url => {
    const file = fileOf(url);
    if (!file || seen.has(url)) return;
    seen.add(url);
    let code = '';
    try { code = readFileSync(file, 'utf8'); } catch { return; }
    for (const m of code.matchAll(/^\s*(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/gm)) walk(new URL(m[1], 'https://x' + url).pathname);
  };
  walk(entry);
  seen.delete(entry);
  const list = [...seen];
  graphs.set(entry, list);
  return list;
}

// origin задан только для production-сборки: тогда страницы индексируются и получают абсолютные ссылки.
// Два файла шрифтов на любой странице: предзагружаются, чтобы текст сразу был нужным шрифтом.
const FONTS = ['sofia-sans-extra-condensed-ru-lat.woff2', 'golos-text-ru-lat.woff2'];

export function page({ title, description, path, og, css, js, body, theme, fonts = FONTS, data, origin = '', index = true }) {
  const indexable = Boolean(origin) && index;
  const url = origin ? `${origin}${path}` : path;
  const image = og && origin ? `${origin}${og}` : og;
  return `<!doctype html>
<html lang="ru" data-variant="persiana">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:locale" content="ru_RU">
<meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${image ? `<meta property="og:image" content="${esc(image)}">\n<meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="theme-color" content="${theme}">
<link rel="icon" href="/shared/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="any">
${fonts.map(f => `<link rel="preload" href="/shared/fonts/${f}" as="font" type="font/woff2" crossorigin>`).join('\n')}
<link rel="stylesheet" href="${css}">
<!-- модули после шрифтов и стилей: не отнимают у них канал на первом экране -->
${[...new Set(['/assets/openai-ads-pixel.mjs', ...moduleGraph(js)])].map(m => `<link rel="modulepreload" href="${m}">`).join('\n')}
${data ? `<script type="application/json" id="site-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>` : ''}
<script type="module" src="${js}"></script>
</head>
<body>
${body}
</body>
</html>`;
}
