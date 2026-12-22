import {deflateSync,gunzipSync} from 'node:zlib';
import {readFile,writeFile} from 'node:fs/promises';
import {edgeIndices} from './facade-lines.mjs';

function uint(x){const b=Buffer.alloc(4);b.writeUInt32BE(x>>>0);return b}
function chunk(name,data){
 const buf=Buffer.concat([Buffer.from(name),data]);
 let c=-1;
 for(const v of buf){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}
 return Buffer.concat([uint(data.length),buf,uint(~c)]);
}
function png(pixels,w,h){
 const out=Buffer.alloc((w*3+1)*h);
 for(let j=0;j<h;j++)pixels.copy(out,j*(w*3+1)+1,j*w*3,(j+1)*w*3);
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([uint(w),uint(h),Buffer.from([8,2,0,0,0])])),chunk('IDAT',deflateSync(out)),chunk('IEND',Buffer.alloc(0))]);
}
function view(p,c,index,edges,angle,pitch){
 const w=1200,h=1050,q=new Float32Array(p.length),pixels=Buffer.alloc(w*h*3),depth=new Float32Array(w*h).fill(-Infinity);
 for(let i=0;i<pixels.length;i+=3){pixels[i]=245;pixels[i+1]=244;pixels[i+2]=240}
 const a=Math.cos(angle),b=Math.sin(angle),u=Math.cos(pitch),v=Math.sin(pitch);
 let l=Infinity,r=-Infinity,t=Infinity,d=-Infinity;
 for(let i=0;i<p.length;i+=3){
  const x=p[i]*a-p[i+2]*b,z=p[i]*b+p[i+2]*a,y=z*v-p[i+1]*u;
  q[i]=x;q[i+1]=y;q[i+2]=z*u+p[i+1]*v;
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);d=Math.max(d,y);
 }
 const s=Math.min(w*.84/(r-l),h*.83/(d-t));
 for(let i=0;i<p.length;i+=3){q[i]=(q[i]-(l+r)/2)*s+w/2;q[i+1]=(q[i+1]-(t+d)/2)*s+h/2}
 for(let i=0;i<index.length;i+=3){
  const A=index[i]*3,B=index[i+1]*3,C=index[i+2]*3,x=q[A],y=q[A+1],z=q[A+2],dx=q[B]-x,dy=q[B+1]-y,ex=q[C]-x,ey=q[C+1]-y,det=dx*ey-dy*ex;
  if(Math.abs(det)<.01)continue;
  const x0=Math.floor(Math.min(x,q[B],q[C])),x1=Math.ceil(Math.max(x,q[B],q[C])),y0=Math.floor(Math.min(y,q[B+1],q[C+1])),y1=Math.ceil(Math.max(y,q[B+1],q[C+1]));
  const X=p[B]-p[A],Y=p[B+1]-p[A+1],Z=p[B+2]-p[A+2],U=p[C]-p[A],V=p[C+1]-p[A+1],W=p[C+2]-p[A+2];
  const nx=Y*W-Z*V,ny=Z*U-X*W,nz=X*V-Y*U,shade=.72+.28*Math.abs(-.42*nx+.77*ny+.48*nz)/Math.hypot(nx,ny,nz),col=index[i]*4,alpha=c[col+3]/255;
  for(let j=y0;j<=y1;j++)for(let k=x0;k<=x1;k++){
   const m=((k-x)*ey-(j-y)*ex)/det,n=((j-y)*dx-(k-x)*dy)/det;
   if(m<-.00001||n<-.00001||m+n>1.00001)continue;
   const pos=j*w+k,D=z+m*(q[B+2]-z)+n*(q[C+2]-z);
   if(D<depth[pos]-.00001)continue;
   depth[pos]=D;
   for(let ch=0;ch<3;ch++)pixels[pos*3+ch]=pixels[pos*3+ch]*(1-alpha)+c[col+ch]*shade*alpha;
  }
 }
 for(let i=0;i<edges.length;i+=2){
  const A=edges[i]*3,B=edges[i+1]*3,steps=Math.ceil(Math.max(Math.abs(q[A]-q[B]),Math.abs(q[A+1]-q[B+1])));
  for(let j=0;j<steps;j++){
   const f=j/steps,pos=Math.round(q[A]*(1-f)+q[B]*f)+w*Math.round(q[A+1]*(1-f)+q[B+1]*f);
   if(depth[pos]===-Infinity||depth[pos]>q[A+2]*(1-f)+q[B+2]*f+.015)continue;
   for(let ch=0;ch<3;ch++)pixels[pos*3+ch]=pixels[pos*3+ch]*.48+14;
  }
 }
 return png(pixels,w,h);
}
export async function illustrate(dir,asset){
 const path=ext=>new URL('assets/gpu-'+asset+'.'+ext,dir);
 const meta=JSON.parse(await readFile(path('json'))),n=meta.vertexCount,buf=gunzipSync(await readFile(path('bin')));
 const p=new Float32Array(buf.buffer,buf.byteOffset,3*n),c=new Uint8Array(buf.buffer,buf.byteOffset+n*12,n*4);
 const ix=meta.indexCount?new Uint32Array(buf.buffer,buf.byteOffset+n*16,meta.indexCount):Uint32Array.from({length:n},(_,i)=>i);
 const edges=edgeIndices(p,c,ix);
 for(const [suffix,angle,pitch] of [['front',0,0],['side',.48,.288],['left',-.48,.24],['upper',.23,.72]])await writeFile(new URL('assets/'+asset+'-'+suffix+'.png',dir),view(p,c,ix,edges,angle,pitch));
}
