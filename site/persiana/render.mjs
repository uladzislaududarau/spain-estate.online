// Вариант A «Persiana»: первый экран — ставни. Каждая ставня — объект, активная раскрывается на весь кадр.
import { BRAND, properties, bySlug, picture, priceLabel, money, areaLabel, esc } from '../shared/data.mjs';
import { page } from '../shared/page.mjs';
import { LEAD_FIELDS } from '../shared/lead.js';

const CSS = '/persiana/persiana.css';
const THEME = '#11120f';
const pad = n => String(n).padStart(2, '0');

// Значок документа на кнопке «Получить презентацию».
const DOC_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>';

// Арка из логотипа — общий мотив ставни «Все объекты».
// «Все объекты»: зацикленное видео карточек объектов поверх обложки (первый кадр).
// Источники подставляет persiana.js после загрузки главного кадра: AV1, где поддерживается, иначе H.264; телефон — 960px.
const ALL_VIDEO_SOURCES = JSON.stringify([
  { src: '/shared/media/all-objects/hq-mobile.av1.mp4', type: 'video/mp4; codecs="av01.0.08M.08"', media: '(max-width: 899px)' },
  { src: '/shared/media/all-objects/hq-mobile.mp4', type: 'video/mp4', media: '(max-width: 899px)' },
  { src: '/shared/media/all-objects/hq-desktop.av1.mp4', type: 'video/mp4; codecs="av01.0.08M.08"' },
  { src: '/shared/media/all-objects/hq-desktop.mp4', type: 'video/mp4' }
]);
const ALL_VIDEO = `<video class="band-video" muted loop playsinline disablepictureinpicture preload="none" aria-hidden="true" tabindex="-1" data-sources='${ALL_VIDEO_SOURCES}'></video>`;

// Размер главного кадра ставни: на телефоне кадр обрезается по высоте раскрытой ламели.
export const BAND_SIZES = '(min-width: 900px) 72vw, 190vw';

// <picture>: AVIF, запасной WebP. low — лёгкая версия 960px для свёрнутых ставен (полная подставляется при раскрытии).
// Телефон: кадры ставен не больше 1440px — на экране шириной 390pt 2560px неотличимы, а весят почти вдвое больше.
export const PHONE = '(max-width: 899px)';
export const PHONE_MAX = 1440;
const capSet = set => set.split(', ').filter(e => Number(e.split(' ')[1].slice(0, -1)) <= PHONE_MAX).join(', ');
function img(image, { cls = '', sizes, priority = 'lazy', low = false, deferred = false, later = false } = {}) {
  const p = picture(image.id);
  const avif = low ? `${p.lowAvif} 960w` : p.avif;
  const webp = low ? `${p.low} 960w` : p.srcset;
  const load = priority === 'high' ? 'fetchpriority="high"' : priority === 'low' ? 'fetchpriority="low"' : 'loading="lazy"';
  // deferred: адреса подставляет скрипт, когда блок подходит к экрану (лента фото под первым экраном).
  // later: адреса подставляет скрипт сразу после загрузки главного кадра (свёрнутые ставни не отнимают у него канал).
  const a = deferred ? 'data-' : later ? 'data-later-' : '';
  const phone = sizes === BAND_SIZES ? `<source media="${PHONE}" type="image/avif" ${a}srcset="${capSet(avif)}" sizes="${sizes}"><source media="${PHONE}" type="image/webp" ${a}srcset="${capSet(webp)}" sizes="${sizes}">` : '';
  return `<picture>${phone}<source type="image/avif" ${a}srcset="${avif}" sizes="${sizes}"><img class="${cls}" ${a}src="${p.src}" ${a}srcset="${webp}" sizes="${sizes}" width="${p.width}" height="${p.height}" alt="${esc(image.alt)}" style="object-position:${image.pos || '50% 50%'}" ${load} decoding="async"></picture>`;
}

