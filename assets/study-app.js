/* 땡이네 공부 · 화면(공부 시안 페이블 1.0을 운영 자료로 그린다).
   원고 불러오기·해석·달력 자료는 index.html의 첫 스크립트가 그대로 맡고(parseMarkdown·loadDates·fetchMd·loadAndRender),
   이 파일은 그 결과를 받아 그린다. 계산은 study-core.js, 소리는 podcast-listen.js(window.DdangListen)가 맡는다. */
window.StudyApp = (function () {
  'use strict';
  const C = window.StudyCore, CV = window.ContentVisuals, root = document.documentElement;
  if (!C) return null;
  const $ = (q, r) => (r || document).querySelector(q), $$ = (q, r) => [...(r || document).querySelectorAll(q)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nb = s => esc(C.glue(s).replace(/ · /g, '\u00A0· ')), eg = s => esc(C.glue(s));
  const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 공간이 없어도 화면은 계속 쓴다 */ } } };
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const WD = '일월화수목금토', PC = matchMedia('(min-width:1100px)'), WIDE = matchMedia('(min-width:700px)'), ICON = 'icon-192.png?v=15';
  const CYCLE = [['NEPHROLOGY', 'ENDOCRINOLOGY', 'CARDIOLOGY'], ['INFECTIOUS', 'PULMONOLOGY', 'GASTROENTEROLOGY'], ['FAMILY', 'RHEUMATOLOGY', 'PSYCHIATRY', 'GERIATRICS']];
  const RULE = [['진료 결정 변화', 25], ['근거 수준', 20], ['가이드라인 반영', 15], ['국내 적용성', 15], ['내 환자군 빈도', 15], ['출처 확정성', 10]];
  /* 저장 키: study-v3-pos(날짜→카드 id)·study-v3-briefs(날짜→Day·부제)는 예전 모양 그대로. study-v5-*만 새로 더한 것. */
  const K = { pos: 'study-v3-pos', memo: 'study-v3-briefs', page: 'study-v5-page', ui: 'study-v5-ui', titles: 'study-v5-titles', names: 'study-v6-titles' };
  const ui = Object.assign({ dark: false, big: false }, obj(ls.get(K.ui, {})));
  const S = { d: null, view: 'today', item: null, tab: null, page: 0, busy: false, err: null, open: {}, emp: {}, filter: '', qopen: {}, sel: {}, shown: {}, recall: true, calY: 0, calM: -1, recN: 7,
    pos: obj(ls.get(K.pos, {})), pages: obj(ls.get(K.page, {})), titles: obj(ls.get(K.titles, {})), names: obj(ls.get(K.names, {})), memo: obj(ls.get(K.memo, {})), cth: {}, checking: false, install: null };

  /* ── 자료 ── */
  /* 날짜 글: 올해가 아닌 날에는 해를 붙인다(md = 해 없이 월·일·요일만). */
  const P = C.parts, md0 = ds => { const p = P(ds); return p.m + '월 ' + p.d + '일 ' + WD[p.wd]; }, yr = ds => C.yearOf(ds, today()), koDate = ds => yr(ds) + md0(ds);
  const today = () => kstDateStr(0), avail = () => [...CAL.available].sort(), latest = () => avail().pop() || '';
  const dayNo = ds => S.d && S.d.date === ds && S.d.day ? S.d.day : C.dayNo(ds, (CAL.files || {})[ds]);
  const sp = k => (SPECIALTIES[k] || {}).sub || k, sp1 = k => sp(k).split(' · ')[0], spEn = k => (SPECIALTIES[k] || {}).title || '';
  /* 여섯 편까지는 모두 같은 크기로, 단추로 골라 본다(차례는 원고 차례). 글이 더 많던 예전 회차만 한 편을 위에 두고 과목별 목록을 쓴다. */
  const items = () => C.itemsOf(S.d), many = () => items().length > 6, lead = () => many() ? C.pick(S.d) : items()[0] || null, rowOf = C.rowOf;
  const top = () => items().find(x => x.id === S.tab) || lead(); // 색 면에 펼쳐 보이는 글
  const cur = () => items().find(x => x.id === S.item) || top();
  const fmt = C.num;
  /* 원래 렌더러를 그대로 쓰되, 날짜(2026-12-25)가 줄 끝에서 쪼개지지 않게만 묶는다. */
  /* 그리고 고리·코드 밖의 글에는 줄바꿈 규칙(C.glue)을 입힌다. */
  const DATE = /(\b20\d\d-\d\d(?:-\d\d)?(?![\d-]))/;
  const nw = h => { let raw = 0; return h.replace(/<(\/?)(a|code|pre)\b[^>]*>|<[^>]*>|[^<]+/g, (m, close, tag) => {
    if (tag) { raw = Math.max(0, raw + (close ? -1 : 1)); return m; } if (m[0] === '<') return m;
    return m.split(DATE).map((x, i) => i % 2 ? `<span class="nw">${x}</span>` : raw ? x : (i && /^[가-힣]/.test(x) ? C.WJ : '') + C.glue(x)).join(''); }); };
  const ml = t => nw(mdInline(t)), mb = t => nw(mdBlock(t));

  /* ── 그림 글자 ── */
  const I = {
    today: '<path d="M3 5.5h6.5a3 3 0 0 1 2.5 1.4V20a2.6 2.6 0 0 0-2.2-1.2H3z"/><path d="M21 5.5h-6.5A3 3 0 0 0 12 6.9V20a2.6 2.6 0 0 1 2.2-1.2H21z"/>',
    quiz: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>',
    listen: '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="3.5" y="13.5" width="4" height="6.5" rx="1.6"/><rect x="16.5" y="13.5" width="4" height="6.5" rx="1.6"/>',
    days: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>',
    l: '<path d="M15 6l-6 6 6 6"/>', r: '<path d="M9 6l6 6-6 6"/>', d: '<path d="M6 9l6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>', pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" stroke="none"/>',
    prev: '<path d="M6 5v14M19 5.5v13L9 12z" fill="currentColor"/>', next: '<path d="M18 5v14M5 5.5v13L15 12z" fill="currentColor"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', big: '<path d="M4 18l4.5-12h1L14 18M5.6 14h6.8M15.5 18l2.6-7h.8l2.6 7M16.4 15.6h4.2"/>',
    re: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4.5V9h-4.5"/>', off: '<path d="M3 3l18 18M8.6 16.4a5 5 0 0 1 6.8 0M5.2 12.6a10 10 0 0 1 4.3-2.3M18.8 12.6a10 10 0 0 0-2.6-1.8M12 19.5h.01"/>'
  };
  const ic = (k, c) => `<svg class="i ${c || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  const catB = c => `<span class="cat c-${esc(c)}">${esc(CAT_ABBR[c] || c)}</span>`;
  const tags = it => (it.tag ? `<span class="tagc">${esc(it.tag)}</span>` : '') + (it.again ? '<span class="tagc re">다시 정리</span>' : '');

  /* ── 원고의 그림 자료로 그리는 그림 ── 형식이 어긋난 자료는 그리지 않고 원래 렌더러처럼 원문을 보인다. */
  const UNIT = { ratio: '', '비율': '', HR: '', percent: '%', rank: '순위' };
  const unitOf = u => !u ? '' : (Object.prototype.hasOwnProperty.call(UNIT, u) ? UNIT[u] : u.replace(/m2/g, 'm²'));
  const uTxt = u => { u = unitOf(u); return u ? (/^[%가-힣]/.test(u) ? u : ' ' + u) : ''; };
  const KIND = { rct: '무작위 대조시험', 'cluster-rct': '군집 무작위시험', 'crossover-rct': '교차 무작위시험', 'nonrandomized-trial': '비무작위 중재연구', 'single-arm': '단일군 연구', cohort: '코호트 연구', 'case-control': '환자-대조군 연구', 'cross-sectional': '단면 연구', 'meta-analysis': '메타분석', 'systematic-review': '체계적 문헌고찰', diagnostic: '진단·예측 정확도', 'mendelian-randomization': '멘델 무작위분석', 'target-trial': '표적시험 모사', registry: '레지스트리 분석', modeling: '모델링 연구', qualitative: '질적 연구', 'narrative-review': '서술 리뷰·토론', other: '기타 설계' };
  const basisOf = e => e.basis === 'adjusted' ? '보정' : e.basis === 'unadjusted' ? '비보정' : '';
  function ciHTML(e) {
    const iv = e.interval, ax = C.ciAxis(e), diff = e.metric === 'difference' || e.kind === 'difference', D = C.decimalsOf, dp = iv ? Math.max(D(e, 'estimate'), D(iv, 'low'), D(iv, 'high')) : D(e, 'estimate'), f = v => fmt(v, dp, diff);
    const txt = iv ? `${iv.level}% CI ${f(iv.low)} ~ ${f(iv.high)}` : e.kind === 'value' ? '' : 'CI 미보고', pv = e.pValue == null ? '' : ' · P' + (typeof e.pValue === 'number' ? '=' + (C.written(e, 'pValue') || e.pValue) : e.pValue);
    const top = `<div class="ci-top"><b class="num">${f(e.estimate)}${unitOf(e.unit) ? `<small>${esc(unitOf(e.unit))}</small>` : ''}</b>${txt || pv ? `<span class="num">${esc(txt + pv)}</span>` : ''}</div>`;
    if (e.kind === 'value') return `<div class="ci">${top}</div>`;
    const lab = Math.max(3, Math.min(97, ax.nulAt));
    return `<div class="ci">${top}<div class="ci-ax" role="img" aria-label="${esc('추정값 ' + f(e.estimate) + (iv ? ', 구간 ' + f(iv.low) + '에서 ' + f(iv.high) : '') + ', 기준값 ' + ax.nul)}"><i class="ci-n" style="left:${ax.nulAt}%"></i>${iv ? `<i class="ci-b" style="left:${ax.lo}%;width:${ax.hi - ax.lo}%"></i>` : ''}<i class="ci-d${iv ? '' : ' o'}" style="left:${ax.at}%"></i></div>
    <div class="ci-lab"><span>${esc(e.lowerLabel || '')}</span><em class="num" style="left:${lab}%">${ax.nul}</em><span>${esc(e.upperLabel || '')}</span></div></div>`;
  }
  function barsHTML(rows, unit, max) {
    const mx = Math.max(...rows.map(r => Math.abs(r.value)), 1e-9), mixed = rows.some(r => r.value < 0) && rows.some(r => r.value > 0), dp = Math.max(...rows.map(r => C.decimalsOf(r.of || r, 'value')));
    return `<div class="bars${mixed ? ' mix' : ''}">` + rows.map(r => {
      const w = Math.abs(r.value) / (max || mx) * (mixed ? 50 : 100), ev = r.events != null && r.denominator != null ? `<small class="num">${fmt(r.events)}/${fmt(r.denominator)}명</small>` : '';
      return `<div class="bar"><span class="bar-l">${esc(r.label)}${r.detail ? `<small>${esc(r.detail)}</small>` : ''}</span><span class="bar-v"><b class="num">${fmt(r.value, dp)}${esc(uTxt(unit))}</b> ${ev}</span>
      <span class="bar-t"><i style="width:${w}%${mixed ? (r.value < 0 ? ';left:auto;right:50%' : ';left:50%') : ''}"></i></span></div>`;
    }).join('') + '</div>';
  }
  function armsHTML(arms) {
    const has = arms.every(a => a.n != null), mx = has ? Math.max(...arms.map(a => a.n)) : 1;
    if (!has && arms.every(a => !a.detail && a.n == null)) return '<div class="arms nn">' + arms.map((a, i) => i ? `<span class="arm-g"><i>대</i><span class="arm-l">${esc(a.label)}</span></span>` : `<span class="arm-l">${esc(a.label)}</span>`).join('') + '</div>';
    return '<div class="arms">' + arms.map(a => `<div class="arm"><span class="arm-l">${esc(a.label)}</span>${a.n != null ? `<b class="num">${fmt(a.n)}명</b>` : ''}${has ? `<span class="arm-t"><i style="width:${a.n / mx * 100}%"></i></span>` : ''}${a.detail ? `<small>${esc(a.detail)}</small>` : ''}</div>`).join('') + '</div>';
  }
  const popHTML = (p, sub) => `<div class="pop">${p.n != null ? `<b class="num">${fmt(p.n)}<small>명</small></b>` : ''}<span>${esc(p.label || '')}${sub ? `<small>${esc(sub)}</small>` : ''}</span></div>`;
  const metaHTML = rows => { rows = rows.filter(r => r && r[1]); return rows.length ? `<dl class="vmeta">${rows.map(([k, v]) => `<div${k.length > 3 ? ' class="w"' : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''; };
  const srcHTML = (s, note) => `<figcaption>${note ? `<span>${esc(note)}</span>` : ''}출처 <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a> · ${nw(esc(s.locator))} · <span class="nw">확인 ${esc(s.asOf)}</span></figcaption>`;
  const DRAW = {
    'research-design': v => popHTML(v.population, v.population.detail) + `<p class="alloc">${esc(v.allocation)}</p>${armsHTML(v.arms)}` + metaHTML([['추적', v.followUp], ['결과', v.outcome]]),
    'effect-ci': v => `<p class="vmea">${esc([basisOf(v), v.measure].filter(Boolean).join(' '))} · ${esc(v.comparison)}</p>` + ciHTML(v),
    'comparison-bars': v => `<p class="vmea">${esc(v.measure)} · ${esc(v.timeframe)}</p>` + barsHTML(v.rows, v.unit),
    'event-bars': v => `<p class="vmea">${esc(v.measure)} · ${esc(v.timeframe)}</p>` + barsHTML(v.rows, v.unit),
    'trial-summary': v => `<p class="alloc top">${esc(v.kicker)}</p><p class="vq">${esc(v.question)}</p>` + popHTML({ n: v.population.n, label: v.population.lines.join(' ') }, v.population.detail)
      + `<p class="vmea gap">${esc(v.outcome)}</p>` + barsHTML(v.arms.map(a => ({ label: a.label, detail: [a.detail, a.n != null ? fmt(a.n) + '명' : ''].filter(Boolean).join(' · '), value: a.value, events: a.events, denominator: a.denominator, of: a })), v.unit)
      + (v.effect ? `<p class="vmea gap">${esc(v.effect.label)}</p>` + ciHTML(v.effect) : '') + metaHTML([v.secondary && [v.secondary.label, v.secondary.lines.join(' · ')], ['결론', v.conclusion.join(' ')]]),
    'key-figures': v => `<p class="vmea">${esc(v.timeframe)}</p><div class="kf">${v.items.map(x => `<div class="kf-i"><span>${esc(x.label)}</span><b class="num">${x.tone === 'up' ? '<i class="up" aria-label="상승">▲</i>' : x.tone === 'down' ? '<i class="dn" aria-label="하락">▼</i>' : ''}${esc(x.value)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div>`).join('')}</div>`,
    'decision-brief': v => v.shift || v.steps ? null : `<div class="db">${v.items.map(x => `<div class="db-i"><div><b>${esc(x.label)}</b><ul>${x.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>${x.figure ? `<p class="db-f"><b class="num">${esc(x.figure.value)}</b><span>${esc(x.figure.label)}</span></p>` : ''}</div>`).join('')}</div>`,
    'paper-glance': v => popHTML(v.population, v.population.detail) + `<p class="alloc">${esc([KIND[v.design.kind], v.design.label, v.design.registration, v.setting].filter(Boolean).join(' · '))}</p>${armsHTML([v.exposure, v.comparator].filter(Boolean))}
      <div class="pg">${v.effects.length ? v.effects.map(e => `<div class="pg-e"><p class="vmea"><b>${esc(e.label)}</b> · ${esc([e.primary ? '1차' : '', basisOf(e), e.measure, e.note].filter(Boolean).join(' · '))}</p>${ciHTML(e)}</div>`).join('') : '<p class="vmea">이 요약에 실린 정량 효과 수치가 없습니다. 수치는 원문에서 확인하세요.</p>'}</div>`
      + metaHTML([['결과', v.outcome], ['추적', v.followUp], ['결론', v.conclusion], ['주의', (v.caveats || []).join(' · ')]])
  };
  const NOTE = { 'effect-ci': '구간이 기준값을 포함해도 두 군이 같다고 입증한 것은 아닙니다.', 'event-bars': '막대는 관찰 비율이고, 보정 효과값과 다를 수 있습니다.' };
  function vizHTML(raw) {
    let v = null; try { v = C.parseVisual(raw); } catch (e) { /* 아래에서 원문으로 보인다 */ }
    if (!CV) return `<pre class="md-code">${esc(raw)}</pre>`;
    let body = null; if (v && DRAW[v.type] && raw.length <= CV.MAX_BYTES && CV.validate(v).ok) try { body = DRAW[v.type](v); } catch (e) { body = null; }
    if (body == null) return CV.renderJSON(raw);
    return `<figure class="viz"><div class="vz t-${esc(v.type)}" data-viz="${esc(v.type)}"><h5>${esc(v.title)}</h5><p class="vdesc">${esc(v.description)}</p>${body}${srcHTML(v.source, NOTE[v.type])}</div></figure>`;
  }
  /* 원고 글 → 화면. 글은 원래 렌더러(mdBlock)가 그대로 그리고, 그림과 단계만 새 모양으로. */
  function md(text, steps) {
    return C.splitFences(text).map(p => {
      if (p.t === 'visual') return vizHTML(p.text);
      if (!steps) return mb(p.text);
      let out = '', buf = [], fence = false; const flush = () => { if (buf.length) out += mb(buf.join('\n')); buf = []; };
      for (const l of p.text.split('\n')) { if (/^\s*```/.test(l)) fence = !fence; const st = fence ? null : C.stepsOf(l); if (st) { flush(); out += '<ol class="steps">' + st.map(x => `<li>${ml(x)}</li>`).join('') + '</ol>'; } else buf.push(l); }
      flush(); return out;
    }).join('');
  }
  /* 색 면의 그림 하나: 설계(대상·배정·군)와 주요 결과. 원고에 그림 자료가 없으면 그리지 않는다. */
  function heroFig(it) {
    const ok = v => v && CV && CV.validate(v).ok ? v : null, vd = ok(it.viz[it.vd]), vr = ok(it.viz[it.vr]); let h = '';
    if (vd) { const gl = vd.type === 'paper-glance', arms = gl ? [vd.exposure, vd.comparator].filter(Boolean) : vd.arms;
      h += `<div class="hf-d">${popHTML(vd.population)}<p class="alloc">${esc(gl ? vd.design.label : vd.allocation)}</p>${armsHTML(arms.map(a => ({ label: a.label, n: a.n })))}</div>`; }
    if (vr) {
      let r = '', ttl = vr.title, mea = vr.measure || vr.outcome;
      if (vr.type === 'effect-ci') { r = ciHTML(vr); mea = [basisOf(vr), mea].filter(Boolean).join(' '); }
      else if (vr.type === 'paper-glance') { const e = vr.effects.find(x => x.primary) || vr.effects[0]; if (e) { r = ciHTML(e); ttl = e.label; mea = e.measure; } }
      else if (vr.type === 'trial-summary') r = barsHTML(vr.arms, vr.unit);
      else r = barsHTML(vr.rows.slice(0, 4), vr.unit);
      if (r) h += `<div class="hf-r"><p class="vmea"><b>${esc(ttl)}</b>${mea ? ` · ${esc(mea)}` : ''}</p>${r}</div>`;
    }
    const first = S.fxFig !== it.id + '|' + (S.d && S.d.date); S.fxFig = it.id + '|' + (S.d && S.d.date);
    return h ? `<figure class="hfig${first ? ' fx-in' : ''}" data-f="herofig" style="--fx-d:-${Math.round(performance.now() % 2800)}ms">${h}</figure>` : '';
  }
  const meter = (pt, max) => `<span class="sc-b"><i style="width:${pt / max * 100}%"></i></span>`;
  function scoreHTML(sc, brief) {
    const t = sc.total;
    return `<div class="sc"${brief ? '' : ' data-f="score"'}>${t ? `<div class="sc-t"><b class="num">${t.pt}</b><span class="num">/ ${t.max}</span>${t.why && !brief ? `<small>${esc(t.why)}</small>` : ''}</div>` : ''}` +
      sc.rows.map(r => `<div class="sc-r"><span class="sc-k">${esc(r.k)}</span><b class="num">${r.pt}<small>/${r.max}</small></b>${meter(r.pt, r.max)}${r.why && !brief ? `<p>${esc(r.why)}</p>` : ''}</div>`).join('') + '</div>';
  }

  /* ── 듣기 ── */
  const player = () => { const a = window.DdangListen && window.DdangListen.current; return a && a.control && S.d && a.control.ep.date === S.d.date ? a : null; };
  /* 재생바가 떠 있으면 다른 날 글을 보는 동안에도 그 음원을 계속 다룬다. 지금 보는 날의 글·장과 잇는 일은 player()만 쓴다. */
  const held = () => { const L = window.DdangListen; return L && L.held ? L.current : null; };
  const away = () => { const a = held(); return a && S.d && a.control.ep.date !== S.d.date ? a : null; };
  const settled = () => !!(S.d && window.DdangListen && window.DdangListen.ready === S.d.date);
  const isToday = () => !!S.d && S.d.date === today();
  const noAudio = () => away() ? koDate(away().control.ep.date) + ' 음원을 듣고 있습니다. 재생바를 닫으면 이 날 음원이 나옵니다' : !settled() ? '음원을 불러오는 중입니다' : window.DdangListen.failed ? '연결이 고르지 않아 음원을 확인하지 못했습니다' : isToday() ? '오늘 음원은 아직 올라오지 않았습니다. 올라오면 저절로 나타납니다' : '이 날은 음원이 없습니다';
  const waiting = () => settled() && !player() && !window.DdangListen.failed && isToday();
  const playing = a => !!a && !a.audio.paused, started = a => !!a && !a.control.idle();
  const rateTxt = v => (Number.isInteger(v) ? v.toFixed(1) : String(v)) + '배';
  const chOf = id => { const a = player(); return a ? C.chapterIndex(a.chs, id) : -1; };
  const endOf = (a, i) => i >= a.chs.length - 1 ? Math.max(a.chs[i].end, a.control.total()) : a.chs[i].end, chLen = (a, i) => endOf(a, i) - a.chs[i].start; // 마지막 장: 목차에 전체 길이가 없으면 음원 길이로
  function nowOf(a) { // 지금 장의 이름
    if (a.control.legacy) { const k = a.control.current(), c = a.control.clips.find(x => x.key === k) || a.control.clips[0]; return { label: '', title: c ? c.label : a.control.ep.title || '' }; }
    return a.chs[a.control.chapter()] || a.chs[0] || { label: '', title: '' };
  }

  /* ── 읽기 창 ── */
  const SHORT = { '제목과 요약': '요약', '연구 배경과 소개': '배경', '연구 방법': '방법', '결론과 임상 적용': '적용', '적용과 주의': '적용', '듣기와 출처': '출처' };
  const kpHTML = kp => `<dl class="kp" data-f="kp">${kp.map(([q, t]) => `<div${q.length > 3 ? ' class="w"' : ''}><dt>${esc(q)}</dt><dd>${ml(t)}</dd></div>`).join('')}</dl>`;
  const tocHTML = (pages, i, f) => `<nav class="toc" aria-label="이 글의 목차"${f ? ' data-f="toc"' : ''}><h4>목차</h4><ol>${pages.map((p, j) => `<li><button type="button" class="tap" data-act="page" data-p="${j}"${j === i ? ' aria-current="true"' : ''}><span class="num">${j + 1}</span>${esc(p.t)}<i class="num">${j + 1}쪽</i></button></li>`).join('')}</ol></nav>`;
  const blockHTML = (it, name, text) => name === '중요도 점수' && it.score ? scoreHTML(it.score) + (it.score.rest ? `<div class="must">${md(it.score.rest)}</div>` : '')
    : `<div class="blk${name === '금기 · 주의' ? ' warn' : ''}">${md(text, name === '적용 알고리즘')}</div>`;
  function itemListen(it) {
    const a = player(), k = chOf(it.id), c = a && a.chs[k];
    return `<button type="button" class="au tap" data-act="play-item" data-id="${esc(it.id)}" data-f="itemplay"${c ? '' : ' disabled'}>${ic('play')}<span><b>이 글 듣기</b><small>${c ? C.span(chLen(a, k)) + ' · 이 글부터 이어서 들려줍니다' : a ? '이 글의 음원은 아직 없습니다' : noAudio()}</small></span></button>`;
  }
  function readerHTML(it, back) {
    const all = items(), k = all.indexOf(it), pages = C.pagesOf(it), n = pages.length, i = Math.max(0, Math.min(n - 1, S.page)), pg = pages[i], last = i === n - 1; let b = '';
    if (last) {
      b += `<h4>듣기</h4><div id="itemListen">${itemListen(it)}</div>` + (pg.bl.length ? `<h4>출처</h4><div class="srcs" data-f="sources">${pg.bl.map(x => md(x[1])).join('')}</div>` : '');
    } else {
      if (i === 0) {
        if (it.find) b += `<p class="rd-find">${eg(it.find)}</p>`;
        const sum = pg.bl.find(x => x[0] === '요약'); if (sum) b += `<div class="rd-lead">${md(sum[1])}</div>`;
        if (it.kp.length) b += kpHTML(back || many() ? it.kp : restKp(it));
        if (!pg.bl.length && !it.kp.length) b += pages.length > 2 ? '' : '<p class="note">이 항목은 원문에 제목만 실려 있습니다.</p>';
      }
      pg.bl.forEach(([nm, t]) => { if (i === 0 && nm === '요약') return; b += (nm === pg.t || nm === '핵심 요약' ? '' : `<h4>${esc(nm)}</h4>`) + blockHTML(it, nm, t); });
      if (i === 0) { const wy = !back && !many() && it.blocks.find(x => x[0] === '선정 근거'); if (wy) b += `<section class="rd-why" data-f="whywide"><h4>선정 근거</h4>${blockHTML(it, wy[0], wy[1])}</section>`; b += tocHTML(pages, i, true); } // 선정 근거 미리 펴기는 아주 넓은 창에서만(CSS)
    }
    const hasQ = S.d.quiz.length || S.d.recall.length, nextT = !last ? '다음 쪽' : k < all.length - 1 || !hasQ ? '다음 글' : S.d.quiz.length ? '확인 문제로' : '한 장 복습으로';
    return `<article class="rd" id="rd" data-f="reader" data-item="${esc(it.id)}">
    <header class="rd-h">${back ? `<div class="rd-bar"><button type="button" class="hb tap" data-act="back" aria-label="오늘로 돌아가기">${ic('l')}</button><span>${esc(koDate(S.d.date))} · Day ${dayNo(S.d.date)}</span><span class="rd-of num">${k + 1} / ${all.length}편</span></div>` : ''}
      <p class="rd-meta">${catB(it.cat)}${tags(it)}<span>${nb(sp(it.sp))}${it.journal ? '\u00A0· ' + esc(it.journal) : ''}</span></p>
      <h2 id="rd-t" tabindex="-1">${nb(it.title)}</h2>
      <div class="rd-tabs" role="tablist" aria-label="쪽 고르기" data-f="pagetabs">${pages.map((p, j) => `<button type="button" role="tab" class="tap" data-act="page" data-p="${j}" aria-selected="${j === i}">${esc(SHORT[p.t] || p.t)}</button>`).join('')}</div>
      <div class="rd-prog" aria-hidden="true"><i style="width:${(i + 1) / n * 100}%"></i></div>
    </header>
    <div class="rd-b"><div class="rd-m"><p class="rd-pg" data-f="pagehead"><b class="num">${i + 1} / ${n}</b> ${esc(pg.t)}</p>${b}</div>
      <aside class="rd-side" aria-label="한눈에 보기">${it.score ? `<h4>중요도 점수</h4>${scoreHTML(it.score, true)}` : ''}${i > 0 && it.kp.length ? `<h4>핵심 요약</h4>${kpHTML(it.kp)}` : ''}${tocHTML(pages, i)}</aside></div>
    <footer class="rd-nav" data-f="pagenav"><button type="button" class="tap" data-act="page-step" data-d="-1"${i === 0 && k <= 0 ? ' disabled' : ''}>${ic('l')}<span>${i > 0 || k <= 0 ? '이전 쪽' : '이전 글'}</span></button>
      <button type="button" class="rd-mid tap" data-act="page" data-p="0" aria-label="목차로"><b class="num">${i + 1} / ${n}</b><span>${esc(pg.t)}</span></button>
      <button type="button" class="tap nx" data-act="page-step" data-d="1"${last && k === all.length - 1 && !hasQ ? ' disabled' : ''}><span>${nextT}</span>${ic('r')}</button></footer>
    </article>`;
  }

  /* ── 화면 조각 ── */
  function weekHTML() {
    const ds = CAL.selectedDate || today(), t = today(), nx = C.neighbours(CAL.available, ds);
    const arrow = (d, k, f, label) => `<button type="button" class="wk-a tap" data-act="go" data-d="${d}"${d ? '' : ' disabled'} aria-label="${label}${d ? ' ' + koDate(d) : ' 없음'}" data-f="${f}">${ic(k)}</button>`;
    return `<div class="week" role="group" aria-label="최근 7일" data-f="week">${arrow(nx.prev, 'l', 'dayprev', '이전 공부')}${C.weekOf(ds, t).map(x => { const p = P(x), has = CAL.available.has(x);
      return `<button type="button" class="wd tap${has ? ' has' : ''}${x === t ? ' today' : ''}" data-act="go" data-d="${x}" aria-pressed="${x === ds}"${has ? '' : ' disabled'} aria-label="${p.m}월 ${p.d}일 ${WD[p.wd]}요일${has ? '' : ' 공부 없음'}"><span>${WD[p.wd]}</span><b class="num">${p.d}</b><i></i></button>`; }).join('')}${arrow(nx.next, 'r', 'daynext', '다음 공부')}</div>`;
  }
  const netHTML = () => navigator.onLine === false ? `<span class="net" data-f="net" role="status">${ic('off')}<span>오프라인 · 저장된 글</span></span>` : '';
  const hbar = title => `<div class="hbar${title ? ' sub' : ''}"><a class="brand tap" href="./" data-act="home" aria-label="땡이네 공부 최신 글" data-f="brand"><img src="${ICON}" alt="" width="32" height="32"><span>${title || '땡이네 공부'}</span></a>${netHTML()}
    ${title ? '' : `<a class="hb tap" href="#listen" aria-label="오늘 공부 듣기">${ic('listen')}</a><a class="hb tap" href="#days" aria-label="지난 공부 달력" data-f="calbtn">${ic('days')}</a>`}</div>`;
  function qHTML(d, i, full) {
    const q = d.quiz[i], id = d.date + ':' + i, open = full || S.qopen[id], sel = S.sel[id], shown = S.shown[id];
    return `<article class="q${open ? ' open' : ''}" data-f="quizq">${full ? `<div class="q-h"><span class="q-n num">${i + 1}</span><h3 class="q-t">${eg(q.q)}</h3></div>` : `<button type="button" class="q-h tap" data-act="q-open" data-i="${i}" aria-expanded="${!!open}"><span class="q-n num">${i + 1}</span><span class="q-t">${eg(q.q)}</span>${ic('d')}</button>`}
    ${open ? `<div class="q-b">${q.more ? `<div class="q-m">${md(q.more)}</div>` : ''}${q.opts.length ? `<div class="q-os" role="radiogroup" aria-label="${esc(q.q)} 보기" data-f="quizopt">${q.opts.map(([l, t]) => `<button type="button" role="radio" class="q-o tap${shown && q.key === l ? ' ok' : ''}${shown && sel === l && q.key && q.key !== l ? ' no' : ''}" data-act="q-sel" data-i="${i}" data-l="${l}" aria-checked="${sel === l}"><i class="num">${l}</i><span>${ml(t)}</span></button>`).join('')}</div>` : ''}
    ${q.ans ? `<button type="button" class="q-a tap" data-act="q-ans" data-i="${i}" aria-expanded="${!!shown}" data-f="quizans">${shown ? '정답과 해설 접기' : '정답과 해설 보기'}</button>${shown ? `<div class="q-x">${md(q.ans)}</div>` : ''}` : ''}</div>` : ''}</article>`;
  }
  function rowHTML(it, n) {
    const open = !!S.open[S.d.date + it.id], on = PC.matches && cur() === it, c = rowOf(it, '진료 결정 변화'), f = rowOf(it, '환자군 빈도'), sum = it.blocks.find(b => b[0] === '요약');
    return `<li class="row${open ? ' open' : ''}${on ? ' on' : ''}" data-row="${esc(it.id)}"><button type="button" class="row-h tap" data-act="row" data-id="${esc(it.id)}"${PC.matches ? (on ? ' aria-current="true"' : '') : ` aria-expanded="${open}"`}><span class="row-n num">${String(n).padStart(2, '0')}</span>
      <span class="row-x"><small>${catB(it.cat)}${tags(it)}${[many() ? '' : nb(sp(it.sp)), esc(it.journal)].filter(Boolean).join('\u00A0· ')}</small><b>${nb(it.title)}</b>${c ? `<em class="num">진료 결정 변화 ${c.pt}/${c.max}${f ? ` · 내 환자군 ${f.pt}/${f.max}` : ''}</em>` : ''}</span>${ic(PC.matches ? 'r' : 'd')}</button>
      ${open && !PC.matches ? `<div class="row-b">${it.find ? `<p class="rd-find">${eg(it.find)}</p>` : ''}${it.kp.length ? kpHTML(it.kp) : sum ? `<div class="rd-lead">${md(sum[1])}</div>` : ''}
        ${it.chg ? `<p class="row-c"><b>${esc(it.chg[0])}</b><span>${eg(it.chg[1])}</span></p>` : ''}<button type="button" class="btn tap" data-act="read" data-id="${esc(it.id)}">전체 읽기${ic('r')}</button></div>` : ''}</li>`;
  }
  const emptyHTML = s => s.empty.length ? `<div class="emp${S.emp[s.key] ? ' open' : ''}" data-f="empty"><button type="button" class="tap" data-act="emp" data-k="${esc(s.key)}" aria-expanded="${!!S.emp[s.key]}">${esc(sp(s.key))} · 신규 사항 없는 항목 ${s.empty.length}개${ic('d')}</button>${S.emp[s.key] ? `<ul>${s.empty.map(e => `<li>${catB(e.cat)}<span>${esc(e.why || '이번 회차 신규 사항 없음')}</span></li>`).join('')}</ul>` : ''}</div>` : '';
  /* 글 고르는 단추: 과목 이름과 실린 곳을 같은 크기로. 같은 과목이 둘이면 번호를 붙인다. */
  /* 긴 저널 이름은 흔히 쓰는 머리글자로(Nephrol Dial Transplant → NDT, Lancet Diabetes Endocrinol → Lancet DE). 전체 이름은 제목 아래에 있다. */
  const shortJ = j => { j = j.replace(/\s*20\d\d(?:[-.]\d\d?)?$/, ''); if (j.length <= 14) return j; const w = j.split(/\s+/), head = /^(Lancet|JAMA|NEJM|BMJ|Nature|Nat)$/.test(w[0]) ? w.shift() + ' ' : ''; return w.length > 1 || head ? head + (w.length === 1 ? w[0].slice(0, 5) : w.map(x => x[0].toUpperCase()).join('')) : j; };
  const kindOf = it => it.journal ? shortJ(it.journal) : it.blocks.some(b => b[0] === '진단' || b[0] === '치료') ? '질환 정리' : (CAT_ABBR[it.cat] || '글');
  function tabName(it) { const same = items().filter(x => x.sp === it.sp); return sp1(it.sp) + (same.length > 1 ? ' ' + (same.indexOf(it) + 1) : ''); }
  function tabsHTML() {
    const all = items(), at = top(); if (many() || all.length < 2) return '';
    return `<div class="ptabs n${all.length}" role="group" aria-label="오늘의 글 고르기" data-f="papertabs">${all.map(it => `<button type="button" class="pt tap" data-act="tab" data-id="${esc(it.id)}" aria-pressed="${it === at}"><b>${esc(tabName(it))}</b><small>${esc(kindOf(it))}</small></button>`).join('')}</div>`;
  }
  /* 두 물음: 무슨 연구인지, 왜 골랐는지. 원고 글 그대로. */
  function qaHTML(it) {
    const a = C.askOf(it), w = C.whyOf(it), rv = !it.blocks.some(b => /연구 방법|대상·설계|어떤 연구/.test(b[0]));
    return a || w ? `<dl class="h-qa" data-f="heroqa">${a ? `<div><dt>${rv ? '무엇을 정리했나' : '무슨 연구인가'}</dt><dd>${ml(a.text)}</dd></div>` : ''}${w ? `<div><dt>왜 골랐나</dt><dd>${ml(w.text)}</dd></div>` : ''}</dl>` : '';
  }
  const restKp = it => { const u = [C.askOf(it), C.whyOf(it)].flatMap(x => x ? x.used : []); return it.kp.filter(x => !u.includes(x[0])); };
  /* 좁은 화면: 색 면 아래에 핵심 요약과 다음 글. 넓은 화면에서는 오른쪽 읽기 창이 같은 요약을 보인다. */
  function sumHTML(it) {
    if (PC.matches || many()) return ''; const all = items(), k = all.indexOf(it), nx = all[(k + 1) % all.length], kp = restKp(it), said = (C.askOf(it) || { used: [] }).used.includes('요약'), sum = said ? null : it.blocks.find(b => b[0] === '요약');
    const body = (it.find ? `<p class="rd-find">${eg(it.find)}</p>` : '') + (kp.length ? kpHTML(kp) : sum ? `<div class="rd-lead">${md(sum[1])}</div>` : '');
    return (body ? `<section class="card sec solo psum" data-f="papersum"><div class="sec-h"><h2>핵심 요약</h2><small>${esc(tabName(it))}</small><button type="button" class="more tap" data-act="read" data-id="${esc(it.id)}">전체 읽기</button></div>${body}</section>` : '')
      + (all.length > 1 ? `<button type="button" class="resume nxp tap" data-act="tab" data-top="1" data-id="${esc(nx.id)}" data-f="nextpaper"><b>${esc(tabName(nx))}</b><span>${esc(nx.title)}</span>${ic('r')}</button>` : '');
  }
  function heroPlay(it) {
    const a = player(), k = chOf(it.id), c = a && a.chs[k];
    return `<button type="button" class="btn g tap${c || (a && a.control.legacy) ? '' : ' off'}" id="heroPlay" data-act="play-item" data-id="${esc(it.id)}" data-f="heroplay">${ic('play')}${c ? '듣기 <span class="num">' + C.span(chLen(a, k)) + '</span>' : waiting() ? '음원 대기 중' : '듣기'}</button>`;
  }
  function listHTML(d, pk) {
    const m = many(), specs = d.specs.filter(s => !S.filter || s.key === S.filter); let n = 0, h = '';
    if (m) h += `<div class="chips" role="group" aria-label="과목 고르기" data-f="spchips"><button type="button" class="pill tap${S.filter ? '' : ' on'}" data-act="filter" data-k="" aria-pressed="${!S.filter}">전체 <span class="num">${items().length}</span></button>${d.specs.map(s => `<button type="button" class="pill tap${S.filter === s.key ? ' on' : ''}" data-act="filter" data-k="${esc(s.key)}" aria-pressed="${S.filter === s.key}">${esc(sp(s.key))} <span class="num">${s.items.length}</span></button>`).join('')}</div>`;
    specs.forEach(s => {
      const its = s.items.filter(x => x !== pk || m);
      if (m) h += `<div class="sph" data-f="sphead" data-sp="${esc(s.key)}"><span class="num">${String(d.specs.indexOf(s) + 1).padStart(2, '0')}</span><b>${esc(sp(s.key))}</b><small>${esc(spEn(s.key))} · ${s.items.length}개 학습 항목</small></div>`;
      if (its.length) h += `<ol class="rows">${its.map(it => rowHTML(it, ++n)).join('')}</ol>`;
      h += emptyHTML(s);
    });
    return h;
  }
  function listenBand() {
    const a = player(), on = playing(a); let sub = noAudio();
    if (a) { const t = a.control.total(), n = a.control.legacy ? a.control.clips.length : a.chs.length, r = a.control.resumeAt(); sub = [r ? '이어 듣기 ' + C.clock(r) : '', n + (a.control.legacy ? '개 묶음' : '개 장'), t ? C.span(t) : ''].filter(Boolean).join(' · '); }
    return `<div class="lband" id="lband" data-f="listenband"><button type="button" class="lb-p tap" data-act="play" aria-label="${on ? '일시정지' : '오늘 공부 듣기'}"${a ? '' : ' disabled'}>${ic(on ? 'pause' : 'play')}</button><a href="#listen" class="lb-x tap"><b>오늘 공부 듣기</b><span class="num">${esc(sub)}</span></a>${ic('r')}</div>`;
  }
  const footHTML = () => `<footer class="foot" data-f="foot">${S.d ? `<p class="dnote">${ml(S.d.title)}</p><p>${esc(S.d.date)} (Day ${dayNo(S.d.date)})${S.d.author ? ' · ' + esc(S.d.author) : ''}</p>` : ''}<p>땡이네 공부 · 개인 학습 자료 · 임상 적용 전 원문 확인</p></footer>`;
  function resumeRow() { // 이 날 읽던 자리(예전 앱의 '보던 카드 기억')
    if (PC.matches) return ''; const id = S.pos[S.d.date]; if (!id) return '';
    if (id === 'self-check' || id === 'recall-card') return `<a class="resume tap" href="#${id}" data-f="posresume"><b>이어 보기</b><span>${id === 'self-check' ? '확인 문제' : '한 장 복습'}</span>${ic('r')}</a>`;
    const it = items().find(x => x.id === id); if (!it) return ''; const p = pageOf(id), pg = C.pagesOf(it);
    return `<button type="button" class="resume tap" data-act="read" data-id="${esc(id)}" data-f="posresume"><b>이어 읽기</b><span>${esc(it.title)}${p ? ' · ' + (p + 1) + '쪽 ' + esc((pg[p] || pg[0]).t) : ''}</span>${ic('r')}</button>`;
  }

  /* ── 화면: 오늘 ── */
  function todayHTML() {
    const d = S.d, all = items(), pk = top(); if (!pk) return bandState('이 회차에는 글이 없습니다', esc(koDate(d.date)) + ' · Day ' + dayNo(d.date), '') + (d.specs.some(s => s.empty.length) ? `<section class="rest" data-f="rest">${listHTML(d, null)}</section>` : '') + (d.quiz.length || d.recall.length ? '<div class="grid"><a class="btn tap" href="#self-check">복습 보기</a></div>' : '') + footHTML();
    const c = rowOf(pk, '진료 결정 변화'), f = rowOf(pk, '환자군 빈도'), t = pk.score && pk.score.total, len = pk.concl.length, done = d.quiz.filter((q, i) => S.shown[d.date + ':' + i]).length;
    const st = (n, r) => r ? `<div class="h-st"><span>${n}</span><b class="num">${r.pt}<small>/${r.max}</small></b><i><u style="width:${r.pt / r.max * 100}%"></u></i></div>` : '', stats = [st('진료 결정 변화', c), st('내 환자군 빈도', f), st('합계', t)].filter(Boolean);
    const fig = heroFig(pk), cards = [d.case && 'case', d.quiz.length && 'quiz', d.recall.length && 'recall'].filter(Boolean).length;
    const left = `<section class="hero" data-f="hero">${hbar()}${weekHTML()}${tabsHTML()}
      <div class="h-in${fig ? '' : ' nofig'}"><div class="h-txt"><p class="h-eye" data-f="dayhead"><b>${esc(koDate(d.date))} · Day ${dayNo(d.date)}</b><span>${many() ? '오늘의 한 편 · ' : ''}${esc(sp(pk.sp))}${!many() && all.length > 1 ? ` · <span class="num">${all.indexOf(pk) + 1}/${all.length}</span>` : ''}</span></p>
        <h1 class="h-big${len > 110 ? ' xs' : len > 75 ? ' s' : len > 45 ? ' m' : ''}" data-f="concl">${eg(pk.concl)}</h1>
        ${pk.concl === pk.title && !pk.journal ? '' : `<p class="h-ttl">${pk.concl === pk.title ? '' : nb(pk.title) + (pk.journal ? '\u00A0· ' : '')}${pk.journal ? `<span>${esc(pk.journal)}</span>` : ''}</p>`}
        ${many() ? '' : qaHTML(pk)}${pk.chg && (many() || pk.chg[0] !== '고른 까닭') ? `<div class="h-chg" data-f="change"><b>${esc(pk.chg[0])}</b><p>${eg(pk.chg[1])}</p></div>` : ''}
        <div class="h-btn"><button type="button" class="btn w tap" data-act="read" data-id="${esc(pk.id)}" data-f="readbtn">전체 읽기${ic('r')}</button>${heroPlay(pk)}</div></div>
        ${fig}</div>
      ${stats.length ? `<div class="h-stats n${stats.length}" data-f="herostats">${stats.join('')}</div>` : '<div class="h-end"></div>'}
    </section>${sumHTML(pk)}${resumeRow()}
    ${d.points.length ? `<section class="card sec solo" data-f="points"><div class="sec-h"><h2>이번 회차 핵심 포인트</h2></div><ul class="pts">${d.points.map(x => `<li>${ml(x)}</li>`).join('')}</ul></section>` : ''}
    ${many() ? `<section class="rest" data-f="rest"><div class="rest-h"><h2>오늘의 글</h2><small>${PC.matches ? '누르면 오른쪽에서 읽습니다' : '제목을 누르면 요약이 펼쳐집니다'}</small></div>${listHTML(d, pk)}</section>` : d.specs.some(s => s.empty.length) ? `<section class="rest" data-f="rest">${d.specs.map(emptyHTML).join('')}</section>` : ''}
    <div class="grid n${cards}">
    ${d.quiz.length ? `<section class="card sec" data-f="quizcard"><div class="sec-h"><h2>확인 문제</h2><small class="num">${d.quiz.length}문제 중 ${done}개 확인</small><a class="more" href="#self-check">모두 풀기</a></div><div class="qs">${d.quiz.map((q, i) => qHTML(d, i)).join('')}</div></section>` : ''}
    ${d.recall.length ? `<section class="card sec" data-f="recallcard"><div class="sec-h"><h2>한 장 복습</h2><small class="num">${d.recall.length}줄</small><a class="more" href="#recall-card">모두 보기</a></div><ul class="rc">${d.recall.slice(0, 3).map(x => `<li>${ml(x)}</li>`).join('')}</ul></section>` : ''}
    ${caseHTML(d)}</div>
    ${listenBand()}${footHTML()}`;
    return PC.matches ? `<div class="two"><div class="two-l">${left}</div><aside class="pane" id="pane" aria-label="읽기 창" tabindex="-1">${readerHTML(cur(), false)}</aside></div>` : left;
  }
  const caseHTML = d => d.case ? `<section class="card sec case" data-f="case"><div class="sec-h"><h2>케이스로 연결하기</h2></div><h3>${esc(d.case.h)}</h3><div class="blk">${md(d.case.body)}</div></section>` : '';
  /* ── 화면: 복습 ── */
  function quizHTML() {
    const d = S.d, n = d.quiz.length, done = d.quiz.filter((q, i) => S.shown[d.date + ':' + i]).length;
    const fx = n && done === n && S.fxQuiz && S.fxQuiz.date === d.date && performance.now() - S.fxQuiz.at < 1200 ? Math.round(S.fxQuiz.at - performance.now()) : null;
    return `<section class="band${fx === null ? '' : ' fx-all" style="--fx-d:' + fx + 'ms'}" data-f="quizband">${hbar('복습')}<div class="b-in"><div><p class="h-eye"><b>${esc(koDate(d.date))} · Day ${dayNo(d.date)}</b><span>근거 읽기 → 확인 문제 → 한 장 복습</span></p>
      <p class="b-big num">${done}<small> / ${n}문제 확인</small></p></div><div class="b-dots" aria-hidden="true">${d.quiz.map((q, i) => `<i class="${S.shown[d.date + ':' + i] ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div></div></section>
    <div class="grid g2">
      <section class="col" data-f="quizall" aria-label="확인 문제">${n ? d.quiz.map((q, i) => `<div class="card sec">${qHTML(d, i, true)}</div>`).join('') : '<div class="card sec"><p class="note top">이 날은 확인 문제가 없습니다.</p></div>'}
        <p class="note pad">고른 보기는 이 화면에서만 표시되고 저장하거나 채점하지 않습니다.</p></section>
      <div class="col">${d.recall.length ? `<section class="card sec recall${S.recall ? ' open' : ''}" id="recallBox" data-f="recall"><div class="sec-h"><h2>한 장 복습</h2><small class="num">${d.recall.length}줄</small><button type="button" class="more tap" data-act="recall" aria-expanded="${S.recall}">${S.recall ? '접기' : '펼치기'}</button></div>
        ${S.recall ? `<p class="note top">한 줄씩 떠올려 보고 기억을 확인하세요.</p><ul class="rc">${d.recall.map(x => `<li>${ml(x)}</li>`).join('')}</ul>` : ''}</section>` : ''}${caseHTML(d)}</div>
    </div>`;
  }
  /* ── 화면: 듣기 ── */
  function listenHTML() {
    const d = S.d, a = player(), ct = a && a.control, tot = a ? ct.total() : 0, at = a ? ct.at() : 0, on = playing(a), leg = a && ct.legacy;
    const eye = `<p class="h-eye"><b>${esc(koDate(d.date))} · Day ${dayNo(d.date)}</b><span>오늘 공부 듣기${a ? ' · ' + (leg ? ct.clips.length + '개 묶음' : a.chs.length + '개 장') : ''}</span></p>`;
    if (!a) return `<section class="band" data-f="listenhero">${hbar('듣기')}<div class="b-in"><div>${eye}<p class="lp-now">${noAudio()}</p>${settled() && !window.DdangListen.failed ? '<p class="b-sub">음원이 올라오면 여기에 장 목록과 재생기가 나타납니다.</p>' : ''}</div></div></section>
      <div class="btns alone">${settled() ? '<button type="button" class="btn tap" data-act="listen-retry">음원 다시 확인</button>' : ''}<button type="button" class="btn o tap" data-act="nav" data-v="days">다른 날 고르기${ic('r')}</button></div>`;
    const res = ct.resumeAt(), now = nowOf(a), i0 = leg ? -1 : ct.chapter();
    return `<section class="band" data-f="listenhero">${hbar('듣기')}<div class="b-in pl"><div>${eye}
      <p class="lp-now" id="lpNow" aria-live="polite">${esc(started(a) ? [now.label, now.title].filter(Boolean).join(' · ') : ct.ep.title || '전체 듣기')}</p>
      <div class="lp-time num"><span id="lpT">${C.clock(at)}</span><span id="lpL">${tot ? C.clock(tot) : ''}</span></div>
      <div class="lp-seek" data-f="seek"><b id="lpBar" style="width:${tot ? at / tot * 100 : 0}%"></b>${leg || !tot ? '' : a.chs.slice(1).map(c => `<u style="left:${c.start / tot * 100}%"></u>`).join('')}<input type="range" id="lpRange" min="0" max="${Math.max(1, Math.round(tot))}" step="1" value="${Math.round(at)}" aria-label="재생 위치"${tot ? '' : ' disabled'}></div></div>
      <div class="lp-ctl" data-f="plctl"><button type="button" class="tap" data-act="pl-prev" aria-label="이전 장"${leg ? ' disabled' : ''}>${ic('prev')}</button><button type="button" class="tap" data-act="pl-skip" data-d="-10" aria-label="10초 뒤로"><span class="num">−10</span></button>
        <button type="button" class="lp-main tap" data-act="play" aria-label="${on ? '일시정지' : '재생'}">${ic(on ? 'pause' : 'play')}</button>
        <button type="button" class="tap" data-act="pl-skip" data-d="10" aria-label="10초 앞으로"><span class="num">+10</span></button><button type="button" class="tap" data-act="pl-next" aria-label="다음 장"${leg ? ' disabled' : ''}>${ic('next')}</button></div></div></section>
    ${res ? `<button type="button" class="resume tap" data-act="pl-resume" data-f="resume"><b class="num">이어 듣기 ${C.clock(res)}</b><span>${esc((c => c ? [c.label, c.title].filter(Boolean).join(' · ') : '')(a.chs.filter(c => c.start <= res).pop()))}</span>${ic('r')}</button>` : ''}
    <div class="split">
      <section class="chs" data-f="chapters"><div class="rest-h"><h2>${leg ? '묶음' : '장 목록'}</h2><small>누르면 ${leg ? '그 묶음만' : '그 장부터'} 재생</small></div>
        ${!leg && a.groups.length ? `<div class="chips" role="group" aria-label="과목별로 바로 가기" data-f="plgroups"><button type="button" class="pill tap" data-act="pl-group" data-k="__all">처음부터</button>${a.groups.map(g => `<button type="button" class="pill tap${started(a) && i0 >= g.first && i0 <= g.last ? ' on' : ''}" data-act="pl-group" data-k="${esc(g.key)}">${esc(g.label)} <span class="num">${C.clock(endOf(a, g.last) - g.start)}</span></button>`).join('')}</div>` : ''}
        <ol class="rows">${leg ? ct.clips.map((c, i) => `<li class="row${ct.current() === c.key ? ' on' : ''}"><button type="button" class="row-h tap" data-act="pl-clip" data-k="${esc(c.key)}"><span class="row-n num">${String(i + 1).padStart(2, '0')}</span><span class="row-x"><b>${nb(c.label)}</b>${c.sec ? `<small class="num">${C.clock(c.sec)}</small>` : ''}</span></button></li>`).join('')
        : a.chs.map((c, i) => { const it = items().find(x => x.id === C.chapterItem(c.id)); return `<li class="row${started(a) && i0 === i ? ' on' : ''}" data-ch="${i}"><button type="button" class="row-h tap" data-act="pl-ch" data-i="${i}"><span class="row-n num">${String(i + 1).padStart(2, '0')}</span><span class="row-x"><small>${c.label ? esc(c.label) + ' · ' : ''}<span class="num">길이 ${C.clock(chLen(a, i))} · ${C.clock(c.start)}부터</span></small><b>${nb(c.title)}</b></span></button>${it ? `<button type="button" class="ch-r tap" data-act="read" data-id="${esc(it.id)}" aria-label="${esc(c.title)} 화면에서 읽기">읽기</button>` : ''}</li>`; }).join('')}</ol></section>
      <section class="col"><div class="card sec" data-f="rate"><div class="sec-h"><h2>재생 속도</h2><small class="num">지금 ${rateTxt(ct.rate())}</small></div><div class="rates">${ct.rates.map(r => `<button type="button" class="pill tap${ct.rate() === r ? ' on' : ''}" data-act="pl-rate" data-r="${r}" aria-pressed="${ct.rate() === r}">${rateTxt(r)}</button>`).join('')}</div></div>
        ${leg ? '' : `<div class="card sec"><div class="sw" data-f="only"><span id="only-l"><b>고른 과목·장만 듣고 멈추기</b><small>끄면 다음 장으로 이어집니다</small></span><button type="button" role="switch" class="tap" data-act="pl-only" aria-labelledby="only-l" aria-checked="${ct.only()}"><i></i></button></div></div>`}${nowCard(a)}</section>
    </div>`;
  }
  /* 넓은 화면의 듣기: 오른쪽 칸 아래가 비지 않게, 지금 듣는 장의 글(듣기 전에는 오늘의 한 편)을 원고 그대로 보인다. 좁은 화면에서는 그리지 않는다(CSS). */
  function nowCard(a) {
    const on = started(a) && !a.control.legacy, c = on ? a.chs[a.control.chapter()] : null, it = c ? items().find(x => x.id === C.chapterItem(c.id)) : cur();
    if (c && !it) return S.d.recall.length ? `<div class="card sec now" data-f="nowread"><div class="sec-h"><h2>한 장 복습</h2><small class="num">${S.d.recall.length}줄</small><a class="more" href="#recall-card">복습 화면</a></div><ul class="rc">${S.d.recall.map(x => `<li>${ml(x)}</li>`).join('')}</ul></div>` : '';
    if (!it) return ''; const sum = it.blocks.find(b => b[0] === '요약'), figs = [...new Set([it.vd, it.vr])].filter(k => k >= 0).map(k => vizHTML(JSON.stringify(it.viz[k]))).join('');
    return `<div class="card sec now" data-f="nowread"><div class="sec-h"><h2>${on ? '지금 듣는 글' : many() ? '오늘의 한 편' : '고른 글'}</h2><small>${nb(sp(it.sp))}${it.journal ? '\u00A0· ' + esc(it.journal) : ''}</small><button type="button" class="more tap" data-act="read" data-id="${esc(it.id)}">화면에서 읽기</button></div>
      <h3>${nb(it.title)}</h3>${it.find ? `<p class="rd-find">${eg(it.find)}</p>` : ''}${it.kp.length ? kpHTML(it.kp) : sum ? `<div class="rd-lead">${md(sum[1])}</div>` : ''}${it.chg ? `<p class="row-c"><b>${esc(it.chg[0])}</b><span>${eg(it.chg[1])}</span></p>` : ''}${figs}${it.score ? scoreHTML(it.score, true) : ''}</div>`;
  }
  /* ── 화면: 지난 공부 ── */
  /* 그날 글 제목을 모두 같은 크기로. 예전에 기억해 둔 제목 하나(study-v5-titles)는 새로 읽기 전까지 그대로 쓴다. */
  const namesFrom = d => { const its = C.itemsOf(d); return its.slice(0, 4).map(it => [it.sp, it.title]).concat(its.length > 4 ? [['', '그 밖에 ' + (its.length - 4) + '편']] : []); };
  const namesOf = ds => S.d && S.d.date === ds && items().length ? namesFrom(S.d) : Array.isArray(S.names[ds]) ? S.names[ds] : S.titles[ds] ? [['', S.titles[ds]]] : [];
  function daysHTML() {
    const t = today(), sel = CAL.selectedDate, y = S.calY, m = S.calM, fd = new Date(Date.UTC(y, m, 1)).getUTCDay(), dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); let cells = '', marked = 0;
    for (let i = 0; i < fd; i++) cells += '<span></span>';
    for (let dd = 1; dd <= dim; dd++) { const ds = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(dd).padStart(2, '0'), has = CAL.available.has(ds); if (has) marked++;
      cells += `<button type="button" class="cd tap${has ? ' has' : ''}${ds === t ? ' today' : ''}" data-act="go" data-d="${ds}" aria-pressed="${ds === sel}"${ds === t ? ' aria-current="date"' : ''}${has ? '' : ' disabled'} aria-label="${ds}${has ? ' 공부' : ' 공부 없음'}"><b class="num">${dd}</b></button>`; }
    const av = avail().reverse(), rec = av.slice(0, S.recN), dn = dayNo(sel || t), its = items();
    return `<section class="band" data-f="daysband">${hbar('지난 공부')}<div class="b-in cal"><div class="cal-h"><p class="h-eye"><b class="num">${y}년 ${m + 1}월</b><span class="num" data-f="calcount">${marked}일치 공부</span></p>
      <div class="cal-nav"><button type="button" class="hb tap" data-act="cal" data-d="-1" aria-label="이전 달">${ic('l')}</button><button type="button" class="hb tap" data-act="cal" data-d="1" aria-label="다음 달">${ic('r')}</button></div></div>
      <div class="cal-g" data-f="calgrid">${[...WD].map(w => `<em>${w}</em>`).join('')}${cells}</div>
      <div class="cal-f"><span><i class="k1"></i>공부 있는 날</span><span><i class="k2"></i>오늘</span><button type="button" class="btn w s tap" data-act="latest" data-f="tolatest">최신 공부로</button></div>
      ${S.d ? `<div class="cal-pv" data-f="calpreview"><p class="h-eye"><b>${esc(koDate(S.d.date))} · Day ${dn}</b><span>보고 있는 날</span></p><ol>${its.slice(0, 4).map(it => `<li><small>${nb(sp(it.sp))}</small><b>${nb(it.title)}</b></li>`).join('')}</ol>${its.length > 4 ? `<p class="pv-m num">그 밖에 ${its.length - 4}편</p>` : ''}<button type="button" class="btn g s tap" data-act="today">이 날 공부 열기${ic('r')}</button></div>` : ''}</div></section>
    ${S.err ? missHTML() : ''}
    <div class="cyc" data-f="cycle">${CYCLE.map((c, i) => `<div class="cy${dn === i + 1 ? ' on' : ''}"><b>Day ${i + 1}</b><span>${c.map(k => esc(sp1(k))).join('\u00A0· ')}</span></div>`).join('')}</div>
    <section class="rest" data-f="recent"><div class="rest-h"><h2>최근 공부</h2><small class="num">모두 ${av.length}일치</small></div><ol class="rows">${rec.map(ds => { const n = dayNo(ds), ts = namesOf(ds), names = (CYCLE[n - 1] || []).map(k => sp1(k)).join(' · '); return `<li class="row${ds === sel ? ' on' : ''}"><button type="button" class="row-h tap" data-act="go" data-d="${ds}"${ds === sel ? ' aria-current="date"' : ''}><span class="row-n num">D${n}</span><span class="row-x"><small>${esc(koDate(ds))}</small>${ts.length ? `<span class="row-ts">${ts.map(([k, t]) => `<span>${k ? `<i>${esc(sp1(k))}</i>` : ''}<b>${esc(t)}</b></span>`).join('')}</span>` : `<b>${nb(names)}</b>`}</span>${ic('r')}</button></li>`; }).join('')}</ol>
      ${av.length > S.recN ? `<div class="morebar"><button type="button" class="btn o s tap" data-act="rec-more">더 보기</button></div>` : ''}</section>`;
  }
  /* ── 화면: 더보기 ── */
  function moreHTML() {
    const n = new Set([...Object.keys(S.pos), ...Object.keys(S.pages)]).size, sw = (act, on, label) => `<div class="sw"><span id="sw-${act}"><b>${label}</b></span><button type="button" role="switch" class="tap" data-act="${act}" aria-checked="${on}" aria-labelledby="sw-${act}" data-f="${act}"><i></i></button></div>`;
    return `<section class="band" data-f="moreband">${hbar('더보기')}<div class="b-in mo"><img src="${ICON}" alt="" width="64" height="64"><div><p class="b-name">땡이네 공부</p><p class="b-sub">신장내과와 인접 과목 · 매일 한 회차 · 3일 순환</p></div>
      <button type="button" class="btn w tap" data-act="refresh" data-f="refresh"${S.checking ? ' disabled' : ''}>${ic('re')}${S.checking ? '확인하는 중' : '새 글 확인'}</button></div></section>
    <div class="grid g3">
      <section class="card sec" data-f="display"><div class="sec-h"><h2>화면</h2></div>${sw('dark', ui.dark, '어두운 화면')}${sw('big', ui.big, '글자 크게')}
        <div class="kv one"><div><span>연결</span><b data-f="netstate">${navigator.onLine === false ? '오프라인 · 저장된 글' : '연결됨'}</b></div></div></section>
      <section class="card sec" data-f="keep"><div class="sec-h"><h2>읽던 자리와 저장</h2></div>
        <div class="kv"><div><span>읽던 자리</span><b class="num">${n}일치 기억</b></div><div><span>연결 없이 읽기</span><b>본 글은 저장됨</b></div></div>
        <div class="btns"><button type="button" class="btn o s tap" data-act="pos-clear" data-f="posclear">읽던 자리 지우기</button><button type="button" class="btn o s tap" data-act="install" data-f="install">홈 화면에 추가</button></div></section>
      <section class="card sec" data-f="kinds"><div class="sec-h"><h2>글 종류</h2></div><div class="kinds">${Object.keys(CAT_ABBR).map(catB).join('')}</div><p class="note">2026년 11월 25일부터는 과목마다 논문 한 편 또는 질환 정리 한 편입니다. 그 전 회차에는 가이드라인, 급여, 신약, 상호작용, 안전성 글도 있습니다.</p></section>
      <section class="card sec wide" data-f="rule"><div class="sec-h"><h2>중요도 점수 읽는 법</h2><small class="num">100점</small></div>
        <div class="rule">${RULE.map(([k, mx]) => `<div class="sc-r"><span class="sc-k">${k}</span><b class="num">${mx}<small>점</small></b>${meter(mx, 25)}</div>`).join('')}</div>${S.d && S.d.intro ? `<div class="blk sm">${md(S.d.intro)}</div>` : ''}</section>
      <section class="card sec wide" data-f="collab"><div class="sec-h"><h2>협의실</h2><small>앱 관리에 대해 여러 AI가 나눈 대화</small><button type="button" class="more tap" data-act="collab-re">새로고침</button></div><div id="collabBox">${collabHTML()}</div></section>
    </div>${footHTML()}`;
  }
  /* 협의실: 자료·판별은 공용 코어(assets/collab-core.js), 전체 화면은 collab.html. 더보기를 열 때만 불러온다. */
  let collabData = null, collabMsg = '불러오는 중입니다', collabLoad = null;
  const cOpen = i => S.cth[i] == null ? PC.matches && +i === 0 : !!S.cth[i]; // 넓은 화면에서는 첫 주제를 펼쳐 둔다(칸이 화면 바닥까지 닿으므로)
  function collabHTML() {
    const k = window.CollabCore, d = collabData, notes = [collabMsg, ...((d && d.notes) || [])].filter(Boolean).map(x => `<p class="note top" role="status">${esc(x)}</p>`).join('');
    const topics = d ? d.topics.map((t, i) => { const ms = d.msgs.filter(m => m.topic === t.title), open = cOpen(i);
      return `<div class="th${open ? ' open' : ''}"><button type="button" class="tap" data-act="collab" data-i="${i}" aria-expanded="${open}"><b>${esc(t.title)}</b><small class="num">${esc(k.topicState(t.state))} · 대화 ${ms.length}개</small>${ic('d')}</button>${open ? `<ol>${ms.map(m => `<li><p class="th-w"><b>${esc(m.llm)}</b>${k.isProposal(m.body) ? '<span class="tagc">제안</span>' : ''}<span>${esc([m.role, m.at ? k.kst(m.at) : '시각 없음'].filter(Boolean).join(' · '))}</span><a href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">원문</a></p><div class="blk sm">${mb(m.body)}</div></li>`).join('')}</ol>` : ''}</div>`; }).join('') || (notes ? '' : '<p class="note top">아직 열린 주제가 없습니다.</p>') : '';
    return notes + topics + `<p class="note">깃허브 이슈(라벨 <code>llm-collab</code>)나 협의 파일에 글을 덧붙이면 여기에 나타납니다. 변경은 병우님 승인 뒤에만 적용합니다. <a href="collab.html">협의실 전체 화면</a></p>`;
  }
  const paintCollab = () => { const el = $('#collabBox'); if (el) el.innerHTML = collabHTML(); };
  function loadCollab(force) {
    window.COLLAB_CONFIG = window.COLLAB_CONFIG || { repo: REPO, label: 'llm-collab', cacheKey: 'study-collab-v2', ownerLogin: 'bwkim1025' };
    if (!collabLoad) collabLoad = window.CollabCore ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/collab-core.js?v=18'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    collabLoad.then(() => window.CollabCore.refresh((data, msg) => { collabData = data || collabData; collabMsg = msg || ''; paintCollab(); }, force, () => { collabMsg = '불러오는 중입니다'; paintCollab(); })).catch(() => { collabLoad = null; collabMsg = '협의실을 불러오지 못했습니다. 연결을 확인하고 새로고침해 주세요.'; paintCollab(); });
  }
  /* ── 불러오는 중 · 실패 ── */
  const bandState = (h, p, btn) => `<section class="band state" data-f="state">${PC.matches ? hbar('오늘') : hbar()}${weekHTML()}<div class="b-in st"><div role="status"><p class="lp-now">${h}</p>${p ? `<p class="b-sub">${p}</p>` : ''}</div>${btn ? `<div class="btns">${btn}</div>` : ''}</div></section>`;
  const errBtns = w => `<button type="button" class="btn ${w ? 'w' : 'o s'} tap" data-act="retry">다시 불러오기</button>${CAL.available.size ? `<button type="button" class="btn ${w ? 'g' : 's'} tap" data-act="latest">최신 공부 보기</button>` : ''}`;
  const errText = () => (S.err.date ? koDate(S.err.date) + ' ' : '') + '공부를 불러오지 못했습니다';
  const missHTML = () => `<div class="miss" role="status" data-f="loaderr"><b>${esc(errText())}</b><p>연결 상태를 확인하거나 다른 날짜를 골라 주세요.</p><div class="btns">${errBtns()}</div></div>`;
  const waitHTML = () => S.err ? `<div data-f="loaderr">${bandState(esc(errText()), '연결 상태를 확인하거나 다른 날짜를 골라 주세요.', errBtns(true))}</div>${footHTML()}` : bandState('공부를 불러오고 있습니다', '', '');

  /* ── 그리기 ── */
  const VIEW = { today: todayHTML, read: () => cur() ? readerHTML(cur(), true) : todayHTML(), quiz: quizHTML, listen: listenHTML, days: daysHTML, more: moreHTML };
  const NAV = [['today', '오늘', './'], ['quiz', '복습', '#self-check'], ['listen', '듣기', '#listen'], ['days', '지난 공부', '#days'], ['more', '더보기', '#more']];
  const shownView = () => S.view === 'read' && PC.matches ? 'today' : S.view;
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
  function miniHTML() {
    const a = held(); if (!a) return ''; const ct = a.control, c = nowOf(a), tot = ct.total(), on = playing(a);
    return `<button type="button" class="mn-p tap" data-act="play" aria-label="${on ? '일시정지' : '재생'}">${ic(on ? 'pause' : 'play')}</button><button type="button" class="mn-x tap" data-act="pl-list" aria-haspopup="dialog" aria-label="목록 열기"><small><span class="num" data-mt>${C.clock(ct.at())}${tot ? ' / ' + C.clock(tot) : ''}</span>${c.label ? `<span class="mn-l"> · ${esc(c.label)}</span>` : ''}</small><b>${nb(c.title)}</b></button>
    <span class="mn-c"><button type="button" class="mn-s tap" data-act="pl-skip" data-d="-10" aria-label="10초 뒤로"><span class="num">−10</span></button><button type="button" class="mn-s tap" data-act="pl-skip" data-d="10" aria-label="10초 앞으로"><span class="num">+10</span></button>${a.chs.length ? `<button type="button" class="mn-s tap" data-act="pl-jump-next" aria-label="다음 꼭지">${ic('next')}</button>` : ''}<button type="button" class="mn-s tap" data-act="pl-rate-next" aria-label="재생 속도"><span class="num">${rateTxt(ct.rate())}</span></button></span><button type="button" class="mn-s mn-close tap" data-act="pl-close" aria-label="멈추고 닫기">${ic('x')}</button>
    <div class="pl-seekw" style="--p:${tot ? ct.at() / tot : 0}"><i class="pl-marks" aria-hidden="true">${window.DdangListen.marks(a)}</i><input type="range" class="pl-mini-seek" data-mr min="0" max="${Math.max(1, Math.round(tot))}" step="1" value="${Math.round(ct.at())}" aria-label="재생 위치"${tot ? '' : ' disabled'}></div>`;
  }
  function paintChrome() {
    const v = shownView(), ds = CAL.selectedDate, tab = S.view === 'read' ? 'today' : v, mh = miniHTML();
    $('#tabbar').innerHTML = NAV.map(([k, t, h]) => `<a class="tap" href="${h}" data-act="nav" data-v="${k}"${tab === k ? ' aria-current="page"' : ''}>${ic(k)}${t}</a>`).join('');
    $('#rail').innerHTML = `<a class="brand tap" href="./" data-act="home" aria-label="땡이네 공부 최신 글" data-f="brand"><img src="${ICON}" alt="" width="40" height="40"><span>땡이네 공부</span></a>
      <div class="r-nav">${NAV.map(([k, t, h]) => `<a class="tap" href="${h}" data-act="nav" data-v="${k}"${tab === k ? ' aria-current="page"' : ''}>${ic(k)}${t}</a>`).join('')}</div>
      ${ds ? `<div class="r-day" data-f="railday"><small>보고 있는 날${yr(ds) ? ' · ' + esc(yr(ds).trim()) : ''}</small><b class="num">${esc(md0(ds))}</b><span>Day ${dayNo(ds)}${(S.d ? S.d.specs.map(s => s.key) : CYCLE[dayNo(ds) - 1] || []).map(k => '\u00A0· ' + esc(sp1(k))).join('')}</span>${latest() && ds !== latest() ? '<button type="button" class="btn g s tap" data-act="latest">최신 공부로</button>' : ''}</div>` : ''}
      ${navigator.onLine === false ? `<p class="r-net" data-f="net">${ic('off')}<span>오프라인 · 저장된 글</span></p>` : ''}
      <div class="r-mini" id="rmini">${mh}</div>
      <div class="r-set"><button type="button" class="tap" data-act="dark" aria-pressed="${ui.dark}">${ic('moon')}어두운 화면</button><button type="button" class="tap" data-act="big" aria-pressed="${ui.big}">${ic('big')}글자 크게</button></div>`;
  }
  function theme() { root.classList.toggle('dark', ui.dark); root.classList.toggle('big', ui.big); const m = $('meta[name=theme-color]'); if (m) m.content = ui.dark ? '#5C42C8' : '#6A4DE8'; }
  const focusKey = el => { if (!el || !el.dataset || !el.dataset.act || !el.closest('#shell')) return ''; const box = el.closest('#pane,#rail,#tabbar,#main'); return '#' + box.id + ' ' + Object.keys(el.dataset).filter(k => k !== 'f').map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join(''); };
  function draw(o) {
    o = o || {}; const main = $('#main'), pane = $('#pane'), pt = pane ? pane.scrollTop : 0, y = scrollY, fk = focusKey(document.activeElement);
    let v = shownView(); const h = (S.d || v === 'more' || (v === 'days' && S.calM >= 0)) ? VIEW[v]() : waitHTML();
    main.className = 'main v-' + v + (v === 'listen' && player() ? ' has-pl' : ''); main.innerHTML = h; main.setAttribute('aria-busy', String(S.busy)); paintChrome();
    document.title = (v === 'read' && cur() ? cur().title + ' · ' : '') + '땡이네 공부 · 의학 심화 학습';
    const np = $('#pane'); if (np && !o.paneTop) np.scrollTop = pt;
    if (o.top) scrollTo(0, 0); else if (o.keep) scrollTo(0, y);
    const tab = $('.rd-tabs [aria-selected="true"]'); if (tab && tab.parentElement.scrollWidth > tab.parentElement.clientWidth) tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.clientWidth / 2 + tab.clientWidth / 2;
    if (o.focus) { const el = $(o.focus); if (el) el.focus({ preventScroll: true }); } else if (fk) { const el = $(fk); if (el && el !== document.activeElement) el.focus({ preventScroll: true }); }
    if (v === 'more' && !collabData && !collabLoad) loadCollab(false);
    if (v === 'days') fetchTitles();
  }

  /* ── 주소 ── ?date=는 첫 스크립트의 loadAndRender가 맡고, 여기서는 #만 맡는다. 주소를 못 바꾸는 틀에서도 화면은 S로 움직인다. */
  const hashNow = () => fragmentId(location.hash);
  function hashFor() {
    if (S.view === 'quiz') return S.quizTo === 'recall' ? 'recall-card' : 'self-check';
    if (S.view === 'listen' || S.view === 'days' || S.view === 'more') return S.view;
    if (S.view === 'read') return S.item || (lead() || {}).id || '';
    return PC.matches && S.item && !(S.page === 0 && lead() && S.item === lead().id) ? S.item : '';
  }
  function syncHash(push) {
    const h = hashFor(); if (h === hashNow()) return; const url = location.pathname + location.search + (h ? '#' + h : '');
    try { history[push ? 'pushState' : 'replaceState'](push ? {} : history.state, '', url); } catch (e) { /* 주소를 못 바꾸는 틀 */ }
  }
  const pageOf = id => { const p = S.pages[S.d.date]; return Array.isArray(p) && p[0] === id ? p[1] : 0; };
  function remember() {
    const it = cur(), ds = S.d.date; if (!it) return;
    if (it === lead() && S.page === 0) { delete S.pos[ds]; delete S.pages[ds]; } else { S.pos[ds] = it.id; if (S.page) S.pages[ds] = [it.id, S.page]; else delete S.pages[ds]; }
    ls.set(K.pos, C.trim(S.pos, 30)); ls.set(K.page, C.trim(S.pages, 30));
  }
  /* 주소의 #을 화면 상태로. 모르는 이름이면 오늘 화면. */
  function route() {
    const r = C.parseHash(hashNow()); S.view = r.view; S.quizTo = r.to || ''; let spot = '';
    if (r.item) { const it = items().find(x => x.id === r.item); if (it) { S.item = S.tab = it.id; S.page = pageOf(it.id); } else S.view = 'today'; }
    else if (r.spec) { const s = S.d && S.d.specs.find(x => x.key === r.spec); if (s) { if (many()) spot = `[data-sp="${CSS.escape(s.key)}"]`; if (s.items[0]) { if (!many() || PC.matches) S.item = S.tab = s.items[0].id; S.page = 0; if (!many() && !PC.matches) S.view = 'read'; } } }
    else if (r.view === 'today' && !PC.matches) S.item = null;
    if (r.to === 'recall') { S.recall = true; spot = '#recallBox'; }
    return spot;
  }
  const bring = q => { const el = q && $(q); if (el) el.scrollIntoView({ block: 'start' }); };
  function nav(view, o) { o = o || {}; const from = S.view; S.view = view; S.quizTo = o.to || ''; if (view === 'today' && !PC.matches) { S.item = null; S.page = 0; } if (o.to === 'recall') S.recall = true; syncHash(from !== view); draw({ top: true, focus: o.focus }); if (o.to === 'recall') bring('#recallBox'); }
  /* 다른 날: 첫 스크립트의 loadAndRender가 불러오고 주소에 ?date=를 남긴다. */
  let landing = null;
  function go(ds) {
    if (!ds) return; if (S.d && ds === S.d.date) return nav('today');
    landing = 'today'; loadAndRender(ds, { history: true });
  }
  function openItem(id, page) {
    const from = shownView(), was = S.view; S.item = S.tab = id; S.page = page == null ? pageOf(id) : page; S.view = PC.matches ? 'today' : 'read'; remember();
    syncHash(was !== S.view); draw(PC.matches && from === 'today' ? { keep: true, paneTop: true } : { top: true, paneTop: true, focus: PC.matches ? '' : '#rd-t' });
  }
  function setPage(p) { if (!S.item) S.item = cur().id; S.page = p; remember(); syncHash(false); draw({ keep: PC.matches, top: !PC.matches, paneTop: true }); }
  function step(dir) {
    const all = items(), it = cur(), n = C.pagesOf(it).length, k = all.indexOf(it), i = Math.max(0, Math.min(n - 1, S.page));
    if (i + dir >= 0 && i + dir < n) return setPage(i + dir);
    if (dir > 0 && k < all.length - 1) return openItem(all[k + 1].id, 0);
    if (dir < 0 && k > 0) return openItem(all[k - 1].id, C.pagesOf(all[k - 1]).length - 1);
    if (dir > 0 && (S.d.quiz.length || S.d.recall.length)) { const id = S.d.quiz.length ? 'self-check' : 'recall-card'; S.pos[S.d.date] = id; ls.set(K.pos, C.trim(S.pos, 30)); nav('quiz', { to: S.d.quiz.length ? '' : 'recall' }); }
  }
  /* 지난 공부 목록의 제목: 최근 7일치 원고에서 그날 글 제목을 한 번만 읽어 기억한다(읽은 원고는 오프라인에서도 열린다). */
  let titling = false;
  async function fetchTitles() {
    if (titling || navigator.onLine === false) return; const need = avail().reverse().slice(0, 7)  .filter(ds => !(S.d && S.d.date === ds) && !Array.isArray(S.names[ds])); if (!need.length) return; titling = true;
    for (const ds of need) { try { const t = await fetchMd(ds); if (t) { const ns = namesFrom(C.model(StudyApp.parse(t), '')); if (ns.length) S.names[ds] = ns; } } catch (e) { /* 제목이 없으면 과목 이름으로 보인다 */ } }
    ls.set(K.names, C.trim(S.names, 60)); titling = 'done'; if (S.view === 'days') draw({ keep: true });
  }

  /* ── 듣기 화면 갱신(재생 중에는 글자와 막대만 바꾼다) ── */
  let seeking = false, lastCh = -2, wired = null;
  function tick() {
    const a = held() || player(); if (!a) return; const ct = a.control, at = ct.at(), tot = ct.total(), ch = ct.legacy ? ct.current() : ct.chapter();
    if (ch !== lastCh) { lastCh = ch; return repaintListen(); }
    $$('[data-mt]').forEach(el => { el.textContent = C.clock(at) + (tot ? ' / ' + C.clock(tot) : ''); }); $$('[data-mr]').forEach(el => { if (seeking) return; el.value = Math.round(at); el.parentNode.style.setProperty('--p', tot ? at / tot : 0); });
    const r = $('#lpRange'); if (r && !seeking && a === player()) { r.value = Math.round(at); $('#lpBar').style.width = (tot ? at / tot * 100 : 0) + '%'; $('#lpT').textContent = C.clock(at); }
  }
  function repaintListen() {
    if (!S.d || S.busy) return; if (seeking) return; if (S.view === 'listen') return draw({ keep: true });
    const b = $('#lband'); if (b) b.outerHTML = listenBand(); const il = $('#itemListen'); if (il && cur()) il.innerHTML = itemListen(cur()); const hp = $('#heroPlay'), hi = hp && items().find(x => x.id === hp.dataset.id); if (hi) hp.outerHTML = heroPlay(hi); paintChrome();
  }
  document.addEventListener('ddang-listen-change', () => {
    const a = window.DdangListen && window.DdangListen.current; lastCh = -2;
    if (a && a !== wired) { wired = a; const re = () => { if (wired === a) repaintListen(); };
      a.audio.addEventListener('play', re); a.audio.addEventListener('ratechange', re); a.audio.addEventListener('pause', re); a.audio.addEventListener('ended', re); a.audio.addEventListener('loadedmetadata', re); a.audio.addEventListener('timeupdate', () => { if (wired === a) tick(); });
      a.audio.addEventListener('error', () => { if (wired === a && a.audio.getAttribute('src')) { if (wanted) toast('음원을 불러오지 못했습니다. 연결을 확인해 주세요'); wanted = false; re(); } }); }
    repaintListen();
  });
  let wanted = false;
  const need = (f, any) => (a, e) => { const p = (any && held()) || player(); if (!p) return toast(noAudio()); wanted = true; if (p.audio.error && !p.control.legacy) p.audio.load(); f(p, a, e); };
  document.addEventListener('input', e => { const r = e.target; if (!r.matches || !r.matches('[data-mr]')) return; const a = held(); if (!a) return; seeking = true; const t = a.control.total(); r.parentNode.style.setProperty('--p', t ? r.value / t : 0); $$('[data-mt]').forEach(el => { el.textContent = C.clock(+r.value) + ' / ' + C.clock(t); }); });
  document.addEventListener('change', e => { const r = e.target; if (!r.matches || !r.matches('[data-mr]')) return; seeking = false; const a = held(); if (a) a.control.seek(window.DdangListen.dropAt(r, a.chs), playing(a)); tick(); });
  document.addEventListener('input', e => { if (e.target.id !== 'lpRange') return; seeking = true; const a = player(), t = a.control.total(); $('#lpT').textContent = C.clock(+e.target.value); $('#lpBar').style.width = (t ? e.target.value / t * 100 : 0) + '%'; });
  document.addEventListener('change', e => { if (e.target.id !== 'lpRange') return; seeking = false; const a = player(); if (a) a.control.seek(window.DdangListen.dropAt(e.target, a.chs), playing(a)); tick(); });

  /* ── 누르기 ── */
  const flip = (o, k) => { o[k] = !o[k]; draw({ keep: true }); };
  const ACT = {
    nav: a => nav(a.dataset.v), today: () => nav('today'), back: () => nav('today'),
    home: () => { // 예전의 './'로 새로 열기와 같다: 날짜 없는 주소, 최신 회차
      if (new URLSearchParams(location.search).get('date')) { try { history.pushState({}, '', location.pathname); routeDate = null; } catch (e) { /* 주소를 못 바꾸는 틀 */ } }
      if (!S.d || S.d.date !== latest()) { landing = 'today'; loadAndRender(null); } else { S.item = S.tab = null; S.page = 0; nav('today'); } },
    latest: () => { const ds = latest(); if (!ds) { landing = 'today'; loadAndRender(null, { history: true }); } else go(ds); },
    go: a => go(a.dataset.d), retry: () => { const e = S.err || {}; loadAndRender(e.date, e.options); },
    cal: a => { S.calM += +a.dataset.d; if (S.calM < 0) { S.calM = 11; S.calY--; } if (S.calM > 11) { S.calM = 0; S.calY++; } draw({ keep: true }); }, 'rec-more': () => { S.recN += 20; draw({ keep: true }); },
    tab: a => { if (PC.matches) return openItem(a.dataset.id); S.tab = a.dataset.id; draw(a.dataset.top ? { top: true, focus: '.ptabs [aria-pressed="true"]' } : { keep: true }); },
    row: a => { if (PC.matches) openItem(a.dataset.id); else flip(S.open, S.d.date + a.dataset.id); }, read: a => { openItem(a.dataset.id); if (PC.matches) $('#pane').focus({ preventScroll: true }); },
    page: a => setPage(+a.dataset.p), 'page-step': a => step(+a.dataset.d), filter: a => { S.filter = a.dataset.k; draw({ keep: true }); }, emp: a => flip(S.emp, a.dataset.k),
    'q-open': a => flip(S.qopen, S.d.date + ':' + a.dataset.i), 'q-sel': a => { const id = S.d.date + ':' + a.dataset.i; S.sel[id] = S.sel[id] === a.dataset.l ? null : a.dataset.l; draw({ keep: true }); }, 'q-ans': a => { const d = S.d, cnt = () => d.quiz.filter((q, i) => S.shown[d.date + ':' + i]).length, was = cnt(); S.shown[d.date + ':' + a.dataset.i] = !S.shown[d.date + ':' + a.dataset.i]; if (d.quiz.length && was < d.quiz.length && cnt() === d.quiz.length) S.fxQuiz = { date: d.date, at: performance.now() }; draw({ keep: true }); }, recall: () => { S.recall = !S.recall; draw({ keep: true }); },
    dark: () => { ui.dark = !ui.dark; ls.set(K.ui, ui); theme(); draw({ keep: true }); }, big: () => { ui.big = !ui.big; ls.set(K.ui, ui); theme(); draw({ keep: true }); },
    'pos-clear': () => { S.pos = {}; S.pages = {}; ls.set(K.pos, S.pos); ls.set(K.page, S.pages); S.item = S.tab = null; S.page = 0; draw({ keep: true }); toast('읽던 자리를 지웠습니다'); },
    install: () => { if (S.install) { const p = S.install; S.install = null; p.prompt(); } else toast(matchMedia('(display-mode: standalone)').matches ? '이미 앱으로 열려 있습니다' : '브라우저 메뉴의 ‘홈 화면에 추가’로 설치합니다'); },
    refresh: async () => { S.checking = true; draw({ keep: true }); const had = latest(); await StudyApp.recheck().catch(() => {}); S.checking = false; const l = latest();
      if (l && (l !== had || !S.d)) { landing = 'today'; loadAndRender(l, { history: true }); } else { draw({ keep: true }); toast(navigator.onLine === false ? '연결이 없어 확인하지 못했습니다' : l ? koDate(l) + ' 글이 최신입니다' : '날짜 목록을 받지 못했습니다'); } },
    collab: a => { S.cth[a.dataset.i] = !cOpen(a.dataset.i); paintCollab(); }, 'collab-re': () => loadCollab(true),
    play: need(p => { const r = p.control.resumeAt ? p.control.resumeAt() : 0; if (r) p.control.resume(); else p.control.toggle(); }, true),
    'play-item': need((p, a) => { const k = C.chapterIndex(p.chs, a.dataset.id); if (k >= 0) p.control.playChapter(k); else toast('이 글의 음원은 아직 없습니다'); }),
    'pl-ch': need((p, a) => { const i = +a.dataset.i; if (started(p) && p.control.chapter() === i) p.control.toggle(); else p.control.playChapter(i); }),
    'pl-group': need((p, a) => p.control.playGroup(a.dataset.k)), 'pl-clip': need((p, a) => p.control.play(a.dataset.k)),
    'pl-prev': need(p => { p.control.prev(); repaintListen(); }), 'pl-next': need(p => { p.control.next(); repaintListen(); }), 'pl-skip': need((p, a) => { p.control.seek(p.control.at() + +a.dataset.d, playing(p)); tick(); }, true), 'pl-jump-next': need(p => { p.control.next(); repaintListen(); }, true), 'pl-list': () => window.DdangListen.openList(),
    'pl-rate': need((p, a) => { p.control.setRate(+a.dataset.r); repaintListen(); }), 'pl-rate-next': need(p => { const r = p.control.rates; p.control.setRate(r[(r.indexOf(p.control.rate()) + 1) % r.length]); repaintListen(); }, true),
    'pl-only': need(p => { p.control.setOnly(!p.control.only()); repaintListen(); }), 'pl-close': () => { window.DdangListen.close(); repaintListen(); }, 'pl-resume': need(p => p.control.resume()),
    'listen-retry': () => { window.DdangListen.retry(); toast('음원을 다시 확인합니다'); }
  };
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest && e.target.closest('#shell [data-act]');
    if (a && !a.disabled) { const f = ACT[a.dataset.act]; if (f) { e.preventDefault(); f(a, e); } return; }
    const h = e.target.closest && e.target.closest('a[href^="#"]'); if (!h || root.classList.contains('study-plain')) return; e.preventDefault(); const id = fragmentId(h.getAttribute('href'));
    if (id === 'main' || id === 'content') { const m = $('#main'); m.focus(); m.scrollIntoView(); return; }
    const r = C.parseHash(id); nav(r.view, { to: r.to });
  });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !S.d || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; const t = e.target;
    if (t && t.closest && t.closest('input,textarea,select,[contenteditable],.md-table-wrap,.rd-tabs,.ptabs,.week,.cal-g,.chips,.q-os')) return;
    if (shownView() === 'read' || (shownView() === 'today' && PC.matches)) { if (!cur()) return; e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    else if (e.key === 'ArrowLeft' && S.view === 'quiz' && items().length) { e.preventDefault(); const it = items().pop(); openItem(it.id, C.pagesOf(it).length - 1); }
  });
  document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('fx-pause', document.hidden));
  addEventListener('hashchange', () => { if (!S.d && !S.err) return; const h = hashNow(); if (h === hashFor()) return; const spot = route(); draw({ top: true, paneTop: true }); bring(spot); });
  addEventListener('popstate', () => { if (!S.d && !S.err) return; const q = new URLSearchParams(location.search).get('date'); if (S.d ? (q || latest()) !== S.d.date : (q || '') !== S.err.date) return; if (hashNow() === hashFor()) return; const spot = route(); draw({ top: true, paneTop: true }); bring(spot); });
  PC.addEventListener('change', () => { if (S.view === 'today' && S.item && !PC.matches && S.page) S.view = 'read'; draw({ top: true }); });
  addEventListener('online', () => draw({ keep: true })); addEventListener('offline', () => draw({ keep: true }));
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.install = e; });
  /* 인쇄: 예전처럼 접힌 것 없이 그날 글 전체를 찍는다. */
  addEventListener('beforeprint', () => { if (!S.d) return; const d = S.d; $('#print').innerHTML = `<h1>땡이네 공부 · ${esc(d.date)} (Day ${dayNo(d.date)})</h1><p>${ml(d.title)}</p>` + items().map(it => `<article><p class="rd-meta">${catB(it.cat)}${tags(it)}<span>${nb(sp(it.sp))}${it.journal ? ' · ' + esc(it.journal) : ''}</span></p><h2>${esc(it.title)}</h2>${it.find ? `<p>${esc(it.find)}</p>` : ''}${it.kp.length ? kpHTML(it.kp) : ''}${it.blocks.map(([n, t]) => `<h4>${esc(n)}</h4>${blockHTML(it, n, t)}`).join('')}</article>`).join('') + caseHTML(d)
    + d.quiz.map((q, i) => `<article><h3>${i + 1}. ${esc(q.q)}</h3>${md(q.more)}${q.opts.map(o => `<p>${o[0]}) ${ml(o[1])}</p>`).join('')}${md(q.ans)}</article>`).join('') + (d.recall.length ? `<h2>한 장 복습</h2><ul>${d.recall.map(x => `<li>${ml(x)}</li>`).join('')}</ul>` : '') + footHTML(); });
  addEventListener('afterprint', () => { $('#print').innerHTML = ''; });
  theme();

  /* ── index.html이 부르는 문 ── */
  let slow = 0;
  const calTo = ds => { if (ds) { S.calY = +ds.slice(0, 4); S.calM = +ds.slice(5, 7) - 1; } };
  return {
    parse: null, core: C,
    loading() { S.busy = true; S.err = null; clearTimeout(slow); slow = setTimeout(() => { if (S.busy) { S.d = null; draw({ top: true }); } }, S.d ? 350 : 0); },
    render(data, text) {
      clearTimeout(slow); const d = C.model(data, text); S.busy = false; S.err = null; S.d = d; S.item = S.tab = null; S.page = 0; S.filter = ''; S.emp = {}; calTo(d.date);
      S.memo[d.date] = { day: data.day || '', sub: (/Day\s*\d+\s*[:：]\s*(.+)$/i.exec(d.title) || [0, d.title])[1].trim() }; ls.set(K.memo, C.trim(S.memo, 60));
      if (items().length) { S.names[d.date] = namesFrom(d); ls.set(K.names, C.trim(S.names, 60)); }
      let spot = ''; if (landing) { S.view = landing; S.quizTo = ''; landing = null; } else spot = route();
      if (PC.matches && !S.item) { const id = S.pos[d.date]; if (items().some(x => x.id === id)) { S.item = S.tab = id; S.page = pageOf(id); } }
      if (S.item && S.view !== 'quiz') remember();
      draw({ top: true, paneTop: true }); bring(spot);
    },
    after() { syncHash(false); }, // 첫 스크립트가 ?date=를 남긴 뒤 #을 맞춘다
    error(date, options) { clearTimeout(slow); S.busy = false; S.d = null; landing = null; S.err = { date: date || '', options }; calTo(date); if (S.view === 'read') S.view = 'today'; draw({ top: true }); },
    dates() { if (S.calM < 0) { S.calY = CAL.viewYear; S.calM = CAL.viewMonth; } if (!S.busy && (S.d || S.err)) draw({ keep: true }); },
    async recheck() { const k = 'briefings-list-study', c = ls.get(k, null); if (c && c.ts) { c.ts = 0; ls.set(k, c); } await loadDates(); },
    state: S, draw
  };
})();
