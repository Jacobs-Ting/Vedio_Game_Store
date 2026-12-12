/* Local soundtrack player: works with file:// and uses no audio CDN. */
(()=>{'use strict';
const audio=document.querySelector('#bgm'),button=document.querySelector('#music'),picker=document.querySelector('#musicFile');
let wantsPlayback=false,gameActive=false,objectURL=null,name='尚未選擇音樂',dbPromise=null,revision=0,selectedBlob=null;
const bundled=window.BIBI_MUSIC_TRACK;let hasTrack=false;
function message(text){const el=document.querySelector('#toast');el.textContent=text;el.style.opacity=1;clearTimeout(message.timer);message.timer=setTimeout(()=>el.style.opacity=0,4000)}
function update(){button.textContent=!hasTrack?'＋ 選擇音樂':wantsPlayback&&!audio.paused?'Ⅱ 音樂':'▶ 音樂';button.setAttribute('aria-pressed',String(wantsPlayback));button.title=name==='尚未選擇音樂'?'選擇背景音樂':name+' · '+(wantsPlayback?'暫停':'播放');const label=document.querySelector('#musicName');if(label)label.textContent=name}
function database(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{if(!window.indexedDB){reject(Error('unavailable'));return}const request=indexedDB.open('bibi-arcade-audio',1);request.onupgradeneeded=()=>request.result.createObjectStore('tracks');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('blocked'))});return dbPromise}
async function remember(file){try{const db=await database();await new Promise((resolve,reject)=>{const tx=db.transaction('tracks','readwrite');tx.objectStore('tracks').put({blob:file,name:file.name},'background');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});message('已加入音樂，此瀏覽器會記住這首曲子')}catch{message('音樂已載入；此瀏覽器無法保存，下次需重新選擇')}}
function install(blob,title){selectedBlob=blob;hasTrack=true;audio.pause();if(objectURL)URL.revokeObjectURL(objectURL);objectURL=URL.createObjectURL(blob);audio.src=objectURL;name=title;audio.load();update()}
async function play(){if(!wantsPlayback||document.hidden||gameActive)return;try{await audio.play();update()}catch(error){if(!wantsPlayback||document.hidden||gameActive||error.name==='AbortError')return;wantsPlayback=false;update();message(error.name==='NotAllowedError'?'請按音樂按鈕開始播放':'這個音樂檔無法播放，請到設定重新選擇MP3')}}
button.onclick=()=>{if(!hasTrack){picker.click();return}wantsPlayback=!wantsPlayback;if(wantsPlayback)play();else audio.pause();update()};
picker.onchange=async()=>{const file=picker.files[0];picker.value='';if(!file)return;if(!/^audio\//.test(file.type)&&! /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name)){message('請選擇MP3或其他音樂檔');return}if(file.size>50*1024*1024){message('請選擇50MB以下的音樂檔');return}revision++;install(file,file.name);wantsPlayback=true;play();await remember(file)};
audio.addEventListener('play',update);audio.addEventListener('pause',update);audio.addEventListener('error',()=>{wantsPlayback=false;update();message('音樂無法解碼，請到設定選擇其他音樂檔')});
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();else play();update()});
async function saveToProgram(){
if(!hasTrack){message('請先選擇要存入程式的音樂檔');picker.click();return}
try{
let dataURL=bundled?.dataURL;
if(selectedBlob)dataURL=await new Promise((resolve,reject)=>{let reader=new FileReader;reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(selectedBlob)});
if(typeof dataURL!=='string'||!/^data:audio\//.test(dataURL))throw Error('invalid audio');
let source='/* Bibi Arcade bundled soundtrack. Keep this file in js/. */\nwindow.BIBI_MUSIC_TRACK = '+JSON.stringify({name,dataURL})+';\n';
let file=new Blob([source],{type:'text/javascript;charset=utf-8'});
// The browser asks the user where to save. No access to unrelated files is needed.
if(window.showSaveFilePicker){try{let handle=await window.showSaveFilePicker({suggestedName:'music-track.js',types:[{description:'電玩店內建音樂',accept:{'text/javascript':['.js']}}]});let writable=await handle.createWritable();await writable.write(file);await writable.close();message('音樂已存入檔案；放在專案 js/music-track.js，重新開啟即可直接播放');return}catch(error){if(error.name==='AbortError')return;if(error.name!=='SecurityError'&&error.name!=='NotAllowedError')throw error}}
let url=URL.createObjectURL(file),link=document.createElement('a');link.href=url;link.download='music-track.js';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('已下載 music-track.js，請放進專案 js 資料夾並取代同名檔');
}catch{message('音樂檔匯出失敗，請重新選擇音樂後再試')}
}
window.ArcadeMusic={saveToProgram,choose:()=>picker.click(),trackName:()=>name,setVolume(value){const number=Number(value);audio.volume=Number.isFinite(number)?Math.max(0,Math.min(1,number)):.25},setGameActive(active){gameActive=active;if(active)audio.pause();else play();update()}};
window.ArcadeMusic.setVolume(window.BibiArcade?.getData().audioConfig?.volume??.25);
// Restore bytes only; every new page still requires a deliberate play click.
if(bundled&&typeof bundled.dataURL==='string'&&/^data:audio\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(bundled.dataURL)){audio.src=bundled.dataURL;name=bundled.name||'內建背景音樂';hasTrack=true}
const initialRevision=revision;
if(!hasTrack)database().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction('tracks','readonly'),req=tx.objectStore('tracks').get('background');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})).then(track=>{if(track&&revision===initialRevision)install(track.blob,track.name)}).catch(()=>{});
update();
})();