// Мини-квиз «Все объекты» (ключи ответов — server/showcase-lead.mjs). Фото — отдельные превью 440×330 (site/shared/img/quiz), грузятся в фоне после первого экрана.
const lqPhoto = (v, id, pos, label, sub = '') => `<button type="button" class="lq-opt lq-photo" data-v="${v}" aria-pressed="false"><span class="lq-pic skel"><picture><source type="image/avif" data-q-srcset="/shared/img/quiz/${v}.avif"><img class="lq-img" data-q-src="/shared/img/quiz/${v}.webp" width="440" height="330" alt="" decoding="async"></picture></span><span class="lq-txt"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`;
const lqRow = (v, label) => `<button type="button" class="lq-opt lq-row" data-v="${v}" aria-pressed="false"><b>${label}</b></button>`;
const QUIZ = `<div class="lq" id="lead-quiz" hidden>
      <div class="lq-step" data-q="purpose" role="group" aria-labelledby="lq-q1">
        <p class="lq-q" id="lq-q1" tabindex="-1">Проекты под какие цели?</p>
        <div class="lq-opts lq-two">${lqPhoto('living', 'coronella-living/terrace-pool', '50% 60%', 'Для жизни', 'Переезд, жизнь у моря, сезонный отдых')}${lqPhoto('investment', 'tm-tower/coast', '50% 45%', 'Для инвестиций', 'Сдача в аренду и рост стоимости')}</div>
      </div>
      <div class="lq-step" data-q="type" role="group" aria-labelledby="lq-q2" hidden>
        <p class="lq-q" id="lq-q2" tabindex="-1">Выберите тип объектов:</p>
        <div class="lq-opts lq-grid">${lqPhoto('apartment', 'nature-resort/aerial-rear', '50% 50%', 'Апартаменты')}${lqPhoto('penthouse', 'tm-tower/terrace', '50% 50%', 'Пентхаус')}${lqPhoto('villa', 'villas-de-la-sal/villa-pool', '50% 55%', 'Вилла')}${lqPhoto('townhouse', 'horizon-ii/pool-facade', '50% 50%', 'Таунхаус или бунгало')}</div>
      </div>
      <div class="lq-step" data-q="budget" role="group" aria-labelledby="lq-q3" hidden>
        <p class="lq-q" id="lq-q3" tabindex="-1">Выберите диапазон бюджета:</p>
        <div class="lq-opts lq-list" data-set="basic">${lqRow('to250', 'До €250 000')}${lqRow('250-500', '€250 000 – €500 000')}${lqRow('500-1000', '€500 000 – €1 000 000')}${lqRow('from1000', 'Свыше €1 000 000')}</div>
        <div class="lq-opts lq-list" data-set="premium" hidden>${lqRow('to1000', 'До €1 000 000')}${lqRow('1000-3000', '€1 000 000 – €3 000 000')}${lqRow('from3000', 'Свыше €3 000 000')}</div>
      </div>
    </div>`;

function band(p, active) {
  const isActive = p.slug === active;
  const H = isActive ? 'h1' : 'h2';
  const first = p.images[0];
  const tall = p.images.find(i => i.tall);
  return `<article class="band" data-slug="${p.slug}" style="--i:${p.index}"${isActive ? ' data-active' : ''}>
  <a class="band-hit" href="/${p.slug}" ${isActive ? 'tabindex="-1" aria-hidden="true"' : ''}><span class="sr">${esc(p.name)}, ${esc(priceLabel(p))}</span></a>
  <div class="band-media skel" data-frame="0">
    ${img(first, { cls: 'band-img', sizes: BAND_SIZES, priority: isActive ? 'high' : 'low', low: !isActive, later: !isActive })}
    ${tall ? img(tall, { cls: 'band-tall', sizes: '(min-width: 900px) 15vw, 1px', later: true }) : ''}
  </div>
  <div class="band-spine" aria-hidden="true">
    <span class="spine-name">${esc(p.name)}</span>
    <span class="spine-price">${esc(priceLabel(p))}</span>
  </div>
  <div class="band-open">
    <p class="open-meta">${esc(p.type)} · ${esc(p.city)}</p>
    <${H} class="open-title" tabindex="-1">${esc(p.name)}</${H}>
    <p class="open-price"><span class="op-from">${p.from ? 'от' : ''}</span><span class="op-num" data-price="${p.price}">${money(p.price)}</span>${p.qualifier ? `<span class="op-q">${esc(p.qualifier)}</span>` : ''}</p>
    <ul class="open-specs">
      <li><b>${p.beds}</b> спальни</li>
      <li><b>${areaLabel(p)}</b></li>
      <li><b>${p.sea}</b> ${p.seaNote ? esc(p.seaNote) : 'до моря'}</li>
      <li>${p.handover === 'Готова' ? '<b>Готова</b> к заселению' : `сдача <b>${p.handoverShort}</b>`}</li>
    </ul>
    ${p.note ? `<p class="open-note">${esc(p.note)}</p>` : ''}
    <div class="open-actions">
      <button type="button" class="btn-bone" data-lead data-slug="${p.slug}">Получить презентацию</button>
      <a class="open-more" href="#d-${p.slug}">Подробнее</a>
    </div>
  </div>
  <div class="band-frames" ${p.images.length < 2 ? 'hidden' : ''}>
    <p class="frame-cap"><span class="frame-text">${esc(first.caption)}${first.note ? ` · ${esc(first.note)}` : ''}</span></p>
    <div class="frame-nav">
      <button type="button" class="frame-btn" data-step="-1" aria-label="Предыдущее изображение">←</button>
      <span class="frame-count"><b>01</b>/${pad(p.images.length)}</span>
      <button type="button" class="frame-btn" data-step="1" aria-label="Следующее изображение">→</button>
    </div>
  </div>
</article>`;
}

