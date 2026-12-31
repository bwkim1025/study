const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const C = require('../assets/study-core.js');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const parserScript = Array.from(index.matchAll(/<script>([\s\S]*?)<\/script>/g), m => m[1])[0];
const ctx = vm.createContext({});
vm.runInContext(parserScript.slice(parserScript.indexOf('const CLINICAL_BLOCKS'), parserScript.indexOf('function render(data)')) +
  ';globalThis.blockNames = item => { const names = []; const save = mdBlock; mdBlock = () => ""; renderItemBlocks(item).replace(/<h4>(.*?)<\\/h4>/g, (_, n) => names.push(n)); mdBlock = save; return names; };' +
  'function mdBlock(){return "";}function esc(s){return s;}', ctx);
const day = file => { const md = fs.readFileSync(path.join(root, 'briefings', file), 'utf8'); return { md, d: C.model(ctx.parseMarkdown(md), md) }; };
const files = fs.readdirSync(path.join(root, 'briefings')).filter(f => f.endsWith('.md'));

test('본문 블록의 차례와 이름이 index.html 렌더러와 같다', () => {
  const all = Object.fromEntries(C.BLOCKS.map(([k]) => [k, 'x']));
  assert.deepEqual([...ctx.blockNames(all)], C.BLOCKS.map(b => b[1]));
});

