// Run from repository root with node tests/edition.browser.cjs. Isolated fixtures only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = 'http://localhost/study/';
const latest = '2026-12-16-day3.md';
const paper = fs.readFileSync('briefings/' + latest, 'utf8');
const synthetic = [
  '# 2026-12-16 (Day 3)', '## SPECIALTY_FAMILY',
  '### paper: 그림 검증용 예시', '> 예시 자료입니다.',
  '#### 주요 결과 그래프',
  '![원문 그림 1 · 예시](assets/illustrations/fixture.png)',
  '![편집 그림](assets/illustrations/fixture.png)',
  '#### 복습 해설','가려진 정답',
  '![원문 그림 3 · 해설](assets/illustrations/fixture.png)',
  '#### 출처','- [원문 그림 1 · 발행처](https://example.org/fig1)',
  '- [원문 표 2 · 발행처](https://example.org/table2)'
].join('\n\n');
async function run(browser,width,fixture=paper) {
  const context = await browser.newContext({
    viewport:{width,height:width<500?844:768},serviceWorkers:'block',hasTouch:width<500,locale:'ko-KR'
  });
  try {
    const page = await context.newPage();
    const errors=[];
    let audioRequests=0;
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(4500);
    await page.route('**/*', route=>{
      const url=route.request().url();
      if(!url.startsWith(base))return route.abort();
      const file=new URL(url).pathname.slice(7)||'index.html';
      if(file==='briefings/index.json')return route.fulfill({json:{files:[{file:'2026-12-11-day1.md'},{file:latest}]}});
      if(file==='briefings/2026-12-11-day1.md')return route.fulfill({path:file});
      if(file==='assets/podcast-listen.json')return route.fulfill({json:{episodes:{
        '2026-12-16':{date:'2026-12-16',audio:base+'test-audio.mp3',title:'예시',duration:'3:21'}
      }}});
      if(file==='test-audio.mp3'){audioRequests++;return route.fulfill({status:503})}
      if(file==='briefings/'+latest)return route.fulfill({body:fixture,contentType:'text/markdown;charset=utf-8'});
      if(file==='assets/illustrations/fixture.png')return route.fulfill({path:'icon-192.png'});
      if((file==='index.html'||/^assets\/[\w./-]+$/.test(file))&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
      return route.fulfill({status:404,body:''});
    });
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
    const active=page.locator('.v3-cur.item');
    const panel=active.locator('.me-evidence');
    await page.goto(base+'?date=2026-12-16');
    await panel.waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await fit();
    assert.equal(await active.locator('.me-intro').count(),1);
    if(fixture===synthetic){
      assert.equal(await panel.locator('.me-facts dd.me-missing').count(),3);
      assert.doesNotMatch(await panel.innerText(),/가려진 정답|그림 3|편집 그림/);
      assert.equal(await panel.locator('.me-evidence-tools a').getAttribute('href'),'https://example.org/table2');
      await panel.getByRole('button',{name:'원문 그림 1'}).click();
      const modal=page.locator('dialog[open]');
      await modal.locator('img').waitFor();
      assert.equal(await modal.locator('a').getAttribute('href'),'https://example.org/fig1');
      await modal.getByRole('button',{name:'확대'}).click();
      await fit();
      await page.keyboard.press('Escape');
    }else{
      assert.match(await page.locator('.me-date').innerText(),/2026\.12\.16/);
      assert.deepEqual(await panel.locator('dt').allTextContents(),['대상','방법','결과','한계']);
      for(const dd of await panel.locator('dd').allTextContents())assert.ok(dd&&fixture.includes(dd));
      assert.equal(await panel.locator('.me-cites a').count(),3);
      assert.match(await panel.innerText(),/원문 도표 미첨부/);
      assert.equal(await panel.locator('img').count(),0);
      await panel.getByRole('button',{name:'결과·출처 보기'}).click();
      await active.locator('.source:visible').waitFor();
      assert.equal(await panel.isVisible(),false);
      await fit();
      const dock=page.locator('.me-dock');
      await dock.getByRole('button',{name:'논문'}).click();
      await panel.waitFor();
      await dock.getByRole('button',{name:'결과'}).click();
      await active.locator('.source:visible').waitFor();
      await dock.getByRole('button',{name:'퀴즈'}).click();
      await page.locator('#self-check:visible').waitFor();
      await dock.getByRole('button',{name:'논문'}).click();
      await panel.waitFor();
      const pin=active.locator('.me-line button');
      await pin.click();
      await page.reload();
      await panel.waitFor();
      assert.equal(await pin.getAttribute('aria-pressed'),'true');
      await page.getByRole('button',{name:'글자 크기 조절'}).click();
      await page.getByRole('button',{name:'화면 밝기 전환'}).click();
      await fit();
      if(width<1024){
        await page.locator('.me-date').click();
        await page.locator('#archive[open] .v3-sheet').waitFor();
        await page.locator('#v3-sheet-close').click();
      }
      const prev=page.locator('#v3-day-prev'), next=page.locator('#v3-day-next');
      await prev.waitFor();await next.waitFor();
      assert.ok(await next.isDisabled());
      await prev.click();
      await page.locator('#content[data-briefing-date="2026-12-11"] .v3-cur .me-intro').waitFor();
      assert.ok(await prev.isDisabled());
      assert.doesNotMatch(await panel.innerText(),/PMC 전문/);
      assert.match(await panel.locator('.me-source-note').innerText(),/초록까지/);
      assert.ok(await panel.locator('a[href*="PMC13847419"]').isVisible());
      await next.click();
      await page.locator('#content[data-briefing-date="2026-12-16"] .v3-cur .me-intro').waitFor();
      await context.setOffline(true);
      const status=page.locator('.v3-offline #status-text');
      await status.waitFor();assert.match(await status.innerText(),/오프라인/);
      assert.ok(await status.evaluate(node=>parseFloat(getComputedStyle(node).fontSize)>0));
      await fit();await context.setOffline(false);await status.waitFor({state:'hidden'});
      const audio=page.locator('.me-phone');
      await page.locator('.pl-top').waitFor({state:'attached'});
      const attempt=async()=>{
        const request=page.waitForRequest(base+'test-audio.mp3');
        await audio.click();await request;
        await page.locator('.me-phone[aria-label="음원만 다시 시도"]').waitFor();
      };
      await attempt();assert.equal(audioRequests,1);
      await attempt();assert.equal(audioRequests,2);
      const topics=page.locator('.specialty-nav a[href^="#specialty-"]:visible');
      assert.equal(await topics.count(),4);
      for(let i=1;i<4;i++){
        await topics.nth(i).click();
        await panel.waitFor();
        assert.equal(await panel.locator('.me-facts dd.me-missing').count(),0);
        await fit();
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,fixture===synthetic?'figure and missing fields':'paper and navigation');
  }finally{await context.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const w of [320,390,768,1024,1366,1440])await run(browser,w);
    for(const w of [320,1366])await run(browser,w,synthetic);
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
