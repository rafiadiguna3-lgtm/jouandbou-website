import assert from 'node:assert/strict';

function swap(source,pattern,replacement){
 const result=source.replace(pattern,replacement);
 assert.notEqual(result,source,String(pattern));
 return result;
}
export async function tuneScene(edit,entries){
 await edit('app.mjs',s=>{
  s=swap(s,/(renderer|software-renderer)\.mjs\?v=205/g,'$1.mjs?v=212');
  // Keep the initial facade framing. Make room for a wider angle only once.
  s=swap(s,'function setFront(){','let orbitFit=Infinity;\nfunction setFront(){\n orbitHeader=null;orbitFit=Infinity;');
  s=swap(s,'if(meta&&fittedHouses.has(current))state.scale=facadeScale(meta.bounds,view,state,modelZoom,w<700||!desktopInput());',`if(state===goal&&meta&&fittedHouses.has(current)){
   orbitFit=Math.min(orbitFit,facadeScale(meta.bounds,view,state,1,w<700||!desktopInput()));
   state.scale=orbitFit*modelZoom;
  }`);
  s=swap(s,'constrain(goal,bounds,w,h,true)','constrain(goal,bounds,w,h)');
  s=swap(s,/if\(moved&&!reduce&&e\.timeStamp-released\.lastTime<90\)\{[^}]+\}/,'');
  s=swap(s,"b.classList.toggle('shown',i===hover);const p=project", "b.classList.toggle('shown',i===hover);if(i!==hover&&b!==document.activeElement)return;const p=project");
  s=swap(s,'const header=document.querySelector(\'header\').getBoundingClientRect();','const header=orbitHeader??=document.querySelector(\'header\').getBoundingClientRect();');
  s=swap(s,'function modelViewport(){','var orbitHeader;function modelViewport(){');
  s=swap(s,'function resize(){','function resize(){orbitHeader=null;');
  s=swap(s,'modelHit:front&&engine.hitsModel(current,e.clientX,e.clientY,camera,w,h)','modelHit:front');
  s=swap(s,'if(front){if(!moved&&released.modelHit&&engine.hitsModel(current,e.clientX,e.clientY,camera,w,h))','if(front){const tapped=!moved&&released.modelHit&&engine.hitsModel(current,e.clientX,e.clientY,camera,w,h);if(tapped)');
  s=swap(s,'else if(!moved&&!desktopInput()&&!engine.hitsModel(current,e.clientX,e.clientY,camera,w,h))','else if(!moved&&!desktopInput()&&!tapped)');
  s=swap(s,'engine.setAnimating?.(active);render();','engine.moving=changingView||!!drag||touchOrbit.active;engine.setAnimating?.(active);render();');
  s=swap(s,'if(front&&!cameraFlight&&camera.t>.995)centerUpdatedModel(camera);','const changingView=active;if(front&&!cameraFlight&&camera.t>.995)centerUpdatedModel(camera);');
  s=swap(s,'if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>(drag.touch?7:4))','if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(moved||Math.hypot(dx,dy)>(drag.touch?7:4))');
  return s;
 });

 await edit('renderer.mjs',s=>{
  s=swap(s,'setInteracting(value){const changed','setInteracting(value){if(this.interacting===value)return;const changed');
  s=swap(s,'setVisible(value){this.suspended','setVisible(value){if(this.suspended===!value)return;this.suspended');
  s=swap(s,'let detail=this.detailModes.get(id)||false;',`const movingMap=(this.moving||this.interacting)&&this.lodMetas.has(id)&&!(front&&id===current);
   let detail=this.detailModes.get(id)||false;
   if(movingMap&&view.scale<9)detail=false;`);
  s=swap(s,'if(!this.animating&&!this.interacting||(front&&current===id)||!this.lodMetas.has(id)){','if(!movingMap&&(!this.animating&&!this.interacting||(front&&current===id)||!this.lodMetas.has(id))){');
  s=swap(s,'if(mesh.userData.glb)continue;','if(!mesh.visible||mesh.userData.glb)continue;');
  s=swap(s,'if(this.neighborhoodView.view.scale>=6)this.modelQueue.request(visible.filter(item=>item.distance<1.5).map(item=>item.id));','if(this.neighborhoodView.view.scale>=6.8)this.modelQueue.request(visible.filter(item=>item.distance<1.5).slice(0,3).map(item=>item.id));');
  return s;
 });
 await edit('software-renderer.mjs',s=>{
  const counts=JSON.stringify(Object.fromEntries(entries.map(e=>[e.id,e.mapTriangles*3])));
  s='const mapVertexCounts='+counts+';\n'+s;
  s=swap(s,'n=p.length/3,place=model.modelMeta.placement;', 'n=(!front&&camera.scale<11&&mapVertexCounts[id])?Math.min(p.length/3,mapVertexCounts[id]):p.length/3,place=model.modelMeta.placement;');
  s=swap(s,'const projected=new Float32Array(n*3);','const projected=model.scratch?.length>=n*3?model.scratch:(model.scratch=new Float32Array(n*3));');
  s=swap(s,'const solid=[],translucent=[];', 'const cache=model.batches??=new Map();let batch=cache.get(n);if(!batch){batch={solid:[],translucent:[]};cache.set(n,batch);const {solid,translucent}=batch;');
  s=swap(s,'translucent.sort((a,b)=>','}const {solid,translucent}=batch;translucent.sort((a,b)=>');
  return s;
 });
}
