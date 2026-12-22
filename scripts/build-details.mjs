import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {illustrate} from './illustrate.mjs';
const stories=JSON.parse(await readFile(new URL('./stories.json',import.meta.url)));
export async function buildDetails(dir,ids,mobileAsset,houseNumber,edit){
 const progress=JSON.parse(await readFile(new URL('assets/jh39/progress/manifest.json',dir))).items;
 const pages={},dialogs=[];
 const {inquiryHTML}=await import(new URL('project-inquiry.mjs',dir));
 const {names}=await import(new URL('models.mjs',dir));
 const marks=JSON.parse(await readFile(new URL('./study-marks.json',import.meta.url)));
 for(const id of ids){
  if([0,9,12,18,19,26,29,44].includes(id))continue;
  const k=id===51?'PDG':String(houseNumber(id)).padStart(2,'0'),s=stories[k],asset=mobileAsset(id);
  assert(s&&s.body&&s.name&&asset===(k==='PDG'?'mobile-pdg-mosque':'mobile-jh'+k));
  await illustrate(dir,asset);
  const mosque=k==='PDG',label=mosque?'jou.mosque':'jou.house '+k;
  const slug=names[id].toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const img=(src,caption,w=1200,h=1050)=>`<img alt="${s.name} — ${caption}" loading="lazy" width="${w}" height="${h}" decoding="async" draggable="false" src="assets/${src}"/>`;
  const model=(suffix,caption)=>img(asset+'-'+suffix+'.png',caption+' · Model illustration');
  const front=model('front','Front elevation');
  const renders=[];
  for(const [i,caption] of (s.images||[]).entries()){
   const file='study-'+k+'-'+i+'.webp';
   const data=await readFile(new URL('../project-renders/'+file,import.meta.url));
   assert.equal(data.toString('ascii',8,12),'WEBP');
   await writeFile(new URL('assets/'+file,dir),data);
   const tag=data.toString('ascii',12,16);
   const size=tag==='VP8 '?[data.readUInt16LE(26)&16383,data.readUInt16LE(28)&16383]:
    tag==='VP8X'?[1+data.readUIntLE(24,3),1+data.readUIntLE(27,3)]:[1200,900];
   renders.push(img(file,caption+' · Design visualisation',...size));
  }
  const {icon,concept,type,land}=marks[k];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 70"><path fill="#a6a8aa" fill-rule="evenodd" d="${icon[0]}"/><path fill="none" stroke="#a6a8aa" stroke-width="3" d="${icon[1]}"/></svg>`;
  await writeFile(new URL('assets/'+asset+'-symbol.svg',dir),svg);
  const heading=`<header class="editorial-heading"><img class="editorial-symbol" alt="" loading="lazy" src="assets/${asset}-symbol.svg"/><h1 id="study-title-${id}">${s.name}</h1><p>${label}</p></header>`;
  const facts=['Project Type : '+type,s.area&&'Location : '+s.area,land&&'Land : '+land+' sqm','Concept : '+concept].filter(Boolean).join('<br/>');
  const gallery=[model('left','Left perspective'),model('upper','Aerial perspective'),model('side','Right perspective')];
  const ribbon=`<section class="project-ribbon" aria-label="${s.name} model views"><p class="study-caption">Design studies · 3D model</p><div class="project-ribbon-track" tabindex="0" aria-label="Model views — swipe or use arrows">${gallery.map(image=>'<figure class="project-ribbon-item">'+image+'</figure>').join('')}</div><div class="project-ribbon-controls"></div></section>`;
  const story=`<p>${s.body}</p>`;
  const extra=renders.length?`<section class="editorial-section editorial-pair">${front}<div>${story}</div></section>`:`<section class="editorial-section study-story">${story}</section>`;
  const intro=mosque?`<figure class="study-wide">${renders[0]}</figure>${heading}<section class="editorial-section editorial-pair"><p class="project-facts">${facts}</p><p>${s.note}</p></section>`:
  `${heading}<section class="editorial-section editorial-pair editorial-intro">${renders[0]||front}<div><p class="project-facts">${facts}</p><p>${s.note}</p></div></section>`;
  const photo=renders[1]?`<figure class="editorial-section editorial-full">${renders[1]}<figcaption>${s.images[1]} · Design visualisation</figcaption></figure>`:'';
  const site=k==='39'?'<section class="editorial-section"><p>Site progress</p><div class="study-progress">'+progress.map(item=>'<img loading="lazy" alt="'+item.alt+'" src="'+item.src+'">').join('')+'</div></section>':'';
  dialogs.push(`<dialog id="study-${id}" class="project-page editorial-project project-fullpage study-page" aria-labelledby="study-title-${id}"><button class="close project-close" aria-label="Close ${s.name}">×</button><article class="project-scroll" tabindex="0" aria-label="${s.name} project story"><div class="editorial-content">${intro}${ribbon}${extra}${photo}${site}</div></article>${inquiryHTML({name:s.name,path:'/#project/'+slug})}</dialog>`);
  pages[id]={name:s.name,summary:s.note.split('. ')[0].replace(/\.$/,'')+'.'};
 }
 assert.equal(dialogs.length,42);
 await writeFile(new URL('studies.mjs',dir),`export const studies=${JSON.stringify(pages)};
export function openStudy(id){
 const panel=document.getElementById('study-'+id);
 panel.showModal();panel.querySelector('.project-scroll').scrollTop=0;panel.querySelector('.project-ribbon-track').scrollLeft=0;
}`);
 await writeFile(new URL('studies.css',dir),await readFile(new URL('./studies.css',import.meta.url)));
 await edit('index.html',s=>{
  assert(s.includes('<dialog id="detail">'));
  return s.replace('</head>','<link rel="stylesheet" href="studies.css?v=207"></head>')
   .replace(/<dialog id="detail">[\s\S]*?<\/dialog>/,()=>dialogs.join('\n'));
 });
 await edit('app.mjs',s=>{
  const a=s.indexOf('function openProjectDetailsContent(){'),b=s.indexOf('if(!front){openHouse(current);return;}',a),c=s.indexOf("$('detailNumber').textContent",b),d=s.indexOf('const projectSlugs=',c);
  assert(a>0&&b>a&&c>b&&d>c);
  return "import {openStudy,studies} from './studies.mjs?v=207';\n"+
   (s.slice(0,a)+'function openProjectDetailsContent(){if(front&&studies[current])return openStudy(current);'+s.slice(b,c)+'}\n'+s.slice(d))
   .replaceAll('description(current)','(studies[current]?.summary||description(current))')
   .replace("current===51?'':current===44?'Commercial Project'", "current===51?'Religious Architecture':current===44?'Commercial Project'");
 });
}
