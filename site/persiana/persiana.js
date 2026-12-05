import { mountLead } from '/shared/lead.js';
import '/persiana/consent.js';

const data = JSON.parse(document.getElementById('site-data').textContent);
const props = new Map(data.properties.map(p => [p.slug, p]));
const bands = [...document.querySelectorAll('.band')];
const box = document.querySelector('.box');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const fmt = n => '€' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const pad = n => String(n).padStart(2, '0');
let active = data.active;
let lastPrice = props.get(active)?.price || 0;

const shutters = document.querySelector('.shutters');
let movingTimer = 0;
// Поддержка AVIF (для кадров, которые создаются скриптом; в разметке выбирает сам браузер через <picture>).
let AVIF = false;
{ const t = new Image(); t.onload = () => { AVIF = t.width > 0; }; t.src = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAFwAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAQAAAAEAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAH21kYXQSAAoFGAAGBCAyDBgACiiihAAAsBNL2A=='; }
const SIZES = '(min-width: 900px) 72vw, 190vw';
// Телефон: кадры не больше 1440px (как <source media> в разметке).
const phone = matchMedia('(max-width: 899px)');
const capAlways = set => set.split(', ').filter(e => Number(e.split(' ')[1].slice(0, -1)) <= 1440).join(', ');
const cap = set => phone.matches ? capAlways(set) : set;
function setPicture(img, image) {
  if (img.parentElement?.tagName === 'PICTURE') img.parentElement.querySelectorAll('source').forEach(source => {
    const avif = source.type === 'image/avif';
    source.sizes = SIZES;
    source.srcset = source.media ? capAlways(avif ? image.avif : image.srcset) : image.avif;
    source.removeAttribute('data-later-srcset');
  });
  img.removeAttribute('data-later-srcset'); img.removeAttribute('data-later-src');
  img.sizes = SIZES; img.srcset = image.srcset; img.src = image.src;
}
// Свёрнутая ставня держит лёгкую версию 960px; полная подставляется при наведении и раскрытии.
function upgrade(band) {
  const p = props.get(band.dataset.slug);
  if (!p || band.dataset.full) return;
  band.dataset.full = '1';
  const media = band.querySelector('.band-media');
  setPicture(media.querySelector('.band-img'), p.images[Number(media.dataset.frame) || 0]);
}
const bandOf = slug => bands.find(b => b.dataset.slug === slug);

// Живая цена: при смене объекта сумма докручивается до новой.
function rollPrice(el, from, to) {
  if (reduce.matches || !from || from === to) { el.textContent = fmt(to); return; }
  const start = performance.now(), dur = 900;
  const tick = now => {
    const t = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - t, 4);
    el.textContent = fmt(from + (to - from) * e);
    if (t < 1) requestAnimationFrame(tick); else el.textContent = fmt(to);
  };
  requestAnimationFrame(tick);
}

function activate(slug, { push = true, focus = true } = {}) {
  if (slug === active) return;
  const next = bandOf(slug);
  if (!next) return;
  upgrade(next);
  bands.forEach(b => {
    const on = b === next;
    b.toggleAttribute('data-active', on);
    const hit = b.querySelector('.band-hit');
    if (on) { hit.setAttribute('tabindex', '-1'); hit.setAttribute('aria-hidden', 'true'); }
    else { hit.removeAttribute('tabindex'); hit.removeAttribute('aria-hidden'); }
  });
  const p = props.get(slug);
  if (p) {
    const num = next.querySelector('.op-num');
    rollPrice(num, lastPrice, p.price);
    lastPrice = p.price;
  }
  document.querySelectorAll('[data-detail]').forEach(d => { d.hidden = d.dataset.detail !== slug; });
  document.querySelector('.dock-name').textContent = p ? p.name : 'Все объекты';
  document.querySelector('.dock-price').textContent = p ? p.priceLabel : '';
  document.querySelector('.mbar-name').textContent = p ? p.name : 'Все объекты';
  document.querySelector('.mbar-price').textContent = p ? p.priceLabel : 'топовые предложения';
  document.querySelector('.mbar-btn').textContent = p ? 'Презентация' : 'Получить доступ';
  document.title = p ? p.title : 'Все объекты | Spain Property for Sale';
  active = slug;
  shutters.classList.add('is-moving');
  clearTimeout(movingTimer);
  movingTimer = setTimeout(() => shutters.classList.remove('is-moving'), 950);
  if (push) history.pushState({ slug }, '', `/${slug}`);
  if (focus) setTimeout(() => next.querySelector('.open-title')?.focus({ preventScroll: true }), 450);
  // На телефоне показываем раскрытую ламель целиком.
  if (matchMedia('(max-width: 899px)').matches && scrollY > 4) scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
}

