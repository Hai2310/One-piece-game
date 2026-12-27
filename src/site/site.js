/* The website's only script. Pages are complete without it. */
(() => {
  const d = document, w = window, root = d.documentElement;
  const $ = (s, el = d) => el.querySelector(s), $$ = (s, el = d) => [...el.querySelectorAll(s)];
  const v = (($('.film img') || {}).src || '').split('?')[1] || '';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection || {}).saveData;

  /* An invite code stays with the visitor on the way into the game. */
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref && /^[\w-]{2,40}$/.test(ref)) $$('a[href^="/"]').forEach((a) => {
    const u = new URL(a.href); u.searchParams.set('ref', ref); a.href = u.pathname + u.search + u.hash;
  });

  /* Readers without Vietnamese in their browser hear that the page exists in English. */
  const also = $('.also');
  if (also && ![...(navigator.languages || [navigator.language])].some((l) => /^vi/i.test(l))) also.hidden = false;

  /* The game opens in the language of the page, unless the player has chosen one. */
  try { if (!localStorage.getItem('gld3d_lang_v1')) localStorage.setItem('gld3d_lang_v1', root.lang); } catch { /* private window */ }
  $$('[data-lang][hreflang]').forEach((a) => a.addEventListener('click', () => { try { localStorage.setItem('gld3d_lang_v1', a.dataset.lang); } catch { /* same */ } }));

  /* Films: loaded once they are on the screen, stopped when they leave it. */
  const film = (box) => {
    let video = $('video', box);
    if (!video) {
      video = d.createElement('video');
      Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto' });
      video.setAttribute('aria-hidden', 'true');
      video.addEventListener('playing', () => box.classList.add('runs'));
      box.append(video);
    }
    if (video.dataset.file !== box.dataset.film) {
      box.classList.remove('runs');
      video.dataset.file = box.dataset.film;
      video.replaceChildren(...[['.av1.mp4', 'video/mp4; codecs="av01.0.08M.08"'], ['.mp4', 'video/mp4']].map(([end, type]) =>
        Object.assign(d.createElement('source'), { src: `/assets/site/${box.dataset.film}${end}?${v}`, type })));
      video.load();
    }
    video.play().catch(() => {});
  };
  const films = $$('.film');
  /* A phone gets one short film in place of the long one. */
  if (innerWidth < 861) films.forEach((f) => { if (f.dataset.film === 'reel') f.dataset.film = 'shanks'; });
  const seen = new Set();
  const eye = new IntersectionObserver((list) => list.forEach((e) => {
    if (e.isIntersecting) { seen.add(e.target); film(e.target); } else { seen.delete(e.target); const x = $('video', e.target); if (x) x.pause(); }
  }), { threshold: 0.25 });
  if (!calm) (d.readyState === 'complete' ? Promise.resolve() : new Promise((r) => w.addEventListener('load', r, { once: true }))).then(() => films.forEach((f) => eye.observe(f)));

  /* The stage: one screen, nine ultimates. */
  const stage = $('.stage-in');
  if (stage) {
    const box = $('.film', stage), buttons = $$('.stage-list button', stage);
    buttons.forEach((b) => b.addEventListener('click', () => {
      buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      box.dataset.film = b.dataset.file;
      box.classList.remove('runs');
      $('img', box).src = `/assets/site/${b.dataset.file}.webp?${v}`;
      for (const k of ['name', 'who', 'form', 'reach']) $(`[data-s=${k}]`, stage).textContent = b.dataset[k];
      $('[data-s=href]', stage).href = b.dataset.href;
      film(box);
    }));
  }

  /* Countdowns. */
  const en = root.lang === 'en';
  const clocks = $$('[data-until]');
  const tick = () => clocks.forEach((c) => {
    const s = Math.max(0, Math.floor((c.dataset.until - Date.now()) / 1000));
    const days = Math.floor(s / 86400), p = (n) => String(n).padStart(2, '0');
    c.textContent = `${days ? `${days} ${en ? (days > 1 ? 'days' : 'day') : 'ngày'} ` : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  });
  if (clocks.length) { tick(); setInterval(tick, 1000); }

  /* Heroes by role. */
  const filter = $$('.filter button');
  filter.forEach((b) => b.addEventListener('click', () => {
    filter.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $$('.tier').forEach((t) => {
      const all = $$('.poster', t);
      all.forEach((p) => { p.hidden = Boolean(b.dataset.role) && p.dataset.role !== b.dataset.role; });
      t.hidden = all.every((p) => p.hidden);
    });
  }));

  /* Ratings and suggestions. */
  const form = $('.fb');
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const note = $('.fb-note', form), button = $('button', form), data = Object.fromEntries(new FormData(form));
    const say = (text, ok) => { note.textContent = text; note.className = `fb-note ${ok ? 'ok' : 'bad'}`; };
    if (!data.stars) return say(form.dataset.stars);
    if (String(data.text).trim().length < 10) { form.elements.text.focus(); return say(form.dataset.short); }
    button.disabled = true;
    try {
      const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, stars: Number(data.stars), lang: root.lang }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(body.error || form.dataset.fail), { told: Boolean(body.error) });
      say(form.dataset.ok, true); form.classList.add('sent');
    } catch (err) { say(err.told ? err.message : form.dataset.fail); }
    button.disabled = false;
  });

  /* The menu closes when something else is touched. */
  const menu = $('.menu');
  if (menu) d.addEventListener('click', (e) => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
})();
