/* 땡이네 공부 · 화면 계산 모듈(순수 함수). 화면을 그리는 일은 study-app.js가 맡는다.
   원고 해석은 index.html의 parseMarkdown이 그대로 하고, 여기서는 그 결과를 새 화면이 쓰는 모양으로 바꾸기만 한다.
   원고에 없는 글과 숫자는 만들지 않는다. */
(function (scope) {
  'use strict';
  /* index.html renderItemBlocks()와 같은 차례·같은 이름(tests/study-core.test.cjs가 둘을 대조한다). */
  const BLOCKS = [['summary', '요약'], ['score', '중요도 점수'], ['whyItMatters', '어떤 연구'], ['abstract', '초록'], ['keyResult', '주요 결과'],
    ['clinicalWhy', '왜 이 연구'], ['clinicalDesign', '대상·설계'], ['clinicalResults', '주요 결과와 신장 안전성'], ['clinicalApplication', '외래·인공신장실 적용과 급여 한계'],
    ['clinicalVisual', '한눈에 보기'], ['pageKey', '핵심 요약'], ['pageWhy', '선정 근거'], ['pageBackground', '연구 배경과 소개'], ['pageMethods', '연구 방법'],
    ['pageResults', '결과'], ['pageConclusion', '결론과 임상 적용'], ['mechanism', '기전'], ['diagnosis', '진단'], ['treatment', '치료'], ['algorithm', '적용 알고리즘'],
    ['compare', '국내 vs 해외'], ['context', '상세 내용'], ['cautions', '금기 · 주의'], ['limits', '한계'], ['source', '출처']];
  const PAPER = ['제목과 요약', '선정 근거', '연구 배경과 소개', '연구 방법', '결과', '결론과 임상 적용'];
  const REVIEW = ['제목과 요약', '선정 근거', '기전', '진단', '치료', '적용과 주의'];
  const AT_P = { '요약': 0, '핵심 요약': 0, '중요도 점수': 1, '선정 근거': 1, '왜 이 연구': 2, '연구 배경과 소개': 2, '기전': 2, '어떤 연구': 3, '대상·설계': 3, '연구 방법': 3, '진단': 3, '초록': 4, '주요 결과': 4, '주요 결과와 신장 안전성': 4, '한눈에 보기': 4, '결과': 4, '치료': 4 };
  const AT_R = { '요약': 0, '핵심 요약': 0, '중요도 점수': 1, '선정 근거': 1, '기전': 2, '진단': 3, '치료': 4 };
  const LAST_PAGE = '듣기와 출처';
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const plain = s => String(s || '').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1').replace(/\*\*|`/g, '').trim();
  const EMPTY = /^\(?이번 회차 신규 사항 없음/;

  /* 제목: [꼬리표] 제목 (저널): 발견 — 저널과 발견을 떼어 낸다. '(다시 정리)'는 꼬리표로. */
  function splitTitle(h) {
    let title = String(h || '').trim(), tag = '', journal = '', find = '', again = false;
    let m = title.match(/^\[(즉시|변경|참고|재등장)\]\s*(.*)$/); if (m) { tag = m[1]; title = m[2]; }
    m = title.match(/^(.*\S)\s*\(다시 정리\)$/); if (m) { again = true; title = m[1]; }
    m = title.match(/^(.+?)\s*\(([^()]+)\)\s*[:：]\s*(.+)$/) || title.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
    if (m && /[A-Za-z가-힣]/.test(m[2]) && !/^[−\-–+\d]/.test(m[2].trim()) && !m[2].includes('%')) { title = m[1].trim(); journal = m[2].trim(); find = (m[3] || '').trim(); }
    return { tag, title, journal, find, again };
  }
  const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(x => x.trim().replace(/\\\|/g, '|'));
  const isRule = l => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(l || '');
  /* 중요도 점수표. 표의 어느 줄이라도 숫자로 읽지 못하면 null — 화면은 원고의 표를 그대로 보여 준다. */
  function parseScore(text) {
    const rows = [], rest = []; let total = null;
    for (const l of String(text || '').split('\n')) {
      if (!l.trim().startsWith('|')) { if (l.trim()) rest.push(l); continue; }
      const c = cells(l).map(plain); if (isRule(l) || c[0] === '항목') continue;
      const v = c.slice(1), m = (v[0] || '').match(/^(\d+)\s*\/\s*(\d+)$/); let pt, max, why;
      if (m) { pt = +m[1]; max = +m[2]; why = v[1] || ''; }
      else if (/^\d+$/.test(v[0] || '') && /^\d+$/.test(v[1] || '')) { max = +v[0]; pt = +v[1]; why = v[2] || ''; }
      else return null;
      if (!max || pt > max) return null;
      if (c[0] === '합계') total = { pt, max, why }; else rows.push({ k: c[0], pt, max, why });
    }
    return rows.length || total ? { rows, total, rest: rest.join('\n') } : null;
  }
  const rowOf = (it, k) => it.score ? it.score.rows.find(r => r.k === k || r.k.endsWith(k)) || null : null;
  function firstSentence(s) {
    s = plain(String(s || '').trim().replace(/^>\s?/, ''));
    const m = s.match(/[가-힣)”"]\.(\s|$)/); return (m ? s.slice(0, m.index + 1) : s.replace(/\.$/, '')).trim();
  }
  /* 글 덩이를 그림(visual)과 나머지로 나눈다. 닫히지 않은 묶음은 글로 남긴다(원래 렌더러와 같은 처리). */
  function splitFences(text) {
    const L = String(text || '').split(/\r?\n/), out = []; let buf = [];
    const flush = () => { if (buf.some(x => x.trim())) out.push({ t: 'md', text: buf.join('\n') }); buf = []; };
    for (let i = 0; i < L.length; i++) {
      const f = L[i].match(/^\s*```([\w-]*)\s*$/); if (!f) { buf.push(L[i]); continue; }
      let j = i + 1; while (j < L.length && !/^\s*```\s*$/.test(L[j])) j++;
      if (f[1] === 'visual' && j < L.length) { flush(); out.push({ t: 'visual', text: L.slice(i + 1, j).join('\n') }); }
      else buf.push(...L.slice(i, j + 1));
      i = j;
    }
    flush(); return out;
  }
  /* '가 → 나 → 다'처럼 화살표가 둘 이상인 한 줄은 단계로 읽는다. 표·목록·인용 줄은 그대로 둔다. */
  function stepsOf(line) {
    if (/^\s*(\||>|[-*]\s|\d+[.)]\s)/.test(line)) return null;
    const p = line.split(' → ').map(x => x.trim()).filter(Boolean); return p.length > 2 ? p : null;
  }
  function firstText(s) { // 그림·표·인용을 뺀 첫 글 줄
    for (const p of splitFences(s)) if (p.t === 'md') { let fence = false; for (const l of p.text.split('\n')) { if (/^\s*```/.test(l)) { fence = !fence; continue; } if (!fence && l.trim() && !/^\s*[|>]/.test(l)) return l.trim().replace(/^([-*]|\d+[.)])\s+/, ''); } }
    return '';
  }

  function itemOf(raw, sp, i) {
    const t = splitTitle(raw.headline);
    const it = { id: 'item-' + encodeURIComponent(sp) + '-' + i, sp, cat: raw.cat, tag: t.tag, again: t.again, title: t.title, journal: t.journal, find: t.find, kp: [], blocks: [], score: null, viz: [], concl: '', chg: null };
    for (const [key, name] of BLOCKS) {
      let text = raw[key]; if (!text) continue;
      if (key === 'score') it.score = parseScore(text);
      for (const p of splitFences(text)) if (p.t === 'visual') { try { it.viz.push(parseVisual(p.text)); } catch (_) { /* 원고 그대로 본문에 보인다 */ } }
      if (key === 'pageKey') {
        const rest = [];
        for (const l of text.split('\n')) { const m = l.match(/^\s*[-*]\s+\*\*(.+?)\*\*\s*(.*)$/); if (m) { const q = plain(m[1]).replace(/[:：]$/, ''); it.kp.push([q, m[2].replace(/^[:：]\s*/, '').replace(q === '결론' ? /^한 문장\s*[:：]\s*/ : /^$/, '')]); } else rest.push(l); }
        text = rest.join('\n'); if (!text.trim() && it.kp.length) continue;
      }
      it.blocks.push([name, text]);
    }
    const kc = (it.kp.find(x => x[0] === '결론') || [])[1];
    it.concl = firstSentence(kc) || it.find || firstSentence(firstText(raw.summary)) || firstSentence(firstText(raw.keyResult) || firstText(raw.whyItMatters) || firstText(raw.algorithm)) || it.title;
    const c = rowOf(it, '진료 결정 변화'), alg = firstText(raw.algorithm), why = firstText(raw.pageWhy);
    if (c && c.why) it.chg = ['내 진료에 바뀌는 것', c.why];
    else if (why) it.chg = ['고른 까닭', firstSentence(why)];
    else if (alg) it.chg = ['진료에 쓰는 법', plain(alg.split(' → ')[0])];
    const at = ty => it.viz.findIndex(v => v && ty.includes(v.type)), glance = at(['paper-glance']);
    it.vd = at(['research-design']); if (it.vd < 0) it.vd = glance;
    it.vr = at(['effect-ci', 'event-bars', 'comparison-bars', 'trial-summary']); if (it.vr < 0) it.vr = glance;
    return it;
  }
  /* 첫 화면의 두 물음. '무슨 연구'·'왜 골랐나' 줄이 핵심 요약에 있으면 그 글을, 없던 때의 원고는 '질문'과 '선정 근거' 첫 문단을 그대로 쓴다.
     used는 이미 보인 핵심 요약 줄의 이름(같은 글을 아래에 두 번 쓰지 않게). */
  const kpOf = (it, ks) => it.kp.find(x => ks.includes(x[0])) || null;
  const ASK = ['무슨 연구', '무슨 연구인가', '무슨 정리', '무슨 글'], WHY = ['왜 골랐나', '왜 골랐는지', '고른 까닭'];
  function askOf(it) {
    const a = kpOf(it, ASK); if (a) return { text: a[1], used: [a[0]] };
    const q = kpOf(it, ['질문']); if (q) return { text: q[1], used: ['질문'] };
    for (const n of ['어떤 연구', '대상·설계', '연구 배경과 소개', '요약']) { const b = it.blocks.find(x => x[0] === n), t = b ? firstText(b[1]) : ''; if (t) return { text: t, used: [n] }; }
    return null;
  }
  function whyOf(it) {
    const a = kpOf(it, WHY); if (a) return { text: a[1], used: [a[0]] };
    const b = it.blocks.find(x => x[0] === '선정 근거' || x[0] === '왜 이 연구'), t = b ? firstText(b[1]).split(/(?<=[가-힣]\.)\s+/).filter(x => !/후보 중|\d+점/.test(x)).join(' ') : '';
    return t ? { text: t, used: [] } : null;
  }
  /* parseMarkdown 결과 → 하루치 화면 자료. md는 머리글(점수 매기는 기준 설명)을 꺼낼 때만 쓴다. */
  function model(data, md) {
    const D = { date: data.date, day: +((/\d+/.exec(data.day || '') || [0])[0]), title: data.title || '', intro: introOf(md), specs: [], points: data.decisionPoints.slice(), case: null, quiz: [], recall: data.recallCard.slice(), author: data.author || '' };
    for (const key of data.specialtyOrder) {
      const S = { key, items: [], empty: [] };
      (data.specialties[key] || []).forEach((raw, i) => {
        const bare = BLOCKS.every(([k]) => !(raw[k] || '').trim());
        if (EMPTY.test(raw.headline.trim()) && bare) { const why = plain(raw.headline).replace(EMPTY, '').replace(/^\)/, '').replace(/^\s*[—–-]\s*/, '').replace(/^빈칸 사유:\s*/, '').replace(/^[.。]$/, '').trim(); S.empty.push({ cat: raw.cat, why: why.includes('(') ? why : why.replace(/\)$/, '') }); }
        else S.items.push(itemOf(raw, key, i));
      });
      D.specs.push(S);
    }
    if (data.case_ && (data.case_.headline || data.case_.body)) D.case = { h: data.case_.headline, body: data.case_.body };
    D.quiz = data.selfCheck.map(quizOf);
    return D;
  }
  function quizOf(q) {
    const opts = [], more = [];
    for (const l of String(q.prompt || '').split('\n')) {
      const m = l.match(/^\s*(?:([a-eA-E])[).]|([①-⑤]))\s*(.*)$/);
      if (m) opts.push([m[1] ? m[1].toLowerCase() : 'abcde'['①②③④⑤'.indexOf(m[2])], m[3]]); else more.push(l);
    }
    const a = String(q.answer || '').trim().match(/^\**\s*(?:정답\s*[:：]?\s*)?\**\s*(?:([a-eA-E])\s*[).]|([①-⑤]))/);
    const key = a ? (a[1] ? a[1].toLowerCase() : 'abcde'['①②③④⑤'.indexOf(a[2])]) : '';
    return { q: plain(String(q.q || '').replace(/^Q\d+\.\s*/, '')), more: more.join('\n').trim(), opts, ans: q.answer || '', key: opts.some(o => o[0] === key) ? key : '' };
  }
  function introOf(md) {
    if (!md) return ''; const head = String(md).replace(/\r/g, '').split(/^## /m)[0].split('\n');
    return head.filter(l => l.trim() && !/^(#|>)/.test(l) && l.trim() !== '---').join('\n').trim();
  }
  const itemsOf = d => d ? d.specs.flatMap(s => s.items) : [];
  /* 오늘의 한 편: '진료 결정 변화' 점수가 가장 높은 글. 같으면 '환자군 빈도', 그다음 합계. 점수표가 없는 옛 형식은 첫 글. */
  function pick(d) {
    const key = it => [rowOf(it, '진료 결정 변화'), rowOf(it, '환자군 빈도'), it.score && it.score.total].map(r => r ? r.pt : -1);
    return itemsOf(d).map((it, i) => ({ it, i, k: key(it) })).sort((a, b) => b.k[0] - a.k[0] || b.k[1] - a.k[1] || b.k[2] - a.k[2] || a.i - b.i).map(x => x.it)[0] || null;
  }
  /* 읽기 쪽 나누기: 예전 화면(v4)과 같은 쪽 순서. 마지막 쪽은 듣기와 출처. */
  function pagesOf(it) {
    const names = it.blocks.map(b => b[0]), review = names.some(n => n === '진단' || n === '치료') && !names.some(n => n === '결과' || n === '주요 결과' || n === '연구 방법');
    const titles = review ? REVIEW : PAPER, at = review ? AT_R : AT_P, g = titles.map(() => []), src = [];
    for (const b of it.blocks) { if (b[0] === '출처') { src.push(b); continue; } const p = has(at, b[0]) ? at[b[0]] : 5; if (b[0] === titles[p]) g[p].unshift(b); else g[p].push(b); }
    const pages = []; g.forEach((bl, i) => { if (bl.length || i === 0) pages.push({ t: titles[i], bl }); });
    pages.push({ t: LAST_PAGE, bl: src, last: true });
    return pages;
  }

  /* ── 날짜 ── */
  const parts = ds => { const [y, m, d] = ds.split('-').map(Number); return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
  const addDays = (ds, n) => { const d = new Date(ds + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dayNo = (ds, file) => { const m = /-day(\d)\.md$/.exec(file || ''); return m ? +m[1] : ((Math.round((Date.parse(ds) - Date.parse('2026-05-09')) / 864e5) % 3) + 3) % 3 + 1; };
  /* 7일 띠: 보고 있는 날 뒤로 사흘까지, 오늘을 넘기지 않는다(예전 화면과 같은 규칙). */
  function weekOf(ds, today) { let end = addDays(ds, 3); if (end > today) end = today < ds ? ds : today; return Array.from({ length: 7 }, (_, k) => addDays(end, k - 6)); }
  const neighbours = (avail, ds) => { const a = [...avail].sort(); return { prev: a.filter(x => x < ds).pop() || '', next: a.find(x => x > ds) || '' }; };

  /* 날짜에 붙이는 해: 올해(한국 날짜)가 아닌 날만 'YYYY년 '을 붙인다. 해가 바뀐 뒤 지난해 글과 올해 글이 섞이지 않게. */
  const yearOf = (ds, today) => { const y = String(ds || '').slice(0, 4); return /^\d{4}$/.test(y) && y !== String(today || '').slice(0, 4) ? y + '년 ' : ''; };
  /* 줄바꿈 규칙: 닫는 괄호·숫자·영문 뒤의 조사('0.83)과', '17명', 'RCT에서'), 숫자 범위('0.60-0.83', '−72.6~−20.7'), 값에 붙은 괄호 숫자('44명(5.1%)')는 줄 끝에서 갈라지지 않게
     보이지 않는 이음 글자(U+2060)로 묶는다. 글자와 숫자는 바꾸지 않는다. */
  const WJ = '\u2060';
  const glue = s => String(s == null ? '' : s).replace(/([0-9A-Za-z%)\]”’])(?=[가-힣])/g, '$1' + WJ).replace(/(\d)([-–~])(?=[\d−+-])/g, '$1$2' + WJ).replace(/([가-힣%])(?=\([\d−+-])/g, '$1' + WJ);

  /* ── 주소의 # ── 예전 주소(#item-… #specialty-… #self-check #recall-card)와 새 화면 이름을 함께 받는다. */
  const VIEWS = ['today', 'read', 'quiz', 'listen', 'days', 'more'];
  function parseHash(id) {
    id = String(id || '');
    if (!id) return { view: 'today' };
    if (VIEWS.includes(id)) return { view: id };
    if (id === 'self-check' || /^self-check-/.test(id)) return { view: 'quiz' };
    if (id === 'recall-card') return { view: 'quiz', to: 'recall' };
    if (id === 'podcast-listen') return { view: 'listen' };
    if (id === 'archive') return { view: 'days' };
    let m = id.match(/^item-(?:SPECIALTY_)?(.+?)-(\d+)(?:-b\d+)?$/); if (m) return { view: 'read', item: 'item-' + encodeURIComponent(m[1]) + '-' + m[2] };
    m = id.match(/^(?:specialty|title)-(.+)$/); if (m) return { view: 'today', spec: m[1] };
    return { view: 'today', unknown: id };
  }

  /* ── 숫자 ── 원고의 자릿수를 줄이거나 반올림하지 않는다. */
  const decimals = v => (String(v).split('.')[1] || '').length;
  /* 그림 자료의 숫자는 읽는 순간 1.00이 1로, −0.00이 0으로 바뀐다. 원고에 적힌 모양을 따로 적어 두었다가(written) 자릿수와 부호를 원고대로 보인다.
     적힌 모양을 알 수 없는 브라우저에서는 예전처럼 숫자만으로 보인다. */
  const SRC = new WeakMap();
  function parseVisual(text) {
    return JSON.parse(text, function (k, v, c) { if (typeof v === 'number' && c && typeof c.source === 'string' && /^-?\d+(\.\d+)?$/.test(c.source)) { let m = SRC.get(this); if (!m) SRC.set(this, m = {}); m[k] = c.source; } return v; });
  }
  const written = (o, k) => (o && typeof o === 'object' && SRC.get(o) || {})[k] || '';
  const decimalsOf = (o, k) => { const w = written(o, k); return w ? (w.split('.')[1] || '').length : decimals(o[k]); };
  function num(v, dp, sign) {
    if (typeof v !== 'number' || !isFinite(v)) return String(v == null ? '' : v);
    const s = /e/i.test(String(v)) ? String(Math.abs(v)) : (dp == null ? String(Math.abs(v)) : Math.abs(v).toFixed(Math.max(dp, decimals(v))));
    const [a, b] = s.split('.'); return (v < 0 || Object.is(v, -0) ? '−' : sign && v > 0 ? '+' : '') + (/e/i.test(s) ? s : a.replace(/\B(?=(\d{3})+$)/g, ',') + (b ? '.' + b : ''));
  }
  /* 신뢰구간 축: 비율은 로그 축. 기준값(비율 1, 차이 0)이 늘 축 안에 있다. */
  function ciAxis(e) {
    const ratio = e.metric === 'ratio' || e.kind === 'ratio' || e.unit === 'ratio', f = ratio ? Math.log : x => x, nul = ratio ? 1 : 0, iv = e.interval || { low: e.estimate, high: e.estimate };
    let a = Math.min(f(iv.low), f(nul), f(e.estimate)), b = Math.max(f(iv.high), f(nul), f(e.estimate)); const pad = (b - a) * .14 || 1; a -= pad; b += pad;
    const p = x => Math.max(0, Math.min(100, (f(x) - a) / (b - a) * 100));
    return { ratio, nul, nulAt: p(nul), at: p(e.estimate), lo: p(iv.low), hi: p(iv.high) };
  }

  /* ── 듣기 ── 음원 목차의 id는 item-FAMILY-0 또는 item-SPECIALTY_FAMILY-0 두 모양이 있다. */
  const chapterItem = id => String(id || '').replace(/^item-SPECIALTY_/, 'item-');
  const chapterIndex = (chs, itemId) => (chs || []).findIndex(c => chapterItem(c.id) === itemId);
  const sec = s => { s = Number(s); return isFinite(s) && s > 0 ? s : 0; }; // 길이를 모르는 음원(NaN·Infinity)은 0으로
  const clock = s => { s = Math.floor(sec(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = String(s % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + r : m + ':' + r; };
  const span = s => { s = sec(s); return s >= 90 ? Math.round(s / 60) + '분' : Math.round(s) + '초'; };

  /* ── 읽던 자리 ── study-v3-pos(날짜→카드 id)는 예전 모양 그대로, 쪽 번호만 새 키에 따로 둔다. */
  const trim = (o, n) => { Object.keys(o).sort().reverse().slice(n).forEach(k => { delete o[k]; }); return o; };

  const api = Object.freeze({ BLOCKS, PAPER, REVIEW, LAST_PAGE, VIEWS, plain, splitTitle, parseScore, rowOf, firstSentence, splitFences, stepsOf, model, quizOf, introOf, itemsOf, askOf, whyOf, pick, pagesOf, parts, addDays, dayNo, weekOf, neighbours, yearOf, glue, WJ, parseHash, decimals, parseVisual, written, decimalsOf, num, ciAxis, chapterItem, chapterIndex, clock, span, trim });
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else scope.StudyCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
