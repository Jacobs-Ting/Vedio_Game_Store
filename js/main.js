/* Bibi's Little Arcade — classic scripts, no network or module loader. */
(()=>{'use strict';
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const THEMES=[['gothic','白骨女王','ARPG','#332047','#bd87ff','☠'],['fantasy','奇幻無雙','動作','#773947','#ffcb72','⚔'],['scifi','星際變形戰線','射擊','#254969','#7feaff','✈'],['retro','雙人太空射擊','射擊','#33324f','#ff879f','✦'],['monster','3D怪獸拼圖','益智','#36745f','#c7f488','♜'],['magic','魔法塗色屋','創作','#a76a91','#ffd0ed','★'],['engineer','工程師模擬器','模擬','#34546b','#84ffd8','⚙'],['custom','小小圖書館','故事','#876141','#ffe1a0','▤']];
const DEFAULT=()=>({schemaVersion:1,storeConfig:{name:'鼻鼻的小小電玩店'},arcadeMachines:THEMES.map((t,i)=>({id:'arcade_'+i,title:t[1],titleEn:'',category:t[2],description:['召集亡靈軍團，踏入紫月下的黑暗奇幻冒險。','在千軍萬馬的戰場，寫下自己的英雄傳說。','戰機與機甲雙型態，穿梭星際戰線。','和最好的夥伴，一起守護宇宙！','把想像中的怪獸，一片片拼成自己的模樣。','拿起魔法畫筆，讓小世界染上喜歡的顏色。','歡迎來到工程師的日常：今天又是哪裡有 BUG？','翻開一頁故事，走進屬於你的冒險。'][i],controls:'操作方式待開發者填寫',version:'待設定',updatedAt:'',developer:'鼻鼻',url:'',cover:'',screenshots:[],previewVideo:'',theme:t[0],primaryColor:t[3],secondaryColor:t[4],emissiveColor:t[4],position:{x:(i%4-1.5)*3.05,y:0,z:i<4?-4.2:2.2},rotation:0,scale:1,players:i===3?2:1,coinCost:[5,4,3,2,3,2,4,2][i],launchMode:'newTab',featured:i===0,isNew:i<2,enabled:true,status:'comingSoon',npcPopularity:.8})),furniture:[],lightingConfig:{mode:'night'},npcConfig:{quality:'medium'},audioConfig:{volume:.25},cameraConfig:{autoRotate:false}});
let data=DEFAULT(),storageOK=true,scene,camera,renderer,worldGroup,machines=[],npcs=[],selected=null,editing=false,drag=null,ray,mouse,hover=null,last=0,clock=0,bubbleTimer=0,bubbles=[],audioCtx=null,sound=false,history=[],future=[],launches=0;
let view={theta:.48,phi:.76,zoom:1,target:null},smooth=null,returnView=null;
const panel=$('#panel'),body=$('#panelBody');
function toast(t){$('#toast').textContent=t;$('#toast').style.opacity=1;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.opacity=0,3200)}
function validURL(v){if(!v)return true;if(/[\u0000-\u0020\\]/.test(v))return false;return /^https?:\/\//i.test(v)?(()=>{try{return !!new URL(v).hostname}catch{return false}})():!/^\/\/|^[a-z][a-z\d+.-]*:|^\//i.test(v)&&/^(\.\.?\/)?[^<>]+\.html?(?:[?#].*)?$/i.test(v)}
function canLaunch(m){return typeof m.url==='string'&&m.url.trim().length>0&&validURL(m.url)}
function syncStatus(m){m.status=canLaunch(m)?'ready':'comingSoon';return m}
function media(v){return !v||/^data:image\/(png|jpeg|webp|gif);base64,[a-z\d+/=]+$/i.test(v)||/^https?:\/\//i.test(v)||/^(?:\.\/)?[\w\-./%]+\.(png|jpg|jpeg|webp|gif)$/i.test(v)}
function validate(d){if(!d||d.schemaVersion!==1||!Array.isArray(d.arcadeMachines)||d.arcadeMachines.length>80)throw Error('不相容的格式：需要 schemaVersion 1，最多80台街機');let ids=new Set;for(const m of d.arcadeMachines){if(!m||typeof m.id!=='string'||ids.has(m.id)||!m.id||typeof m.title!=='string'||!m.title.trim())throw Error('街機名稱或ID無效／重複');ids.add(m.id);if(!validURL(m.url)||!media(m.cover)||!Array.isArray(m.screenshots)||!m.screenshots.every(media))throw Error('網址或圖片格式無效');if(!['newTab','iframe','relative'].includes(m.launchMode)||!THEMES.some(t=>t[0]===m.theme))throw Error('未知主題或啟動模式');if(!m.position||!Number.isFinite(m.position.x)||!Number.isFinite(m.position.z)||Math.abs(m.position.x)>100||Math.abs(m.position.z)>100||!Number.isFinite(m.rotation)||!Number.isFinite(m.scale)||m.scale<.6||m.scale>1.5)throw Error('位置、角度或尺寸無效');for(const k of ['primaryColor','secondaryColor','emissiveColor'])if(!/^#[0-9a-f]{6}$/i.test(m[k]))throw Error('顏色必須為6碼色碼');if(!Number.isFinite(m.npcPopularity)||m.npcPopularity<0||m.npcPopularity>1)throw Error('人氣權重無效');if(m.coinCost===undefined)m.coinCost=[5,4,3,2,3,2,4,2][Math.max(0,THEMES.findIndex(t=>t[0]===m.theme))];if(!Number.isInteger(m.coinCost)||m.coinCost<2||m.coinCost>5)throw Error('投幣金額必須為2～5元整數');syncStatus(m);}return d}
const persistence=window.ArcadeStore;
let changeRevision=0,pendingSaves=0,storageLoadError=false,storageLoading=true;
const localRestore=persistence.readLocal(validate);
if(localRestore.record)data=localRestore.record.data;
storageLoadError=localRestore.rejected;
try{launches=+localStorage.getItem('bibi-launches')||0}catch{}
function storageWarning(){toast('尚未保存！請先匯出JSON備份，避免重新整理後遺失');$('#saveState').textContent='⚠ 尚未保存・請匯出JSON備份'}
async function save(){
window.ArcadeMusic?.setVolume(data.audioConfig?.volume??.25);try{validate(data)}catch(error){storageOK=false;storageWarning();return false}changeRevision++;pendingSaves++;$('#saveState').textContent='正在儲存…';
let result;try{result=await persistence.save(data)}catch{result={ok:false}}
pendingSaves--;if(!pendingSaves){storageOK=result.ok;if(storageOK)$('#saveState').textContent='✓ 已儲存於此瀏覽器';else storageWarning()}
return result.ok;
}
let launchInFlight=false;
function coinCost(m){return Number.isInteger(m.coinCost)&&m.coinCost>=2&&m.coinCost<=5?m.coinCost:3}
const wallet=window.createArcadeWallet(window.createArcadeStore(window,{key:'bibi-arcade-wallet-v1',legacyKey:null,database:'bibi-arcade-wallet'}),state=>{
$('#wallet').textContent=`◉ ${state.balance} 元`;
$('#wallet').classList.toggle('low-balance',state.balance<5);
$('#wallet').title=`模擬代幣・${state.persisted?'餘額已保存':'餘額保存暫時不可用'}・不足2元時重新整理補回100元`;
updateCoinButton();
});
function updateCoinButton(){if(!selected||!panel.open)return;const m=data.arcadeMachines.find(a=>a.id===selected),button=$('#launch');if(!m||!button)return;const state=wallet.snapshot();button.disabled=!canLaunch(m)||!state.loaded||launchInFlight||state.balance<coinCost(m);button.textContent=!canLaunch(m)?'尚未設定遊戲連結':!state.loaded?'正在讀取代幣…':launchInFlight?'投幣中…':state.balance<coinCost(m)?'代幣不足':`投幣 ${coinCost(m)} 元・開始遊戲 ↗`;const hint=$('#coinHint');if(hint)hint.textContent=`模擬代幣餘額 ${state.balance} 元・每次啟動收取 ${coinCost(m)} 元。`+(state.balance<2?' 代幣用完了，重新整理即可補回100元。':state.balance<coinCost(m)?' 可先玩較便宜的機台；不足2元後重新整理可補回100元。':'');}
$('#wallet').onclick=()=>{const state=wallet.snapshot();toast(`模擬代幣 ${state.balance} 元；每次遊玩2～5元，不足2元時重新整理補回100元。`)};
function checkpoint(){history.push(JSON.stringify(data));if(history.length>30)history.shift();future=[]}
function open(html){body.innerHTML=html;if(!panel.open)panel.showModal()}
function close(){panel.close();if(returnView){smooth={...returnView,target:returnView.target.clone()};returnView=null}selected=null}
$('.close').onclick=close;panel.addEventListener('cancel',e=>{e.preventDefault();close()});$('#player .close').onclick=()=>{$('#player iframe').src='about:blank';$('#player').close();window.ArcadeMusic?.setGameActive(false)};$('#player').addEventListener('cancel',()=>{ $('#player iframe').src='about:blank';window.ArcadeMusic?.setGameActive(false)});
const download=(obj,name)=>{let a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
function tone(freq=600){if(!sound)return;try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();audioCtx.resume();let o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='square';o.frequency.setValueAtTime(freq,audioCtx.currentTime);o.frequency.exponentialRampToValueAtTime(freq*1.5,audioCtx.currentTime+.1);g.gain.setValueAtTime((data.audioConfig?.volume??.25)*.12,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.16);o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.18)}catch{}}
let floorW=16,floorD=14,obstacles=[];
function sizeStore(){let active=data.arcadeMachines.filter(m=>m.enabled);floorW=Math.max(16,...active.map(m=>Math.abs(m.position.x)*2+4));floorD=Math.max(14,...active.map(m=>Math.abs(m.position.z)*2+6))}
const matCache=new Map,geoCache=new Map;
function material(c,glow=false){let key=c+glow;if(!matCache.has(key))matCache.set(key,new THREE.MeshStandardMaterial({color:c,roughness:.6,metalness:.12,emissive:glow?c:0,emissiveIntensity:glow?.8:0}));return matCache.get(key)}
function box(g,w,h,d,c,x=0,y=0,z=0,glow=false){let key=[w,h,d].join(',');if(!geoCache.has(key))geoCache.set(key,new THREE.BoxGeometry(w,h,d));let o=new THREE.Mesh(geoCache.get(key),material(c,glow));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o}
function sphere(g,r,c,x,y,z,sx=1,sy=1,sz=1){let key='s'+r;if(!geoCache.has(key))geoCache.set(key,new THREE.SphereGeometry(r,14,10));let o=new THREE.Mesh(geoCache.get(key),material(c));o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;g.add(o);return o}
function cylinder(g,r,h,c,x,y,z){let o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,16),material(c));o.position.set(x,y,z);o.castShadow=true;g.add(o);return o}
function label(g,text,w,h,x,y,z,color='#f6e6ff',bg='#30233f'){let cv=document.createElement('canvas');cv.width=768;cv.height=128;let c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,768,128);c.fillStyle=color;c.font='bold 54px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,384,66,735);let t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;let o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t}));o.position.set(x,y,z);g.add(o);o.userData.dispose=true;return o}
function plant(g,x,z){cylinder(g,.29,.45,'#c79085',x,.23,z);for(let i=0;i<6;i++){let a=i*Math.PI/3;sphere(g,.23,'#7cae83',x+Math.sin(a)*.2,.7+Math.random()*.25,z+Math.cos(a)*.2,.6,1.6,.7)}}
function buildRoom(){let g=worldGroup;obstacles=[];box(g,floorW+.5,.45,floorD+.5,'#423b62',0,-.25,0);for(let x=-floorW/2;x<floorW/2;x++)for(let z=-floorD/2;z<floorD/2;z++)box(g,.97,.045,.97,(Math.round(x+z)%2===0)?'#5c5778':'#686080',x+.5,0,z+.5);
box(g,floorW,.2,.09,'#ce91ed',0,.06,floorD/2,true);box(g,floorW,4,.2,'#403653',0,2,-floorD/2);box(g,.2,3.9,floorD,'#39364f',-floorW/2,1.95,0);box(g,floorW,.09,.1,'#e4acff',0,3.8,-floorD/2+.14,true);box(g,.1,.09,floorD,'#9bc8ff',-floorW/2+.14,3.8,0,true);
label(g,'BIBI’S  LITTLE  ARCADE',8,.7,0,3.15,-floorD/2+.13,'#f2d2ff','#443154');label(g,'PLAY · CREATE · REPEAT',4,.3,0,2.55,-floorD/2+.14,'#c7ffb0','#443154');
for(let i=0;i<4;i++){let l=box(g,.13,.13,floorD-2,['#ce9bff','#ffb3cb','#9ee3ec','#f4da9d'][i],-5+i*3.2,4.3,0,true)}
// Lounge and counter occupy the side strips; navigation treats them as solid.
let sx=floorW/2-1.1;box(g,1.6,.55,3.2,'#b7859d',sx,.4,-3);box(g,.3,.9,3.2,'#d3a3b4',sx+.65,.72,-3);for(let z of [-4,-2])box(g,1.5,.65,.22,'#d3a3b4',sx,.7,z);cylinder(g,.55,.4,'#cda990',sx,.25,-.7);cylinder(g,.12,.16,'#f5d7c4',sx,.54,-.7);obstacles.push({x:sx,z:-2.5,w:2.1,d:5});
box(g,1.65,1,2.2,'#c79985',-floorW/2+1.15,.5,3.8);box(g,1.85,.15,2.4,'#ecd5af',-floorW/2+1.15,1.05,3.8);box(g,.65,.5,.2,'#262e47',-floorW/2+1.15,1.35,3.7);obstacles.push({x:-floorW/2+1.15,z:3.8,w:2.2,d:2.8});
let vx=floorW/2-1.15,vz=3.7;box(g,1.35,2.4,1.1,'#759aaf',vx,1.2,vz);box(g,1.1,1.55,.08,'#263c55',vx,1.4,vz+.57);for(let i=0;i<6;i++)cylinder(g,.1,.29,['#f5c987','#e49caf','#9de5c1'][i%3],vx-.32+(i%3)*.32,1.1+Math.floor(i/3)*.5,vz+.63);label(g,'SODA',1,.2,vx,2.23,vz+.57);obstacles.push({x:vx,z:vz,w:1.8,d:1.6});
plant(g,-floorW/2+.7,-floorD/2+.7);plant(g,floorW/2-.7,-floorD/2+.7);plant(g,floorW/2-.7,floorD/2-1);label(g,'WELCOME, PLAYER ♥',4,.38,0,.38,floorD/2+.26,'#e8f6ba','#423b62');
for(let i=0;i<3;i++){label(g,['✦  NEW WORLDS','★  HIGH SCORE','♥  MADE WITH AI'][i],2,.55,-5+i*5,1.5,-floorD/2+.15,'#e9d7b4','#554466')}
}
class ArcadeFactory{static create(m){let g=new THREE.Group;g.position.set(m.position.x,0,m.position.z);g.rotation.y=m.rotation;g.scale.setScalar(m.scale);let p=m.primaryColor,s=m.secondaryColor,e=m.emissiveColor;
box(g,1.7,.2,1.45,'#211f32',0,.12,0);box(g,1.55,1.2,1.3,p,0,.8,0);box(g,1.55,1.25,.8,p,0,1.9,-.22);box(g,1.7,.5,1,p,0,2.72,-.18);box(g,1.51,.34,.06,e,0,2.73,.34,true);label(g,m.title,1.4,.25,0,2.74,.38,'#fff5ef',p);box(g,1.35,1.05,.08,'#131521',0,1.93,.23);box(g,1.7,.18,.82,s,0,1.32,.48);for(let x of [-.76,.76])box(g,.055,2.5,.07,e,x,1.5,.39,true);
let cv=document.createElement('canvas');cv.width=256;cv.height=224;let tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;let screen=new THREE.Mesh(new THREE.PlaneGeometry(1.17,.88),new THREE.MeshBasicMaterial({map:tx}));screen.position.set(0,1.94,.28);g.add(screen);
for(let j=0;j<m.players;j++){let x=m.players===2?(j-.5)*.72:-.3;cylinder(g,.045,.23,'#282238',x,1.52,.55);sphere(g,.095,e,x,1.66,.55);for(let i=0;i<3;i++)cylinder(g,.055,.04,['#ff8a9e','#fbe68a','#8ee9e7'][i],x+.27+i*.11,1.44,.59)}
box(g,.19,.28,.025,'#191624',0,.65,.67);box(g,.12,.035,.03,'#c1b4d1',0,.73,.69);for(let i=0;i<5;i++)box(g,.16,.025,.03,'#171b2a',-.48+i*.24,1.13,.67);
let stool=new THREE.Group;g.add(stool);cylinder(stool,.33,.13,s,0,.66,1.25);cylinder(stool,.065,.5,'#a6a0b7',0,.34,1.25);cylinder(stool,.32,.07,'#353247',0,.09,1.25);
const symbol=THEMES.find(t=>t[0]===m.theme)?.[5]||'★';label(g,symbol,.6,.4,0,.85,.675,s,p);for(let x of [-.87,.87]){sphere(g,.14,e,x,2.94,-.16);if(m.theme==='gothic'||m.theme==='monster')box(g,.1,.35,.1,s,x,3.12,-.16)}
let ring=new THREE.Mesh(new THREE.TorusGeometry(1.15,.035,5,40),material(e,true));ring.rotation.x=-Math.PI/2;ring.position.y=.08;ring.visible=false;g.add(ring);g.traverse(o=>o.userData.machine=m.id);
let obj={g,m,cv,tx,ring,screen,image:null,count:0};if(m.cover){let img=new Image;img.onload=()=>obj.image=img;img.onerror=()=>{};img.src=m.cover}return obj}}
function disposeGroup(g){g.traverse(o=>{if(o.isMesh){if(o.material?.map){o.material.map.dispose();o.material.dispose()}if(![...geoCache.values()].includes(o.geometry))o.geometry.dispose()}});scene.remove(g)}
function rebuild(){if(!renderer)return;sizeStore();if(worldGroup)disposeGroup(worldGroup);worldGroup=new THREE.Group;scene.add(worldGroup);buildRoom();machines=[];for(let m of data.arcadeMachines.filter(m=>m.enabled)){let a=ArcadeFactory.create(m);machines.push(a);worldGroup.add(a.g);let c=Math.abs(Math.cos(m.rotation)),s=Math.abs(Math.sin(m.rotation));obstacles.push({x:m.position.x,z:m.position.z+.1,w:(1.8*c+2.7*s)*m.scale,d:(2.7*c+1.8*s)*m.scale})}if(editing){let grid=new THREE.GridHelper(Math.max(floorW,floorD),Math.ceil(Math.max(floorW,floorD)*2),'#e2ff97','#a7a1c3');grid.position.y=.055;worldGroup.add(grid)}createNPCs();updateStats()}
function drawScreen(a,t){let c=a.cv.getContext('2d'),m=a.m;c.fillStyle='#111426';c.fillRect(0,0,256,224);if(a.image){try{c.drawImage(a.image,0,0,256,184)}catch{}}else{c.fillStyle=m.emissiveColor;for(let i=0;i<25;i++){let x=(i*47+Math.sin(t+i)*10)%256,y=(i*37+t*14)%180;c.globalAlpha=.2+(i%4)*.15;c.fillRect(x,y,3,3)}c.globalAlpha=1;let cx=128+Math.sin(t)*42;c.fillStyle=m.secondaryColor;for(let i=0;i<7;i++)c.fillRect(cx+(i-3)*10,100-Math.abs(i-3)*8,8,30+Math.abs(i-3)*4);c.font='bold 18px sans-serif';c.textAlign='center';c.fillText(m.title,128,35,240);c.strokeStyle=m.emissiveColor;c.strokeRect(13,55,230,110)}c.globalAlpha=1;c.fillStyle='#eaffba';c.font='12px monospace';c.textAlign='center';c.fillText(m.url?'PRESS START':'COMING SOON',128,207);a.tx.needsUpdate=true}
// Grid A*: every route is checked against cabinet and furniture footprints.
function blocked(x,z){return Math.abs(x)>floorW/2-.45||Math.abs(z)>floorD/2-.45||obstacles.some(o=>Math.abs(x-o.x)<o.w/2+.24&&Math.abs(z-o.z)<o.d/2+.24)}
const NPC_GAP=.52;
const flatDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const snapPoint=p=>new THREE.Vector3(Math.round(p.x*2)/2,0,Math.round(p.z*2)/2);
function segmentClear(a,b){let length=flatDistance(a,b),steps=Math.max(1,Math.ceil(length/.1));for(let i=1;i<=steps;i++){let t=i/steps;if(blocked(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}return true}
function pointAvailable(p,n=null,reservations=true){return !blocked(p.x,p.z)&&!npcs.some(o=>o!==n&&(flatDistance(p,o.g.position)<.64||(reservations&&o.destination&&flatDistance(p,o.destination)<.64)))}
function route(from,to,mover=null){
const key=(x,z)=>x+','+z,endPoint=snapPoint(to);
if(blocked(endPoint.x,endPoint.z))return [];
const end=[endPoint.x*2,endPoint.z*2],open=[],came=new Map,dist=new Map,seen=new Set,roots=new Set;
const others=mover?npcs.filter(o=>o!==mover):[];
const center=snapPoint(from);
// A sidestep may leave the grid. Connect to any visible nearby node instead of
// repeatedly forcing the visitor back toward an occupied rounded start cell.
for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
let p=new THREE.Vector3(center.x+dx*.5,0,center.z+dz*.5);
if(!segmentClear(from,p))continue;
let steps=Math.max(1,Math.ceil(flatDistance(from,p)/.1)),clear=true;
for(let i=1;i<=steps&&clear;i++){let q={x:from.x+(p.x-from.x)*i/steps,z:from.z+(p.z-from.z)*i/steps};if(others.some(o=>flatDistance(q,o.g.position)<NPC_GAP&&flatDistance(q,o.g.position)<flatDistance(from,o.g.position)-1e-6))clear=false}
if(!clear)continue;
let v=[p.x*2,p.z*2],k=key(...v);roots.add(k);dist.set(k,flatDistance(from,p)*2);open.push(v);
}
let found=null;
for(let count=0;open.length&&count<3500;count++){
open.sort((a,b)=>(dist.get(key(...a))+Math.abs(a[0]-end[0])+Math.abs(a[1]-end[1]))-(dist.get(key(...b))+Math.abs(b[0]-end[0])+Math.abs(b[1]-end[1])));
let v=open.shift(),k=key(...v);if(seen.has(k))continue;seen.add(k);if(v[0]===end[0]&&v[1]===end[1]){found=v;break}
for(let [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
let w=[v[0]+dx,v[1]+dz],wk=key(...w),p={x:w[0]/2,z:w[1]/2};
if(blocked(p.x,p.z)||seen.has(wk))continue;
// Standing players and reserved destinations are obstacles; moving traffic adds a routing cost.
if(others.some(o=>(o.state!=='WALK'&&flatDistance(p,o.g.position)<NPC_GAP)||(o.destination&&flatDistance(p,o.destination)<NPC_GAP)))continue;
let crowd=others.reduce((sum,o)=>sum+(flatDistance(p,o.g.position)<.85?3:0),0),d=dist.get(k)+1+crowd;
if(!dist.has(wk)||d<dist.get(wk)){dist.set(wk,d);came.set(wk,v);open.push(w)}
}}
if(!found)return [];
let result=[];while(!roots.has(key(...found))){result.unshift(new THREE.Vector3(found[0]/2,0,found[1]/2));found=came.get(key(...found));if(!found)return []}
let first=new THREE.Vector3(found[0]/2,0,found[1]/2);if(flatDistance(from,first)>.025)result.unshift(first);
return result;
}
function makeNPC(i){let g=new THREE.Group,shirt=['#d7b186','#ba92d5','#93b9cc','#e6a2ae','#95bca1','#e8cf96'][i%6],skin=['#edc3a5','#d3a084','#f3d4bd'][i%3];let torso=box(g,.35,.4,.25,shirt,0,.65,0);let head=sphere(g,.25,skin,0,1,0,1,1.07,.95);sphere(g,.255,['#4a3543','#583f32','#282c40'][i%3],0,1.09,-.055,1,.8,.9);for(let x of [-.085,.085])sphere(g,.026,'#322934',x,1.02,.226);sphere(g,.018,'#c48284',0,.94,.235,1.4,.5,.4);let arms=[],legs=[];for(let x of [-1,1]){let arm=new THREE.Group;arm.position.set(x*.23,.79,0);box(arm,.12,.32,.14,shirt,0,-.13,0);sphere(arm,.065,skin,0,-.3,0);g.add(arm);arms.push(arm);let leg=new THREE.Group;leg.position.set(x*.105,.46,0);box(leg,.13,.32,.14,'#48465f',0,-.15,0);box(leg,.15,.09,.22,'#eadfce',0,-.32,.035);g.add(leg);legs.push(leg)}if(i%4===0){let glass=box(g,.4,.025,.04,'#252338',0,1.03,.25);for(let x of [-.09,.09])box(g,.14,.1,.025,'#6b7184',x,1.03,.25)}if(i%5===1)cylinder(g,.29,.09,shirt,0,1.27,0);g.scale.setScalar(i===11?.7:1);return {g,arms,legs,state:'IDLE',timer:Math.random()*7,path:[],machine:null,slot:null,name:i===0?'鼻鼻':i===1?'汎汎':'玩家',phase:i*1.7}}
function freePoint(n=null){for(let i=0;i<250;i++){let p=snapPoint({x:(Math.random()-.5)*(floorW-1),z:(Math.random()-.5)*(floorD-1)});if(pointAvailable(p,n))return p}return null}
function createNPCs(){npcs=[];let count=({low:8,medium:16,high:30})[data.npcConfig?.quality]||16;for(let i=0;i<count;i++){let p=freePoint();if(!p)break;let n=makeNPC(i);n.id=i;n.stuck=0;n.retry=0;n.g.position.copy(p);worldGroup.add(n.g);npcs.push(n)}}
function machinePoint(a,slot){let v=new THREE.Vector3(slot===0?0:slot%2?.75:-.75,0,(slot===0?1.9:2.8+Math.floor((slot-1)/2)*.8)*a.m.scale);v.x*=a.m.scale;v.applyAxisAngle(new THREE.Vector3(0,1,0),a.m.rotation);v.x+=a.m.position.x;v.z+=a.m.position.z;return snapPoint(v)}
function releaseSpot(n){n.machine=null;n.slot=null;n.destination=null}
function startWalk(n,p,next='IDLE',machine=null,slot=null){
if(!p||!pointAvailable(p,n)||flatDistance(n.g.position,p)<.2)return false;
let path=route(n.g.position,p,n);if(!path.length)return false;
n.path=path;n.destination=p.clone();n.machine=machine;n.slot=slot;n.next=next;n.state='WALK';n.stuck=0;n.retry=0;n.progressTime=0;n.progressDistance=undefined;return true;
}
function choose(n){
releaseSpot(n);n.path=[];
if(Math.random()<.74&&machines.length){
// Try other cabinets when the first is full, blocked or unreachable.
let choices=machines.map(a=>({a,score:Math.random()*Math.max(.05,a.m.npcPopularity??.8)})).sort((a,b)=>b.score-a.score);
for(let {a} of choices){for(let slot=0;slot<4;slot++){
if(npcs.some(o=>o!==n&&o.machine===a&&o.slot===slot))continue;
if(startWalk(n,machinePoint(a,slot),slot===0?'PLAY':slot===1?'QUEUE':'WATCH',a,slot))return;
}}}
for(let i=0;i<12;i++)if(startWalk(n,freePoint(n),Math.random()<.5?'CHAT':'REST'))return;
if(escapeCrowd(n))return;
n.state='IDLE';n.timer=.7+Math.random();
}
function safeStep(n,p){
if(!segmentClear(n.g.position,p))return false;
return !npcs.some(o=>{if(o===n)return false;let before=flatDistance(n.g.position,o.g.position),after=flatDistance(p,o.g.position);return after<NPC_GAP&&after<before-1e-6});
}
function escapeCrowd(n){
// Two people can fit side by side between cabinets while neither can reach the
// centre grid node. Move along the clear aisle first, then return to grid routing.
for(let radius of [.8,1.3])for(let i=0;i<16;i++){
let angle=i*Math.PI/8,p=new THREE.Vector3(n.g.position.x+Math.sin(angle)*radius,0,n.g.position.z+Math.cos(angle)*radius);
if(!pointAvailable(p,n)||!segmentClear(n.g.position,p))continue;
let clear=true;for(let j=1;j<=Math.ceil(radius/.08)&&clear;j++){let t=j/Math.ceil(radius/.08),q={x:n.g.position.x+(p.x-n.g.position.x)*t,z:n.g.position.z+(p.z-n.g.position.z)*t};if(npcs.some(o=>o!==n&&flatDistance(q,o.g.position)<NPC_GAP&&flatDistance(q,o.g.position)<flatDistance(n.g.position,o.g.position)-1e-6))clear=false}
if(!clear)continue;
releaseSpot(n);n.destination=p;n.path=[p];n.next='IDLE';n.state='WALK';n.stuck=0;n.retry=0;n.progressTime=0;n.progressDistance=undefined;return true;
}return false;
}
function yieldWay(n){
// Leave a contested corridor for an unreserved nearby space instead of waiting forever.
const origin=n.g.position,candidates=[];
for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++){let p=snapPoint({x:origin.x+dx*.5,z:origin.z+dz*.5});if(flatDistance(p,origin)>.6&&pointAvailable(p,n))candidates.push(p)}
candidates.sort((a,b)=>flatDistance(a,origin)-flatDistance(b,origin));
for(let p of candidates)if(startWalk(n,p,'IDLE'))return true;
return escapeCrowd(n);
}
function moveNPC(n,dt){
while(n.path.length&&flatDistance(n.path[0],n.g.position)<.035)n.path.shift();
if(!n.path.length){n.state=n.next||'IDLE';n.timer=n.state==='IDLE'?.5:6+Math.random()*8;n.stuck=0;if(n.machine)n.g.rotation.y=n.machine.m.rotation+Math.PI;return false}
let goal=n.path[0],dx=goal.x-n.g.position.x,dz=goal.z-n.g.position.z,d=Math.hypot(dx,dz),step=Math.min(d,dt*.85),base=Math.atan2(dx,dz);
// A consistent right-hand passing bias breaks symmetric head-on stops.
let angles=n.stuck>.1?[0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2]:[0];
let moved=false;
for(let offset of angles){let angle=base+offset,p=new THREE.Vector3(n.g.position.x+Math.sin(angle)*step,0,n.g.position.z+Math.cos(angle)*step);if(safeStep(n,p)){n.g.position.x=p.x;n.g.position.z=p.z;n.g.rotation.y=angle;moved=true;break}}
// Track progress toward the destination, not breathing motion or sideways shuffling.
n.progressTime=(n.progressTime||0)+dt;
if(n.progressTime>.8){let remaining=flatDistance(n.g.position,n.destination||goal);if(n.progressDistance!==undefined&&remaining>n.progressDistance-.08)n.stuck+=.8;else n.stuck=0;n.progressDistance=remaining;n.progressTime=0}
if(!moved)n.stuck+=dt;
n.retry=Math.max(0,n.retry-dt);
if(n.stuck>.8&&n.retry===0){let path=route(n.g.position,n.destination,n);if(path.length)n.path=path;n.retry=.9}
if(n.stuck>2.2){if(!yieldWay(n))choose(n);n.progressDistance=undefined;n.progressTime=0}
return moved;
}
function updateNPC(n,dt,t){
let walking=false;
if(n.state==='WALK')walking=moveNPC(n,dt);
else{n.timer-=dt;if(n.timer<0){if(n.state==='PLAY'){n.state=Math.random()<.65?'CELEBRATE':'DISAPPOINTED';n.timer=2.2;if(n.machine)n.machine.count++}else choose(n)}}
if(n.state==='QUEUE'&&n.machine&&!npcs.some(o=>o!==n&&o.machine===n.machine&&o.slot===0)){
let a=n.machine;startWalk(n,machinePoint(a,0),'PLAY',a,0);
}
let f=t*7+n.phase;for(let i=0;i<2;i++){n.legs[i].rotation.x=walking?Math.sin(f+i*Math.PI)*.5:0;n.arms[i].rotation.x=walking?Math.sin(f+i*Math.PI)*.5:n.state==='PLAY'?-1+Math.sin(f*2+i)*.15:n.state==='CELEBRATE'?Math.PI+Math.sin(f)*.2:n.state==='CHAT'?Math.sin(f*.5+i)*.25:0}n.g.position.y=n.state==='CELEBRATE'?Math.abs(Math.sin(f))*.15:Math.sin(t*2+n.phase)*.018;
}
function speak(){if(bubbles.length>=3||editing||panel.open)return;let n=npcs[Math.floor(Math.random()*npcs.length)];if(!n)return;let lines=n.name==='鼻鼻'?['這個功能再改一下就好了！','鼻鼻突然又想到一個新遊戲！','等一下，先請AI修個BUG！']:n.name==='汎汎'?['鼻鼻，該回家吃飯了啦！','這是平行時空汎！','鼻鼻，你又在做新遊戲了喔？']:['這糞Game怎麼越玩越上癮？','再玩一場就回家！','說好的第六章呢？','老闆！這款遊戲有BUG啦！','我的死靈軍團呢？','只差一點就破紀錄了！'];let el=document.createElement('div');el.className='bubble';el.textContent=lines[Math.floor(Math.random()*lines.length)];$('#bubbles').append(el);bubbles.push({n,el,until:clock+4})}
let ambient,keyLight;
function lights(){let mode=data.lightingConfig?.mode||'night';scene.background=new THREE.Color(mode==='day'?'#b3acbe':mode==='retro'?'#3a2c32':'#18182c');ambient.color.set(mode==='retro'?'#ffdab1':'#e1dcff');ambient.intensity=mode==='day'?2.5:mode==='retro'?1.8:1.35;keyLight.intensity=mode==='day'?3:2;$('#light span').textContent=mode==='night'?'夜間模式':mode==='day'?'日間模式':'復古模式'}
function init3D(){if(!window.THREE)throw Error('Three.js 未載入');renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;$('#world').append(renderer.domElement);scene=new THREE.Scene;camera=new THREE.OrthographicCamera;view.target=new THREE.Vector3(.4,0,.1);ambient=new THREE.HemisphereLight('#e1dcff','#625878',1.35);scene.add(ambient);keyLight=new THREE.DirectionalLight('#ffead7',2);keyLight.position.set(4,12,6);keyLight.castShadow=true;keyLight.shadow.mapSize.set(2048,2048);Object.assign(keyLight.shadow.camera,{left:-20,right:20,top:20,bottom:-20});keyLight.shadow.bias=-.001;scene.add(keyLight);let fill=new THREE.DirectionalLight('#acbaff',1.1);fill.position.set(-6,6,-3);scene.add(fill);ray=new THREE.Raycaster;mouse=new THREE.Vector2;rebuild();lights();resize();bindCanvas();requestAnimationFrame(frame)}
function resize(){if(!renderer)return;renderer.setSize(innerWidth,innerHeight);let aspect=innerWidth/innerHeight,h=Math.max(floorD+5,floorW/aspect+5)/view.zoom;camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.near=.1;camera.far=200;camera.updateProjectionMatrix()}
function updateCamera(dt){if(smooth){view.theta+=(smooth.theta-view.theta)*Math.min(1,dt*5);view.phi+=(smooth.phi-view.phi)*Math.min(1,dt*5);view.zoom+=(smooth.zoom-view.zoom)*Math.min(1,dt*5);view.target.lerp(smooth.target,Math.min(1,dt*5));if(view.target.distanceTo(smooth.target)<.01&&Math.abs(view.zoom-smooth.zoom)<.01)smooth=null;resize()}else if(data.cameraConfig?.autoRotate&&!editing&&!panel.open)view.theta+=dt*.06;let r=35;camera.position.set(view.target.x+Math.sin(view.theta)*Math.sin(view.phi)*r,Math.cos(view.phi)*r,view.target.z+Math.cos(view.theta)*Math.sin(view.phi)*r);camera.lookAt(view.target)}
function frame(ms){requestAnimationFrame(frame);if(document.hidden){last=ms;return}let dt=Math.min(.05,(ms-last)/1000||.016);last=ms;clock+=dt;updateCamera(dt);if(!editing)npcs.forEach(n=>updateNPC(n,dt,clock));if(Math.floor(clock*8)!==Math.floor((clock-dt)*8))machines.forEach(a=>drawScreen(a,clock));if(clock-bubbleTimer>3.5){bubbleTimer=clock;speak();updateStats()}bubbles=bubbles.filter(b=>{if(clock>b.until){b.el.remove();return false}let v=b.n.g.position.clone();v.y+=1.6;v.project(camera);b.el.style.left=(v.x*.5+.5)*innerWidth+'px';b.el.style.top=(-v.y*.5+.5)*innerHeight+'px';b.el.style.display=panel.open?'none':'';return true});renderer.render(scene,camera)}
function pick(e){mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(mouse,camera);let hit=ray.intersectObjects(machines.map(a=>a.g),true)[0];return hit?machines.find(a=>a.m.id===hit.object.userData.machine):null}
function ground(e){mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(mouse,camera);let p=new THREE.Vector3;return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),p)?p:null}
function bindCanvas(){let c=renderer.domElement,pointers=new Map,pinch=0;c.style.touchAction='none';c.oncontextmenu=e=>e.preventDefault();c.onpointerdown=e=>{smooth=null;c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,button:e.button,m:editing?pick(e):null,original:null};if(drag.m)drag.original={...drag.m.m.position}};c.onpointermove=e=>{if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){let [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)view.zoom=Math.max(.5,Math.min(2.5,view.zoom*d/pinch));pinch=d;if(drag)drag.moved=true;resize();return}if(drag){let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5)drag.moved=true;if(drag.m){let p=ground(e);if(p){drag.m.g.position.x=Math.round(p.x*2)/2;drag.m.g.position.z=Math.round(p.z*2)/2}}else if(e.shiftKey||drag.button===2){view.target.x-=dx*.025;view.target.z-=dy*.025;view.target.x=THREE.MathUtils.clamp(view.target.x,-floorW/2,floorW/2);view.target.z=THREE.MathUtils.clamp(view.target.z,-floorD/2,floorD/2)}else{view.theta-=dx*.005;view.phi=THREE.MathUtils.clamp(view.phi+dy*.004,.25,1.25)}drag.x=e.clientX;drag.y=e.clientY}else{let a=pick(e);if(hover)hover.ring.visible=false;hover=a;if(a){a.ring.visible=true;$('#tip').hidden=false;$('#tip').textContent=a.m.title+(editing?' · 拖曳移動／點選編輯':' · 點擊探索');$('#tip').style.left=e.clientX+15+'px';$('#tip').style.top=e.clientY-35+'px'}else $('#tip').hidden=true;c.style.cursor=a?'pointer':'grab'}};c.onpointerup=e=>{pointers.delete(e.pointerId);pinch=0;if(!drag)return;let d=drag;drag=null;if(d.m&&d.moved){let m=d.m.m,p={x:d.m.g.position.x,y:0,z:d.m.g.position.z};if(collides(m,p)){d.m.g.position.set(d.original.x,0,d.original.z);toast('這裡會碰到其他機台或家具，請留出通道')}else{checkpoint();m.position=p;save();rebuild()}}else if(!d.moved){let a=pick(e);if(a){tone();editing?editor(a.m.id):details(a.m.id)}}};c.onpointercancel=()=>{if(drag?.m)drag.m.g.position.set(drag.original.x,0,drag.original.z);drag=null;pointers.clear();pinch=0};c.onwheel=e=>{e.preventDefault();smooth=null;view.zoom=THREE.MathUtils.clamp(view.zoom*Math.exp(-e.deltaY*.001),.5,2.5);resize()};}
function bounds(m,p=m.position){let c=Math.abs(Math.cos(m.rotation)),s=Math.abs(Math.sin(m.rotation));return {x:p.x,z:p.z,w:(1.8*c+2.7*s)*m.scale,d:(2.7*c+1.8*s)*m.scale}}
function collides(m,p=m.position){let b=bounds(m,p);return data.arcadeMachines.filter(a=>a.id!==m.id&&a.enabled).map(a=>bounds(a)).concat(obstacles.slice(0,3)).some(o=>Math.abs(b.x-o.x)<(b.w+o.w)/2+.15&&Math.abs(b.z-o.z)<(b.d+o.d)/2+.15)}
function updateStats(){$('#stats').textContent=`${data.arcadeMachines.filter(m=>m.enabled).length} 台街機 · ${npcs.length} 位模擬訪客`}
function details(id){let m=data.arcadeMachines.find(m=>m.id===id);if(!m)return;selected=id;if(camera){if(!returnView)returnView={...view,target:view.target.clone()};smooth={theta:.25,phi:.8,zoom:1.65,target:new THREE.Vector3(m.position.x,1,m.position.z)}}let theme=THEMES.find(t=>t[0]===m.theme);open(`<span class="eyebrow">DISCOVER YOUR NEXT ADVENTURE</span><h2>${esc(m.title)}</h2><span class="pill">${esc(m.category)}</span><span class="pill">${m.players===2?'雙人':'單人'}</span>${m.featured?'<span class="pill">店長推薦</span>':''}${m.cover?`<img class="cover" src="${esc(m.cover)}" alt="遊戲封面">`:`<div class="placeholder" style="color:${m.emissiveColor}">${theme[5]}</div>`}<p class="sub">${esc(m.description)}</p><p class="sub">操作：${esc(m.controls)}<br>版本：${esc(m.version)}　·　更新：${esc(m.updatedAt||'待設定')}<br>開發者：${esc(m.developer||'鼻鼻')}</p><div class="screens">${m.screenshots.map(s=>`<img src="${esc(s)}" alt="遊戲截圖">`).join('')}</div><p id="coinHint" class="sub"></p><div class="actions"><button class="primary" id="launch" ${canLaunch(m)?'':'disabled'}>${canLaunch(m)?'開始遊戲 ↗':'尚未設定遊戲連結'}</button><button id="editGame">編輯街機</button><button id="back">返回電玩店</button></div>`);$('#launch').onclick=()=>launch(m);$('#editGame').onclick=()=>editor(id);$('#back').onclick=close;updateCoinButton()}
async function launch(m){
if(!canLaunch(m)){toast('請先設定有效的遊戲連結');return}
if(launchInFlight)return;
const state=wallet.snapshot(),cost=coinCost(m);
if(!state.loaded){toast('正在讀取代幣，請稍候');return}
if(state.balance<cost){toast(state.balance<2?'代幣用完了！重新整理即可補回100元。':'代幣不足，可先選較便宜的機台。');return}
let popup=null,paid=false;
launchInFlight=true;updateCoinButton();
try{
// Reserve the tab within the click gesture, before asynchronous persistence.
if(m.launchMode!=='iframe'){popup=window.open('about:blank','_blank');if(!popup){toast('新分頁被阻擋，未扣代幣。請允許此頁開啟新分頁。');return}popup.opener=null}
const payment=await wallet.spend(cost);
if(!payment.ok){if(popup)popup.close();toast(payment.reason==='storage'?'代幣無法保存，本次未扣款，請檢查瀏覽器儲存權限。':'代幣不足，本次未扣款。');return}
paid=true;
if(m.launchMode==='iframe'){$('#player iframe').src=m.url;$('#player').showModal();window.ArcadeMusic?.setGameActive(true);$('#playerTab').onclick=()=>window.open(m.url,'_blank','noopener,noreferrer')}
else{if(popup.closed)throw Error('Window closed');popup.location.replace(m.url)}
launches++;try{localStorage.setItem('bibi-launches',launches)}catch{}tone(900);toast(`已投幣 ${cost} 元，剩餘 ${wallet.snapshot().balance} 元`);
}catch(error){if(popup)try{popup.close()}catch{}if(paid){const result=await wallet.refund(cost);toast(result.ok?'遊戲未能開啟，代幣已退回。':'遊戲未能開啟；退幣保存失敗，請保留此頁並重試。')}else toast('遊戲未能開啟，未扣代幣。')}
finally{launchInFlight=false;updateCoinButton()}
}
$('#playerFull').onclick=()=>$('#player iframe').requestFullscreen?.();
function list(){open(`<span class="eyebrow">THE GAME COLLECTION</span><h2>每個點子，都有自己的舞台。</h2><div class="grid"><input id="search" placeholder="搜尋遊戲名稱" aria-label="搜尋遊戲"><select id="filter" aria-label="遊戲分類"><option value="">所有類型</option>${[...new Set(data.arcadeMachines.map(m=>m.category))].map(c=>`<option>${esc(c)}</option>`).join('')}<option value="soon">Coming Soon</option><option value="hidden">已隱藏機台</option></select><select id="sort"><option value="default">預設排序</option><option value="new">最新更新</option><option value="featured">店長推薦</option></select></div><div class="cards" id="cards"></div><p class="sub">此瀏覽器遊戲啟動次數：${launches}（與NPC模擬數據分開計算）</p>`);let render=()=>{let f=$('#filter').value,items=data.arcadeMachines.filter(m=>(f==='hidden'?!m.enabled:m.enabled)&&m.title.includes($('#search').value)&&(f===''||f==='hidden'||(f==='soon'?!canLaunch(m):m.category===f)));if($('#sort').value==='new')items.sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||''));if($('#sort').value==='featured')items.sort((a,b)=>!!b.featured-!!a.featured);$('#cards').innerHTML=items.map(m=>`<button class="card" data-id="${esc(m.id)}"><span>${esc(m.category)} ${m.isNew?' · NEW':''}</span><strong>${esc(m.title)}</strong><span>${canLaunch(m)?`◉ ${coinCost(m)} 元／次 · 開始探索 ↗`:'COMING SOON'}</span></button>`).join('')||'<p class="sub">沒有符合的遊戲。</p>';$('#cards').querySelectorAll('button').forEach(b=>b.onclick=()=>details(b.dataset.id))};$('#search').oninput=render;$('#filter').onchange=render;$('#sort').onchange=render;render()}
function vacant(m){for(let row=0;row<12;row++)for(let col=0;col<4;col++){let p={x:(col-1.5)*3.05,y:0,z:-4.2+row*5};if(!collides(m,p))return p}throw Error('目前無可用空間')}
function editor(id){if(storageLoading){toast('正在讀取已儲存的店面，請稍候');return}let source=data.arcadeMachines.find(m=>m.id===id),m=source?JSON.parse(JSON.stringify(source)):{...DEFAULT().arcadeMachines[0],id:'arcade_'+Date.now(),title:'我的新遊戲',theme:'custom',featured:false,isNew:true};if(!source)m.position=vacant(m);const input=(key,name,type='text',wide=false)=>`<label class="${wide?'wide':''}">${name}<input name="${key}" type="${type}" value="${esc(m[key]??'')}"></label>`;
open(`<span class="eyebrow">ARCADE STUDIO</span><h2>${source?'編輯':'新增'}街機</h2><form id="gameForm"><div class="grid">${input('title','遊戲名稱')}${input('titleEn','英文名稱')}${input('url','遊戲網址／本地相對HTML路徑','text',true)}${input('category','遊戲類型')}<label>每次投幣金額<select name="coinCost">${[2,3,4,5].map(cost=>`<option value="${cost}" ${coinCost(m)===cost?'selected':''}>${cost} 元模擬代幣</option>`).join('')}</select></label>${input('developer','開發者')}<label class="wide">遊戲介紹<textarea name="description">${esc(m.description)}</textarea></label><label class="wide">操作說明<textarea name="controls">${esc(m.controls)}</textarea></label>${input('version','版本')}${input('updatedAt','更新日期','date')}<label>主題<select name="theme">${THEMES.map(t=>`<option value="${t[0]}" ${m.theme===t[0]?'selected':''}>${t[1]}風格</option>`).join('')}</select></label><label>啟動方式<select name="launchMode">${[['newTab','新分頁'],['iframe','內嵌遊戲'],['relative','本地相對路徑']].map(t=>`<option value="${t[0]}" ${m.launchMode===t[0]?'selected':''}>${t[1]}</option>`).join('')}</select></label>${input('primaryColor','機身主色','color')}${input('secondaryColor','輔色','color')}${input('emissiveColor','LED燈色','color')}<label>玩家數<select name="players"><option value="1">單人</option><option value="2" ${m.players===2?'selected':''}>雙人</option></select></label><label>X位置<input name="x" type="number" step=".5" value="${m.position.x}"></label><label>Z位置<input name="z" type="number" step=".5" value="${m.position.z}"></label><label>角度（度）<input name="rotation" type="number" value="${Math.round(m.rotation*180/Math.PI)}"></label>${input('scale','尺寸（0.6～1.5）','number')}${input('npcPopularity','NPC人氣權重（0～1）','number')}<label>啟動狀態<span id="launchStatus" class="sub"></span><small>填入有效連結即可遊玩，無須另外切換狀態。</small></label><label>封面圖片<input id="coverFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label><label>遊戲截圖（可複選）<input id="shotsFile" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif"></label><label class="wide"><span><input type="checkbox" name="enabled" ${m.enabled?'checked':''}> 顯示機台　 <input type="checkbox" name="featured" ${m.featured?'checked':''}> 推薦　 <input type="checkbox" name="isNew" ${m.isNew?'checked':''}> NEW</span></label></div><p id="formError" class="danger" role="alert"></p><div class="actions"><button type="submit" class="primary">儲存並生成街機</button><button type="button" id="preview">即時套用預覽</button><button type="button" id="clearCover">移除封面</button>${source?'<button type="button" id="duplicate">複製</button><button type="button" id="single">匯出此機台</button><button type="button" class="danger" id="delete">刪除機台</button>':''}</div></form><p class="sub">圖片隨 JSON 備份；較大圖片可能超出本機保存容量。位置會檢查家具與機台碰撞。</p>`);
let form=$('#gameForm');const updateLaunchStatus=()=>{$('#launchStatus').textContent=canLaunch({url:form.elements.url.value.trim()})?'✓ 可遊玩':'尚未設定有效連結'};form.elements.url.addEventListener('input',updateLaunchStatus);updateLaunchStatus();form.elements.scale.step='.1';form.elements.scale.min='.6';form.elements.scale.max='1.5';form.elements.npcPopularity.step='.1';form.elements.npcPopularity.min='0';form.elements.npcPopularity.max='1';
async function files(inp){let result=[];for(let f of inp.files){if(f.size>4*1024*1024||!/^image\/(png|jpeg|webp|gif)$/.test(f.type))throw Error('請選擇4MB以下的PNG、JPEG、WebP或GIF');result.push(await new Promise((resolve,reject)=>{let r=new FileReader;r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)}))}return result}
function collect(){let f=new FormData(form);let n={...m};for(let k of ['title','titleEn','url','category','description','controls','developer','version','updatedAt','theme','launchMode','primaryColor','secondaryColor','emissiveColor'])n[k]=f.get(k).trim();n.position={x:+f.get('x'),y:0,z:+f.get('z')};n.rotation=+f.get('rotation')*Math.PI/180;for(let k of ['scale','players','npcPopularity','coinCost'])n[k]=+f.get(k);for(let k of ['enabled','featured','isNew'])n[k]=f.has(k);validate({...data,arcadeMachines:[n]});if(n.enabled&&collides(n))throw Error('機台與其他物件重疊，請修改位置或縮小尺寸');return n}
form.elements.theme.onchange=()=>{let t=THEMES.find(t=>t[0]===form.elements.theme.value);form.elements.primaryColor.value=t[3];form.elements.secondaryColor.value=form.elements.emissiveColor.value=t[4]};$('#clearCover').onclick=()=>{m.cover='';m.screenshots=[];toast('封面與截圖將於儲存時移除')};
form.onsubmit=async e=>{e.preventDefault();let submit=form.querySelector('[type=submit]');submit.disabled=true;try{if($('#coverFile').files.length)m.cover=(await files($('#coverFile')))[0];if($('#shotsFile').files.length)m.screenshots=await files($('#shotsFile'));let n=collect();checkpoint();if(source)data.arcadeMachines=data.arcadeMachines.map(x=>x.id===id?n:x);else data.arcadeMachines.push(n);const saved=await save();rebuild();if(saved){close();toast('機台已儲存，重新整理後會保留')}else{$('#formError').textContent='機台已套用，但未能保存。請先匯出JSON備份，不要直接重新整理。';storageWarning()}}catch(e){$('#formError').textContent=e.message||'圖片讀取失敗'}finally{submit.disabled=false}};
$('#preview').onclick=()=>{try{let n=collect(),a=machines.find(a=>a.m.id===id);if(a){let temp=ArcadeFactory.create(n);worldGroup.remove(a.g);worldGroup.add(temp.g);machines[machines.indexOf(a)]=temp;drawScreen(temp,clock);toast('預覽已套用；關閉編輯器即還原，儲存後保留')}else toast('新機台請儲存後在場景查看')}catch(e){$('#formError').textContent=e.message}};
if(source){$('#single').onclick=()=>download({schemaVersion:1,arcadeMachines:[source]},'bibi-machine.json');$('#duplicate').onclick=()=>{try{let copy=collect();copy.id='arcade_'+Date.now();copy.title+=' 副本';copy.position=vacant(copy);checkpoint();data.arcadeMachines.push(copy);save();rebuild();editor(copy.id)}catch(e){$('#formError').textContent=e.message}};$('#delete').onclick=()=>{checkpoint();data.arcadeMachines=data.arcadeMachines.filter(x=>x.id!==id);save();rebuild();close();toast('機台已刪除，可在店面編輯中復原')}}}
// Revert transient cabinet previews on every dialog close.
panel.addEventListener('close',()=>{rebuild()});
function settings(){open(`<span class="eyebrow">MAKE YOURSELF AT HOME</span><h2>小店設定</h2><div class="grid"><label>畫質與模擬NPC上限<select id="quality"><option value="low">低 · 8人</option><option value="medium">中 · 16人</option><option value="high">高 · 30人</option></select></label><label>音樂與音效音量<input id="volume" type="range" min="0" max="1" step=".05" value="${data.audioConfig?.volume??.25}"></label><label><span><input id="auto" type="checkbox" ${data.cameraConfig?.autoRotate?'checked':''}> 自動環繞展示</span></label></div><p class="sub">場景模擬：遊玩中 ${npcs.filter(n=>n.state==='PLAY').length} 人 · 排隊 ${npcs.filter(n=>n.state==='QUEUE').length} 人<br>本機實際遊戲啟動：${launches} 次<br>所有人氣與訪客均為場景模擬數據。</p><p class="sub">背景音樂：<span id="musicName"></span>（循環播放）</p><div class="actions"><button id="chooseMusic">選擇音樂檔</button><button id="saveMusic">將音樂存入程式</button><button id="reset" class="danger">恢復預設店面</button></div><p class="sub">恢復前會要求確認。建議先匯出 JSON 留存自己的機台。</p>`);$('#musicName').textContent=window.ArcadeMusic?.trackName()||'尚未選擇';$('#chooseMusic').onclick=()=>window.ArcadeMusic?.choose();$('#saveMusic').onclick=()=>window.ArcadeMusic?.saveToProgram();$('#quality').value=data.npcConfig?.quality||'medium';$('#quality').onchange=e=>{data.npcConfig={quality:e.target.value};save();rebuild();if(renderer)renderer.shadowMap.enabled=e.target.value!=='low'};$('#volume').oninput=e=>{data.audioConfig={volume:+e.target.value};save()};$('#auto').onchange=e=>{data.cameraConfig={autoRotate:e.target.checked};save()};$('#reset').onclick=()=>{if(confirm('確定恢復預設店面？可透過復原或已匯出的JSON找回。')){checkpoint();data=DEFAULT();save();rebuild();if(renderer)lights();close();toast('已恢復預設店面')}}}
function layout(){editing=!editing;document.body.classList.toggle('editing',editing);$('#layout').classList.toggle('active',editing);rebuild();if(editing){open(`<span class="eyebrow">STORE LAYOUT STUDIO</span><h2>打造你的電玩間</h2><p class="sub">關閉此面板後，拖曳街機即可移動（0.5格吸附）。點選機台可編輯角度、尺寸與其他資料。NPC暫停活動。</p><div class="actions"><button id="undo">↶ 復原</button><button id="redo">↷ 重做</button><button id="arrange">自動排列／擴充</button><button id="done" class="primary">開始擺設</button></div>`);$('#undo').onclick=()=>undo(false);$('#redo').onclick=()=>undo(true);$('#arrange').onclick=()=>{checkpoint();data.arcadeMachines.forEach((m,i)=>{m.position={x:(i%4-1.5)*3.05,y:0,z:-4.2+Math.floor(i/4)*5};m.rotation=0;m.scale=1});save();rebuild();toast('已排列並擴充店面')};$('#done').onclick=close;toast('編輯中：拖曳移動，點選編輯，Ctrl/⌘ Z 復原')}else{rebuild();save();toast('店面編輯完成，小店繼續營業！')}}
function undo(redo){let src=redo?future:history,dest=redo?history:future;if(!src.length){toast('沒有可'+(redo?'重做':'復原')+'的操作');return}dest.push(JSON.stringify(data));data=JSON.parse(src.pop());save();rebuild();toast(redo?'已重做':'已復原')}
$('#home').onclick=()=>{if(camera){smooth={theta:.48,phi:.76,zoom:1,target:new THREE.Vector3(.4,0,.1)};returnView=null}};$('#list').onclick=list;$('#add').onclick=()=>editor();$('#layout').onclick=layout;$('#settings').onclick=settings;$('#sound').onclick=()=>{sound=!sound;$('#sound').textContent=sound?'♫ 音效開':'♫ 音效關';tone()};$('#full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>toast('此瀏覽器無法進入全螢幕'))};$('#light').onclick=()=>{let modes=['night','day','retro'];data.lightingConfig={mode:modes[(modes.indexOf(data.lightingConfig?.mode)+1)%3]};if(renderer)lights();save()};$('#export').onclick=()=>download(data,'bibi-arcade-store.json');$('#import').onclick=()=>$('#jsonFile').click();$('#jsonFile').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{if(f.size>30*1024*1024)throw Error('JSON不得超過30MB');let incoming=validate(JSON.parse(await f.text()));if(!confirm('匯入將取代目前店面。確定繼續？（可復原）'))return;checkpoint();if(!incoming.storeConfig){for(let m of incoming.arcadeMachines){if(data.arcadeMachines.some(x=>x.id===m.id))m.id='import_'+Date.now()+'_'+Math.random().toString(36).slice(2);m.position=vacant(m);data.arcadeMachines.push(m)}}else data={...DEFAULT(),...incoming};const saved=await save();rebuild();if(renderer)lights();close();if(saved)toast('已匯入並儲存店面');else storageWarning()}catch(err){toast('匯入失敗：'+err.message)}finally{e.target.value=''}};
addEventListener('resize',resize);addEventListener('keydown',e=>{if(editing&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();undo(e.shiftKey)}});
try{init3D()}catch(e){console.error(e);if(renderer){renderer.domElement.remove();renderer=null}$('#world').innerHTML='<div style="position:absolute;top:28%;left:8%;right:8%;text-align:center"><h2>歡迎來到鼻鼻的小小電玩店</h2><p>3D暫時無法顯示，仍可使用遊戲清單與編輯器。</p></div>';$('.intro').hidden=true;updateStats();list()}
const storageButtons=['#add','#layout','#settings','#import','#export','#light'];storageButtons.forEach(id=>$(id).disabled=true);
$('#saveState').textContent='正在讀取已儲存店面…';
const ready=Promise.all([persistence.load(validate),wallet.ready]).then(([result])=>{
// A late restore must never overwrite an edit made while IndexedDB was opening.
if(changeRevision!==0)return;
if(result.record){data=result.record.data;rebuild();if(renderer)lights();window.ArcadeMusic?.setVolume(data.audioConfig?.volume??.25);$('#saveState').textContent='✓ 已載入儲存的店面'}else $('#saveState').textContent='尚未儲存店面';
if(result.rejected||storageLoadError)toast('部分舊資料格式無效，已保留原資料；請匯入JSON備份還原');else if(wallet.snapshot().entryGrant>0)toast(wallet.snapshot().persisted?'歡迎進場！已補充至100元模擬代幣，挑一台來玩吧！':'已領取100元模擬代幣，但目前瀏覽器無法保存餘額。');
}).catch(()=>{if(changeRevision===0)$('#saveState').textContent='讀取失敗・請匯入JSON備份'}).finally(()=>{storageLoading=false;storageButtons.forEach(id=>$(id).disabled=false)});
addEventListener('beforeunload',event=>{if(pendingSaves||!storageOK||launchInFlight){event.preventDefault();event.returnValue=''}});
window.BibiArcade={ready,getWallet:()=>wallet.snapshot(),getData:()=>JSON.parse(JSON.stringify(data)),validate,validURL,route,stats:()=>({machines:machines.length,npcs:npcs.length,drawCalls:renderer?.info.render.calls})};
})();