test('모든 회차: 글 수·항목 주소·본문이 원래 파서 결과와 같고, 어느 블록도 쪽에서 빠지지 않는다', () => {
  assert.ok(files.length >= 227);
  for (const f of files) {
    const md = fs.readFileSync(path.join(root, 'briefings', f), 'utf8'), data = ctx.parseMarkdown(md), d = C.model(data, md);
    const ids = [];
    for (const s of d.specs) {
      assert.equal(s.items.length + s.empty.length, data.specialties[s.key].length, f);
      for (const it of s.items) {
        ids.push(it.id);
        const raw = data.specialties[s.key][+it.id.split('-').pop()];
        const want = C.BLOCKS.filter(([k]) => (raw[k] || '').trim()).map(b => b[1]);
        const paged = C.pagesOf(it).flatMap(p => p.bl.map(b => b[0]));
        for (const name of want) assert.ok(paged.includes(name) || (name === '핵심 요약' && it.kp.length), f + ' ' + it.id + ' ' + name);
        assert.ok(it.concl, f + ' ' + it.id);
        assert.equal(it.viz.length, (Object.values(raw).join('\n').match(/^\s*```visual\s*$/gm) || []).length, f + ' ' + it.id);
      }
    }
    assert.equal(new Set(ids).size, ids.length, f);
    assert.equal(d.quiz.length, data.selfCheck.length, f);
    assert.equal(d.recall.length, data.recallCard.length, f);
    assert.ok(C.pick(d), f);
  }
});

test('오늘의 한 편: 진료 결정 변화 → 환자군 빈도 → 합계, 점수표가 없으면 첫 글', () => {
  const it = (id, a, b, t) => ({ id, score: a == null ? null : { rows: [{ k: '진료 결정 변화', pt: a, max: 25 }, { k: '내 환자군 빈도', pt: b, max: 15 }], total: { pt: t, max: 100 } } });
  const pick = (...items) => C.pick({ specs: [{ items }] }).id;
  assert.equal(pick(it('a', 15, 15, 90), it('b', 19, 5, 60)), 'b');
  assert.equal(pick(it('a', 19, 5, 90), it('b', 19, 12, 60)), 'b');
  assert.equal(pick(it('a', 19, 12, 60), it('b', 19, 12, 77)), 'b');
  assert.equal(pick(it('a', 19, 12, 77), it('b', 19, 12, 77)), 'a');
  assert.equal(pick(it('a'), it('b')), 'a');
  assert.equal(C.pick(day('2026-12-25-day3.md').d).id, 'item-FAMILY-0');
  assert.equal(C.pick({ specs: [] }), null);
});

test('점수표: 배점·점수 차례와 14/25 꼴을 읽고, 숫자가 아닌 표는 원문으로 남긴다', () => {
  const a = C.parseScore('| 항목 | 배점 | 점수 | 근거 |\n|---|---|---|---|\n| 진료 결정 변화 | 25 | 19 | 까닭 |\n| **합계** | **100** | **77** | |\n\n필수조건: 통과');
  assert.deepEqual(a.rows, [{ k: '진료 결정 변화', pt: 19, max: 25, why: '까닭' }]);
  assert.equal(a.total.pt, 77); assert.match(a.rest, /필수조건/);
  assert.equal(C.parseScore('| 항목 | 점수 | 근거 |\n|---|---|---|\n| 근거 수준 | 14/20 | 나 |').rows[0].max, 20);
  assert.equal(C.parseScore('| 근거 수준 | 해당 없음 | 나 |'), null);
  assert.equal(C.parseScore('합계 해당 없음'), null);
});

test('제목에서 꼬리표·저널·발견·다시 정리를 떼고, 숫자 괄호는 제목에 남긴다', () => {
  assert.deepEqual(C.splitTitle('[변경] SOUL, 경구 (NEJM 2025): 14% 감소'), { tag: '변경', title: 'SOUL, 경구', journal: 'NEJM 2025', find: '14% 감소', again: false });
  const r = C.splitTitle('EMPA-KIDNEY, 신장 보호 (NEJM 2023) (다시 정리)');
  assert.equal(r.journal, 'NEJM 2023'); assert.equal(r.again, true);
  assert.equal(C.splitTitle('단백뇨 −53.4%(−72.6~−20.7)').title, '단백뇨 −53.4%(−72.6~−20.7)');
});

test('주소의 #: 예전 주소와 새 화면 이름', () => {
  assert.deepEqual(C.parseHash('item-NEPHROLOGY-3'), { view: 'read', item: 'item-NEPHROLOGY-3' });
  assert.equal(C.parseHash('item-SPECIALTY_FAMILY-0').item, 'item-FAMILY-0');
  assert.equal(C.parseHash('item-FAMILY-0-b2').item, 'item-FAMILY-0');
  assert.equal(C.parseHash('specialty-FAMILY').spec, 'FAMILY');
  assert.equal(C.parseHash('self-check').view, 'quiz');
  assert.deepEqual(C.parseHash('recall-card'), { view: 'quiz', to: 'recall' });
  assert.equal(C.parseHash('podcast-listen').view, 'listen');
  for (const v of C.VIEWS) assert.equal(C.parseHash(v).view, v);
  assert.equal(C.parseHash('').view, 'today'); assert.equal(C.parseHash('nope').view, 'today');
});

test('숫자는 반올림하지 않고, 축은 기준값을 담는다', () => {
  assert.equal(C.num(-10.76), '−10.76'); assert.equal(C.num(0.725), '0.725'); assert.equal(C.num(151276), '151,276');
  assert.equal(C.num(1.3, 2), '1.30'); assert.equal(C.num(0.725, 1), '0.725'); assert.equal(C.num(1.2, 1, true), '+1.2');
  const ax = C.ciAxis({ metric: 'ratio', estimate: .8, interval: { low: .7, high: .9 } });
  assert.equal(ax.nul, 1); assert.ok(ax.lo < ax.at && ax.at < ax.hi && ax.hi < ax.nulAt && ax.nulAt < 100);
  assert.equal(C.ciAxis({ kind: 'difference', estimate: 3 }).nul, 0);
});

test('확인 문제: 보기와 정답 글자', () => {
  const q = C.quizOf({ q: 'Q1. 물음', prompt: '도입\na) 가\nb) 나', answer: '**b)** 까닭' });
  assert.deepEqual([q.q, q.more, q.opts.length, q.key], ['물음', '도입', 2, 'b']);
  assert.equal(C.quizOf({ q: 'x', prompt: 'a) 가\nb) 나', answer: '**정답: B. 나**' }).key, 'b');
  assert.equal(C.quizOf({ q: 'x', prompt: 'a) 가', answer: 'acute 설명' }).key, '');
});

test('날짜: 7일 띠·앞뒤 회차·Day', () => {
  assert.deepEqual(C.weekOf('2026-12-25', '2026-12-25').slice(-1), ['2026-12-25']);
  assert.equal(C.weekOf('2026-12-14', '2026-12-25')[6], '2026-12-17');
  assert.deepEqual(C.neighbours(['2026-12-20', '2026-12-16', '2026-12-21'], '2026-12-20'), { prev: '2026-12-16', next: '2026-12-21' });
  for (const f of files) assert.equal(C.dayNo(f.slice(0, 10), ''), +f.slice(14, 15), f);
});

test('듣기 목차의 두 가지 id를 같은 글로 잇는다', () => {
  const chs = [{ id: 'item-SPECIALTY_FAMILY-0' }, { id: 'item-RHEUMATOLOGY-1' }, { id: '' }];
  assert.equal(C.chapterIndex(chs, 'item-FAMILY-0'), 0); assert.equal(C.chapterIndex(chs, 'item-RHEUMATOLOGY-1'), 1); assert.equal(C.chapterIndex(chs, 'item-X-0'), -1);
});

test('단계 글: 화살표가 둘 이상인 줄만', () => {
  assert.deepEqual(C.stepsOf('가 → 나 → 다'), ['가', '나', '다']);
  assert.equal(C.stepsOf('가 → 나'), null); assert.equal(C.stepsOf('- 가 → 나 → 다'), null); assert.equal(C.stepsOf('| 가 → 나 → 다 |'), null);
});

test('서비스 워커가 화면 파일을 index.html과 같은 주소로 저장한다', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const [, url] of index.matchAll(/(?:src|href)="(assets\/[^"]+\?v=\d+)"/g)) assert.ok(sw.includes(url) || (/content-visuals/.test(url) && sw.includes("'?v=18'")), url);
});

/* ── 2026-12-27 다시 점검하며 더한 시험 ── */
test('날짜의 해: 올해가 아닌 날에만 붙는다(해가 바뀌는 날 포함)', () => {
  assert.equal(C.yearOf('2026-12-31', '2026-12-31'), ''); assert.equal(C.yearOf('2026-12-31', '2027-01-01'), '2026년 ');
  assert.equal(C.yearOf('2027-01-01', '2026-12-31'), '2027년 '); assert.equal(C.yearOf('', '2027-01-01'), ''); assert.equal(C.yearOf('2026-05-09', '2027-05-09'), '2026년 ');
});

test('해를 넘는 날짜 계산: 7일 띠·앞뒤 회차·Day', () => {
  assert.deepEqual(C.weekOf('2027-01-01', '2027-01-01'), ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']);
  assert.deepEqual(C.weekOf('2026-12-30', '2027-01-02').slice(-3), ['2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(C.weekOf('2026-12-31', '2027-01-01').slice(-2), ['2026-12-31', '2027-01-01']); // 새 글이 아직 없는 1월 1일 새벽
  assert.deepEqual(C.neighbours(new Set(['2026-12-30', '2027-01-01', '2027-01-02']), '2027-01-01'), { prev: '2026-12-30', next: '2027-01-02' });
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01'); assert.equal(C.parts('2027-01-01').wd, 5);
  const idx = JSON.parse(fs.readFileSync(path.join(root, 'briefings', 'index.json'), 'utf8'));
  for (const f of idx.files) { assert.equal(C.dayNo(f.date, f.file), f.day, f.file); assert.match(f.file, new RegExp('^' + f.date + '-day' + f.day + '\\.md$')); }
  assert.equal(C.dayNo('2027-01-01', '2027-01-01-day3.md'), 3); // 파일 이름이 먼저
});

test('줄바꿈 규칙: 조사와 숫자 범위를 묶고 글자는 바꾸지 않는다', () => {
  const W = C.WJ, t = '위험비 0.70(95% CI 0.60-0.83)과 사망 0.44(0.26-0.76)였고 −53.4%(−72.6~−20.7) 17명 RCT에서 5.1%와';
  const g = C.glue(t);
  assert.equal(g.split(W).join(''), t);
  for (const k of ['0.83)' + W + '과', '0.60-' + W + '0.83', '0.76)' + W + '였고', '−72.6~' + W + '−20.7', '17' + W + '명', 'RCT' + W + '에서', '5.1%' + W + '와']) assert.ok(g.includes(k), k);
  assert.equal(C.glue('44명(5.1%)이었고 가(나)'), '44' + W + '명' + W + '(5.1%)' + W + '이었고 가(나)');
  assert.equal(C.glue('가 나 다'), '가 나 다'); assert.equal(C.glue(null), ''); assert.equal(C.glue('a-b 1 - 2'), 'a-b 1 - 2');
});

test('듣기 시간: 길이를 모르는 음원에도 NaN·Infinity를 보이지 않는다', () => {
  for (const v of [NaN, Infinity, -Infinity, undefined, null, 'x', -3]) { assert.equal(C.clock(v), '0:00'); assert.equal(C.span(v), '0초'); }
  assert.equal(C.clock(3725), '1:02:05'); assert.equal(C.span(89), '89초'); assert.equal(C.span(90), '2분');
});

test('그림 숫자: 원고에 적힌 자릿수와 부호(1.00, −0.00)를 지킨다', () => {
  const v = C.parseVisual('{"estimate":-0.00,"pValue":1.00,"interval":{"low":-2.08,"high":2.08},"rows":[{"value":16.0},{"value":12}],"n":1847}');
  assert.equal(v.pValue, 1); assert.equal(v.rows[0].value, 16);
  if (C.written(v, 'pValue')) { // 적힌 모양을 알려 주는 실행 환경에서만
    assert.equal(C.written(v, 'pValue'), '1.00'); assert.equal(C.decimalsOf(v, 'estimate'), 2); assert.equal(C.decimalsOf(v.rows[0], 'value'), 1); assert.equal(C.decimalsOf(v.rows[1], 'value'), 0);
  }
  assert.equal(C.decimalsOf({ value: 1.25 }, 'value'), 2);
  assert.equal(C.num(-0, 2, true), '−0.00'); assert.equal(C.num(0, 2, true), '0.00'); assert.equal(C.num(-2.08, 2, true), '−2.08'); assert.equal(C.num(2.08, 2, true), '+2.08');
  for (const f of files.slice(-12)) for (const it of C.itemsOf(day(f).d)) for (const x of it.viz) assert.equal(typeof x.type, 'string', f);
});

test('두 물음: 새 줄이 있으면 그 글, 없던 때의 원고는 질문과 선정 근거를 그대로 쓴다', () => {
  const mk = (kp, why) => C.model(ctx.parseMarkdown(`# 2027-01-01 (Day 1)\n\n## SPECIALTY_NEPHROLOGY\n\n### paper: 제목 (BMJ 2026-09)\n\n요약 글이다.\n\n#### 핵심 요약\n\n${kp}\n\n#### 선정 근거\n\n${why}\n\n#### 출처\n\n- 없음\n`), '').specs[0].items[0];
  const a = mk('- **무슨 연구** 가를 나와 비교했다.\n- **왜 골랐나** 몰랐기 때문이다.\n- **결론** 한 문장: 가가 낫다.', '다른 글이다.');
  assert.deepEqual([C.askOf(a).text, C.whyOf(a).text, a.concl], ['가를 나와 비교했다.', '몰랐기 때문이다.', '가가 낫다']);
  const b = mk('- **질문** 가가 나은가.\n- **결론** 가가 낫다.', '환자가 많다. 신장내과 후보 중 80점으로 가장 높았다.\n\nPubMed에서 찾았다.');
  assert.deepEqual([C.askOf(b).text, C.whyOf(b).text], ['가가 나은가.', '환자가 많다.']);
});

test('여섯 편 이하 회차의 모든 글: 무슨 글인지가 있고, 선정 근거가 있으면 왜 골랐는지도 있다', () => {
  for (const f of files) { const its = C.itemsOf(day(f).d); if (its.length > 6) continue; for (const it of its) { assert.ok(C.askOf(it), f + ' ' + it.id); if (it.blocks.some(b => b[0] === '선정 근거')) assert.ok(C.whyOf(it), f + ' ' + it.id); } }
});
