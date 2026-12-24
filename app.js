'use strict';
const journey=$('#journey'),story=$('#story'),view=$('#planetView'),atlas=$('#atlas'),about=$('#about'),menu=$('#menu'),explore=$('#explore'),footer=$('footer'),theater=$('#theater');
const navButtons=[...document.querySelectorAll('nav button')],track=$('.track i');
const audioButton=$('#audio'),movie=$('#theater video'),orbitOpen=$('#orbitOpen'),orbitClose=$('#orbitClose');
const sound=new Audio();sound.loop=true;sound.preload='none';sound.src='media/orbita.m4a';sound.volume=.57;
let world=0,detail=false,orbitMode=false,area=0,unit=1,position=0,previous=-1,travel=null,lastTick=0,screen='',restoreScroll=0;
const stops=[0,.82,1.10,1.82,2.10,2.82,3.10,3.82,4.12,4.76],chapterFrames=[0,194,374,554,695];
const seq=new MotionSequence($('#flightCanvas'),$('#flightPoster'));
history.scrollRestoration='manual';planets.forEach((_,i)=>createWorld(i));
let lastWidth=0,lastHeight=0;
function resize(){
 const w=innerWidth,h=innerHeight,major=!lastWidth||w!==lastWidth||Math.abs(h-lastHeight)>180;
 if(major){unit=Math.round(h*(vertical.matches?2.12:2.65));lastWidth=w;lastHeight=h}
 $('#rail').style.height=(unit*stops[9]+document.documentElement.clientHeight)+'px';
 if(major)scrollTo(0,Math.round(position*unit));
 seq.setMode();previous=-1;
}
resize();addEventListener('resize',resize,{passive:true});
function changeMenu(on){journey.classList.toggle('menu-open',on);menu.setAttribute('aria-expanded',on)}
menu.onclick=()=>changeMenu(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('pointerdown',e=>{if(!e.target.closest('header'))changeMenu(false)});
audioButton.onclick=()=>{if(!sound.paused)sound.pause();else sound.play().catch(()=>audioButton.setAttribute('aria-pressed','false'))};
for(const name of ['playing','pause'])sound.addEventListener(name,()=>{
 audioButton.setAttribute('aria-pressed',!sound.paused);audioButton.setAttribute('aria-label',sound.paused?'Включить звук':'Выключить звук');
 $('.soundLabel').textContent=sound.paused?'Звук':'Звук вкл.';
});
let resumeSound=false;
$('#play').onclick=()=>{resumeSound=!sound.paused;sound.pause();theater.showModal();movie.play().catch(()=>{})};
theater.addEventListener('close',()=>{movie.pause();if(resumeSound)sound.play().catch(()=>{});resumeSound=false});
$('#close').onclick=()=>theater.close();
const full=$('#full');full.hidden=!document.fullscreenEnabled;
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{full.hidden=true}};
document.addEventListener('fullscreenchange',()=>full.setAttribute('aria-label',document.fullscreenElement?'Выйти из полноэкранного режима':'Во весь экран'));
function updateScreen(i,showDetail,section){
 const key=i+'-'+showDetail+'-'+section+'-'+orbitMode;if(key===screen)return;
 screen=key;world=i;detail=showDetail;area=section;
 const p=planets[i],info=showDetail||orbitMode;
 const accent=section===2?[255,178,105]:p.light;
 document.documentElement.style.setProperty('--accent','rgb('+accent+')');
 document.documentElement.style.setProperty('--rgb',accent.join(','));
 journey.classList.toggle('details',info);journey.classList.toggle('orbit',orbitMode);
 for(let n=0;n<4;n++)planets[n].button.setAttribute('aria-pressed',n===i);
 $('#count').textContent='0'+(i+1);
 $('#category').textContent=orbitMode?'На орбите · '+p.label:'Планета '+p.label;
 $('#worldName').innerHTML=lettering(p.name);$('#lead').innerHTML=info?p.about:p.line;
 $('#metrics').innerHTML=['Диаметр','Длина года','Спутники'].map((x,j)=>'<div><dt>'+x+'</dt><dd>'+p.data[j]+'</dd></div>').join('');
 $('#explore span').textContent=orbitMode?'Вернуться к полёту':showDetail?(i===3?'Атлас планет':'Далее · '+planets[i+1].label):'Исследовать';
 orbitOpen.hidden=!showDetail||orbitMode;
 navButtons.forEach((b,j)=>{b.classList.toggle('current',j===section);if(j===section)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 lastDraw=0;
}
function visible(el,alpha){el.hidden=alpha<.001;el.inert=alpha<.35;el.style.opacity=alpha}
function frameAt(v){const i=clamp(Math.floor(v),0,3),f=clamp(v-i);return Math.round(chapterFrames[i]+(chapterFrames[i+1]-chapterFrames[i])*f)}
function render(v){
 const i=clamp(Math.floor(v),0,3),f=clamp(v-i),section=v>=4.44?2:v>=4?1:0;
 const entry=i?smooth(0,.09,f):1,info=f>=.65,intro=entry*(1-smooth(.16,.36,f)),outro=smooth(.68,.80,f)*(1-smooth(.91,.992,f));
 const finalFade=1-smooth(3.94,4.06,v),atl=smooth(3.94,4.1,v),shift=smooth(4.29,4.76,v);
 if(!orbitMode)seq.request(frameAt(v));updateScreen(i,info,section);
 journey.classList.toggle('inFlight',!orbitMode&&intro<.1&&outro<.1&&v<4);
 const filmVisible=(1-atl)*(orbitMode?0:1);seq.visible=filmVisible>.001;
 $('#flightCanvas').style.opacity=filmVisible;$('#flightPoster').style.opacity=filmVisible;space.style.opacity=orbitMode?1:atl;
 const alpha=orbitMode?1:Math.max(intro,outro)*finalFade;
 journey.style.setProperty('--copy-visibility',String(alpha));
 visible(story,alpha);story.style.translate='0 '+(reduced.matches?0:(1-alpha)*16)+'px';
 visible(footer,orbitMode?0:finalFade);visible(view,orbitMode?1:0);orbitClose.hidden=!orbitMode;
 if(orbitMode)prepareModel();track.style.width=(clamp(v/4)*100)+'%';
 const a=atl*(1-shift);visible(atlas,a);visible(about,shift);
 if(!atlas.hidden)atlas.style.transform='translateY('+(-shift*60+(1-atl)*28)+'px)';
 if(!about.hidden)about.style.transform='translateY('+((1-shift)*32)+'px)';
}
function place(v){position=v;scrollTo(0,Math.round(unit*v));render(v);previous=v}
function setOrbit(on){
 if(on===orbitMode)return;travel=null;orbitMode=on;journey.classList.toggle('globeOpen',on);
 if(on){restoreScroll=position;document.body.classList.add('lockScroll')}
 else{document.body.classList.remove('lockScroll');place(restoreScroll)}
 previous=-1;render(position);
 if(on)orbitClose.focus({preventScroll:true});else if(!orbitOpen.hidden)orbitOpen.focus({preventScroll:true});
}
orbitOpen.onclick=()=>setOrbit(true);orbitClose.onclick=()=>setOrbit(false);
function stopTrip(){travel=null}
function jump(index,cinematic=false){
 index=clamp(index,0,9);changeMenu(false);const to=stops[index];
 if(theater.open)return;if(orbitMode)setOrbit(false);
 if(cinematic&&!reduced.matches&&Math.abs(to-position)>.025){
  const delta=Math.abs(to-position);travel={start:performance.now(),from:position,to,duration:clamp(delta*4000,650,3500)};return;
 }
 travel=null;place(to);
}
document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>jump(+b.dataset.jump));
$('#prev').onclick=()=>jump(2*((world+3)%4));$('#next').onclick=()=>jump(2*((world+1)%4));
function advance(){if(orbitMode){setOrbit(false);return}const n=stops.findIndex(x=>x>position+.025);if(n>=0)jump(n,true);else jump(0)}
$('#scroll').onclick=advance;explore.onclick=()=>orbitMode?setOrbit(false):jump(world*2+(detail?2:1),true);
for(const name of ['wheel','touchstart','pointerdown'])addEventListener(name,stopTrip,{passive:true});
addEventListener('keydown',e=>{
 if(theater.open||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='Escape'){changeMenu(false);if(orbitMode)setOrbit(false);return}if(orbitMode)return;
 if(['ArrowRight','ArrowLeft','Home','End','PageDown','PageUp','ArrowDown','ArrowUp',' '].includes(e.key)){
  if(e.key===' '&&e.target.closest('button'))return;e.preventDefault();stopTrip();
  if(e.key==='ArrowRight')$('#next').click();else if(e.key==='ArrowLeft')$('#prev').click();
  else if(e.key==='Home'||e.key==='End')jump(e.key==='Home'?0:9);
  else if(e.key==='PageUp'||e.key==='ArrowUp'){const n=stops.findLastIndex(x=>x<position-.03);jump(Math.max(0,n),true)}else advance();
 }
});
function tick(now){
 const dt=Math.min(.06,lastTick?(now-lastTick)*.001:.016);lastTick=now;
 if(!orbitMode&&!theater.open){
  if(travel){const q=clamp((now-travel.start)/travel.duration);position=travel.from+(travel.to-travel.from)*(.5-.5*Math.cos(Math.PI*q));scrollTo(0,Math.round(position*unit));if(q===1)travel=null}
  else{const target=clamp(scrollY/unit,0,stops[9]);position+=(target-position)*(reduced.matches?1:1-Math.exp(-dt*12));if(Math.abs(target-position)<.00025)position=target}
 }
 if(previous!==position){render(position);previous=position}
 if(!theater.open){seq.paint();if(orbitMode)updateGlobe(now,dt,world)}
 requestAnimationFrame(tick);
}
render(0);requestAnimationFrame(tick);
