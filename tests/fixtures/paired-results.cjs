'use strict';
// Synthetic interface exercise. Never read by the issue index or the app.
const common = {
  version: 1, topic: '도서관 이용 실습',
  source: {label: '가상 도서관 실습', url: 'https://example.org/library', asOf: '2026-01-02', locator: '연습 자료 표 1'}
};
const design = {
  ...common, type: 'research-design', title: '도서관 안내 방식 비교',
  description: '두 가지 안내를 받은 이용자를 비교하는 가상 예시입니다.',
  population: {label: '처음 방문한 이용자', n: 220, detail: '이용자 각각을 한 번만 포함'},
  allocation: '접수 순서에 따라 두 그룹으로 배정',
  arms: [{label:'지도 안내', n:120, detail:'위치 지도를 제공'}, {label:'문자 안내', n:100, detail:'문자 설명을 제공'}],
  followUp: '등록 후 30일', outcome: '첫 대출 여부와 대출까지 걸린 시간'
};
const events = {
  ...common, type: 'event-bars', title: '첫 대출을 마친 이용자',
  description: '각 그룹 전체에서 책을 빌린 사람이 차지하는 비율입니다.',
  measure: '첫 대출', timeframe: '등록 후 30일', unit: '%',
  rows: [{label:'지도 안내', events:33, denominator:120, value:27.5}, {label:'문자 안내', events:24, denominator:100, value:24}]
};
const effect = {
  ...common, type: 'effect-ci', title: '첫 대출까지의 시간 비교',
  description: '등록 후 30일 동안의 첫 대출 시점을 비교합니다. 연습용 수치입니다.',
  metric: 'ratio', measure: '첫 대출 위험비(HR)', comparison: '지도 안내 대 문자 안내 · 등록 후 30일',
  basis: 'adjusted', unit: 'ratio', estimate: 1.18, interval: {low:0.97, high:1.42, level:95},
  source: {...common.source, locator: '연습 자료 표 2'}
};
const fence = data => ['```visual', JSON.stringify(data), '```'].join('\n');
const article = [
  '# 2026-01-02 (Day 2)', '## SPECIALTY_FAMILY', '### paper: 도서관 안내 실습',
  '#### 임상 질문', '안내 방식과 첫 대출은 어떤 관계가 있나요?',
  '#### 환자군·연구 설계', fence(design),
  '#### 주요 결과 그래프', fence(events), fence(effect),
  '#### 결과 해석 기준', '첫 대출 비율은 관찰값입니다. 시간 분석은 방문 요일을 보정했습니다.',
  '#### 부작용·한계', '가상 자료로만 연습합니다.',
  '#### 국내 적용', '비교 방향을 확인합니다.',
  '#### 복습 문제', '문자 안내 그룹의 분모는 얼마인가요?',
  '#### 복습 해설', '문자 안내 그룹의 분모는 100명입니다.',
  '#### 출처', '[실습 출처](https://example.org/library)'
].join('\n');
module.exports = {design, events, effect, article};
