'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const shell = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const source = shell.slice(shell.indexOf('function completeSteps('),shell.indexOf('const page=new WeakMap()'));
function image(width, complete = true) {
  const img = new EventTarget();
  return Object.assign(img, {complete, naturalWidth:width});
}
function notices({results=[], other=[], charts=[]} = {}) {
  const completeSteps = vm.runInNewContext(source + '\ncompleteSteps', {
    content:{dataset:{}}, document:{createElement:()=>({hidden:false})},
    $$:(sel,el)=>sel==='[data-visual-type]' ? el.figures :
      sel==='.study-illustration img' ? el.images : []
  });
  const group = (result,images,figures=[])=>({
    classList:{contains:name=>result && name==='v4-chart'}, images, figures
  });
  const groups = [[],[],[group(true,results,charts),group(false,other)],[],[],[]];
  const added = [];
  completeSteps({append:el=>added.push(el)},groups,['복습 문제','복습 해설'],[],{});
  return added.filter(el=>el.textContent.includes('표시 가능한 결과 그래프') && !el.hidden);
}

test('a loaded illustration counts only in the results chart block', () => {
  assert.equal(notices({results:[image(2100)]}).length,0);
  assert.equal(notices({other:[image(2100)]}).length,1);
  assert.equal(notices().length,1);
});

test('a failed result image keeps the warning even after a load event with no pixels', () => {
  const broken = image(0);
  const [warning] = notices({results:[broken], other:[image(2100)]});
  broken.dispatchEvent(new Event('load'));
  assert.equal(warning.hidden,false);
  broken.dispatchEvent(new Event('error'));
  assert.equal(warning.hidden,false);
});

test('a delayed result image updates the warning and recovers from errors', () => {
  const img = image(0,false);
  const [warning] = notices({results:[img,image(0)]});
  assert.equal(warning.hidden,false);
  img.complete=true;
  img.naturalWidth=2100;
  img.dispatchEvent(new Event('load'));
  assert.equal(warning.hidden,true);
  img.naturalWidth=0;
  img.dispatchEvent(new Event('error'));
  assert.equal(warning.hidden,false);
});

test('existing structured result charts still work without illustrations', () => {
  assert.equal(notices({charts:[{dataset:{visualType:'event-bars'}}]}).length,0);
});
