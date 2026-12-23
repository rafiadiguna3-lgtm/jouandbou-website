import {footprint} from './facade-lines.mjs';

// Use the full source outline even for the reduced map mesh.
function addMapFloor(h){
 const p=new Float32Array(h.vertices.length*3);
 h.vertices.forEach((v,i)=>{for(let k=0;k<3;k++)p[3*i+k]=v[k]/1000});
 const floor=footprint(p,Uint32Array.from(h.triangles.flat()));
 const faces=[],vertices=new Map();
 function point(x,y,z){
  const key=x+','+z;
  if(!vertices.has(key))vertices.set(key,h.vertices.push([x,y,z,190,187,181,255])-1);
  return vertices.get(key);
 }
 function rect(left,right,back,front,y){
  if(right<=left||front<=back)return;
  const a=point(left,y,back),b=point(right,y,back),c=point(right,y,front),d=point(left,y,front);
  faces.push([a,c,b],[a,d,c]);
 }
 for(let i=0;i<floor.length;i+=18){
  const back=Math.round(floor[i+2]*1000),front=Math.round(floor[i+8]*1000);
  if(h.project==='JH16'&&back>=3550)continue;
  rect(Math.round(floor[i]*1000),Math.round(floor[i+3]*1000),back,
       h.project==='JH16'?Math.min(3550,front):front,Math.round(floor[i+1]*1000));
 }
 // JH16 has an open side between the entrance steps and the carport pier.
 if(h.project==='JH16'){
  rect(-4080,4080,3550,4800,26);
  rect(-1500,4080,4800,6150,26);
 }
 assert(faces.length>0);
 h.triangles.unshift(...faces);
 h.mapTriangles=Math.min(3300,h.mapTriangles+faces.length);
}

import {paceScene} from './pace-scene.mjs';
import {tuneScene} from './tune-scene.mjs';
import {buildDetails} from './build-details.mjs';
import {facadeScale,cleanHouse} from './refine-houses.mjs';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

function mesh(dir,h,prefix) {
 const map=prefix==='map-',indexed=!!prefix;
 const triangles=map?h.triangles.slice(0,h.mapTriangles):h.triangles;
 const used=new Map(),vertices=indexed&&!map?h.vertices:[],indices=[];
 for (const tri of triangles) {
  assert.equal(tri.length,3);
  for(const i of tri){
   assert(Number.isInteger(i)&&i>=0&&i<h.vertices.length);
   if(!indexed) vertices.push(h.vertices[i]);
   else if(!map) indices.push(i);
   else {
    if(!used.has(i))used.set(i,vertices.push(h.vertices[i])-1);
    indices.push(used.get(i));
   }
  }
 }
 const n=vertices.length, data=Buffer.alloc(16*n+indices.length*4);
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 for(const v of h.vertices)for(let j=0;j<3;j++){
  const a=Math.fround(v[j]/1000);
  bounds.min[j]=Math.min(bounds.min[j],a);bounds.max[j]=Math.max(bounds.max[j],a);
 }
 assert(bounds.min[1]>=0 && bounds.max[2]<10 && bounds.min[2]>-10);
 vertices.forEach((v,i)=>{
  for(let j=0;j<3;j++)data.writeFloatLE(v[j]/1000,i*12+4*j);
  for(let j=0;j<4;j++)data[12*n+4*i+j]=v[j+3];
 });
 indices.forEach((v,i)=>data.writeUInt32LE(v,16*n+4*i));
 const split=triangles.findIndex(t=>h.vertices[t[0]][6]<245);
 const count=triangles.length*3,opaque=split<0?count:split*3;
 const ranges=[{start:0,count:opaque,material:0,layer:'source',transparent:false},
 {start:opaque,count:count-opaque,material:1,layer:'glass',transparent:true}].filter(r=>r.count);
 const meta={bakedFloor:true,placement:h.placement,bounds,vertexCount:n,triangleCount:triangles.length,compressed:true,ranges};
 if(indexed)Object.assign(meta,{indexed:true,indexCount:indices.length});
 const name='assets/'+prefix+'mobile-'+h.project.toLowerCase();
 return Promise.all([writeFile(new URL(name+'.bin',dir),gzipSync(data)),writeFile(new URL(name+'.json',dir),JSON.stringify(meta))]);
}