document.addEventListener('click', e => {
  const hit = e.target.closest('.band-hit, [data-go]');
  if (!hit || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const slug = hit.dataset.go || hit.closest('.band').dataset.slug;
  if (hit.dataset.go) scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
  activate(slug);
});
addEventListener('popstate', () => {
  const slug = location.pathname.slice(1) || 'nature-resort';
  activate(slug, { push: false, focus: false });
});

// Смена кадра «ламелями» жалюзи.
// Лента фото под первым экраном загружается, когда до неё остаётся ~полэкрана.
const showDeferred = img => {
  deferredImages.unobserve(img);
  if (!img.dataset.src) return;
  img.parentElement.querySelectorAll('[data-srcset]').forEach(n => { n.srcset = n.dataset.srcset; n.removeAttribute('data-srcset'); });
  img.src = img.dataset.src; img.removeAttribute('data-src');
};
const deferredImages = new IntersectionObserver(entries => entries.forEach(entry => entry.isIntersecting && showDeferred(entry.target)), { rootMargin: '0px 0px 50% 0px' });
// Скелетон (.skel) мерцает, пока внутри не загрузилась картинка; дальше анимация снимается.
const markReady = img => img.closest('.skel')?.classList.add('is-ready');
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') markReady(e.target); }, true);
document.querySelectorAll('.skel img, img.skel').forEach(img => { if (img.complete && img.naturalWidth) markReady(img); });
document.querySelectorAll('img[data-src]').forEach(img => deferredImages.observe(img));
// Видео «Все объекты»: грузится после главного кадра, играет только на экране и на видимой вкладке.
// Без видео (Save-Data, «уменьшить движение») остаётся обложка — первый кадр.
// Если формат не запустился или завис на кадре — переходим к следующему (AV1 → H.264).
function startVideos() {
  if (reduce.matches || navigator.connection?.saveData) return;
  const videos = [...document.querySelectorAll('video.band-video[data-sources]')];
  if (!videos.length) return;
  const visible = new Set();
  const state = new WeakMap();
  const play = v => {
    if (document.hidden || !v.src) return;
    v.play().catch(() => {});
    const s = state.get(v);
    clearTimeout(s.watch);
    const from = v.currentTime;
    // Страж: данные есть, вкладка видна, а время за 4 с не сдвинулось — источник не декодируется, берём следующий.
    // Пока видео ещё грузится (медленная сеть) — просто ждём дальше.
    s.watch = setTimeout(() => {
      if (!visible.has(v) || document.hidden || v.currentTime !== from) return;
      if (v.readyState < 3) play(v); else next(v);
    }, 4000);
  };
  const next = v => {
    const s = state.get(v);
    const pick = s.list[++s.i];
    if (!pick) { v.pause(); return; }
    v.src = pick.src;
    if (visible.has(v)) play(v);
  };
  const attach = v => {
    if (state.has(v)) return;
    let list = [];
    try { list = JSON.parse(v.dataset.sources); } catch {}
    list = list.filter(s => (!s.media || matchMedia(s.media).matches) && v.canPlayType(s.type) !== '');
    if (!list.length) return;
    state.set(v, { list, i: 0, watch: 0 });
    v.muted = true; v.defaultMuted = true;
    v.addEventListener('playing', () => v.classList.add('is-playing'));
    v.addEventListener('error', () => next(v));
    v.preload = 'auto';
    v.src = list[0].src;
  };
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) { visible.add(v); attach(v); play(v); } else { visible.delete(v); v.pause(); }
  }), { rootMargin: '100px' });
  videos.forEach(v => io.observe(v));
  document.addEventListener('visibilitychange', () => visible.forEach(v => document.hidden ? v.pause() : play(v)));
  // Браузер мог отклонить автозапуск — повторяем при первом касании, клике или прокрутке.
  const kick = () => visible.forEach(v => v.paused && play(v));
  for (const t of ['pointerdown', 'keydown', 'scroll']) addEventListener(t, kick, { once: true, passive: true });
}
// Свёрнутые ставни: кадры начинают грузиться, когда главный кадр уже на экране (или через 2,5 с — страховка).
{
  const hero = document.querySelector('.band[data-active] .band-img');
  let done = false;
  const loadLater = () => {
    if (done) return; done = true;
    startVideos();
    document.querySelectorAll('[data-later-srcset], [data-later-src]').forEach(n => {
      if (n.dataset.laterSrcset) { n.srcset = n.dataset.laterSrcset; n.removeAttribute('data-later-srcset'); }
      if (n.dataset.laterSrc) { n.src = n.dataset.laterSrc; n.removeAttribute('data-later-src'); }
    });
  };
  // Прогрев: когда первый экран готов и браузер свободен, по очереди (по 2) грузим всё, что понадобится дальше:
  // превью квиза, шапки окна заявки, кадры всех объектов в размере показа, ленты фото. Клики потом — из кеша.
  const warm = () => {
    loadQuizImages();
    if (navigator.connection?.saveData) return;
    const dpr2 = devicePixelRatio > 1.5;
    const jobs = [{ src: `/shared/media/all-objects/wall-${dpr2 ? 1200 : 600}.webp` }];
    const all = [...props.values()];
    all.forEach(p => jobs.push({ src: dpr2 ? p.images[0].src : p.images[0].small }));
    all.forEach(p => p.images.forEach(im => jobs.push({ sizes: SIZES, srcset: cap(AVIF ? im.avif : im.srcset), src: im.src })));
    let active = 0;
    const next = () => {
      while (active < 2 && jobs.length) {
        const j = jobs.shift(); active++;
        const im = new Image();
        im.fetchPriority = 'low'; im.decoding = 'async';
        if (j.srcset) { im.sizes = j.sizes; im.srcset = j.srcset; }
        im.onload = im.onerror = () => { active--; next(); };
        im.src = j.src;
      }
      if (!jobs.length && !active) document.querySelectorAll('img[data-src]').forEach(showDeferred);
    };
    next();
  };
  const warmSoon = () => (window.requestIdleCallback || (f => setTimeout(f, 300)))(warm, { timeout: 2000 });
  const afterHero = () => document.readyState === 'complete' ? warmSoon() : addEventListener('load', warmSoon, { once: true });
  let warmed = false;
  const loadLaterHook = () => { loadLater(); if (!warmed) { warmed = true; afterHero(); } };
  if (!hero || hero.complete) loadLaterHook();
  else { hero.addEventListener('load', loadLaterHook, { once: true }); hero.addEventListener('error', loadLaterHook, { once: true }); setTimeout(loadLaterHook, 2500); }
}
const frameJobs = new WeakMap();
bandOf(active) && (bandOf(active).dataset.full = '1');
function showFrame(band, index) {
  const p = props.get(band.dataset.slug);
  if (!p) return;
  const media = band.querySelector('.band-media');
  const n = p.images.length;
  const i = ((index % n) + n) % n;
  const image = p.images[i];
  const base = media.querySelector('.band-img');
  media.dataset.frame = i;
  band.querySelector('.frame-count').innerHTML = `<b>${pad(i + 1)}</b>/${pad(n)}`;
  band.querySelector('.frame-text').textContent = image.caption + (image.note ? ` · ${image.note}` : '');
  const apply = () => {
    setPicture(base, image); base.alt = image.alt; base.style.objectPosition = image.pos;
  };
  // Предыдущая смена кадра: если уже проявлялась — фиксируем её кадр, отложенную подмену отменяем.
  const prev = frameJobs.get(band);
  if (prev) {
    clearTimeout(prev.timer); clearTimeout(prev.cleanup);
    if (prev.started) prev.apply();
    prev.slats.remove();
    frameJobs.delete(band);
  }
  if (reduce.matches) return apply();
  const slats = document.createElement('div');
  slats.className = 'slats';
  const count = 7, h = media.clientHeight;
  for (let k = 0; k < count; k++) {
    const slat = document.createElement('div');
    slat.className = 'slat';
    slat.style.cssText = `top:${(k * 100) / count}%;height:${100 / count + .2}%;animation-delay:${k * 55}ms`;
    const im = new Image();
    im.sizes = SIZES; im.srcset = cap(AVIF ? image.avif : image.srcset); im.src = image.src; im.alt = '';
    im.style.cssText = `top:${-(k * h) / count}px;height:${h}px;object-position:${image.pos}`;
    slat.append(im);
    slats.append(slat);
  }
  const preload = new Image();
  preload.sizes = SIZES; preload.srcset = cap(AVIF ? image.avif : image.srcset); preload.src = image.src;
  const job = { apply, slats, started: false, timer: 0, cleanup: 0 };
  frameJobs.set(band, job);
  (preload.decode ? preload.decode() : Promise.resolve()).catch(() => {}).then(() => {
    if (frameJobs.get(band) !== job) return; // уже запрошен другой кадр
    job.started = true;
    media.append(slats);
    job.timer = setTimeout(() => {
      apply();
      job.cleanup = setTimeout(() => { slats.remove(); if (frameJobs.get(band) === job) frameJobs.delete(band); }, 60);
    }, 55 * count + 640);
  });
}

