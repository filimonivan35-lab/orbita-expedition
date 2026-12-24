'use strict';
const $=selector=>document.querySelector(selector);
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,value)=>{const t=clamp((value-a)/(b-a)); return t*t*(3-2*t)};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const vertical=matchMedia('(max-aspect-ratio:1/1)');
const planets=[
 {name:'VESPER',label:'Веспер',light:[255,65,42],line:'Здесь закат длится<br>целую жизнь.',title:'Вечный закат',about:'Веспер всегда обращён к звезде одной стороной. Между раскалённым днём и ледяной ночью тянется узкая полоса сумерек.',data:['8 640 км','42 дня','2']},
 {name:'NIVAL',label:'Нивал',light:[75,194,255],line:'Посмотри под ноги.<br>Там тоже сияет небо.',title:'Расколотое небо',about:'Под ледяным панцирем Нивала движется океан. Там, где лёд тоньше, его течения видны даже с орбиты.',data:['12 150 км','317 дней','1']},
 {name:'SOLARA',label:'Солара',light:[255,170,55],line:'У тени здесь<br>есть скорость.',title:'Полное затмение',about:'Раз за оборот спутник Солары закрывает звезду. По равнине проходит тень, и на несколько минут остывает песок.',data:['9 480 км','128 дней','1']},
 {name:'MIREA',label:'Мирея',light:[208,121,255],line:'Здесь звёзды загораются<br>под водой.',title:'Живой свет',about:'На Мирее светятся колонии планктона. Волны оставляют за собой фиолетовые линии, по которым можно проследить путь шторма.',data:['15 720 км','526 дней','3']}
];
const glyphs={
 V:[128,'M0 0H35L64 54 93 0H128L80 80H48Z'],
 E:[104,'M0 0H104V19H0ZM0 30H93V49H27V61H104V80H0Z'],
 S:[109,'M107 0V20H31Q25 20 25 25Q25 30 31 30H83C100 30 109 39 109 55Q109 80 81 80H0V60H78Q84 60 84 55Q84 50 78 50H26Q0 50 0 26Q0 0 28 0Z'],
 P:[113,'M0 0H82Q113 0 113 28Q113 57 82 57H27V80H0ZM27 20V37H77Q86 37 86 28Q86 20 77 20Z'],
 R:[120,'M0 0H82Q113 0 113 27Q113 48 90 53L120 80H82L56 55H27V80H0ZM27 20V36H77Q86 36 86 28Q86 20 77 20Z'],
 N:[119,'M0 80V0H30L92 49V0H119V80H90L27 31V80Z'],
 I:[28,'M0 0H28V80H0Z'],
 A:[129,'M0 80L48 0H81L129 80H98L90 65H39L30 80ZM50 46H79L65 21Z'],
 L:[96,'M0 0H27V59H96V80H0Z'],
 O:[122,'M42 0H80Q122 0 122 40Q122 80 80 80H42Q0 80 0 40Q0 0 42 0ZM46 21Q28 21 28 40Q28 59 46 59H76Q94 59 94 40Q94 21 76 21Z'],
 M:[141,'M0 80V0H38L71 45 103 0H141V80H114V31L79 80H63L27 31V80Z']
};
function lettering(word){
 let left=0;
 let paths=Array.from(word,c=>{let [w,d]=glyphs[c],x=left;left+=w+9;return '<path fill-rule="evenodd" transform="translate('+x+',0)" d="'+d+'"/>'}).join('');
 return '<svg viewBox="0 0 '+(left-9)+' 80" role="img" aria-label="'+word+'">'+paths+'</svg>';
}
// Precompute latitude, longitude, atmospheric rim and incidence for the visible hemisphere.
class Sphere{
 constructor(canvas,size){
  this.canvas=canvas;canvas.width=canvas.height=this.size=size;
  this.context=canvas.getContext('2d');this.raster=this.context.createImageData(size,size);
  const n=size*size;this.offset=new Uint32Array(n);this.brightness=new Uint16Array(n);this.light=new Uint16Array(n);this.limbs=[];
  for(let j=0;j<size;j++){
   let v=(j+.5)*2/size-1,azimuth=Math.sqrt(Math.max(0,1-v*v));
   let start=Math.ceil((1-azimuth)*size*.5-.5),end=size-start;
   this.limbs.push([j*size+start,j*size+end]);
   for(let i=start;i<end;i++){
    const u=(i+.5)*2/size-1, z=Math.sqrt(Math.max(0,1-v*v-u*u)), k=j*size+i,inc=-.75*u-.5*v+.27*z;
    const longitude=Math.atan2(.96*u-.28*v,z)/(2*Math.PI)+.5;
    const latitude=Math.asin(clamp(.28*u+.96*v,-1,1))/Math.PI+.5;
    this.offset[k]=Math.min(1023,latitude*1024|0)*2048+(longitude*2048|0);
    this.brightness[k]=Math.floor((.097+Math.sqrt(Math.max(0,inc))*1.14)*256);
    this.light[k]=Math.min(490,((Math.pow(1-z,4)*270+Math.pow(1-z,1.8)*77+5)*(.1+clamp(inc+.28))))|0;
    this.raster.data[k*4+3]=255;
   }
  }
 }
 paint(index,rotation){
  const world=planets[index],map=world.map;
  if(!map)return;
  const [r,g,b]=world.light,texture=map.data,out=this.raster.data,L=this.light,B=this.brightness,O=this.offset;
  const offset=Math.floor(2048*rotation)&2047;
  for(const [start,end] of this.limbs)for(let k=start;k<end;k++){
    const p=O[k],t=((p&~2047)|((p+offset)&2047))*4,q=k*4;
    const l=L[k],br=B[k];
    out[q]=(texture[t]*br+l*r)>>8;out[q+1]=(texture[t+1]*br+l*g)>>8;out[q+2]=(texture[t+2]*br+l*b)>>8;
  }
  this.context.putImageData(this.raster,0,0);
 }
}
const globe=$('#globe');let model,drag=null,rotation=0,momentum=0,activeGlobe=0,lastDraw=0;
function prepareModel(){
 if(!model)model=new Sphere(globe,innerWidth<800?520:760);
}
const startRotation=[.09,.16,.87,.075];
function updateGlobe(time,dt,index){
 prepareModel();
 if(index!==activeGlobe){rotation=0;momentum=0;activeGlobe=index}
 if(!drag){
   rotation+=dt*(momentum-(reduced.matches?0:.019));momentum*=Math.exp(-dt*4.5);
 }
 if(time-lastDraw>(drag?12:35)||time<lastDraw||!lastDraw){
   model.paint(index,rotation+startRotation[index]);
   globe.setAttribute('aria-valuenow',Math.floor(((rotation%1)+1)%1*360));lastDraw=time;
 }
}
globe.addEventListener('pointerdown',e=>{
 globe.setPointerCapture(e.pointerId);drag={x:e.clientX,t:e.timeStamp};momentum=0;
});
globe.addEventListener('pointermove',e=>{
 if(!drag)return;
 const d=(drag.x-e.clientX)/globe.offsetWidth*.42;
 rotation+=d;momentum=clamp(d*1000/Math.max(8,e.timeStamp-drag.t),-1,1);drag={x:e.clientX,t:e.timeStamp};
});
globe.addEventListener('lostpointercapture',()=>{drag=null;if(reduced.matches)momentum=0});
globe.addEventListener('keydown',e=>{
 if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
 e.stopPropagation();e.preventDefault();rotation+=e.key==='ArrowRight'?-.045:.045;
});
const space=$('#space'),dust=$('#dust'),ctx=dust.getContext('2d');
const cursor={x:0,y:0},motion={x:0,y:0};
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){cursor.x=e.clientX/innerWidth-.5;cursor.y=e.clientY/innerHeight-.5}});
const grains=Array.from({length:310},()=>[Math.random(),Math.random(),Math.random(),Math.random()*6.28]);
function fitParticles(){
 const scale=Math.min(1.5,devicePixelRatio);
 dust.width=Math.round(innerWidth*scale);dust.height=Math.round(innerHeight*scale);
 ctx.setTransform(scale,0,0,scale,0,0);
}
fitParticles();
function particles(time,boost,index,strength){
 let w=innerWidth,h=innerHeight;
 ctx.clearRect(0,0,w,h);
 if(reduced.matches||strength<.035)return;
 const color='rgb('+planets[index].light+')';
 ctx.lineCap='round';
 for(const [x,y,z,phi] of grains){
   let k=.3+z*z*1.5,drift=time*.0000036*k;
   let a=((x+drift+2)%1)*w,b=((y-drift*1.7+100)%1)*h;
   a+=motion.x*22*k;b+=motion.y*18*k;
   const opacity=(.32+.22*Math.sin(time*.0011+phi))*strength;
   const near=b>h*.54;
   ctx.globalAlpha=opacity*(near?.8:.85);
   ctx.strokeStyle=near&&phi<4.8?color:'#fff';ctx.lineWidth=(near?1.02:.76)*k;
   ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(a+.11+boost*(a-w*.6)*.028*k,b-.19+boost*(b-h*.5)*.028*k);ctx.stroke();
 }
 ctx.globalAlpha=1;
}
function createWorld(i){
 const p=planets[i],url='media/world'+i+'.webp';
 const b=document.createElement('button');b.className='choice';b.style.setProperty('--light','rgb('+p.light+')');
 b.setAttribute('aria-label',p.label);b.dataset.jump=i*2;
 const preview=document.createElement('canvas');b.append(preview);$('#choices').append(b);p.button=b;
 const image=new Image();image.decoding='async';
 image.onload=()=>{
   const c=document.createElement('canvas');c.width=2048;c.height=1024;
   const g=c.getContext('2d');g.drawImage(image,0,0,2048,1024);
   p.map=g.getImageData(0,0,2048,1024);
   new Sphere(preview,144).paint(i,startRotation[i]);
 };
 image.src='media/map'+i+'.webp';
 const panel=document.createElement('button');panel.className='panel';panel.dataset.jump=i*2;
 panel.innerHTML='<img src="'+url+'" alt=""><span class="meta"><strong>'+p.name+'</strong><small>'+p.title+'</small></span>';
 $('#panels').append(panel);
}

