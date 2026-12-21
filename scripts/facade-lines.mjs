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
 mesh.add(lines);mesh.userData.facade=lines;
 return lines;
}
