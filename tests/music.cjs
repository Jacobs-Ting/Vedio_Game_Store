const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
(async()=>{
const handlers={},elements=new Map();let plays=0,revoked=[],urls=0;
function element(){return {textContent:'',style:{},attrs:{},files:[],paused:true,volume:1,setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this[k]=fn},pause(){this.paused=true;this.pauseEvent?.()},play(){plays++;this.paused=false;return Promise.resolve()},load(){},click(){this.clicked=true}}}
for(const id of ['#bgm','#music','#musicFile','#toast','#musicName'])elements.set(id,element());
const audio=elements.get('#bgm'),button=elements.get('#music'),picker=elements.get('#musicFile');audio.addEventListener=(k,fn)=>{audio[k+'Event']=fn};
const document={hidden:false,querySelector:id=>elements.get(id),addEventListener:(k,fn)=>{handlers[k]=fn}};
const ctx={document,console,Number,Math,Promise,Error,setTimeout:()=>0,clearTimeout(){},URL:{createObjectURL:()=>`blob:test-${++urls}`,revokeObjectURL:u=>revoked.push(u)}};ctx.window=ctx;ctx.BibiArcade={getData:()=>({audioConfig:{volume:.3}})};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/music.js'),'utf8'),ctx);
assert.equal(plays,0,'Never autoplay on page load');assert.equal(audio.volume,.3);button.onclick();assert(picker.clicked,'First click opens file chooser');
picker.files=[{name:'Apex_Pursuit.mp3',type:'audio/mpeg',size:4096}];await picker.onchange();assert.equal(plays,1);assert.equal(ctx.ArcadeMusic.trackName(),'Apex_Pursuit.mp3');assert.equal(audio.paused,false);assert.equal(button.attrs['aria-pressed'],'true');
button.onclick();assert(audio.paused);button.onclick();await Promise.resolve();assert(!audio.paused);
ctx.ArcadeMusic.setVolume(.7);assert.equal(audio.volume,.7);ctx.ArcadeMusic.setVolume(5);assert.equal(audio.volume,1);
document.hidden=true;handlers.visibilitychange();assert(audio.paused);document.hidden=false;handlers.visibilitychange();await Promise.resolve();assert(!audio.paused);
ctx.ArcadeMusic.setGameActive(true);assert(audio.paused);ctx.ArcadeMusic.setGameActive(false);await Promise.resolve();assert(!audio.paused);
picker.files=[{name:'second.mp3',type:'audio/mpeg',size:2048}];await picker.onchange();assert.deepEqual(revoked,['blob:test-1']);assert.equal(ctx.ArcadeMusic.trackName(),'second.mp3');assert(fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8').includes('id="bgm" loop'));
ctx.Blob=Blob;ctx.FileReader=class{readAsDataURL(){this.result='data:audio/mpeg;base64,SUQz';this.onload()}};
let savedSource='';ctx.showSaveFilePicker=async()=>({createWritable:async()=>({write:async blob=>{savedSource=await blob.text()},close:async()=>{}})});
await ctx.ArcadeMusic.saveToProgram();assert(savedSource.includes('window.BIBI_MUSIC_TRACK'));let exported={};exported.window=exported;vm.createContext(exported);vm.runInContext(savedSource,exported);assert.equal(exported.BIBI_MUSIC_TRACK.dataURL,'data:audio/mpeg;base64,SUQz');assert.equal(exported.BIBI_MUSIC_TRACK.name,'second.mp3');

ctx.BIBI_MUSIC_TRACK=exported.BIBI_MUSIC_TRACK;audio.pause();let before=plays;vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/music.js'),'utf8'),ctx);assert.equal(audio.src,'data:audio/mpeg;base64,SUQz');assert.equal(plays,before,'Bundled soundtrack must wait for click');button.onclick();await Promise.resolve();assert.equal(plays,before+1);assert.equal(ctx.ArcadeMusic.trackName(),'second.mp3');console.log('PASS: soundtrack exported as executable local asset and restored without file selection or autoplay.');
console.log('PASS: deliberate music start, file selection, loop, pause/resume, volume, tab visibility, embedded game pause, object URL cleanup and storage-unavailable fallback. Audio element simulated; browser decoding not verified.');
})().catch(error=>{console.error(error);process.exitCode=1});
