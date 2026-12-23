// Retain silhouette, joinery, material boundaries and real folds.
// Merge duplicated vertices by position so triangulated panels have no diagonal seams.
export function edgeIndices(p,c,index){
 const weld=new Map(),ids=new Uint32Array(p.length/3),edges=new Map();
 for(let i=0;i<ids.length;i++){
  const key=(Math.round(p[i*3]*1000)*32768+Math.round(p[i*3+1]*1000))*32768+Math.round(p[i*3+2]*1000);
  if(!weld.has(key))weld.set(key,weld.size);
  ids[i]=weld.get(key);
 }
 const N=ids.length;
 for(let i=0;i<(index?index.length:N);i+=3){
  const a=index?index[i]:i,b=index?index[i+1]:i+1,d=index?index[i+2]:i+2;
  const x=p[b*3]-p[a*3],y=p[b*3+1]-p[a*3+1],z=p[b*3+2]-p[a*3+2];
  const u=p[d*3]-p[a*3],v=p[d*3+1]-p[a*3+1],w=p[d*3+2]-p[a*3+2];
  let nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
  const length=Math.sqrt(nx*nx+ny*ny+nz*nz);
  if(length<.00008)continue;
  nx/=length;ny/=length;nz/=length;
  for(const [start,end] of [[a,b],[b,d],[d,a]]){
   const j=ids[start],k=ids[end],key=j<k?j*N+k:k*N+j;
   const e=edges.get(key);
   if(e){
    e.boundary=false;
    if(Math.abs(nx*e.nx+ny*e.ny+nz*e.nz)<.91 ||
       Math.abs(c[start*4]-c[e.start*4])+Math.abs(c[start*4+1]-c[e.start*4+1])+Math.abs(c[start*4+2]-c[e.start*4+2])>65)e.fold=true;
   }else{
    const dx=Math.abs(p[start*3]-p[end*3]),dy=Math.abs(p[start*3+1]-p[end*3+1]),dz=Math.abs(p[start*3+2]-p[end*3+2]);
    if(dx*dx+dy*dy+dz*dz<.0064)continue;
    const aligned=Number(dx<.002)+Number(dy<.002)+Number(dz<.002)>=2;
    edges.set(key,{start,end,nx,ny,nz,boundary:aligned,fold:false});
   }
  }
 }
 const result=[];
 for(const e of edges.values())if(e.fold||e.boundary)result.push(e.start,e.end);
 return result;
}
export function addFacadeLines(THREE,mesh,positions,colors,index){
 const edges=edgeIndices(positions.array,colors.array,index);
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',positions);geo.setAttribute('surfaceColor',colors);geo.setIndex(edges);
 const mat=new THREE.ShaderMaterial({
  transparent:true,depthTest:true,depthWrite:false,
  vertexShader:'attribute vec4 surfaceColor; varying float ink; void main(){ink=mix(0.34,0.065,smoothstep(0.12,0.30,surfaceColor.g));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z-=0.000004*gl_Position.w;}',
  fragmentShader:'varying float ink; void main(){gl_FragColor=vec4(vec3(ink),0.64);}'
 });
 const lines=new THREE.LineSegments(geo,mat);
 lines.renderOrder=110;lines.visible=false;
 const base=new THREE.BufferGeometry();
 base.setAttribute('position',new THREE.BufferAttribute(footprint(positions.array,index),3));
 const slab=new THREE.Mesh(base,new THREE.MeshBasicMaterial({color:0xbebbb5,side:THREE.DoubleSide}));
 slab.visible=false;mesh.add(slab);mesh.userData.slab=slab;
 mesh.add(lines);mesh.userData.facade=lines;
 return lines;
}

// Intersect horizontal and vertical spans of low edges to preserve setbacks.
export function footprint(p,index){
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,y=Infinity;
 for(let i=0;i<p.length;i+=3){
  x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2]);y=Math.min(y,p[i+1]);
 }
 const step=Math.max(x1-x0,z1-z0)/240;
 if(!(step>0))return new Float32Array();
 const rows=()=>Array.from({length:241},()=>[Infinity,-Infinity]),xs=rows(),zs=rows();
 function mark(a,b){
  const x=Math.min(239,Math.floor(a)),z=Math.min(239,Math.floor(b));
  xs[z][0]=Math.min(xs[z][0],x);xs[z][1]=Math.max(xs[z][1],x);
  zs[x][0]=Math.min(zs[x][0],z);zs[x][1]=Math.max(zs[x][1],z);
 }
 for(let i=0;i<(index?.length||p.length/3);i++){
  const j=i%3===2?i-2:i+1,a=3*(index?.[i]??i),b=3*(index?.[j]??j);
  if(Math.max(p[a+1],p[b+1])>y+1.2)continue;
  const x=(p[a]-x0)/step,z=(p[a+2]-z0)/step,dx=(p[b]-p[a])/step,dz=(p[b+2]-p[a+2])/step;
  const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))*2)||1;
  for(let k=0;k<=n;k++)mark(Math.max(0,x+dx*k/n),Math.max(0,z+dz*k/n));
 }
 const out=[],ends=new Map();y-=.009;
 for(let z=0;z<240;z++){
  // Fill an open carport between its two side boundaries, up to the front (+Z).
  // Require a floor or wall behind each cell. Never extend past either side.
  const inside=x=>x<=xs[z][1]&&zs[x][0]<=z;
  for(let x=xs[z][0];x<=xs[z][1];){
   if(!inside(x)){x++;continue}
   const start=x;while(inside(x))x++;
   const key=start*256+x,a=x0+start*step,b=Math.min(x1,x0+x*step),c=z0+z*step,d=Math.min(z1,c+step),prev=ends.get(key);
   if(prev&&prev.z===z-1){
    for(const offset of [8,14,17])out[prev.i+offset]=d;
    prev.z=z;
   }else{
    ends.set(key,{i:out.length,z});out.push(a,y,c,b,y,c,b,y,d,a,y,c,b,y,d,a,y,d);
   }
  }
 }
 return Float32Array.from(out);
}
export function withBase(model){
 const floor=footprint(model.positions,null);
 function extend(a,n,value){const b=new a.constructor(a.length+n);b.set(a);b.fill(value,a.length);return b}
 const positions=extend(model.positions,floor.length,0);positions.set(floor,model.positions.length);
 const colors=extend(model.colors,floor.length/3*4,188);
 for(let i=model.colors.length+3;i<colors.length;i+=4)colors[i]=255;
 return {...model,positions,colors,triangleShade:extend(model.triangleShade,floor.length/9,1),priorities:extend(model.priorities,floor.length/9,0)};
}
