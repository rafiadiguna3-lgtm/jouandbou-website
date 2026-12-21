import {facadeScale} from '../scripts/refine-houses.mjs';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import test from 'node:test';
test('24 residential models fit the usable viewport across rotations',()=>{
 const houses=new URL('../houses/',import.meta.url);
 const files=readdirSync(houses).filter(name=>/^jh\d\d\.json$/.test(name));
 assert.equal(files.length,24);
 for(const file of files){
  const {vertices}=JSON.parse(readFileSync(new URL(file,houses)));
  const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
  for(const v of vertices)for(let i=0;i<3;i++){
   min[i]=Math.min(min[i],v[i]/1000);max[i]=Math.max(max[i],v[i]/1000);
  }
  for(const [width,height,mobile] of [[1050,485,false],[342,486,true],[748,206,true]]){
   for(let j=0;j<32;j++)for(const pitch of [-1.2,-.6,0,.6,1.45]){
    const yaw=j*Math.PI/16;
    const scale=facadeScale({min,max},{width,height},{yaw,pitch},1,mobile);
    for(let c=0;c<8;c++){
     const [x,y,z]=min.map((v,i)=>(c&(1<<i)?1:-1)*(max[i]-v)*.5);
     const u=x*Math.cos(yaw)-z*Math.sin(yaw);
     const v=y*Math.cos(pitch)-(x*Math.sin(yaw)+z*Math.cos(yaw))*Math.sin(pitch);
     assert(Math.abs(u*scale)<width/2 && Math.abs(v*scale)<height/2,file);
    }
    if(!j&&!pitch)assert(scale*(max[1]-min[1])>height*.35,file);
   }
  }
 }
});
