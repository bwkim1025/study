#!/usr/bin/env node
// 회차 파일의 ```visual 그림을 모두 검사한다.  node scripts/check-figures.cjs briefings/2026-12-05-day1.md
const cv = require('../assets/content-visuals.js'), fs = require('fs');
const file = process.argv[2];
if (!file) { console.error('파일 경로를 주세요'); process.exit(2); }
const text = fs.readFileSync(file, 'utf8');
let n = 0, bad = 0;
for (const m of text.matchAll(/```visual\n([\s\S]*?)\n```/g)) {
  n++;
  let d;
  try { d = JSON.parse(m[1]); } catch (e) { bad++; console.log(n + '번 그림: JSON 오류 ' + e.message); continue; }
  const r = cv.validate(d);
  if (!r.ok) { bad++; console.log(n + '번 그림(' + d.type + '): ' + JSON.stringify(r.errors)); }
  const long = (d.description || '').split(/(?<=[.다])\s+/).filter(s => [...s].length > 24);
  if (long.length) console.log(n + '번 그림 설명이 길다(문장 24자 넘음): ' + long.join(' / '));
}
console.log('그림 ' + n + '개, 오류 ' + bad + '개');
process.exit(bad ? 1 : 0);
