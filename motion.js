'use strict';
class MotionSequence {
 constructor(canvas,poster){
  this.canvas=canvas;this.poster=poster;this.ctx=canvas.getContext('2d',{alpha:false});
  this.mode='';this.target=0;this.dir=1;this.visible=true;this.revision=0;
  this.packs=new Map();this.loading=new Map();this.decoded=new Map();this.pending=new Map();this.failed=new Map();
  this.lastPicture='';this.busy=0;this.drawn=-1;this.setMode();
 }
 setMode(){
  const mode=matchMedia('(max-aspect-ratio: 1/1)').matches?'tall':'wide';if(mode===this.mode)return;
  this.mode=mode;this.revision++;for(const item of this.decoded.values())item.close?.();
  this.decoded.clear();this.packs.clear();this.loading.clear();this.failed.clear();this.pending.clear();
  this.poster.src='media/motion/'+mode+'/first.webp';this.lastPicture='';this.drawn=-1;
 }
 async fetchPack(key){
  if(this.packs.has(key)||this.loading.has(key)||(this.failed.get(key)||0)>performance.now())return;
  const epoch=this.revision,path='media/motion/'+this.mode+'/'+(key[0]==='q'?key:String(Number(key)).padStart(2,'0'))+'.bin';
  const promise=fetch(path,{cache:'force-cache'}).then(r=>{
   if(!r.ok)throw Error('Frame bundle unavailable');return r.arrayBuffer();
  }).then(buf=>{
   if(epoch!==this.revision)return;
   const dv=new DataView(buf),n=dv.getUint32(0,true);let offset=4+n*4;
   if(n>90||n<1||offset>buf.byteLength)throw Error('Invalid frame bundle');
   let blobs=[];
   for(let i=0;i<n;i++){let len=dv.getUint32(4+i*4,true);if(!len||offset+len>buf.byteLength)throw Error('Invalid frame length');blobs.push(new Blob([buf.slice(offset,offset+len)],{type:'image/webp'}));offset+=len}
   this.packs.set(key,blobs);
   const max=this.mode==='tall'?11:17;
   const keys=[...this.packs.keys()].filter(k=>!k.startsWith('q')).sort((a,b)=>Math.abs(+b-this.target/15)-Math.abs(+a-this.target/15));
   while(keys.length>max)this.packs.delete(keys.shift());
  }).catch(()=>{if(epoch===this.revision)this.failed.set(key,performance.now()+2500)}).finally(()=>{if(epoch===this.revision)this.loading.delete(key)});
  this.loading.set(key,promise);
 }
 request(frame){
  frame=Math.max(0,Math.min(695,Math.round(frame)));
  if(frame!==this.target)this.dir=Math.sign(frame-this.target);this.target=frame;
 }
 paint(){
  if(!this.visible)return;this.schedule();const t=this.target;
  let best=null,score=Infinity;
  for(const [id,bitmap] of this.decoded){
   const lo=id.startsWith('p'),n=Number(id.slice(1))*(lo?2:1),d=Math.abs(n-t),rank=d+(lo?.85:0);
   if(rank<score){score=rank;best={id,bitmap,n,lo}}
  }
  if(!best||score>45)return;
  if(this.drawn>=0&&Math.abs(t-this.drawn)<45&&Math.abs(best.n-t)>Math.abs(this.drawn-t))return;
  if(best.id===this.lastPicture)return;
  const [w,h]=this.mode==='tall'?[864,960]:[1440,810];
  if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
  this.ctx.drawImage(best.bitmap,0,0,w,h);this.canvas.classList.add('ready');
  this.lastPicture=best.id;this.drawn=best.n;
  this.canvas.dataset.frame=String(best.n);this.canvas.dataset.quality=best.lo?'preview':'full';
 }
 schedule(){
  const t=this.target,group=Math.floor(t/15),chapter=Math.floor(t/180),lite=this.mode==='tall';
  const required=[String(group),'q'+chapter];
  for(const c of [chapter+this.dir,chapter-this.dir,0,1,2,3])if(c>=0&&c<4&&!required.includes('q'+c))required.push('q'+c);
  for(const offset of [1,-1,2,-2,3,4]){const g=group+offset*this.dir;if(g>=0&&g<=46)required.push(String(g))}
  for(const key of required){if(this.loading.size>=3)break;this.fetchPack(key)}
  const list=[];
  const add=(n,preview=false)=>{
   n=Math.max(0,Math.min(preview?347:695,n));
   const key=preview?'q'+Math.floor(n/90):String(Math.floor(n/15)),id=(preview?'p':'f')+n;
   if(this.decoded.has(id)||this.pending.has(id))return;
   const blob=this.packs.get(key)?.[n%(preview?90:15)];
   if(blob)list.push({id,n,blob});
  };
  const p=Math.round(t/2);add(t);add(p,true);add(p+this.dir,true);add(p-this.dir,true);
  for(let k=1;k<=(lite?10:18);k++){
   add(t+k*this.dir);if(k<=6){add(p+k*this.dir,true);add(t-k*this.dir)}
  }
  for(let k=2;k<=14;k++){add(p+k*this.dir,true);add(p-k*this.dir,true)}
  for(const item of list){if(this.busy>=(lite?3:4))break;if(!this.pending.has(item.id))this.decode(item)}
  for(const [id,b] of this.decoded){
   const lo=id.startsWith('p'),n=Number(id.slice(1))*(lo?2:1);
   if(Math.abs(n-t)>(lo?36:lite?15:25)&&id!==this.lastPicture){b.close?.();this.decoded.delete(id)}
  }
 }
 async decode(item){
  const epoch=this.revision;this.pending.set(item.id,true);this.busy++;
  try{
   let bitmap;
   if(typeof createImageBitmap==='function')bitmap=await createImageBitmap(item.blob);
   else{const url=URL.createObjectURL(item.blob);bitmap=new Image();bitmap.src=url;try{await bitmap.decode()}finally{URL.revokeObjectURL(url)}}
   if(epoch!==this.revision||Math.abs(item.n*(item.id.startsWith('p')?2:1)-this.target)>80){bitmap.close?.();return}
   this.decoded.set(item.id,bitmap);
  }catch{}finally{this.busy--;if(epoch===this.revision)this.pending.delete(item.id)}
 }
}
