(() => {
  'use strict';
  const D=window.PORTAL_DATA, T=window.PORTAL_THEMES;
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arrow='<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-5-5 5 5-5 5"/></svg>';
  const names={party:'党务体系',government:'政府体系',parliament:'议会体系'};
  const sectors=['全部领域','中枢','对外','生产','民生','司法','国防'];
  const params=new URLSearchParams(location.search);
  const isDirectory=document.body.classList.contains('layout-b');
  const defaults={branch:isDirectory?'government':'all',sector:'全部领域',q:'',page:1,parent:'',selected:isDirectory?'government':''};
  const s={...defaults,branch:params.get('branch')||defaults.branch,sector:params.get('sector')||defaults.sector,q:params.get('q')||'',page:Math.max(1,Number(params.get('page'))||1),parent:params.get('parent')||'',selected:params.get('org')||defaults.selected,theme:params.get('theme')||document.body.dataset.theme,size:6};
  if(!['all',...Object.keys(names)].includes(s.branch))s.branch=defaults.branch;
  if(!sectors.includes(s.sector))s.sector='全部领域';
  if(!D.some(d=>d.id===s.parent))s.parent='';
  if(!D.some(d=>d.id===s.selected))s.selected=defaults.selected;
  let previousFocus=null;
  const org=id=>D.find(d=>d.id===id);
  const parentName=d=>org(d.parent)?.name||'国家最高机关 · 三者平级';
  function sync(){
    const p=new URLSearchParams();
    p.set('theme',s.theme);
    if(s.branch!==defaults.branch)p.set('branch',s.branch);
    if(s.sector!=='全部领域')p.set('sector',s.sector);
    if(s.q)p.set('q',s.q);
    if(s.page>1)p.set('page',s.page);
    if(s.parent)p.set('parent',s.parent);
    if(s.selected&&s.selected!==defaults.selected)p.set('org',s.selected);
    if(params.get('embed'))p.set('embed','1');
    try{history.replaceState(null,'',location.pathname+'?'+p+location.hash);}catch{}
  }
  function theme(id){
    const t=T.find(t=>t.id===id)||T[0];s.theme=t.id;
    for(const [key,value]of Object.entries(t))if(typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value))document.documentElement.style.setProperty('--'+key.replaceAll('_','-'),value);
    $$('[data-theme-button]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeButton===t.id)));
    $('#theme-label').textContent=t.name;
    $$('[data-layout-link]').forEach(a=>{a.href=a.dataset.layoutLink+'?theme='+t.id;});
    sync();
  }
  function rows(){
    const q=s.q.trim().toLowerCase();
    return D.filter(d=>(s.branch==='all'||d.branch===s.branch)&&(s.sector==='全部领域'||d.sector===s.sector)&&(!s.parent||d.parent===s.parent)&&(!q||[d.name,d.short,d.alias,d.duty,parentName(d)].join(' ').toLowerCase().includes(q)));
  }
  function detailMarkup(d){
    const children=D.filter(c=>c.parent===d.id);
    return `<div class="eyebrow">INSTITUTION PROFILE / 机构概况</div><h2 id="detail-title">${esc(d.name)}</h2><div class="detail-meta">所属体系　${names[d.branch]}<br>直接上级　${esc(parentName(d))}${d.alias?'<br>对外称呼　'+esc(d.alias):''}</div><h3>主要职责</h3><p>${esc(d.duty)}</p>${d.parent?'<button type="button" class="parent-link" data-org="'+d.parent+'">查看上级机关 →</button>':''}<h3>直属机构${children.length?' · '+children.length:''}</h3>${children.length?children.map(c=>`<button type="button" class="detail-child" data-org="${c.id}">${esc(c.name)} →</button>`).join(''):'<p>现有设定稿未列出下属机构。</p>'}${d.id==='party-law'?'<h3>统协关系</h3><p>统协公共安全、国家安全、司法、检察诸机关；相关政府机关仍按原有隶属关系展示。</p>':''}<p class="detail-source">内容来源：《文明-天华帝国-国家机构》设定稿。正式名称与职掌按原稿展示。</p>`;
  }
  function selectOrg(id,scroll=true){
    const d=org(id);if(!d)return;s.selected=id;
    $('#detail-content').innerHTML=detailMarkup(d);
    if(isDirectory){
      $$('#org-list .org-row').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.org===id)));
      if(scroll&&matchMedia('(max-width:960px)').matches)$('#inspector').scrollIntoView({behavior:'smooth'});
    }else{
      const dialog=$('#detail-dialog');
      if(!dialog.open){previousFocus=document.activeElement;dialog.showModal();}else{dialog.scrollTop=0;}
    }
    sync();
  }
  function render(){
    const r=rows(),pages=Math.max(1,Math.ceil(r.length/s.size));s.page=Math.min(s.page,pages);
    if(isDirectory&&!r.some(d=>d.id===s.selected)){
      s.selected=r[0]?.id||'';
      $('#detail-content').innerHTML=s.selected?detailMarkup(org(s.selected)):'<div class="empty"><h3>请选择机构</h3><p>更换搜索条件后，在结果中选择机构查阅详情。</p></div>';
    }
    $('#result-count').innerHTML=`共 <strong>${r.length}</strong> 个机构`;
    $('#scope-title').textContent=s.parent?org(s.parent).name+' · 直属机构':s.branch==='all'?'全部体系':names[s.branch];
    $$('[data-branch]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.branch===s.branch)));
    $$('.tree-children [data-parent]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.parent===s.parent)));
    $$('.sector-chips').forEach(box=>{box.innerHTML=sectors.map(k=>`<button type="button" data-sector="${k}" aria-pressed="${k===s.sector}">${k}</button>`).join('');});
    if($('#active-scope'))$('#active-scope').innerHTML=`<span>当前范围</span><span class="tag">${esc(s.parent?org(s.parent).name+' · 直属':s.branch==='all'?'全部机构':names[s.branch])}</span>${s.q||s.parent||s.branch!==defaults.branch||s.sector!=='全部领域'?'<button type="button" data-reset>清除条件 ×</button>':''}`;
    $('#org-list').innerHTML=r.slice((s.page-1)*s.size,s.page*s.size).map(d=>`<button class="org-row" type="button" data-org="${d.id}" ${isDirectory?'aria-pressed="'+(s.selected===d.id)+'"':''}><div><h3>${esc(d.name)}</h3><p>${esc(d.duty)}</p><small><span class="tag">${names[d.branch]}</span>${d.parent?'上级：'+esc(parentName(d)):'国家最高机关 · 平级'}</small></div>${arrow}</button>`).join('')||'<div class="empty"><h3>没有找到匹配机构</h3><p>请更换关键词，或清除条件后重新查找。</p><button type="button" data-reset>清除筛选</button></div>';
    const start=Math.max(1,Math.min(s.page-2,pages-4)),nums=Array.from({length:Math.min(5,pages)},(_,i)=>start+i);
    $('#page-summary').textContent=`第 ${s.page} / ${pages} 页 · 每页 ${s.size} 条`;
    $('#page-buttons').innerHTML=`<button type="button" data-page="${s.page-1}" ${s.page===1?'disabled':''} aria-label="上一页">←</button>`+nums.map(n=>`<button type="button" data-page="${n}" class="${n===s.page?'current':''}" ${n===s.page?'aria-current="page"':''}>${n}</button>`).join('')+`<button type="button" data-page="${s.page+1}" ${s.page===pages?'disabled':''} aria-label="下一页">→</button>`;
    sync();
  }
  function setQuery(value,global=false){
    s.q=value;s.page=1;if(global){s.branch='all';s.parent='';s.sector='全部领域';}
    $$('.query-input').forEach(i=>{if(i.value!==value)i.value=value;});render();
  }
  function reset(){Object.assign(s,{branch:defaults.branch,sector:'全部领域',q:'',page:1,parent:''});$$('.query-input').forEach(i=>i.value='');render();}
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.themeButton)theme(b.dataset.themeButton);
    if(b.dataset.org)selectOrg(b.dataset.org);
    if(b.dataset.branch){s.branch=b.dataset.branch;s.parent='';s.sector='全部领域';s.page=1;render();}
    if(b.dataset.parent){const d=org(b.dataset.parent);if(d){s.parent=d.id;s.branch=d.branch;s.q='';s.sector='全部领域';s.page=1;$$('.query-input').forEach(i=>i.value='');render();}}
    if(b.dataset.sector){s.sector=b.dataset.sector;s.page=1;render();}
    if(b.dataset.page&&!b.disabled){s.page=Number(b.dataset.page);render();$('#directory').scrollIntoView({behavior:'smooth'});}
    if(b.hasAttribute('data-reset'))reset();
    if(b.dataset.topic){setQuery(b.dataset.topic,true);$('#directory').scrollIntoView({behavior:'smooth'});}
    if(b.hasAttribute('data-close'))$('#detail-dialog').close();
  });
  $$('.query-input').forEach(i=>{i.value=s.q;if(i.dataset.live!==undefined)i.addEventListener('input',e=>setQuery(e.target.value));});
  $$('form[data-search-form]').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();setQuery(f.querySelector('input').value,true);$('#directory').scrollIntoView({behavior:'smooth'});}));
  $('#page-size').addEventListener('change',e=>{s.size=Number(e.target.value);s.page=1;render();});
  if(!isDirectory){const dialog=$('#detail-dialog');dialog.addEventListener('close',()=>{s.selected='';sync();if(previousFocus?.isConnected)previousFocus.focus();});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});}
  $$('[data-total-count]').forEach(el=>el.textContent=D.length);
  theme(s.theme);render();
  if(s.selected)selectOrg(s.selected,false);
  if(params.get('embed')){$('.demo-bar').hidden=true;document.documentElement.style.scrollPaddingTop='24px';}
})();
