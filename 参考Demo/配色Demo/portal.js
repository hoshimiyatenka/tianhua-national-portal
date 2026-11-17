(() => {
  'use strict';
  const D = window.PORTAL_DATA;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arrow = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h15m-5-5 5 5-5 5"/></svg>';
  const branches = {party:'党务体系',government:'政府体系',parliament:'议会体系'};
  const params = new URLSearchParams(location.search);
  const state = {branch:params.get('branch') || 'all',sector:params.get('sector') || '全部领域',query:params.get('q') || '',page:Math.max(1,Number(params.get('page')) || 1),size:6};
  if (!['all',...Object.keys(branches)].includes(state.branch)) state.branch='all';
  const sectors = ['全部领域','中枢','对外','生产','民生','司法','国防'];
  if (!sectors.includes(state.sector)) state.sector='全部领域';
  let active = null;
  let scrollOrigin = null;
  const parentName = org => D.find(d=>d.id===org.parent)?.name || '国家最高机关 · 三者平级';
  function filtered(){
    const q=state.query.trim().toLowerCase();
    return D.filter(d=>(state.branch==='all'||d.branch===state.branch)&&(state.sector==='全部领域'||d.sector===state.sector)&&(!q||[d.name,d.short,d.duty,d.alias||'',parentName(d)].join(' ').toLowerCase().includes(q)));
  }
  function syncUrl(){
    const p=new URLSearchParams();
    if(state.branch!=='all')p.set('branch',state.branch);
    if(state.sector!=='全部领域')p.set('sector',state.sector);
    if(state.query)p.set('q',state.query);
    if(state.page>1)p.set('page',state.page);
    if(active)p.set('org',active.id);
    if(params.get('embed'))p.set('embed','1');
    try{history.replaceState(null,'',location.pathname+(p.size?'?'+p:'')+location.hash);}catch{}
  }
  function render(){
    const rows=filtered();
    const pages=Math.max(1,Math.ceil(rows.length/state.size));
    state.page=Math.min(state.page,pages);
    $('#result-count').innerHTML=`共 <strong>${rows.length}</strong> 个机构`;
    $('#scope-label').textContent=state.branch==='all'?'全部体系':branches[state.branch];
    $$('[data-branch]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.branch===state.branch)));
    $('#sector-list').innerHTML=sectors.map(s=>`<button type="button" data-sector="${s}" aria-pressed="${s===state.sector}">${s}<small>${D.filter(d=>(state.branch==='all'||d.branch===state.branch)&&(s==='全部领域'||d.sector===s)).length}</small></button>`).join('');
    $('#org-list').innerHTML=rows.slice((state.page-1)*state.size,state.page*state.size).map(d=>`<button type="button" class="org-row" data-org="${d.id}"><div><h3>${escape(d.name)}</h3><p>${escape(d.duty)}</p><small><span class="tag">${branches[d.branch]}</span>${d.parent?'上级：'+escape(parentName(d)):'国家最高机关 · 平级'}</small></div>${arrow}</button>`).join('')||'<div class="empty"><strong>没有找到匹配机构</strong><p>试试机构名称、职责关键词，或清除筛选。</p><button type="button" data-reset>清除筛选</button></div>';
    $('#page-summary').textContent=`第 ${state.page} / ${pages} 页 · 每页 ${state.size} 条`;
    const start=Math.max(1,Math.min(state.page-2,pages-4));
    const numbers=Array.from({length:Math.min(5,pages)},(_,i)=>start+i);
    $('#page-buttons').innerHTML=`<button type="button" data-page="${state.page-1}" ${state.page===1?'disabled':''} aria-label="上一页">←</button>`+numbers.map(n=>`<button type="button" data-page="${n}" class="${n===state.page?'current':''}" ${n===state.page?'aria-current="page"':''}>${n}</button>`).join('')+`<button type="button" data-page="${state.page+1}" ${state.page===pages?'disabled':''} aria-label="下一页">→</button>`;
    syncUrl();
  }
  function chooseBranch(value){state.branch=value;state.sector='全部领域';state.page=1;render();}
  function openOrg(id){
    const d=D.find(o=>o.id===id);if(!d)return;
    active=d;
    const children=D.filter(o=>o.parent===id);
    const extra=d.id==='party-law'?'<h3>统协关系</h3><p>统协公共安全、国家安全、司法、检察诸机关。相关政府机关的原有隶属关系保持不变。</p>':'';
    $('#dialog-content').innerHTML=`<span class="dialog-kicker">INSTITUTION PROFILE / 机构概况</span><h2 id="dialog-title">${escape(d.name)}</h2><div class="dialog-meta">所属体系　${branches[d.branch]}<br>直接上级　${escape(parentName(d))}${d.alias?'<br>对外称呼　'+escape(d.alias):''}</div><h3>主要职责</h3><p>${escape(d.duty)}</p><h3>直属机构${children.length?' · '+children.length:''}</h3>${children.length?children.map(c=>`<button class="child" type="button" data-org="${c.id}">${escape(c.name)} →</button>`).join(''):'<p>现有设定稿未列出下属机构。</p>'}${extra}<p class="dialog-source">内容来源：《文明-天华帝国-国家机构》设定稿。机构名称与职掌按原稿展示。</p>`;
    if(!$('#org-dialog').open){scrollOrigin=document.activeElement;$('#org-dialog').showModal();}else{$('#org-dialog').scrollTop=0;}
    syncUrl();
  }
  $('#directory-search').value=state.query;
  $('#hero-search-input').value=state.query;
  $('#hero-search').addEventListener('submit',e=>{e.preventDefault();state.query=$('#hero-search-input').value;state.page=1;state.branch='all';state.sector='全部领域';$('#directory-search').value=state.query;render();$('#directory').scrollIntoView({behavior:'smooth'});});
  $('#directory-search').addEventListener('input',e=>{state.query=e.target.value;$('#hero-search-input').value=state.query;state.page=1;render();});
  $$('[data-branch]').forEach(b=>b.addEventListener('click',()=>chooseBranch(b.dataset.branch)));
  $$('[data-root]').forEach(b=>b.addEventListener('click',()=>openOrg(b.dataset.root)));
  $('#page-size').addEventListener('change',e=>{state.size=Number(e.target.value);state.page=1;render();});
  document.addEventListener('click',e=>{
    const org=e.target.closest('[data-org]');if(org)openOrg(org.dataset.org);
    const sector=e.target.closest('[data-sector]');if(sector){state.sector=sector.dataset.sector;state.page=1;render();}
    const page=e.target.closest('[data-page]');if(page&&!page.disabled){state.page=Number(page.dataset.page);render();$('#directory').scrollIntoView({behavior:'smooth'});}
    if(e.target.closest('[data-reset]')){Object.assign(state,{branch:'all',sector:'全部领域',query:'',page:1});$('#directory-search').value='';$('#hero-search-input').value='';render();}
    const service=e.target.closest('[data-service]');if(service){state.branch='government';state.sector='全部领域';state.query=service.dataset.service;state.page=1;$('#directory-search').value=state.query;$('#hero-search-input').value=state.query;render();$('#directory').scrollIntoView({behavior:'smooth'});}
  });
  $('#dialog-close').addEventListener('click',()=>$('#org-dialog').close());
  $('#org-dialog').addEventListener('click',e=>{if(e.target===$('#org-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
  $('#org-dialog').addEventListener('close',()=>{active=null;syncUrl();scrollOrigin?.focus();});
  $('#access-button').addEventListener('click',()=>{const large=document.body.classList.toggle('font-large');$('#access-button').textContent=large?'标准字号':'大字阅读';$('#access-button').setAttribute('aria-pressed',String(large));});
  if(params.get('embed')){$('.theme-dock').hidden=true;document.body.classList.add('embedded');}
  $('#total-count').textContent=D.length;
  render();
  if(params.get('org'))openOrg(params.get('org'));
})();
