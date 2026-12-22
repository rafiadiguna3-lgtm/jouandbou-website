import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {illustrate} from './illustrate.mjs';
const data=async name=>JSON.parse(await readFile(new URL('./'+name,import.meta.url)));
const stories=await data('stories.json'),marks=await data('study-marks.json'),sources=await data('study-media.json');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

export async function buildDetails(dir,ids,mobileAsset,houseNumber,edit){
 const progress=JSON.parse(await readFile(new URL('assets/jh39/progress/manifest.json',dir))).items;
 const {inquiryHTML}=await import(new URL('project-inquiry.mjs',dir));
 const {projectSocialHTML}=await import(new URL('project-social.mjs',dir));
 const {names}=await import(new URL('models.mjs',dir));
 const pages={};
 const css=["style.css","about.css?v=96","explore-controls.css","residential-projects.css?v=73","about-responsive.css","project-motion.css?v=115","entry-refine.css?v=121","project-media.css?v=95","construction-project.css?v=87","jnb-interactions.css?v=92","project-fullpage.css?v=113","project-header-motion.css?v=111","contact-map-refine.css?v=112","house-callout.css?v=125","phone-landscape.css?v=125","bou.css?v=146","phone-intro.css?v=20261027-1","project-inquiry.css?v=3","phone-navigation.css?v=9","world-guide.css?v=3","project-tools.css?v=2","studies.css?v=209"];
 const motion=await readFile(new URL('project-motion.mjs',dir),'utf8');
 const gesture=motion.slice(motion.indexOf('// Pull down')).replace("dialog.project-page,dialog#detail","main.study-page")
 .replace('top:scroller.scrollTop<=1,bottom:scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-2','top:window.scrollY<=1,bottom:window.scrollY+innerHeight>=document.documentElement.scrollHeight-2')
 .replace('panel.close();','goBack();');
 assert(gesture.includes('goBack();')&&gesture.includes('window.scrollY'));
 const ribbon=await readFile(new URL('project-ribbon.mjs',dir),'utf8');
 const interactive=ribbon.replace('for(const ribbon of document.querySelectorAll(\'.project-ribbon,.slider\')){',"export function bindRibbon(){const clean=[];for(const ribbon of document.querySelectorAll('.study-page .project-ribbon')){")
 .replace('galleryArrows(ribbon,track);','clean.push(galleryArrows(ribbon,track));')
 .replace('new ResizeObserver(update).observe(track);','const ro=new ResizeObserver(update);ro.observe(track);clean.push(()=>ro.disconnect());')+'\nreturn ()=>clean.forEach(fn=>fn?.());}';
 assert(interactive.includes('function bindRibbon'));
 await writeFile(new URL('study-ribbon.mjs',dir),interactive);
 const navigation="const reduced=matchMedia('(prefers-reduced-motion: reduce)');\nexport function bindStudy(panel,goBack){\n const signal=new AbortController(),options={signal:signal.signal};\n const close=panel.querySelector('.project-close'),menu=document.querySelector('.detail-header-context #menu-toggle');\n close.onclick=goBack;if(!document.body.classList.contains('study-map'))menu.onclick=goBack;\n function sync(){close.hidden=getComputedStyle(menu).display!=='none'}\n sync();addEventListener('resize',sync,options);\n addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){e.preventDefault();goBack()}},{...options,capture:true});\n const back=panel.querySelector('.study-links a');\n back.onclick=e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();goBack()}};\n const disposeRibbon=bindRibbon(),disposePhotos=bindPhotos();\n GESTURE\n return ()=>{signal.abort();disposeRibbon();disposePhotos()};\n}\nif(document.body.classList.contains('study-document')){\n bindStudy(document.querySelector('.study-page'),()=>location.replace(document.querySelector('.study-links a').href));\n}\n".replace('GESTURE',gesture);
 await writeFile(new URL('study-navigation.mjs',dir),"import {bindRibbon} from './study-ribbon.mjs?v=209';import {bindPhotos} from './study-viewer.mjs?v=209';\n"+navigation);
 const viewer=await readFile(new URL('project-photo-viewer.mjs',dir),'utf8');
 assert(viewer.includes('dialog.project-page:not(.construction-project)'));
 await writeFile(new URL('study-viewer.mjs',dir),viewer.replace("const viewer=document.createElement","export function bindPhotos(){const viewer=document.createElement").replace('dialog.project-page:not(.construction-project)','main.study-page').replace('Open photograph:','View image:')+'\nreturn ()=>{if(viewer.open)viewer.close();viewer.remove()}}');
 for(const id of ids){
  if([0,9,12,18,19,26,29,44].includes(id))continue;
  const k=id===51?'PDG':String(houseNumber(id)).padStart(2,'0'),s=stories[k],asset=mobileAsset(id);
  assert(s&&s.body&&s.name&&asset===(k==='PDG'?'mobile-pdg-mosque':'mobile-jh'+k));
  await illustrate(dir,asset);
  const mosque=k==='PDG',label=mosque?'jou.mosque':'jou.house '+k;
  const slug=names[id].toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const path='/projects/'+(mosque?'pdg-mosque':'jh'+k)+'/';
  const {icon,concept,type,land}=marks[k];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 70"><path fill="#a6a8aa" fill-rule="evenodd" d="${icon[0]}"/><path fill="none" stroke="#a6a8aa" stroke-width="3" d="${icon[1]}"/></svg>`;
  await writeFile(new URL('assets/'+asset+'-symbol.svg',dir),svg);
  const heading=`<header class="editorial-heading"><img class="editorial-symbol" alt="" src="assets/${asset}-symbol.svg"/><h1>${escape(s.name)}</h1><p>${label}</p></header>`;
  const facts=['Project Type : '+type,s.area&&'Location : '+s.area,land&&'Land : '+land+' sqm','Concept : '+concept].filter(Boolean).map(escape).join('<br/>');
  const media=sources[k]||{},render=[],existing=[],process=[],thumbs=[];
  for(const [name,alt,group] of [...(s.images||[]).map((a,i)=>['study-'+k+'-'+i+'.webp',a+' · Design visualisation','render']),...(media.images||[])]){
   assert(/^[a-zA-Z0-9-]+\.webp$/.test(name));
   const buf=await readFile(new URL('../project-renders/'+name,import.meta.url));
   assert.equal(buf.toString('ascii',8,12),'WEBP');
   await writeFile(new URL('assets/'+name,dir),buf);
   const tag=buf.toString('ascii',12,16),[w,h]=tag==='VP8 '?[buf.readUInt16LE(26)&16383,buf.readUInt16LE(28)&16383]:
      tag==='VP8X'?[1+buf.readUIntLE(24,3),1+buf.readUIntLE(27,3)]:[1200,900];
   ({render,existing,process,thumbs})[group].push({name,alt,w,h});
  }
  const model=(a,alt)=>({name:asset+'-'+a+'.png',alt,w:1200,h:1050});
  const front=model('front','Front elevation · 3D model');
  const hero=render.shift()||front;
  const image=(m,priority=false)=>`<img alt="${escape(s.name+' — '+m.alt)}" fetchpriority="${priority?'high':'auto'}" loading="${priority?'eager':'lazy'}" width="${m.w}" height="${m.h}" decoding="async" draggable="false" src="assets/${m.name}"/>`;
  const intro=mosque?`<figure class="study-wide">${image(hero,true)}</figure>${heading}<section class="editorial-section editorial-pair"><p class="project-facts">${facts}</p><p>${escape(s.note)}</p></section>`:
   `${heading}<section class="editorial-section editorial-pair editorial-intro"><figure>${image(hero,true)}<figcaption class="study-caption">${escape(hero.alt)}</figcaption></figure><div><p class="project-facts">${facts}</p><p>${escape(s.note)}</p></div></section>`;
  function group(title,items){
   if(!items.length)return '';
   return `<section class="editorial-section"><h2>${title}</h2><div class="study-grid count-${items.length}">${items.map(m=>'<figure>'+image(m)+'<figcaption>'+escape(m.alt)+'</figcaption></figure>').join('')}</div></section>`;
  }
  const gallery=[model('left','Left perspective'),model('upper','Aerial perspective'),model('side','Right perspective')];
  const ribbon=`<section class="project-ribbon" aria-label="${s.name} model views"><h2>3D model</h2><div class="project-ribbon-track" tabindex="0" aria-label="Model views — swipe or use arrows">${gallery.map(m=>'<figure class="project-ribbon-item">'+image(m)+'</figure>').join('')}</div><div class="project-ribbon-controls"></div></section>`;
  const story=`<section class="editorial-section study-story"><h2>Design story</h2><div>${[media.story,s.body].filter(Boolean).map(p=>'<p>'+escape(p)+(p===s.body?projectSocialHTML():'')+'</p>').join('')}</div></section>`;
  const site=k==='39'?group('Site progress',progress.map(m=>({name:m.src.slice(7),alt:m.alt,w:900,h:1600}))):'';
  const canonical='https://www.jouandbou.com'+path;
  const back='/?model='+encodeURIComponent(slug)+'#projects';
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><base href="/"><title>${escape(s.name)} | jou and bou studio</title><meta name="description" content="${escape(s.note)}"><link rel="canonical" href="${canonical}"><meta property="og:image" content="https://www.jouandbou.com/assets/${hero.name}">
  <link href="https://fonts.googleapis.com/css2?family=Lato:wght@300;400;700&amp;family=Open+Sans:wght@400;600&amp;display=swap" rel="stylesheet">
  ${css.map(file=>'<link rel="stylesheet" href="'+file+'">').join('')}</head>
  <body class="study-document"><header class="detail-header-context detail-paper-header"><a aria-label="Jou and Bou home" class="brand" href="./"><img alt="" height="474" src="assets/about/header-mark.svg" width="474"/><span>jou and bou</span></a><button aria-label="Close project" aria-expanded="true" id="menu-toggle"><span></span><span></span><span></span></button></header>
  <main class="project-page editorial-project project-fullpage study-page"><button class="close project-close" aria-label="Close project"><span class="header-cross-line"></span><span class="header-cross-line"></span><span class="header-cross-line"></span></button><article class="project-scroll" aria-label="${escape(s.name)} project story"><div class="editorial-content">${intro}
  ${group('Existing',existing)}${story}${k==="12"?`<section class="editorial-section"><h2>Making room for a courtyard</h2><div class="design-sequence">${['The original rooms face a deep rear garden.','The extension takes up part of that garden.','An open courtyard brings air into the middle of the house.'].map((caption,i)=>`<figure><svg role="img" aria-label="${caption}" viewBox="0 0 320 210" xmlns="http://www.w3.org/2000/svg"><rect width="320" height="210" fill="#f4f4f1"/><path d="M22 160H298" stroke="#595c55"/><path d="M35 160V93L95 62L155 93V160" fill="#fff" stroke="#343532" stroke-width="1.7"/><path d="M155 158H286" stroke="#9ba989" stroke-width="4"/>${i?`<path d="M${i===1?155:198} 160V93H254V160Z" fill="#dadbd6" stroke="#343532" stroke-width="1.7"/>`:''}<g stroke="#758367" fill="#dce3d3"><path d="M274 160V130"/><circle cx="274" cy="125" r="12"/></g>${i===2?`<path d="M178 45V119Q178 133 162 133H105M114 126L104 133L114 140M168 114L178 123L188 114" fill="none" stroke="#608080" stroke-width="2.5"/><path d="M164 157Q161 137 175 156Q187 131 190 157" fill="#9ba989"/>`:''}</svg><figcaption>0${i+1} &nbsp; ${caption}</figcaption></figure>`).join('')}</div><p class="study-caption">Concept diagrams based on the renovation brief · Not to scale</p></section>`:""}${group('Design study',process)}${group('Design visualisation',render)}${thumbs.length?`<section class="editorial-section"><h2>SketchUp studies</h2><div class="sketch-options">${thumbs.map((m,i)=>image({...m,alt:m.alt+" "+(i+1)})).join("")}</div></section>`:""}${ribbon}${site}
  <div class="study-links"><a href="${back}">← Back to 3D</a><a href="/#projects">All projects</a></div></div></article>
  ${inquiryHTML({name:s.name,path})}</main>
  <script type="module" src="study-navigation.mjs?v=209"></script></body></html>`;
  const target=new URL(path.slice(1),dir);
  await mkdir(target,{recursive:true});await writeFile(new URL('index.html',target),html);
  pages[id]={path,slug,name:s.name,summary:s.note.split('. ')[0].replace(/\.$/,'')+'.'};
 }
 assert.equal(Object.keys(pages).length,42);
 assert.equal(new Set(Object.values(pages).map(p=>p.path)).size,42);
 await writeFile(new URL('studies.mjs',dir),'export const studies='+JSON.stringify(pages)+';');
 await writeFile(new URL('studies.css',dir),await readFile(new URL('./studies.css',import.meta.url)));
 await edit('index.html',s=>s.replace('</head>','<link rel="stylesheet" href="studies.css?v=209"></head>').replace(/<dialog id="detail">[\s\S]*?<\/dialog>/,''));
 await edit('app.mjs',s=>{
  const a=s.indexOf('function openProjectDetailsContent(){'),b=s.indexOf('if(!front){openHouse(current);return;}',a),c=s.indexOf("$('detailNumber').textContent",b),d=s.indexOf('const projectSlugs=',c);
  assert(a>0&&b>a&&c>b&&d>c);
  const out="import {studies} from './studies.mjs?v=209';\n"+s.slice(0,a)+'function openProjectDetailsContent(){'+s.slice(b,c)+'}\n'+s.slice(d);
  return out.replace("function mapVisible(){return ","function mapVisible(){return !document.body.classList.contains('study-map')&&")
   .replace("if(document.body.classList.contains('view-about')||","if(document.body.classList.contains('study-map')||document.body.classList.contains('view-about')||")
   .replace('function openProjectDetails(){',"$(\'more\').addEventListener(\'pointerenter\',()=>{if(front&&studies[current])import(\'./study-navigation.mjs?v=209\').catch(()=>{})});\nlet activeStudy=null,studyRequest=0,studyMenuClick;\nfunction closeStudy(){\n ++studyRequest;\n if(!activeStudy)return;\n const {node,dispose,title,header,menu}=activeStudy;\n activeStudy=null;dispose?.();node.remove();\n header.classList.remove('detail-header-context','detail-paper-header');\n menu.onclick=studyMenuClick;menu.setAttribute('aria-label','Toggle navigation');menu.setAttribute('aria-expanded','false');\n document.body.classList.remove('study-document','study-map');\n document.title=title;start();$('more').focus({preventScroll:true});\n}\nasync function showStudy(id,push=true){\n const item=studies[id],token=++studyRequest;\n try{\n  const [html,{bindStudy}]=await Promise.all([fetch(item.path).then(r=>{if(!r.ok)throw Error('project');return r.text()}),import('./study-navigation.mjs?v=209')]);\n  if(token!==studyRequest||!front||current!==id||document.querySelector('dialog[open]'))return;\n  const doc=new DOMParser().parseFromString(html,'text/html'),node=doc.querySelector('main.study-page');\n  if(!node)throw Error('content');\n  const header=document.querySelector('body>header'),menu=$('menu-toggle');\n  if(push)history.pushState({study:id},'',item.path);\n  studyMenuClick=menu.onclick;activeStudy={node,header,menu,title:document.title};\n  document.title=doc.title;\n  document.body.classList.add('study-document','study-map');\n  header.classList.add('detail-header-context','detail-paper-header');\n  menu.setAttribute('aria-label','Close project');menu.setAttribute('aria-expanded','true');\n  document.body.append(node);start();scrollTo(0,0);\n  activeStudy.dispose=bindStudy(node,()=>history.back());\n  node.querySelector('.study-links a:last-child').onclick=e=>{e.preventDefault();history.replaceState(null,'','/#projects');closeStudy();returnHome({overview:true})};\n  node.querySelector('.editorial-heading').tabIndex=-1;\n  node.querySelector('.editorial-heading').focus({preventScroll:true});\n }catch(e){closeStudy();location.replace(item.path)}\n}\naddEventListener('popstate',e=>{\n if(e.state?.study!=null&&studies[e.state.study]?.path===location.pathname){\n  if(!front||current!==e.state.study)openHouse(e.state.study);\n  showStudy(e.state.study,false);\n }else closeStudy();\n});\ndocument.addEventListener('click',e=>{\n if(!activeStudy)return;\n if(e.target.closest('#menu-toggle')){e.preventDefault();e.stopImmediatePropagation();history.back()}\n if(e.target.closest('header .brand')){e.preventDefault();e.stopImmediatePropagation();history.replaceState(null,'','/');closeStudy();returnHome({overview:true})}\n},true);\n"+'function openProjectDetails(){').replaceAll('description(current)','(studies[current]?.summary||description(current))')
   .replace('function openProjectDetails(){','function openProjectDetails(){if(front&&studies[current]){showStudy(current);return;}')
   .replace('if(!entry){for(const panel of projectPanels)', 'if(entry&&studies[entry[0]]){location.replace(studies[entry[0]].path);return;}if(!entry){for(const panel of projectPanels)')
   .replace('syncProjectRoute();mapGuide=',`syncProjectRoute();
    const returnSlug=new URLSearchParams(location.search).get('model');
    const match=Object.keys(studies).find(i=>studies[i].slug===returnSlug);
    if(match&&routeHash()==='#projects'){history.replaceState(null,'','/#projects');openHouse(Number(match));}
    mapGuide=`)
   .replace("current===51?'':current===44?'Commercial Project'", "current===51?'Religious Architecture':current===44?'Commercial Project'");
 });
}
