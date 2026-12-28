/* 방문 기록: 어느 쪽을 얼마나 읽고 무엇을 눌렀는지 보낸다. 카드 미리보기 영상의 자동 재생은 보내지 않는다.
   받는 곳은 proposal.joonlab98.com Worker 의 portfolio.mjs. 실제 주소에서만 동작한다. */
(() => {
  if (location.hostname !== 'joonlab98.com') return;
  const D = document, URL_ = 'https://proposal.joonlab98.com/portfolio/__ev';
  const page = location.pathname.replace(/^\/portfolio/, '').replace(/index\.html$/, '') || '/';
  const txt = (s, n) => (s || '').replace(/\u2060/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const wait = []; let ready = false;
  const post = o => { try { navigator.sendBeacon(URL_, new Blob([o], { type: 'text/plain' })); } catch (e) {} };
  const send = (type, label, x) => {
    const o = JSON.stringify(Object.assign({ type, label: txt(label, 80), page, wd: navigator.webdriver ? 1 : 0 }, x));
    if (ready) post(o); else wait.push(o);
  };
  const flush = () => { if (ready) return; ready = true; wait.splice(0).forEach(post); };
  /* 첫 요청의 응답에서 방문자 쿠키를 받은 뒤 나머지를 보낸다 */
  const ref = D.referrer && !D.referrer.startsWith(location.origin + '/portfolio') ? D.referrer : '';
  const first = JSON.stringify({ type: 'page_view', label: txt(D.title, 80), page, ref, from: new URLSearchParams(location.search).get('from') || '', wd: navigator.webdriver ? 1 : 0 });
  try { fetch(URL_, { method: 'POST', body: first, credentials: 'include', keepalive: true }).then(flush, flush); } catch (e) { flush(); }

  D.addEventListener('pf:open', e => send('work', e.detail));
  D.addEventListener('click', ev => {
    const a = ev.target.closest('a,button,summary'); if (!a) return;
    if (a.matches('a[data-id]') && !a.dataset.nav) return; /* 작업 창은 pf:open 으로 남는다 */
    const href = a.getAttribute('href') || '', label = a.getAttribute('aria-label') || a.innerText || href;
    const type = /^(mailto|tel):/.test(href) ? 'contact' : a.host && a.host !== location.host ? 'out' : 'click';
    send(type, label, { href });
  }, true);

  /* 읽은 구역: 1초마다 지금 보고 있는 구역(작업 창이 열려 있으면 그 작업)에 1초를 더한다. 60초 동안 움직임이 없으면 세지 않는다 */
  const dlg = D.getElementById('dlg'), heads = [...D.querySelectorAll('main h2,#contact h2')];
  let act = Date.now(), sec = 0, max = 0, sent = 0; const read = new Map();
  ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach(t => addEventListener(t, () => { act = Date.now(); }, { passive: true, capture: true }));
  const depth = () => { max = Math.max(max, Math.min(1, (scrollY + innerHeight) / D.documentElement.scrollHeight)); };
  addEventListener('scroll', depth, { passive: true }); depth();
  setInterval(() => {
    if (D.hidden || Date.now() - act > 60000) return;
    let name = '첫 화면';
    if (dlg && dlg.open) name = '[작업] ' + D.getElementById('dt').textContent;
    else for (const h of heads) if (h.offsetParent && h.getBoundingClientRect().top < innerHeight * .6) name = h.textContent;
    name = txt(name, 28).replace(/\|/g, ' ');
    sec++; read.set(name, (read.get(name) || 0) + 1);
  }, 1000);
  const leave = () => {
    if (!sec && sent) return;
    const top = [...read].filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0] + ' ' + x[1] + '초').join(' | ');
    send('leave', '', { sec, scroll: Math.round(max * 100), read: top });
    sec = 0; sent = 1; read.clear();
  };
  D.addEventListener('visibilitychange', () => { if (D.hidden) { flush(); leave(); } });
  addEventListener('pagehide', () => { flush(); leave(); });

  /* 조작 단추가 있는 영상(작업 창, 상세)만 절반과 끝을 남긴다 */
  const done = new Set();
  D.addEventListener('timeupdate', ev => {
    const v = ev.target; if (!v.controls || !v.duration) return;
    const n = (v.currentSrc || '').split('?')[0].split('/').slice(-2).join('/'), p = 100 * v.currentTime / v.duration;
    [50, 95].forEach(q => { if (p >= q && !done.has(n + q)) { done.add(n + q); send('video_pct', n, { pct: q }); } });
  }, true);
})();
(() => {
  const D = document, PRE = D.documentElement.dataset.pre || '';
  const rm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
  const U = u => /^(https?:)?\/\//.test(u) ? u : PRE + u;
  const el = (t, c, x) => { const n = D.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };

  /* 화면에 들어온 영상만, 가운데에 가까운 것부터 정해진 수까지 재생한다 */
  const vis = new Set(); let hov = null, tick = 0;
  const play = h => {
    const v = h.querySelector('video'); if (!v) return;
    if (!v.dataset.on) { v.dataset.on = 1; v.src = v.dataset.src; v.addEventListener('playing', () => h.classList.add('on')); }
    const p = v.play(); if (p) p.catch(() => {});
  };
  const stop = h => { const v = h.querySelector('video'); if (v && !v.paused) v.pause(); h.classList.remove('on'); };
  const pick = () => {
    tick = 0;
    const mid = innerHeight / 2, lim = (D.body.classList.contains('home') && scrollY < 160) ? 5 : 3;
    [...vis].map(h => { const r = h.getBoundingClientRect(); return [h === hov ? -1 : Math.abs(r.top + r.height / 2 - mid), h]; })
      .sort((a, b) => a[0] - b[0]).forEach(([, h], i) => i < lim ? play(h) : stop(h));
  };
  const req = () => { if (!tick) tick = requestAnimationFrame(pick); };
  if (!rm) {
    const hs = $$('.th,.tile').filter(h => h.querySelector('video[data-src]'));
    const io = new IntersectionObserver(es => {
      es.forEach(x => { if (x.isIntersecting) vis.add(x.target); else { vis.delete(x.target); stop(x.target); } });
      req();
    }, { threshold: .35 });
    hs.forEach(h => {
      io.observe(h);
      const c = h.closest('a') || h;
      c.addEventListener('pointerenter', () => { hov = h; req(); });
      c.addEventListener('pointerleave', () => { if (hov === h) hov = null; req(); });
    });
    addEventListener('scroll', req, { passive: true });
    D.addEventListener('visibilitychange', () => { if (D.hidden) vis.forEach(stop); else req(); });
  }

  /* 상세 페이지 목차의 현재 위치 */
  const toc = $$('.toc a');
  if (toc.length) {
    const so = new IntersectionObserver(es => es.forEach(x => {
      if (!x.isIntersecting) return;
      toc.forEach(a => a.getAttribute('href') === '#' + x.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    }), { rootMargin: '-30% 0px -60% 0px' });
    $$('[data-spy]').forEach(s => so.observe(s));
  }
  /* 좁은 화면의 맡길 일 줄에서 현재 항목이 보이게 */
  const cur = $('.subnav a[aria-current]');
  if (cur && cur.parentNode.scrollWidth > cur.parentNode.clientWidth) cur.parentNode.scrollLeft = cur.offsetLeft - 16;

  /* 접힌 목록 펼치기 */
  $$('[data-more]').forEach(b => b.addEventListener('click', () => {
    const t = D.getElementById(b.dataset.more), on = !t.classList.contains('open');
    t.classList.toggle('open', on); b.setAttribute('aria-expanded', on);
  }));

  /* 전체 작업의 종류 필터 */
  const seg = $('.seg');
  const applyK = k => {
    if (!seg) return;
    const btn = $$('button', seg);
    if (!btn.some(b => b.dataset.k === k)) k = '';
    btn.forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
    let n = 0;
    $$('#grid>li').forEach(li => { const on = !k || li.dataset.k === k; li.hidden = !on; n += on; });
    $$('#minor>li').forEach(li => { li.hidden = !!k && li.dataset.k !== k; });
    const m = $('#more'); if (m) m.hidden = !$$('#minor>li').some(li => !li.hidden);
    $('#empty').hidden = n > 0;
    req();
  };
  const hashK = () => { const m = /^#k=([\w-]*)$/.exec(location.hash); return m ? m[1] : null; };
  if (seg) {
    seg.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      history.replaceState(null, '', b.dataset.k ? '#k=' + b.dataset.k : location.pathname + location.search);
      applyK(b.dataset.k);
    });
    applyK(hashK() || '');
  }

  /* 대화상자 */
  const d = $('#dlg'), DATA = window.WORKS || {};
  if (!d) return;
  const dm = $('.dm', d), stage = $('.stage', d), th = $('.dthumbs', d), cap = $('.dcap', d);
  let last = null, go = null, pop = false;
  const show = (it, w) => {
    stage.textContent = '';
    dm.classList.toggle('tall', it.a ? it.a < 1 : w.h > w.w);
    if (it.t === 'v') {
      const v = el('video'); v.controls = true; v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'metadata';
      v.poster = U(it.p); v.src = U(it.s); stage.append(v);
      if (!rm) { const p = v.play(); if (p) p.catch(() => {}); }
    } else { const im = el('img'); im.src = U(it.s); im.alt = w.title + ' 화면'; stage.append(im); }
    cap.hidden = !it.l; cap.textContent = it.l || '';
  };
  const open = (id, start, from) => {
    const w = DATA[id]; if (!w) return;
    D.dispatchEvent(new CustomEvent('pf:open', { detail: w.title }));
    const items = w.items; start = Math.min(start || 0, items.length - 1);
    dm.classList.toggle('tall', w.h > w.w);
    show(items[start], w);
    th.textContent = ''; th.hidden = items.length < 2;
    if (items.length > 1) items.forEach((it, i) => {
      const b = el('button'); b.type = 'button';
      b.setAttribute('aria-label', it.l || ((it.t === 'v' ? '영상 ' : '화면 ') + (i + 1)));
      b.setAttribute('aria-pressed', i === start);
      const im = el('img'); im.src = U(it.p); im.alt = ''; im.loading = 'lazy'; b.append(im);
      if (it.t === 'v') { const p = el('span', 'pb'); p.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.2v11.6L16 10z" fill="currentColor"/></svg>'; b.append(p); }
      b.onclick = () => { $$('button', th).forEach(x => x.setAttribute('aria-pressed', x === b)); show(it, w); };
      th.append(b);
    });
    $('#dt').textContent = w.title; $('.dmeta', d).textContent = w.meta;
    const one = $('.done', d); one.textContent = w.one; one.hidden = !w.one;
    const ps = $('.dps', d); ps.textContent = '';
    if (w.prob) ps.append(el('h3', '', '문제'), el('p', '', w.prob));
    if (w.sol) ps.append(el('h3', '', w.prob ? '해결' : '만든 것'), el('p', '', w.sol));
    const dl = $('.dmet', d); dl.textContent = ''; dl.hidden = !w.metrics.length;
    dl.classList.toggle('long', w.metrics.some(m => (m[0] + m[1]).length > 9));
    w.metrics.forEach(m => { const r = el('div'), dt = el('dt', '', m[0]); if (m[1]) dt.append(el('small', '', m[1])); r.append(dt, el('dd', '', m[2])); dl.append(r); });
    const tg = $('.dtags', d); tg.textContent = ''; tg.hidden = !w.tags.length; w.tags.forEach(t => tg.append(el('li', '', t)));
    const a1 = $('.a-detail', d), a2 = $('.a-live', d), a3 = $('.a-ask', d), a4 = $('.a-repo', d);
    const here = w.detail && location.pathname.replace(/index\.html$/, '').endsWith('/projects/' + id + '/');
    a1.hidden = !w.detail || here; if (w.detail) a1.href = PRE + 'projects/' + id + '/';
    a2.hidden = !w.live; if (w.live) a2.href = w.live;
    a4.hidden = !w.repo; if (w.repo) a4.href = w.repo;
    a3.classList.toggle('btn-p', a1.hidden);
    if (!d.open) {
      last = from || D.activeElement; d.showModal();
      if (from) history.pushState({ dlg: 1 }, '', '#' + id); else history.replaceState(null, '', '#' + id);
    } else history.replaceState(history.state, '', '#' + id);
    $('.dp', d).scrollTop = 0; $('.dbox', d).scrollTop = 0;
  };
  /* 눌러서 연 대화상자는 뒤로 가기로 닫힌다 */
  d.addEventListener('close', () => {
    stage.textContent = '';
    let wait = false;
    if (pop) pop = false;
    else if (history.state && history.state.dlg) { wait = true; history.back(); }
    else history.replaceState(null, '', location.pathname + location.search);
    if (go) {
      /* 뒤로 가기가 스크롤 위치를 되돌린 뒤에 문의 구역으로 옮긴다 */
      const t = $(go); go = null;
      const move = () => { if (!t) return; t.scrollIntoView(); const f = t.querySelector('a'); if (f) f.focus({ preventScroll: true }); };
      if (wait) addEventListener('popstate', () => setTimeout(move, 60), { once: true }); else move();
    }
    else if (last && last.focus) last.focus({ preventScroll: true });
    req();
  });
  $('.a-ask', d).addEventListener('click', ev => { ev.preventDefault(); go = '#contact'; d.close(); });
  $('.dx', d).onclick = () => d.close();
  d.addEventListener('click', ev => { if (ev.target === d) d.close(); });
  D.addEventListener('click', ev => {
    const a = ev.target.closest('a[data-id]');
    if (!a || !DATA[a.dataset.id] || a.dataset.nav || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    ev.preventDefault(); vis.forEach(stop); open(a.dataset.id, +a.dataset.i || 0, a);
  });
  addEventListener('popstate', () => { if (d.open && !(history.state && history.state.dlg)) { pop = true; d.close(); } });
  const fromHash = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (DATA[id]) open(id); else if (seg) { const k = hashK(); if (k !== null || !location.hash) applyK(k || ''); }
  };
  fromHash(); addEventListener('hashchange', fromHash);
})();
