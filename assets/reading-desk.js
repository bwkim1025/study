// Enhance rendered studies without changing article text, answers or the audio player.
(() => {
  'use strict';
  const content = document.getElementById('content');
  if (!content) return;
  const make = (name, cls, text) => {
    const el = document.createElement(name);
    el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const button = (cls, text) => {
    const b = make('button', cls, text);
    b.type = 'button';
    return b;
  };
  const pad = n => String(n).padStart(2, '0');
  const date = () => content.dataset.briefingDate || '';
  const icon = d => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const p = document.createElementNS(svg.namespaceURI,'path');
    p.setAttribute('d', d);
    svg.append(p);
    return svg;
  };
  const pin = 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z';
  const chart = 'M4 20h16M6 16v-4m6 4V5m6 11V9';
  const marks = [
    'M5 4h-2v5a5 5 0 0 0 10 0V4h-2M8 14v2a5 5 0 0 0 10 0v-4M16 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    'M2 12h5l3-8 4 16 3-8h5', 'M12 21C2 14 1 9 4 6c2-2 5-2 8 1 3-3 6-3 8-1 3 3 2 8-8 15Z',
    'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z'
  ];
  // The deck reveals its active link before our glyphs change the widths.
  // Adjust only the horizontal strip, never the article's reading position.
  function revealActive(nav) {
    const link = nav.querySelector('a[aria-current="true"]');
    if (!link || !nav.isConnected || nav.scrollWidth <= nav.clientWidth) return;
    const box = nav.getBoundingClientRect(), active = link.getBoundingClientRect();
    if (active.left < box.left) nav.scrollLeft += active.left - box.left - 12;
    else if (active.right > box.right) nav.scrollLeft += active.right - box.right + 12;
  }
  function decorateNav(nav) {
    if (!nav) return;
    let changed = false;
    Array.from(nav.querySelectorAll('a')).forEach((a,i) => {
      if (a.querySelector('.rd-glyph')) return;
      changed = true;
      const name = a.getAttribute('href');
      const idx = name==='#self-check' ? 4 : name==='#recall-card' ? 5 : i%4;
      const el = make('span','rd-glyph rd-tone-'+idx);
      el.setAttribute('aria-hidden','true');
      el.append(icon([...marks,'M4 12l5 5L20 6',pin][idx]));
      a.prepend(el);
    });
    if (changed) {
      revealActive(nav);
      document.fonts?.ready.then(() => revealActive(nav));
    }
  }
  window.addEventListener('resize', () => document.querySelectorAll('.specialty-nav').forEach(revealActive));
  // Only add a bar where the manuscript explicitly supplies both values.
  function scores(block) {
    if (block.dataset.rdScore) return;
    const table = block.querySelector('table');
    if (!table) return;
    const cols = Array.from(table.querySelectorAll('thead th'), e => e.textContent.trim());
    const value = cols.indexOf('점수'), max = cols.indexOf('배점');
    if (max<0 || value<0) return;
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    const pairs = rows.map(row => {
      const cap = row.cells[max]?.textContent.trim(), raw = row.cells[value]?.textContent.trim();
      if (!/^\d+$/.test(raw) || !/^\d+$/.test(cap) || Number(cap)<=0 || Number(raw)>Number(cap)) return null;
      return {el:row.cells[value], pct:100*Number(raw)/Number(cap)};
    });
    if (!pairs.length || pairs.some(x=>!x)) return;
    block.dataset.rdScore='yes';
    for (const {el,pct} of pairs) {
      const track=make('span','rd-meter'), fill=make('i','');
      track.setAttribute('aria-hidden','true');
      fill.style.width=pct+'%';
      track.append(fill);
      el.append(track);
    }
    block.querySelector('h4')?.prepend(icon(chart));
  }
  function enhanceRecall(el) {
    const list=el.querySelector('ul');
    if (!list || el.dataset.rdReady) return;
    const notes=Array.from(list.children).filter(n=>n.tagName==='LI');
    if (!notes.length) return;
    el.dataset.rdReady='yes';
    const summary=el.querySelector('summary small');
    if (summary) summary.textContent=notes.length+'개';
    const tools=make('div','rd-tools'), all=button('rd-all','전체'), saved=button('rd-saved','다시 볼 것');
    tools.setAttribute('role','group');
    tools.setAttribute('aria-label','복습 항목 선택');
    const empty=make('p','rd-empty','오른쪽 책갈피를 누르면 이곳에 모아 볼 수 있어요.');
    const status=make('span','rd-status');
    status.setAttribute('role','status');
    const chosen=new Set();
    const saveButtons=[];
    let filtered=false;
    function refresh(){
      saved.textContent='다시 볼 것 '+chosen.size;
      all.setAttribute('aria-pressed',String(!filtered));
      saved.setAttribute('aria-pressed',String(filtered));
      notes.forEach((n,i)=>{
        n.hidden=filtered && !chosen.has(i);
        saveButtons[i].setAttribute('aria-pressed',String(chosen.has(i)));
      });
      empty.hidden=!filtered || chosen.size>0;
    }
    for (const [i,n] of notes.entries()) {
      const original=n.textContent.trim();
      const marker=make('span','rd-note-no');
      marker.dataset.number=pad(i+1);
      marker.setAttribute('aria-hidden','true');
      const b=button('rd-pin');
      b.setAttribute('aria-label', (i+1)+'번 복습 항목 책갈피');
      b.append(icon(pin));
      const body=make('div','rd-note-body');
      const first=n.firstChild;
      if (first?.nodeType===3) {
        const pos=first.data.indexOf(': ');
        if(pos>=2 && pos<=52 && !first.data.slice(0,pos).includes('://')) {
          const lead=first.splitText(pos+2);
          const strong=make('strong','rd-lead');
          strong.append(first);
          n.insertBefore(strong,lead);
        }
      }
      while(n.firstChild)body.append(n.firstChild);
      n.append(marker,body,b);
      saveButtons.push(b);
      // Keep the manuscript itself out of local storage. An edited line gets a new key.
      let fingerprint=2166136261;
      for (let j=0;j<original.length;j++) fingerprint=Math.imul(fingerprint^original.charCodeAt(j),16777619);
      const key='study.recall.v1.'+date()+'.'+i+'.'+(fingerprint>>>0).toString(36);
      try { if (date() && localStorage.getItem(key)==='1') chosen.add(i); } catch {}
      b.addEventListener('click',()=>{
        const had=chosen.has(i);
        if(had)chosen.delete(i);else chosen.add(i);
        try {
          if(!date())throw Error('undated');
          if(had)localStorage.removeItem(key);else localStorage.setItem(key,'1');
          status.textContent='';
        }catch{status.textContent='이 화면에서만 표시됩니다.';}
        refresh();
        if(filtered && had) saved.focus({preventScroll:true});
      });
    }
    all.onclick=()=>{filtered=false;refresh();};
    saved.onclick=()=>{filtered=true;refresh();};
    tools.append(all,saved,status);
    list.before(tools,empty);
    refresh();
  }
  const seen=new WeakSet();
  function enhance(){
    document.querySelectorAll('.specialty-nav').forEach(decorateNav);
    const review=content.querySelector('#recall-card .recall');
    if (review) enhanceRecall(review);
    for(const head of content.querySelectorAll('.sp-head, .review-section .section-heading')){
      if(seen.has(head))continue;
      seen.add(head);
      const stamp = make('span','rd-edition');
      if (/^\d{4}-\d{2}-\d{2}$/.test(date())) stamp.textContent=date().slice(5).replace('-',' / ')+' 발행';
      if (stamp.textContent && head.closest('.review-section')) head.append(stamp);
    }
    for(const b of content.querySelectorAll('[data-v3-sec="중요도 점수"]')) scores(b);
  }
  let frame=0;
  const later=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;enhance();});};
  new MutationObserver(later).observe(content,{childList:true,subtree:true});
  enhance();
})();
