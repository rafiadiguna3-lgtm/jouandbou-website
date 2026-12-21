import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {illustrate} from './illustrate.mjs';
const stories=JSON.parse(await readFile(new URL('./stories.json',import.meta.url)));
export async function buildDetails(dir,ids,mobileAsset,houseNumber,edit){
 const progress=JSON.parse(await readFile(new URL('assets/jh39/progress/manifest.json',dir))).items;
 const pages={};
 for(const id of ids){
  if([0,9,12,18,19,26,29,44].includes(id))continue;
  const k=id===51?'PDG':String(houseNumber(id)).padStart(2,'0'),s=stories[k],asset=mobileAsset(id);
  assert(s&&s.body&&s.name&&asset===(k==='PDG'?'mobile-pdg-mosque':'mobile-jh'+k));
  await illustrate(dir,asset);
  const label=k==='PDG'?'Religious architecture':'Jou House '+k;
  const figure=(src,caption)=>`<figure><img src="assets/${src}" alt="${s.name} — ${caption}" decoding="async"><figcaption>${caption}</figcaption></figure>`;
  const front=figure(asset+'-front.png','Front elevation · Model illustration');
  const side=figure(asset+'-side.png','Three-quarter view · Model illustration');
  const renders=[];
  for(const [i,caption] of (s.images||[]).entries()){
   const file='study-'+k+'-'+i+'.webp';
   const data=await readFile(new URL('../project-renders/'+file,import.meta.url));
   assert.equal(data.toString('ascii',8,12),'WEBP');
   await writeFile(new URL('assets/'+file,dir),data);
   renders.push(figure(file,caption+' · Design visualisation'));
  }
  pages[id]={name:s.name,label,summary:(s.note||s.body).split('. ')[0]+'.',html:`
  <article class="study-body">
   <div class="study-lead"><div class="study-copy">
   <div class="study-label">${label}${s.area?' &nbsp; / &nbsp; '+s.area:''}</div>
   <h1 id="study-name">${s.name}</h1>
   <p>${s.note||s.body}</p></div>
   ${renders.shift()||front}</div>
   <div class="study-second">${renders.shift()||side}
   <div class="study-copy">${s.note?'<h2>Street elevation</h2><p>'+s.body+'</p>':''}
   ${s.images?.length?front:''}</div></div>
   ${k==='39'?'<h2>Site progress</h2><div class="study-progress">'+progress.map(item=>'<img loading="lazy" alt="'+item.alt+'" src="'+item.src+'">').join('')+'</div>':''}
   <div class="study-end"><button type="button" data-return>← Back to 3D</button><div data-inquiry></div></div>
  </article>`};
 }
 assert.equal(Object.keys(pages).length,42);
 await writeFile(new URL('studies.mjs',dir),`import {inquiryHTML} from './project-inquiry.mjs?v=4';
export const studies=${JSON.stringify(pages)};
export function openStudy(id,slug){
 const panel=document.getElementById('detail'),s=studies[id];
 panel.classList.add('study');panel.setAttribute('aria-labelledby','study-name');
 panel.querySelector('.study-content').innerHTML=s.html;
 panel.querySelector('[data-inquiry]').innerHTML=inquiryHTML({name:s.name,path:'/#project/'+slug});
 panel.querySelector('[data-return]').onclick=()=>panel.close();
 panel.showModal();panel.scrollTop=0;
}`);
 await writeFile(new URL('studies.css',dir),await readFile(new URL('./studies.css',import.meta.url)));
 await edit('index.html',s=>s.replace('</head>','<link rel="stylesheet" href="studies.css?v=206"></head>')
 .replace(/(<dialog id="detail">[\s\S]*?<\/button>)[\s\S]*?<\/dialog>/,'$1<div class="study-content"></div></dialog>'));
 await edit('app.mjs',s=>{
  const a=s.indexOf('function openProjectDetailsContent(){'),b=s.indexOf('if(!front){openHouse(current);return;}',a),c=s.indexOf("$('detailNumber').textContent",b),d=s.indexOf('const projectSlugs=',c);
  assert(a>0&&b>a&&c>b&&d>c);
  return "import {openStudy,studies} from './studies.mjs?v=206';\n"+
   (s.slice(0,a)+'function openProjectDetailsContent(){if(front&&studies[current])return openStudy(current,projectSlugs.get(current));'+s.slice(b,c)+'}\n'+s.slice(d))
   .replaceAll('description(current)','(studies[current]?.summary||description(current))')
   .replace("current===51?'':current===44?'Commercial Project'", "current===51?'Religious Architecture':current===44?'Commercial Project'");
 });
}