function allBand(active) {
  const isActive = active === 'catalog';
  return `<article class="band band-all" data-slug="catalog" style="--i:6"${isActive ? ' data-active' : ''}>
  <a class="band-hit" href="/catalog" ${isActive ? 'tabindex="-1" aria-hidden="true"' : ''}><span class="sr">Все объекты</span></a>
  <div class="band-media skel">${img({ id: 'all-objects/poster', alt: '', pos: '50% 50%' }, { cls: 'band-img', sizes: BAND_SIZES, priority: isActive ? 'high' : 'low', low: !isActive, later: !isActive })}${ALL_VIDEO}</div>
  <div class="band-spine" aria-hidden="true"><span class="spine-name">Все объекты</span><span class="spine-badge">Более 3000 проектов</span><span class="spine-lock"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/></svg></span></div>
  <div class="band-open">
    <${isActive ? 'h1' : 'h2'} class="open-title" tabindex="-1">Все объекты</${isActive ? 'h1' : 'h2'}>
    <div class="all-lead"><p class="all-text">Получите доступ ко всем доступным проектам Испании с актуальными ценами, планировками и условиями.</p></div>
    <ul class="all-tags"><li>Новостройки</li><li>Вторичная недвижимость</li><li>Объекты в ипотеку</li><li>Рассрочка от застройщика</li><li>Виллы</li><li>Апартаменты и пентхаусы</li><li>Бунгало и таунхаусы</li><li>С мебелью «под ключ»</li><li>Юридическая проверка объекта</li></ul>
    <div class="open-actions"><button type="button" class="btn-bone" data-lead data-kind="all"><span class="all-lock" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="lk-shackle" d="M8 15V7.5a4 4 0 0 1 8 0V11"/><rect x="5.5" y="11" width="13" height="9.5" rx="2" fill="currentColor"/><path class="lk-hole" d="M12 14.4v2.6"/></svg></span>Получить доступ</button></div>
  </div>
</article>`;
}

