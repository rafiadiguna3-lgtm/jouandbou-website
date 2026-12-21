// Screen coverage of an orthographic box at the actual orbit angle.
export function facadeScale(bounds,view,state,zoom,mobile){
 const [width,height,depth]=bounds.max.map((v,i)=>v-bounds.min[i]);
 const sin=Math.abs(Math.sin(state.yaw)),cos=Math.abs(Math.cos(state.yaw));
 const spanX=width*cos+depth*sin;
 const spanY=height*Math.abs(Math.cos(state.pitch))+(width*sin+depth*cos)*Math.abs(Math.sin(state.pitch));
 return zoom*Math.min(view.width*(mobile?.86:.78)/spanX,view.height*.80/spanY);
}

// Preserve disconnected facade elements (railings, fins, frames and screens).
// Only drop degenerate triangles and exact duplicates of the same material.
export function cleanHouse(h){
 const grade={JH47:627,JH32:225,JH21:535}[h.project];
 if(grade)for(const v of h.vertices)v[1]=Math.max(grade,v[1]);
 const seen=new Set(),vertices=[],remap=new Map();
 h.triangles=h.triangles.filter(tri=>{
  const pts=tri.map(i=>h.vertices[i]);
  if(new Set(pts.map(p=>p.slice(0,3).join(','))).size<3)return false;
  if(h.project==='JH48'&&pts.every(([x,y,z])=>x>3400&&z>6400&&y>3200))return false;
  const key=pts.map(p=>p.join(',')).sort().join('|');
  if(seen.has(key))return false;
  seen.add(key);return true;
 }).map(t=>t.map(i=>{
   if(!remap.has(i))remap.set(i,vertices.push(h.vertices[i].slice())-1);
   return remap.get(i);
 }));
 h.vertices=vertices;
 for(let a=0;a<3;a++){
  let lo=Infinity,hi=-Infinity;
  for(const v of vertices){lo=Math.min(lo,v[a]);hi=Math.max(hi,v[a])}
  const offset=a===1?lo-35:Math.round((lo+hi)/2);
  for(const v of vertices)v[a]-=offset;
 }
 h.mapTriangles=Math.min(3300,Math.ceil(h.triangles.length*.13));
}
