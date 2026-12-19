'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const visuals = require('../assets/content-visuals.js');
const {article, design, events, effect} = require('./fixtures/paired-results.cjs');
const render = data => visuals.renderJSON(JSON.stringify(data));
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const shell = read('index.html');

test('the article parser keeps both result figures together and the answer separate', () => {
  const helpers = shell.slice(shell.indexOf('function esc(s)'), shell.indexOf('/* ---------- tag chip helper'));
  const {parseMarkdown, mdBlock} = vm.runInNewContext(helpers + '\n({parseMarkdown,mdBlock})', {window:{ContentVisuals:visuals}});
  const card = parseMarkdown(article).specialties.FAMILY[0];
  assert.match(mdBlock(card.pagePopulation), /data-visual-type="research-design"/);
  const pair = mdBlock(card.pageChart);
  assert.deepEqual([...pair.matchAll(/data-visual-type="([^"]+)"/g)].map(m=>m[1]), ['event-bars','effect-ci']);
  assert.match(pair, /관찰 비율 \(%\)/);
  assert.match(pair, /보정 효과 · 비율 척도/);
  assert.match(pair, /33 \/ 120명/);
  assert.match(pair, /95% CI 0.97 ~ 1.42/);
  assert.equal((pair.match(/class="cv-source"/g)||[]).length, 2);
  assert.match(card.pageBasis, /요일을 보정/);
  assert.doesNotMatch(card.pageQuiz + card.pageQuestion + pair, /분모는 100명/);
  assert.match(card.pageAnswer, /분모는 100명/);
});

test('figure titles and source locations survive, invalid data stays out of charts', () => {
  for (const data of [design, events, effect]) {
    const html = render(data);
    assert.ok(html.includes(data.title) && html.includes(data.source.locator));
    assert.ok(html.includes(data.source.url) && html.includes('30일'));
    assert.match(render({...data, source:undefined}), /cv-fallback/);
  }
  assert.match(render({...events, timeframe:''}), /cv-fallback/);
  assert.match(render({...events, rows:[{...events.rows[0], value:50},events.rows[1]]}), /cv-fallback/);
  assert.match(render({...effect, unit:'%'}), /cv-fallback/);
  assert.match(render({...effect, estimate:1.6}), /cv-fallback/);
});

test('a zero share has no bar and a very small share is not inflated', () => {
  const rows = [0,1].map(events=>({label:'연습',events,denominator:1000,value:events/10}));
  const html = render({...events, rows});
  const widths = [...html.matchAll(/<rect class="cv-bar"[^>]*width="([^"]+)"/g)].map(m=>Number(m[1]));
  assert.deepEqual(widths, [0, 0.6]);
});

test('the effect legend follows the supplied basis, scale and unit', () => {
  const diff = {...effect, metric:'difference',unit:'%p',basis:'unadjusted',measure:'비율 차이'};
  assert.match(render(diff), /비보정 효과 · 차이 \(%p\)/);
  assert.doesNotMatch(render({...diff,unit:'<b>단위</b>'}), /<b>단위/);
});

test('app shell and offline renderer select the same assets', () => {
  const worker = read('sw.js');
  for (const ext of ['js','css']) {
    const version = shell.match(new RegExp('assets/content-visuals\\.' + ext + '\\?v=(\\d+)'))[1];
    assert.ok(worker.includes("BASE + path + '?v=" + version + "'"));
  }
});

test('preview tiles cannot disclose a paired result or a quiz answer', () => {
  const start = shell.indexOf('function makeTiles(');
  const fn = shell.slice(start, shell.indexOf('function decorate()', start));
  const figures = [events, effect].map(data => ({dataset:{visualType:data.type}, closest:()=>false}));
  const item = {dataset:{kind:'paper'}};
  function preview(charts, question = false) {
    const makeTiles = vm.runInNewContext(fn + '\nmakeTiles', {$$:()=>charts, $:()=>question});
    return makeTiles(item, '');
  }
  assert.equal(preview(figures), null);
  assert.equal(preview([figures[0]], true), null);
  assert.equal(preview([{...figures[1], closest:selector=>selector.includes('복습 해설')}]), null);
});
