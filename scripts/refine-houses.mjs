// Screen coverage of an orthographic box at the actual orbit angle.
export function facadeScale(bounds,view,state,zoom,mobile){
 const [width,height,depth]=bounds.max.map((v,i)=>v-bounds.min[i]);
 const sin=Math.abs(Math.sin(state.yaw)),cos=Math.abs(Math.cos(state.yaw));
 const spanX=width*cos+depth*sin;
 const spanY=height*Math.abs(Math.cos(state.pitch))+(width*sin+depth*cos)*Math.abs(Math.sin(state.pitch));
 return zoom*Math.min(view.width*(mobile?.86:.78)/spanX,view.height*.80/spanY);
}

// Keep the largest connected building. Conservative face bounds include
// railings, roof edges and fixtures within the same 22cm cells.
export function cleanHouse(h){
 const cells=new Map(),parent=[],faces=[],seen=new Set();
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 for(const tri of h.triangles){
  const pts=tri.map(i=>h.vertices[i].slice(0,3));
  const key=pts.map(p=>p.join(',')).sort().join('|');
  if(seen.has(key)||new Set(pts.map(p=>p.join(','))).size<3)continue;
  seen.add(key);
  const lo=[],hi=[];
  for(let a=0;a<3;a++){
   const values=pts.map(p=>Math.floor(p[a]/220));
   lo.push(Math.min(...values));hi.push(Math.max(...values));
  }
  const id=faces.length;faces.push(tri);parent.push(id);
  for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){
   const cell=x*65536+y*256+z;
   if(cells.has(cell))parent[root(id)]=root(cells.get(cell));
   else cells.set(cell,id);
  }
 }
 for(const [key,id] of cells)for(const offset of [1,256,65536]){
  const other=cells.get(key+offset);
  if(other!==undefined)parent[root(other)]=root(id);
 }
 const sizes=new Map();
 for(const id of cells.values()){const r=root(id);sizes.set(r,(sizes.get(r)||0)+1)}
 const primary=[...sizes].sort((a,b)=>b[1]-a[1])[0][0];
 const kept=faces.filter((_,i)=>root(i)===primary);
 const remap=new Map(),vertices=[];
 h.triangles=kept.map(t=>t.map(i=>{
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
 h.mapTriangles=Math.min(3300,Math.ceil(kept.length*.13));
}