bands.forEach(band => {
  band.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') upgrade(band); });
  band.addEventListener('touchstart', () => upgrade(band), { passive: true });
  band.querySelectorAll('[data-step]').forEach(btn => btn.addEventListener('click', () => {
    showFrame(band, Number(band.querySelector('.band-media').dataset.frame) + Number(btn.dataset.step));
  }));
  // Свайп по раскрытой ставне.
  let x0 = null, y0 = 0;
  band.addEventListener('touchstart', e => { if (band.hasAttribute('data-active')) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
  band.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4 && props.get(band.dataset.slug)?.images.length > 1) {
      showFrame(band, Number(band.querySelector('.band-media').dataset.frame) + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });
});
addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, select, dialog[open]') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const band = bandOf(active);
  if (scrollY < innerHeight * .6 && props.get(active)?.images.length > 1) showFrame(band, Number(band.querySelector('.band-media').dataset.frame) + (e.key === 'ArrowRight' ? 1 : -1));
});

// Заголовок уходит в короб: после первого экрана в шапке остаются имя, цена и кнопка.
// На телефоне вместо этого внизу появляется панель; она прячется у блока заявки и футера.
const mbar = document.querySelector('.mbar');
let pastShutters = false;
const nearEnd = new Set();
function syncDock() {
  box.classList.toggle('is-docked', pastShutters);
  const cta = box.querySelector('.dock-cta');
  cta.tabIndex = pastShutters && active !== 'catalog' ? 0 : -1;
  cta.hidden = active === 'catalog';
  const showBar = pastShutters && nearEnd.size === 0;
  mbar.classList.toggle('is-on', showBar);
  mbar.setAttribute('aria-hidden', String(!showBar));
  mbar.querySelector('button').tabIndex = showBar ? 0 : -1;
}
new IntersectionObserver(([entry]) => { pastShutters = !entry.isIntersecting; syncDock(); }, { rootMargin: '-35% 0px 0px 0px' })
  .observe(document.querySelector('.shutters'));
