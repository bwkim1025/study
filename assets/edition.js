// The edition decorates real articles. Keep routing, answers, timestamps and audio in the existing reader.
(() => {
  'use strict';
  const $ = (s, el=document) => el.querySelector(s), $$ = (s,el=document) => Array.from(el.querySelectorAll(s));
  const root=document.documentElement, host=$('#content'), bar=$('.topbar');
  if(!host||!bar)return;
  const icons={
    book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
    wave:'M2 13h5l3-10 4 18 3-10 2 2h3',
    quiz:'M4 12l5 5 11-11',
    pin:'M6 3h12v18l-6-4-6 4V3Z',
    search:'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    dark:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
    sun:'M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0',
    listen:'M3 17v-5a9 9 0 1 1 18 0v5M3 13h4v7H5a2 2 0 0 1-2-2Zm18 0h-4v7h2a2 2 0 0 0 2-2Z',
    close:'M5 5l14 14M5 19 19 5',down:'M6 9l6 6 6-6'
  };
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
  const make=(t,c,txt)=>{const el=document.createElement(t);el.className=c;if(txt!==undefined)el.textContent=txt;return el};
  const button=(label,symbol,fn,c='me-btn')=>{const el=make('button',c);el.type='button';el.setAttribute('aria-label',label);if(symbol)el.innerHTML=icon(symbol);else el.textContent=label;el.onclick=fn;return el};
  const write=(el,t)=>{if(el.textContent!==t)el.textContent=t};
  const get=k=>{try{return localStorage.getItem('study.edition.'+k)}catch{return null}};
  const save=(k,v)=>{try{localStorage.setItem('study.edition.'+k,v);return true}catch{return false}};
  let saved=[];
  try {const a=JSON.parse(get('library')); if(Array.isArray(a))saved=a.filter(x=>x&&/^\d{4}-\d\d-\d\d$/.test(x.date)&&/^item-[\w-]+$/.test(x.id)&&typeof x.title==='string');} catch{}
  const current=()=>$('.v3-cur.item',host);
  const date=()=>host.dataset.briefingDate||'';
  const subject=it=>$('.sp-title',it.closest('.specialty-section')||host)?.firstChild?.textContent||'';
  const title=it=>it.dataset.v3Title||$('.item-headline',it)?.textContent||'';
  const match=(x,it)=>x.date===date()&&x.id===it.id&&x.title===title(it);
  const toast=make('div','me-toast');toast.setAttribute('role','status');toast.hidden=true;
  let timer;
  function note(s){toast.textContent=s;toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,2400)}
  const dialog=make('dialog','me-dialog');dialog.setAttribute('aria-labelledby','me-title');
  document.body.append(dialog,toast);
  function showLibrary(search=false){
    const head=make('div','me-row'),h=make('h2','',search?'논문 검색':'보관함');h.id='me-title';
    head.append(h,button('닫기','close',()=>dialog.close()));
    const input=make('input','me-input');input.type='search';input.placeholder=search?'이 회차의 과목이나 논문 제목':'저장한 논문 찾기';input.setAttribute('aria-label',input.placeholder);
    const items=make('div','me-results');
    function fill(){
      items.replaceChildren();
      const entries=search?$$('details.item',host).map(it=>({id:it.id,date:date(),title:title(it),subject:subject(it)})):saved;
      const q=input.value.trim().toLowerCase();
      for(const x of entries){
        if(!(x.subject+' '+x.title).toLowerCase().includes(q))continue;
        const link=make('a','me-result');
        link.href='?date='+encodeURIComponent(x.date)+'#'+encodeURIComponent(x.id);
        link.append(make('small','',x.date+' · '+x.subject),make('strong','',x.title));
        link.onclick=()=>dialog.close(); items.append(link);
      }
      if(!items.children.length)items.append(make('p','',q?'검색 결과가 없습니다.':'표지의 책갈피를 누르면 이 기기에 논문을 보관합니다.'));
      if(!search&&$('.specialty-nav [href="#recall-card"]')){
        const review=button('이 회차의 한 장 복습',null,()=>{dialog.close();reviewTab('#recall-card')},'me-review-button');items.append(review);
      }
    }
    input.oninput=fill;
    const collab=make('a','me-collab','협의실 열기');collab.href='collab.html';
    dialog.replaceChildren(head,input,items,collab);fill();dialog.showModal();if(search)input.focus();
  }
  const actions=make('div','me-actions');
  const large=button('글자 크기 조절',null,()=>pref('large',!root.classList.contains('me-large')));
  large.innerHTML='<small>가</small>가';
  const dark=button('화면 밝기 전환','dark',()=>pref('dark',!root.classList.contains('me-dark')));
  function pref(k,x,persist=true){root.classList.toggle('me-'+k,x);(k==='dark'?dark:large).setAttribute('aria-pressed',String(x));if(k==='dark')dark.innerHTML=icon(x?'sun':'dark');if(persist)save(k,x?'1':'0')}
  pref('large',get('large')==='1',false);pref('dark',get('dark')==='1',false);
  actions.append(button('논문 검색','search',()=>showLibrary(true)),large,dark);bar.append(actions);
  const quick=make('div','me-quick');
  const calendar=button('지난 회차 달력',null,()=>{
    if(matchMedia('(min-width:1024px)').matches){$('#archive').open=true;$('#archive').scrollIntoView({block:'nearest'});}
    else $('#v3-calbtn')?.click();
  },'me-date');
  const listen=button('이 회차 듣기','listen',()=>{const src=$('.podcast-no button')||$('.pl-top')||$('.podcast-listen [data-pl-play]');if(src)src.click();else note('이 회차에 연결된 음원이 없습니다.')},'me-phone');
  const length=make('span','','듣기');listen.append(length);
  quick.append(calendar,listen);$('.v3-layout').before(quick);
  // Keep the reader's date controls, including its disabled states and history.
  const dayNav=$('#v3-daynav'),dayNext=$('#v3-day-next'),dayHome=dayNav?.parentElement;
  function arrangeDates(active){
    if(!dayNav||!dayNext||!dayHome)return;
    if(active&&!matchMedia('(min-width:1024px)').matches){
      if(dayNav.parentElement!==quick){quick.prepend(dayNav);dayNext.before(calendar)}
    }else if(dayNav.parentElement===quick){
      quick.prepend(calendar);dayHome.prepend(dayNav);
      const brand=$('.brand',dayHome);if(brand)brand.after(dayNav);
    }
  }
  const jump=el=>el?.scrollIntoView({block:'start',behavior:'instant'});
  const reviewTab=id=>{const a=$('.specialty-nav [href="'+id+'"]');if(a){a.click();requestAnimationFrame(()=>jump($(id)))}else note('이 회차에는 해당 항목이 없습니다.')};
  function ensureArticle(){if(!current())$('.specialty-nav a[href^="#specialty-"]')?.click()}
  function returnArticle(){
    ensureArticle();
    requestAnimationFrame(()=>{
      const it=current();
      if(it)$('.v4-toc [data-v4-go="0"]',it)?.click();
      window.scrollTo({top:0,behavior:'instant'});
    });
  }
  const dock=make('nav','me-dock');dock.setAttribute('aria-label','학습 메뉴');
  const showPage=(it,n)=>{const target=$('.v4-toc [data-v4-go="'+n+'"]',it);if(target){target.click();requestAnimationFrame(()=>{sync();jump($('.me-pages',it))})}};
  const navButtons=[['논문','book',returnArticle],['결과','wave',()=>{ensureArticle();requestAnimationFrame(()=>{const it=current();if(!it)return;const n=$$('.v4-toc button',it).findIndex(b=>/결과|치료/.test(b.textContent));if(n<0)note('이 글에는 별도 결과 쪽이 없습니다.');else showPage(it,n)})}],['퀴즈','quiz',()=>reviewTab('#self-check')],['보관함','pin',()=>showLibrary()]].map(([txt,ic,fn])=>{const b=button(txt,ic,fn);b.append(make('span','',txt));dock.append(b);return b});
  bar.after(dock);
  // Read only author-labelled sections of this paper. Never mine charts or quizzes
  // for a result, infer a denominator or split a sentence around a decimal point.
  function evidence(it){
    const area=make('section','me-evidence');
    area.setAttribute('aria-label','논문 근거와 출처');
    const block=names=>names.map(n=>$('[data-v3-sec="'+n+'"]',it)).find(Boolean);
    const excerpt=names=>{
      const section=block(names);
      return section?.querySelector(':scope>p,:scope>ul>li,:scope>ol>li')?.textContent.trim()||'';
    };
    const key=block(['핵심 요약']), fields=new Map();
    if(key)for(const label of $$(':scope>ul>li>strong:first-child',key)){
      const name=label.textContent.trim().replace(/[:：]$/,'');
      const line=label.parentElement.textContent.trim();
      if(!line.startsWith(label.textContent)||fields.has(name))continue;
      const text=line.slice(label.textContent.length).replace(/^\s*[:：]?\s*/,'');
      if(text)fields.set(name,text);
    }
    const links=make('div','me-cites');
    const src=block(['출처']);
    const refs=src?$$('a[href]',src).filter(a=>/^https?:\/\//i.test(a.getAttribute('href'))):[];
    function cite(label,href,description){
      const a=make('a','',label+' ↗');
      a.href=href;a.target='_blank';a.rel='noopener noreferrer';
      a.title=description;a.setAttribute('aria-label',label+' 새 창에서 열기 · '+description);links.append(a);
    }
    // Prefer the first manuscript reference. Related citations remain in 출처.
    const first=refs.find(a=>!/^원문\s*(그림|표)\s*\d+/.test(a.textContent));
    if(first){
      const doi=/^(?:dx\.)?doi\.org$/i.test(first.hostname);
      const pm=a=>a.hostname==='pubmed.ncbi.nlm.nih.gov';
      cite(doi?'논문 DOI':pm(first)?'PubMed':'첫 출처',first.href,first.textContent);
      const record=pm(first)?first:doi?refs[refs.indexOf(first)+1]:null;
      if(record&&pm(record)&&record!==first)cite('PubMed',record.href,record.textContent);
      const pmc=record&&pm(record)&&record.textContent.match(/\bPMC[1-9]\d{3,10}\b/)?.[0];
      if(pmc)cite('PMC','https://pmc.ncbi.nlm.nih.gov/articles/'+pmc+'/',pmc);
      if(record&&pm(record)&&/초록(?:까지|만)|전문(?:을)? (?:내려받을 수 없|확인하지 못|미확인)/.test(record.textContent)){
        links.append(make('span','me-source-note',record.textContent));
      }
    }else links.append(make('span','me-missing','논문 출처 링크 미제공'));
    area.append(links);
    const rows=make('dl','me-facts');
    rows.setAttribute('aria-label','원고에서 발췌한 연구 요약');
    function row(term,value,kind=''){
      const pair=make('div',kind);
      pair.append(make('dt','',term),make('dd',value?'':'me-missing',value||'원고에 별도 요약 없음'));
      rows.append(pair);
    }
    const design=['환자군·연구 설계','대상·설계','어떤 연구','연구 방법'];
    const participants=fields.get('대상'),method=fields.get('방법');
    if(participants||method){
      row('대상',participants);row('방법',method||excerpt(['연구 방법']));
    }else row('대상·방법',excerpt(design));
    row('결과',fields.get('결과')||excerpt(['주요 결과','결과','주요 결과와 신장 안전성','주요 결과 그래프']),'me-outcome');
    row('한계',fields.get('한계')||excerpt(['한계','부작용·한계']),'me-limit');
    area.append(rows);
    const tools=make('div','me-evidence-tools');
    const figures=[], originals=new Set();
    // A locally provided original requires a matching, numbered source link.
    // Existing editor-drawn illustrations and visual JSON never pass as originals.
    const number=s=>s.trim().match(/^원문\s*(그림|표)\s*(\d+)(?=$|[ ·.,:：-])/);
    for(const img of $$('.study-illustration img',it)){
      const label=number(img.alt);
      if(!label||!['주요 결과 그래프','결과','주요 결과','주요 결과와 신장 안전성','한눈에 보기'].includes(img.closest('.block')?.dataset.v3Sec))continue;
      const candidates=refs.filter(ref=>{const refNo=number(ref.textContent);return refNo&&refNo[1]===label[1]&&refNo[2]===label[2];});
      if(candidates.length!==1)continue;
      const ref=candidates[0],name=label[1]+' '+label[2];
      const view=button('원문 '+name,null,()=>{
        const header=make('div','me-row');
        const heading=make('h2','','원문 '+name);heading.id='me-title';
        header.append(heading,button('닫기','close',()=>dialog.close()));
        const pane=make('div','me-figure'),image=img.cloneNode(false);
        const source=ref.cloneNode(true);source.rel='noopener noreferrer';source.target='_blank';
        image.addEventListener('error',()=>pane.replaceChildren(make('p','','그림을 불러올 수 없습니다. 아래 출처에서 확인하세요.')),{once:true});
        const zoom=button('확대',null,()=>{const big=image.classList.toggle('zoom');zoom.textContent=big?'화면에 맞추기':'확대';},'me-ref');
        pane.append(image);
        dialog.classList.add('me-wide');
        dialog.addEventListener('close',()=>dialog.classList.remove('me-wide'),{once:true});
        dialog.replaceChildren(header,zoom,pane,make('p','',img.alt),source);
        dialog.showModal();
      },'me-ref');
      originals.add(ref);figures.push(view);
    }
    for(const ref of refs){
      const label=number(ref.textContent);
      if(!label||originals.has(ref)||ref===first)continue;
      const link=make('a','me-ref','원문 '+label[1]+' '+label[2]+' ↗');
      link.href=ref.href;link.title=ref.textContent;link.target='_blank';link.rel='noopener noreferrer';
      figures.push(link);
    }
    tools.append(...figures);
    if(!figures.length)tools.append(make('span','me-missing','원문 도표 미첨부'));
    const results=$$('.v4-toc button',it).findIndex(b=>/주요 결과/.test(b.textContent));
    if(results>=0)tools.append(button('결과·출처 보기',null,()=>showPage(it,results),'me-ref'));
    tools.prepend(make('span','me-missing','원고 발췌'));
    area.append(tools);
    return area;
  }
  function article(it){
    const blocks=$(':scope > .blocks',it);
    const btns=$$('.v4-toc button',it);
    if(!blocks||!btns.length||$('.me-cover',it))return;
    const panel=make('div','me-intro'),cover=make('div','me-cover');
    const meta=make('div','me-over'),dt=date().slice(5).replace('-','.');
    meta.append(make('span','',subject(it)),make('span','',dt+' 발행'));
    const journal=($('.v3-meta',it)?.textContent||'').split(' · ').slice(1).join(' · ')||it.dataset.v3Cat||'학습 자료';
    const line=make('div','me-line');
    const pin=button('이 논문 보관','pin',()=>{
      const adding=!saved.some(x=>match(x,it));
      if(adding)saved.unshift({date:date(),id:it.id,title:title(it),subject:subject(it)});
      else saved=saved.filter(x=>!match(x,it));
      const stored=save('library',JSON.stringify(saved));
      note(!stored?'이번 화면에서만 적용됩니다.':adding?'보관함에 저장했습니다.':'보관함에서 뺐습니다.');
      pin.setAttribute('aria-pressed',String(adding));
    });
    pin.setAttribute('aria-pressed',String(saved.some(x=>match(x,it))));
    line.append(make('span','',journal),pin);
    cover.append(meta,make('h2','',title(it)),line);panel.append(cover);
    const count=$$('#self-check .quiz',host).length;
    if(count){
      const review=make('div','me-review'),label=make('div','');
      label.append(make('strong','','이 회차의 문제 '+count+'개'),make('span','','읽은 내용을 스스로 확인해 보세요.'));
      review.append(label,button('복습하기',null,()=>reviewTab('#self-check'),'me-review-button'));panel.append(review);
    }
    const tabs=make('nav','me-pages');tabs.setAttribute('aria-label','논문 읽기 순서');
    const names={'임상 질문':'요약','환자군·연구 설계':'연구 설계','주요 결과 그래프':'주요 결과','부작용·한계':'한계','국내 적용':'국내 적용','복습 문제':'복습'};
    btns.forEach((b,n)=>{const label=Array.from(b.childNodes).filter(x=>x.nodeType===3).map(x=>x.textContent).join('').trim();const tab=button(names[label]||label||String(n+1),null,()=>showPage(it,n),'me-step');tab.dataset.n=n;tabs.append(tab)});
    panel.append(tabs);
    if(it.dataset.kind==='paper')panel.append(evidence(it));
    const lead=!$('.v3-lead',it)&&$('.item-summary',it)?.textContent?.trim();
    if(lead){const overview=make('div','me-lead');overview.append(make('h3','','한눈에 보는 결론'),make('p','',lead));panel.append(overview)}
    blocks.prepend(panel);it.classList.add('me-ready');
  }
  function sync(){
    const it=current(),dt=date(),nav=$('.specialty-nav');
    if(!nav||!dt){root.classList.remove('me');arrangeDates(false);return}
    const count=$$('details.item',host).length;
    const wd='일월화수목금토'[new Date(dt+'T12:00:00+09:00').getUTCDay()];
    const today=new Date(Date.now()+32400000).toISOString().slice(0,10);
    write(calendar,dt.replaceAll('-','.')+' '+wd+'요일'+(innerWidth<480?'\n':' · ')+count+'편'+(dt===today?'':' · 지난 호')+'  ▾');
    const pl=$('.pl-top'),sample=$('.podcast-listen .pl-meta')?.textContent||$('.podcast-listen')?.textContent||'';
    const time=sample.match(/(?:전체\s*|총\s*)(\d+:\d+)/)?.[1];
    const retry=$('.podcast-no button');
    const playing=pl?.classList.contains('is-playing');
    write(length,retry?'음원 재시도':playing?'멈춤':time||'듣기');
    listen.setAttribute('aria-label',retry?'음원만 다시 시도':playing?'재생 일시정지':'이 회차 듣기');
    listen.hidden=!pl&&!$('.podcast-no button')&&!$('.podcast-listen [data-pl-play]');
    if(it)article(it);
    const cur=it?$('.v4-toc [aria-current="true"]',it)?.dataset.v4Go:null;
    if(it&&cur!=null){
      for(const b of $$('.me-step',it))b.setAttribute('aria-pressed',String(b.dataset.n===cur));
      for(const node of $$('.me-lead,.me-evidence,.me-review',it))node.hidden=cur!=='0';
      const tab=$('.me-step[aria-pressed="true"]',it);if(tab&&tab.dataset.n!==it.dataset.meStep){it.dataset.meStep=tab.dataset.n;const row=tab.parentElement;if(tab.offsetLeft+tab.offsetWidth>row.scrollLeft+row.clientWidth||tab.offsetLeft<row.scrollLeft)row.scrollLeft=Math.max(0,tab.offsetLeft-8)}
    }
    navButtons.forEach((b,i)=>b.classList.toggle('active',it?(/결과|치료/.test($('.v4-toc [aria-current=true]',it)?.textContent||'')?i===1:i===0):i===2));
    root.classList.toggle('me',!!(it?.classList.contains('me-ready')||$('.learning-grid.v3-on')));
    arrangeDates(root.classList.contains('me'));
  }
  let frame=0;function later(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;sync()})}
  new MutationObserver(later).observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','data-briefing-date','open']});
  document.addEventListener('click',later);document.addEventListener('play',later,true);document.addEventListener('pause',later,true);
  window.addEventListener('hashchange',later);window.addEventListener('resize',later);sync();
})();
