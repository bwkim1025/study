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
