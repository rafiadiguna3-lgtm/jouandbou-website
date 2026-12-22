import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {illustrate} from './illustrate.mjs';
const data=async name=>JSON.parse(await readFile(new URL('./'+name,import.meta.url)));
const stories=await data('stories.json'),marks=await data('study-marks.json'),sources=await data('study-media.json');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

export async function buildDetails(dir,ids,mobileAsset,houseNumber,edit){
 const progress=JSON.parse(await readFile(new URL('assets/jh39/progress/manifest.json',dir))).items;
 const {inquiryHTML}=await import(new URL('project-inquiry.mjs',dir));
 const {names}=await import(new URL('models.mjs',dir));
 const pages={};
 const css=['style.css','residential-projects.css?v=73','project-media.css?v=95','project-fullpage.css?v=113','project-inquiry.css?v=3','studies.css?v=208'];
 const viewer=await readFile(new URL('project-photo-viewer.mjs',dir),'utf8');
 assert(viewer.includes('dialog.project-page:not(.construction-project)'));
 await writeFile(new URL('study-viewer.mjs',dir),viewer.replace('dialog.project-page:not(.construction-project)','main.study-page').replace('Open photograph:','View image:'));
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
  const image=(m,priority=false)=>`<img alt="${escape(s.name+' — '+m.alt)}" loading="${priority?'eager':'lazy'}" width="${m.w}" height="${m.h}" decoding="async" draggable="false" src="assets/${m.name}"/>`;
  const intro=mosque?`<figure class="study-wide">${image(hero,true)}</figure>${heading}<section class="editorial-section editorial-pair"><p class="project-facts">${facts}</p><p>${escape(s.note)}</p></section>`:
   `${heading}<section class="editorial-section editorial-pair editorial-intro"><figure>${image(hero,true)}<figcaption class="study-caption">${escape(hero.alt)}</figcaption></figure><div><p class="project-facts">${facts}</p><p>${escape(s.note)}</p></div></section>`;
  function group(title,items){
   if(!items.length)return '';
   return `<section class="editorial-section"><h2>${title}</h2><div class="study-grid count-${items.length}">${items.map(m=>'<figure>'+image(m)+'<figcaption>'+escape(m.alt)+'</figcaption></figure>').join('')}</div></section>`;
  }
  const gallery=[model('left','Left perspective'),model('upper','Aerial perspective'),model('side','Right perspective')];
  const ribbon=`<section class="project-ribbon" aria-label="${s.name} model views"><h2>3D model</h2><div class="project-ribbon-track" tabindex="0" aria-label="Model views — swipe or use arrows">${gallery.map(m=>'<figure class="project-ribbon-item">'+image(m)+'</figure>').join('')}</div><div class="project-ribbon-controls"></div></section>`;
  const story=`<section class="editorial-section study-story"><h2>Design story</h2><div>${[media.story,s.body].filter(Boolean).map(p=>'<p>'+escape(p)+'</p>').join('')}</div></section>`;
  const site=k==='39'?group('Site progress',progress.map(m=>({name:m.src.slice(7),alt:m.alt,w:900,h:1600}))):'';
  const canonical='https://www.jouandbou.com'+path;
  const back='/?model='+encodeURIComponent(slug)+'#projects';
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><base href="/"><title>${escape(s.name)} | jou and bou studio</title><meta name="description" content="${escape(s.note)}"><link rel="canonical" href="${canonical}"><meta property="og:image" content="https://www.jouandbou.com/assets/${hero.name}">
  <link href="https://fonts.googleapis.com/css2?family=Lato:wght@300;400;700&amp;family=Open+Sans:wght@400;600&amp;display=swap" rel="stylesheet">
  ${css.map(file=>'<link rel="stylesheet" href="'+file+'">').join('')}</head>
  <body class="study-document"><header class="studio-nav"><a class="brand" href="/" aria-label="Jou and Bou home"><img src="assets/about/header-mark.svg" alt=""><span>jou and bou</span></a><a class="study-close" aria-label="Back to 3D" href="${back}">×</a></header>
  <main class="project-page editorial-project project-fullpage study-page"><article class="project-scroll"><div class="editorial-content">${intro}
  ${group('Existing',existing)}${story}${group('Design study',process)}${group('Design visualisation',render)}${thumbs.length?`<section class="editorial-section"><h2>SketchUp studies</h2><div class="sketch-options">${thumbs.map((m,i)=>image({...m,alt:m.alt+" "+(i+1)})).join("")}</div></section>`:""}${ribbon}${site}
  <footer><a href="${back}">← Back to 3D</a><a href="/#projects">All projects</a></footer></div></article>
  ${inquiryHTML({name:s.name,path})}</main>
  <script type="module" src="project-ribbon.mjs?v=105"></script><script type="module" src="study-viewer.mjs?v=208"></script></body></html>`;
  const target=new URL(path.slice(1),dir);
  await mkdir(target,{recursive:true});await writeFile(new URL('index.html',target),html);
  pages[id]={path,slug,name:s.name,summary:s.note.split('. ')[0].replace(/\.$/,'')+'.'};
 }
 assert.equal(Object.keys(pages).length,42);
 assert.equal(new Set(Object.values(pages).map(p=>p.path)).size,42);
 await writeFile(new URL('studies.mjs',dir),'export const studies='+JSON.stringify(pages)+';');
 await writeFile(new URL('studies.css',dir),await readFile(new URL('./studies.css',import.meta.url)));
 await edit('index.html',s=>s.replace(/<dialog id="detail">[\s\S]*?<\/dialog>/,''));
 await edit('app.mjs',s=>{
  const a=s.indexOf('function openProjectDetailsContent(){'),b=s.indexOf('if(!front){openHouse(current);return;}',a),c=s.indexOf("$('detailNumber').textContent",b),d=s.indexOf('const projectSlugs=',c);
  assert(a>0&&b>a&&c>b&&d>c);
  const out="import {studies} from './studies.mjs?v=208';\n"+s.slice(0,a)+'function openProjectDetailsContent(){'+s.slice(b,c)+'}\n'+s.slice(d);
  return out.replaceAll('description(current)','(studies[current]?.summary||description(current))')
   .replace('function openProjectDetails(){','function openProjectDetails(){if(front&&studies[current]){location.assign(studies[current].path);return;}')
   .replace('if(!entry){for(const panel of projectPanels)', 'if(entry&&studies[entry[0]]){location.replace(studies[entry[0]].path);return;}if(!entry){for(const panel of projectPanels)')
   .replace('syncProjectRoute();mapGuide=',`syncProjectRoute();
    const returnSlug=new URLSearchParams(location.search).get('model');
    const match=Object.keys(studies).find(i=>studies[i].slug===returnSlug);
    if(match&&routeHash()==='#projects'){history.replaceState(null,'','/#projects');openHouse(Number(match));}
    mapGuide=`)
   .replace("current===51?'':current===44?'Commercial Project'", "current===51?'Religious Architecture':current===44?'Commercial Project'");
 });
}