const endWatch = new IntersectionObserver(entries => {
  entries.forEach(e => e.isIntersecting ? nearEnd.add(e.target) : nearEnd.delete(e.target));
  syncDock();
});
document.querySelectorAll('.d-cta, .foot').forEach(el => endWatch.observe(el));

// Заявка
const dialog = document.getElementById('lead');
const form = document.getElementById('lead-form');
const done = document.getElementById('lead-done');
let ctx = { kind: 'property', slug: active };
let opener = null;
// Форма (с библиотекой телефонов) подключается после показа страницы, а не во время первой загрузки.
let lead = null;
const mountOnce = () => (lead ||= mountLead(form, {
  context: () => ctx,
  policyVersion: data.policyVersion,
  onSuccess() { location.assign('/thank-you'); },
  onLocalSuccess(r) {
    const what = r.lead_type === 'catalog_access' ? 'все топовые предложения' : `презентацию ${props.get(r.property_slug).name}`;
    document.getElementById('lead-done-text').textContent = `Вышлем вам ${what} в ${r.channelLabel}: ${r.contact}. Локальная демонстрация — заявка не ушла в CRM.`;
    form.hidden = true; dialog.querySelector('.drawer-back').hidden = true; done.hidden = false; done.querySelector('h3').focus();
  }
}));
const submitLabel = form.querySelector('.lf-submit-label');
const submitIcon = form.querySelector('.lf-icon');
addEventListener('load', () => setTimeout(() => (window.requestIdleCallback || setTimeout)(mountOnce), 1200), { once: true });
// Превью квиза: адреса подставляются при прогреве или при первом открытии окна «Все объекты» — что раньше.
function loadQuizImages() {
  document.querySelectorAll('[data-q-srcset]').forEach(n => { n.srcset = n.dataset.qSrcset; n.removeAttribute('data-q-srcset'); });
  document.querySelectorAll('img[data-q-src]').forEach(n => { n.src = n.dataset.qSrc; n.removeAttribute('data-q-src'); });
}
const ALL_WHAT = 'Получите доступ ко всем доступным проектам Испании с актуальными ценами, планировками и условиями.';
// Мини-квиз «Все объекты»: цель → тип → бюджет → контакты. Выбор сразу ведёт дальше; «Назад» (вверху слева) сохраняет ответы.
const quiz = (() => {
  const box = document.getElementById('lead-quiz');
  const steps = [...box.querySelectorAll('.lq-step')];
  const back = dialog.querySelector('.drawer-back');
  const what = document.getElementById('lead-what');
  const answers = {};
  let at = 0;
  let timer = 0;
  // Виллы и пентхаусы — свои диапазоны бюджета (server/showcase-lead.mjs); ответ из другого набора сбрасывается.
  const budgetStep = box.querySelector('.lq-step[data-q=budget]');
  const syncBudgets = () => {
    const set = ['villa', 'penthouse'].includes(answers.type) ? 'premium' : 'basic';
    budgetStep.querySelectorAll('[data-set]').forEach(l => { l.hidden = l.dataset.set !== set; });
    if (answers.budget && !budgetStep.querySelector(`[data-set=${set}] [data-v="${answers.budget}"]`)) {
      delete answers.budget; delete ctx.quiz;
      budgetStep.querySelectorAll('.lq-opt').forEach(o => o.setAttribute('aria-pressed', 'false'));
    }
  };
  const show = (i, dir) => {
    clearTimeout(timer);
    at = i;
    const onForm = i === steps.length;
    steps.forEach((st, k) => { st.hidden = k !== i; });
    box.hidden = onForm; form.hidden = !onForm;
    what.textContent = onForm ? 'Все доступные проекты по вашим критериям будут высланы на указанные вами контакты.' : ALL_WHAT;
    back.hidden = i === 0;
    const el = onForm ? form : steps[i];
    if (dir && !reduce.matches) { el.classList.remove('lq-in-f', 'lq-in-b'); void el.offsetWidth; el.classList.add(dir > 0 ? 'lq-in-f' : 'lq-in-b'); }
    if (dir) (onForm ? form.querySelector('input[name=messenger]:checked') : steps[i].querySelector('.lq-q'))?.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  };
  steps.forEach((st, i) => st.addEventListener('click', e => {
    const b = e.target.closest('.lq-opt');
    if (!b) return;
    answers[st.dataset.q] = b.dataset.v;
    st.querySelectorAll('.lq-opt').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    if (st.dataset.q === 'type') syncBudgets();
    if (steps.every(x => answers[x.dataset.q])) ctx.quiz = { ...answers };
    clearTimeout(timer);
    timer = setTimeout(() => show(i + 1, 1), reduce.matches ? 0 : 240);
  }));
  back.addEventListener('click', () => at > 0 && show(at - 1, -1));
  return {
    start() { show(0, 0); if (steps.every(x => answers[x.dataset.q])) ctx.quiz = { ...answers }; },
    stop() { clearTimeout(timer); box.hidden = true; form.hidden = false; back.hidden = true; }
  };
})();
function openLead(trigger) {
  mountOnce();
  const kind = trigger.dataset.kind === 'all' || (trigger.hasAttribute('data-dock') && active === 'catalog') ? 'all' : 'property';
  const slug = trigger.dataset.slug || active;
  if (!done.hidden) { mountOnce().reset(); form.hidden = false; done.hidden = true; }
  ctx = { kind, slug };
  if (kind === 'all') { loadQuizImages(); quiz.start(); } else quiz.stop();
  const p = props.get(slug);
  const thumb = dialog.querySelector('.drawer-thumb');
  if (kind === 'all') {
    dialog.querySelector('#lead-title').textContent = 'Получить доступ ко всем объектам';
    dialog.querySelector('#lead-what').textContent = ALL_WHAT;
    // Шапка «Все объекты» — размытая стена карточек (site/tools/make-all-objects-wall.py).
    thumb.hidden = false;
    thumb.style.backgroundImage = 'image-set(url(/shared/media/all-objects/wall-600.webp) 1x, url(/shared/media/all-objects/wall-1200.webp) 2x)';
    thumb.style.backgroundPosition = '50% 50%';
    submitLabel.textContent = 'Получить доступ';
    submitIcon.hidden = true;
  } else {
    const frame = Number(bandOf(slug).querySelector('.band-media').dataset.frame) || 0;
    dialog.querySelector('#lead-title').textContent = p.name;
    dialog.querySelector('#lead-what').textContent = `${p.presentation}.`;
    thumb.hidden = false;
    submitLabel.textContent = 'Получить презентацию';
    submitIcon.hidden = false;
    // Шапка 480×180: хватает 480 px (1x) и 960 px (2x); эти же файлы грузит прогрев.
    thumb.style.backgroundImage = `image-set(url(${p.images[frame].small}) 1x, url(${p.images[frame].src}) 2x)`;
    thumb.style.backgroundPosition = p.images[frame].pos;
  }
  opener = trigger;
  dialog.showModal();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-lead]');
  if (t) openLead(t);
});
dialog.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dialog.close()));
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  if (!done.hidden) { mountOnce().reset(); form.hidden = false; done.hidden = true; }
  if (opener?.isConnected) opener.focus({ preventScroll: true });
});