function detail(p, active) {
  const specs = [
    [p.beds, 'спальни'],
    [`${p.areaFrom ? 'от ' : ''}${p.area}`, `м²${p.areaNote ? ` · ${p.areaNote}` : ''}`],
    [p.sea.replace(/\s?(км|м)$/, ''), `${p.sea.endsWith('км') ? 'км' : 'м'} ${p.seaNote || 'до моря'}`],
    [p.handover === 'Готова' ? 'Готова' : p.handoverShort, p.handover === 'Готова' ? 'к заселению' : 'сдача']
  ];
  return `<section class="detail" id="d-${p.slug}" data-detail="${p.slug}" aria-label="${esc(p.name)} — подробно" ${p.slug === active ? '' : 'hidden'}>
  <div class="d-head">
    <p class="d-no">${pad(p.index)} / 05</p>
    <p class="d-summary">${esc(p.summary)}</p>
  </div>
  <dl class="d-specs">${specs.map(([v, l]) => `<div${String(v).length > 7 ? ' class="is-long"' : ''}><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  <div class="d-strip" tabindex="0" aria-label="Все изображения ${esc(p.name)}">
    ${p.images.map(i => `<figure class="${i.tall ? 'is-tall' : ''}">${img(i, { cls: 'skel', sizes: i.tall ? '(min-width: 900px) 20vw, 40vw' : '(min-width: 900px) 60vw, 82vw', deferred: true })}<figcaption>${esc(i.caption)}${i.note ? ` · <strong>${esc(i.note)}</strong>` : ''}</figcaption></figure>`).join('')}
  </div>
  <div class="d-cols">
    <ul class="d-high">${p.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>
    <dl class="d-facts">${p.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}${p.baths ? `<div><dt>Ванные</dt><dd>${p.baths}</dd></div>` : ''}</dl>
  </div>
  <div class="d-cta">
    <div><p class="d-cta-name">${esc(p.name)}</p><p class="d-cta-price">${esc(priceLabel(p))}${p.qualifier ? ` <span>${esc(p.qualifier)}</span>` : ''}</p></div>
    <p class="d-cta-what">${esc(p.presentation)} — пришлём в WhatsApp или Telegram.</p>
    <button type="button" class="btn-ink" data-lead data-slug="${p.slug}">Получить презентацию</button>
  </div>
</section>`;
}

// Параметры сборки: домен production, версия политики для формы и юридические тексты основного сайта.
let OPT = { origin: '', policyVersion: '', legal: { privacy: '', legal: '' } };

// Футер: логотип и три ссылки на документы.
function footer() {
  return `<footer class="foot">
  <a class="foot-logo" href="/" aria-label="${BRAND}"><img src="/shared/logo-white.svg" alt="${BRAND}" width="236" height="52" loading="lazy"></a>
  <nav class="foot-links" aria-label="Документы">
    <a href="/privacy">Обработка данных</a>
    <a href="/legal">Правовая информация</a>
    <a href="/privacy#cookie" data-cookie-settings>Cookie</a>
  </nav>
</footer>`;
}

// Нижняя панель на телефоне: объект, цена и кнопка заявки.
function mbar(p) {
  return `<div class="mbar" aria-hidden="true">
  <p class="mbar-txt"><span class="mbar-name">${esc(p ? p.name : 'Все объекты')}</span><span class="mbar-price">${p ? esc(priceLabel(p)) : 'топовые предложения'}</span></p>
  <button type="button" class="mbar-btn" data-lead data-dock tabindex="-1">${p ? 'Презентация' : 'Получить доступ'}</button>
</div>`;
}

function header(extra = '') {
  return `<a class="skip" href="#main">К содержанию</a>
<header class="box">
  <a class="box-logo" href="/" aria-label="${BRAND}"><img src="/shared/logo-white.svg" alt="${BRAND}" width="236" height="52"></a>
  <nav class="box-nav" aria-label="Навигация"><a href="/catalog" class="box-all">Все объекты<svg class="box-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5"/></svg></a>${extra}</nav>
</header>`;
}

function legalPage(kind) {
  const title = kind === 'privacy' ? 'Политика обработки персональных данных' : 'Правовая информация';
  return page({
    title: `${title} | ${BRAND}`, description: title, path: `/${kind}`, css: CSS, js: '/persiana/consent.js', theme: THEME, origin: OPT.origin,
    body: `${header()}
<main id="main" class="legal">
  ${OPT.legal[kind]}
  <nav class="legal-actions" aria-label="Навигация по документам">
    <a class="btn-bone" href="/nature-resort">Вернуться к объектам</a>
    <a class="legal-alt" href="/${kind === 'privacy' ? 'legal' : 'privacy'}">${kind === 'privacy' ? 'Правовая информация' : 'Политика обработки данных'}</a>
  </nav>
</main>
${footer()}`
  });
}

function body(active) {
  const p = bySlug.get(active);
  return `<a class="skip" href="#main">К содержанию</a>
<header class="box">
  <a class="box-logo" href="/" aria-label="${BRAND}"><img src="/shared/logo-white.svg" alt="${BRAND}" width="236" height="52"></a>
  <div class="dock" aria-hidden="true">
    <span class="dock-name">${esc(p ? p.name : 'Все объекты')}</span>
    <span class="dock-price">${p ? esc(priceLabel(p)) : ''}</span>
  </div>
  <nav class="box-nav" aria-label="Навигация">
    <a href="/catalog" class="box-all" data-go="catalog">Все объекты<svg class="box-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5"/></svg></a>
    <button type="button" class="dock-cta" data-lead data-dock tabindex="-1">Презентация</button>
  </nav>
</header>
<main id="main">
  <section class="shutters" aria-label="Объекты">
    ${properties.map(x => band(x, active)).join('\n')}
    ${allBand(active)}
  </section>
  ${properties.map(x => detail(x, active)).join('\n')}
</main>
${footer()}
${mbar(p)}
<dialog class="drawer" id="lead" aria-labelledby="lead-title">
  <div class="drawer-in">
    <button type="button" class="drawer-back" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H3M7 4 3 8l4 4"/></svg>Назад</button>
    <button type="button" class="drawer-x" data-close aria-label="Закрыть"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>
    <div class="drawer-hero">
      <div class="drawer-thumb" aria-hidden="true"></div>
      <h2 class="drawer-title" id="lead-title" tabindex="-1" autofocus>—</h2>
      <p class="drawer-what" id="lead-what"></p>
    </div>
    ${QUIZ}
    <form class="lf" id="lead-form" novalidate>
      ${LEAD_FIELDS}
      <div class="lf-foot"><button type="submit" class="btn-blue lf-submit"><span class="lf-icon" aria-hidden="true">${DOC_ICON}</span><span class="lf-submit-label">Получить презентацию</span></button></div>
    </form>
    <div class="drawer-done" id="lead-done" hidden>
      <h3 tabindex="-1">Заявка принята</h3>
      <p id="lead-done-text"></p>
      <button type="button" class="btn-bone" data-close>Вернуться к объектам</button>
    </div>
  </div>
</dialog>`;
}

// Страница после сохранённой заявки: на ней срабатывают рекламные конверсии (Google Ads, LinkedIn) по согласию.
function thankYouPage() {
  return page({
    title: `Благодарим за ваш запрос | ${BRAND}`, description: 'Заявка принята.', path: '/thank-you', css: CSS, js: '/persiana/thank-you.js', theme: THEME, origin: OPT.origin, index: false,
    body: `${header()}
<main id="main" class="legal thanks">
  <p class="legal-meta" id="ty-kind">Заявка принята</p>
  <h1 id="ty-title">Спасибо!</h1>
  <p id="ty-text">Вышлем вам все топовые предложения в WhatsApp или Telegram.</p>
  <nav class="legal-actions" aria-label="Дальше"><a class="btn-bone" href="/" id="ty-back">Вернуться к объектам</a><a class="legal-alt" href="/catalog">Все объекты</a></nav>
</main>
${footer()}`
  });
}

export function renderPersiana(path, options = {}) {
  OPT = { ...OPT, ...options, legal: { ...OPT.legal, ...(options.legal || {}) } };
  if (path === '/privacy' || path === '/legal') return { status: 200, html: legalPage(path.slice(1)) };
  if (path === '/thank-you') return { status: 200, html: thankYouPage() };
  const slug = path === '/' ? 'nature-resort' : path.slice(1);
  if (slug !== 'catalog' && !bySlug.has(slug)) {
    return { status: 404, html: page({ title: `Страница не найдена | ${BRAND}`, description: '', path, css: CSS, js: '/persiana/consent.js', theme: THEME, origin: OPT.origin, index: false, body: `${header()}<main id="main" class="legal"><h1>Страница не найдена</h1><nav class="legal-actions"><a class="btn-bone" href="/">К объектам</a></nav></main>${footer()}` }) };
  }
  const p = bySlug.get(slug);
  const title = p ? `${p.name} — ${p.type.toLowerCase()} ${priceLabel(p)}, ${p.city} | ${BRAND}` : `Все объекты | ${BRAND}`;
  const description = p ? p.summary : 'Актуальные объекты недвижимости в Испании: доступ по запросу в WhatsApp или Telegram.';
  return {
    status: 200,
    html: page({
      title, description, path: path === '/' ? '/' : `/${slug}`, og: p ? picture(p.images[0].id).large : null, origin: OPT.origin,
      css: CSS, js: '/persiana/persiana.js', theme: THEME,
      data: { active: slug, policyVersion: OPT.policyVersion, properties: properties.map(x => ({ slug: x.slug, name: x.name, price: x.price, priceLabel: priceLabel(x), presentation: x.presentation, title: `${x.name} — ${x.type.toLowerCase()} ${priceLabel(x)}, ${x.city} | ${BRAND}`, images: x.images.map(i => ({ caption: i.caption, note: i.note || '', alt: i.alt, pos: i.pos || '50% 50%', ...picture(i.id) })) })) },
      body: body(slug)
    })
  };
}