export async function buildHouses(dir){
 const src=new URL('../houses/',import.meta.url);
 // Legacy commercial project used the JH45 filename.
 for(const prefix of ['gpu-','map-',''])for(const ext of ['json','bin']){
  const asset=name=>new URL('assets/'+prefix+'mobile-'+name+'.'+ext,dir);
  const original=await readFile(asset('jh45'));
  if(ext==='json'&&JSON.parse(original).placement.x!==146)throw Error('Expected original Rempoa asset');
  await writeFile(asset('rempoa'),original);
 }
 // Bring the detached half-slab up to the bottom of the JH49 floor.
 for(const prefix of ['gpu-','map-','']){
  const path=ext=>new URL('assets/'+prefix+'mobile-jh49.'+ext,dir);
  const meta=JSON.parse(await readFile(path('json')));
  if(Math.abs(meta.bounds.min[1]-.035)>.001)continue;
  const data=gunzipSync(await readFile(path('bin')));
  const p=new Float32Array(data.buffer,data.byteOffset,meta.vertexCount*3);
  let bottom=Infinity;
  for(let i=1;i<p.length;i+=3){
   if(p[i]<.08)p[i]+=.23746;
   bottom=Math.min(bottom,p[i]);
  }
  meta.bounds.min[1]=bottom;
  await writeFile(path('bin'),gzipSync(data));
  await writeFile(path('json'),JSON.stringify(meta));
 }
 const entries=[];
 for(const file of (await readdir(src)).filter(f=>/^jh\d\d\.json$/.test(f)).sort()){
  const h=JSON.parse(await readFile(new URL(file,src)));
  assert.equal(file,h.project.toLowerCase()+'.json');
  cleanHouse(h);
  addMapFloor(h);
  entries.push({id:h.id,mapTriangles:Math.min(h.mapTriangles??h.triangles.length,h.triangles.length),name:h.project,position:[h.placement.x,h.placement.z]});
  for(const prefix of ['gpu-','map-',''])await mesh(dir,h,prefix);
 }
 assert.equal(entries.length,24);
 async function edit(file,transform){
  const url=new URL(file,dir),old=await readFile(url,'utf8'),out=transform(old);
  assert.notEqual(out,old,file);
  await writeFile(url,out);
 }
 const extra=entries.filter(e=>e.id>=52).sort((a,b)=>a.id-b.id);
 const numbers=JSON.stringify(extra.map(e=>Number(e.name.slice(2))));
 const slots=JSON.stringify(extra.map(e=>e.position));
 const labels=entries.map(e=>'names['+e.id+']='+JSON.stringify(e.id===20?"Nubia":e.name)+';').join('\n');
 await edit('models.mjs',s=>s.replace('export const houseNumber=i=>',labels+'\nexport const houseNumber=i=>i>=52?'+numbers+'[i-52]:')
  .replace('export const position=i=>','export const position=i=>i>=52?'+slots+'[i-52]:')
  .replace('if(row>0){ground','if(row>0 && row<8){ground'));
 await edit('glb-assets.mjs',s=>s.replace('id=>id===51',"id=>id===44?'mobile-rempoa':id===51").replace('String(id===45','String(id>=52?'+numbers+'[id-52]:id===45')
  .replace('export const glbIds=', 'glbModels.push(...'+JSON.stringify(entries.map(e=>[e.id,e.name.toLowerCase()+'-glb']))+');\nexport const glbIds='));
 const selection=JSON.stringify(entries.map(e=>e.id));
 await edit('app.mjs',s=>{
  const anchor='view.x+=modelPan.x;view.y+=modelPan.y;';
  assert(s.includes(anchor));
  return 'const fittedHouses=new Set('+selection+');\n'+facadeScale.toString()+'\n'+s.replace(anchor,anchor+
   '\n if(meta&&fittedHouses.has(current))state.scale=facadeScale(meta.bounds,view,state,modelZoom,w<700||!desktopInput());');
 });
 await edit('model-data.mjs',s=>s.replace('const assetRevision=',"const assetRevision=asset.endsWith('mobile-jh21')?'nubia-216':"+JSON.stringify(['jh49',...entries.map(e=>e.name.toLowerCase())])+".includes(asset.slice(-4))?'house-216':"));
 await edit('renderer.mjs',s=>"import {addFacadeLines} from './facade-lines.mjs?v=216';\n"+s
  .replace('mesh.position.y=id>=0&&!front?', 'mesh.position.y=id>=0&&!mesh.userData.ground&&!front?')
  .replace('if(lod){this.mapCommit',`if(!lod && meshes.length){
   const owner=meshes[0];
   owner.userData.bakedFloor=meta.bakedFloor;
   owner.userData.drawFacade=()=>addFacadeLines(THREE,owner,sharedPosition,sharedColor,meta.indexCount?new Uint32Array(buffer,meta.vertexCount*16,meta.indexCount):null);
  }
  if(lod){this.mapCommit`)
  .replace('mesh.position.y=0;',`mesh.position.y=0;
   if(mesh.userData.drawFacade){
    const show=mesh.visible&&front&&current===id&&view.t>.98;
    if(show&&!mesh.userData.facade)mesh.userData.drawFacade();
    if(mesh.userData.facade)mesh.userData.facade.visible=show;
    if(mesh.userData.slab)mesh.userData.slab.visible=show&&!mesh.userData.bakedFloor;
   }`));
 await edit('software-renderer.mjs',s=>"import {edgeIndices,withBase} from './facade-lines.mjs?v=216';\n"+s
  .replace('const lift=f.id>=0&&!front?', 'const lift=f.id>=0&&!f.ground&&!front?')
  .replace('const p=model.positions,c=',`const source=model;
  if(!model.modelMeta.bakedFloor&&front&&current===id&&camera.t>.98)model=source.capped??=withBase(source);
  const p=model.positions,c=`)
  .replace('this.offscreen.width=iw;',`if(front&&current===id&&camera.t>.98){
   const edges=source.facadeEdges??=edgeIndices(source.positions,source.colors,null);
   for(let i=0;i<edges.length;i+=2){
    const a=edges[i]*3,b=edges[i+1]*3,dx=projected[b]-projected[a],dy=projected[b+1]-projected[a+1];
    const steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)));
    for(let j=0;j<steps;j++){
     const f=j/steps,x=Math.floor(projected[a]+dx*f),y=Math.floor(projected[a+1]+dy*f);
     if(x<0||x>=iw||y<0||y>=ih)continue;
     const pixel=x+y*iw,z=projected[a+2]*(1-f)+projected[b+2]*f;
     if(z+.013<depth[pixel]||!rgba[4*pixel+3])continue;
     for(let channel=0;channel<3;channel++)rgba[4*pixel+channel]=rgba[4*pixel+channel]*.38+12;
    }
   }
  }
  this.offscreen.width=iw;`));
 await writeFile(new URL('facade-lines.mjs',dir),await readFile(new URL('./facade-lines.mjs',import.meta.url)));
 for(const file of ['app.mjs','renderer.mjs','software-renderer.mjs','project-access.mjs','navigation.mjs']){
  await edit(file,s=>s.replace(/(model-data|glb-assets|models|project-access|software-renderer|renderer|navigation)\.mjs\?v=\d+/g,'$1.mjs?v=205'));
 }
 await edit('index.html',s=>s.replace(/app\.mjs\?v=\d+/g,'app.mjs?v=216'));
 const {glbIds,mobileAsset}=await import(new URL('glb-assets.mjs',dir));
 const {position,houseNumber,buildWorld}=await import(new URL('models.mjs',dir));
 const ids=[0,9,13,29,44,...glbIds],world=buildWorld();
 await buildDetails(dir,ids,mobileAsset,houseNumber,edit);
 await tuneScene(edit,entries);
 await paceScene(edit);
 for(const file of ['app.mjs','renderer.mjs','software-renderer.mjs']){
  await edit(file,s=>s.replace(/(models|model-data|renderer|software-renderer)\.mjs\?v=(?:205|212)/g,'$1.mjs?v=216'));
 }
 assert.equal(new Set(ids).size,50);assert.equal(new Set(ids.map(mobileAsset)).size,50);
 assert.equal(new Set(ids.map(i=>position(i).join(','))).size,50);
 for(const e of entries){
  assert.equal(mobileAsset(e.id),'mobile-'+e.name.toLowerCase());
  assert.equal(houseNumber(e.id),Number(e.name.slice(2)));
  assert.deepEqual(position(e.id),e.position);
  assert(world.anchors[e.id].every(Number.isFinite));
 }
}
