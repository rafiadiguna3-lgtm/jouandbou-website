import assert from 'node:assert/strict';


function swap(source,pattern,replacement){
 const result=source.replace(pattern,replacement);
 assert.notEqual(result,source,String(pattern));
 return result;
}

// Static neighbourhood geometry can share one draw per tile and material.
// Keep the originals for picking, tinting, fades and close-ups.
function buildTiles(THREE,scene,meshes){
 const tiles=new Map(),result=[];
 for(const m of meshes){
  const d=m.userData,g=m.geometry;
  if(d.id<0||d.glb||(!d.ground&&!d.lod)||d.sourceTransparent||m.material.transparent)continue;
  const p=g.attributes.position;
  if(!p||!g.attributes.surfaceColor||(!d.ground&&!g.index))continue;
  const key=d.ground?'lots':[Math.floor(m.position.x/42),Math.floor(m.position.z/45),m.renderOrder,m.material.uniforms.glassSurface.value].join('/');
  if(!tiles.has(key))tiles.set(key,[]);
  tiles.get(key).push(m);
 }
 for(const sources of tiles.values()){
  if(sources.length<2)continue;
  const first=sources[0],ground=first.userData.ground;
  const geometry=new THREE.BufferGeometry();
  const size=sources.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  if(size>180000)continue;
  for(const name of Object.keys(first.geometry.attributes)){
   const a=first.geometry.attributes[name],array=new a.array.constructor(size*a.itemSize);
   let offset=0;
   for(const m of sources){
    const data=m.geometry.attributes[name].array;
    array.set(data,offset);
    if(name==='position'&&!ground)for(let i=0;i<data.length;i+=3){
     array[offset+i]+=m.position.x;array[offset+i+2]+=m.position.z;
    }
    offset+=data.length;
   }
   geometry.setAttribute(name,new THREE.BufferAttribute(array,a.itemSize,a.normalized));
  }
  if(!ground){
   const index=new Uint32Array(sources.reduce((n,m)=>n+m.geometry.index.count,0));
   let offset=0,base=0;
   for(const m of sources){
    for(const i of m.geometry.index.array)index[offset++]=i+base;
    base+=m.geometry.attributes.position.count;
   }
   geometry.setIndex(new THREE.BufferAttribute(index,1));
  }
  geometry.computeBoundingSphere();
  const mat=first.material.clone();
  mat.uniforms.opacity.value=1;mat.uniforms.colorAmount.value=0;
  const tile=new THREE.Mesh(geometry,mat);
  tile.renderOrder=first.renderOrder;tile.visible=false;tile.matrixAutoUpdate=false;
  scene.add(tile);result.push({tile,sources});
 }
 return result;
}
export async function paceScene(edit){
 await edit('app.mjs',s=>{
  s=swap(s,'let lastFrame=0,cameraFlight=null;', 'let lastFrame=0,cameraFlight=null,lastInput=-Infinity;');
  s=swap(s,'const cameraEase=1-Math.exp(-dt/(drag||touchOrbit.active?18:110))',`const direct=!!drag||touchOrbit.active||engine.interacting;
 if(direct)lastInput=now;
 const easeMs=direct||now-lastInput<140?26:110;
 const cameraEase=1-Math.exp(-Math.min(dt,42)/easeMs)`);
  s=swap(s,'if(Math.hypot(dx,dy)>(drag.touch?8:5))','if(moved||Math.hypot(dx,dy)>(drag.touch?8:5))');
  s=swap(s,/const elapsed=Math.max\(8,e.timeStamp-drag.lastTime\).*?drag.lastTime=e.timeStamp;/,'');
  s=swap(s,',lastX:e.clientX,lastY:e.clientY,lastTime:e.timeStamp,vx:0,vz:0','');
  s=swap(s,'if(!drag){if(mapGuide?.visible)return;', 'if(!drag){if(mapGuide?.visible||engine.interacting||cameraFlight)return;');
  s=swap(s,'if(desktopInput())labels.forEach((b,i)=>{',`if(desktopInput()&&(lastFront!==front||lastHover!==hover||hover>=0)){
 lastFront=front;lastHover=hover;labels.forEach((b,i)=>{`);
  s=swap(s,'if(b.style.top!==top)b.style.top=top})','if(b.style.top!==top)b.style.top=top})}');
  s=swap(s,'function render(){phoneIntro','let lastFront=null,lastHover=null;function render(){phoneIntro');
  return s;
 });
 await edit('renderer.mjs',s=>{
  s=buildTiles.toString()+'\n'+s;
  s=swap(s,'this.ready=this.lodQueue.ready;',`this.ready=this.lodQueue.ready;
  this.tiles=[];
  this.ready.then(()=>{
   const prepare=()=>{
    if(this.suspended||this.interacting||this.moving||this.focusedModel!==null||document.hidden){setTimeout(prepare,550);return}
    this.tiles=buildTiles(THREE,this.scene,[...this.groups.values()].flat().concat(this.modelMeshes));
    this.onChange();
   };
   if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:1800});else setTimeout(prepare,250);
  });`);
  s=swap(s,'this.renderer.render(this.scene,this.camera);',`for(const {tile,sources} of this.tiles){
   tile.visible=!front&&view.t===0&&sources.every(m=>m.visible&&m.material.uniforms.colorAmount.value===0);
   if(tile.visible)for(const m of sources)m.visible=false;
  }
  this.renderer.render(this.scene,this.camera);`);
  s=swap(s,'this.neighborhoodView.view.scale>=6.8','this.neighborhoodView.view.scale>=11');
  s=swap(s,'view.scale>=(detail?5.2:6.8)','view.scale>=(detail?9:11)');
  s=swap(s,'},100);','},360);');
  s=swap(s,'this.lodQueue?.setPaused(this.suspended||this.focusedModel!==null)','this.lodQueue?.setPaused(this.suspended||this.focusedModel!==null||(this.interacting&&this.lodMetas.size>=12))');
  s=swap(s,'this.mapWarmQueue?.setPaused(this.suspended||this.focusedModel!==null)','this.mapWarmQueue?.setPaused(this.suspended||this.focusedModel!==null||(this.interacting&&this.lodMetas.size>=12))');
  return s;
 });
}

