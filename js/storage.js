/* Full shop snapshots, including covers. No server or file:// fetch needed. */
(()=>{'use strict';
function createStore(environment=window,options={}){
const KEY=options.key||'bibi-arcade-snapshot-v2',LEGACY=options.legacyKey===undefined?'bibi-arcade-v1':options.legacyKey;let connection=null,queue=Promise.resolve(),stamp=0;
function localCandidates(){let records=[];for(let key of [KEY,LEGACY].filter(Boolean))try{let raw=environment.localStorage.getItem(key);if(raw){let parsed=JSON.parse(raw);records.push(key===KEY?parsed:{data:parsed,updatedAt:0})}}catch{}return records}
function database(){if(!connection)connection=new Promise((resolve,reject)=>{if(!environment.indexedDB){reject(Error('IndexedDB unavailable'));return}let req=environment.indexedDB.open(options.database||'bibi-arcade-store',1);req.onupgradeneeded=()=>req.result.createObjectStore('snapshots');req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Database blocked'));req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result)}});return connection}
async function readDatabase(){let db=await database();return new Promise((resolve,reject)=>{let tx=db.transaction('snapshots','readonly'),req=tx.objectStore('snapshots').get('current');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error)})}
async function writeDatabase(record){let db=await database();await new Promise((resolve,reject)=>{let tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put(record,'current');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
function select(records,validate){let rejected=false;for(let record of records.filter(Boolean).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))){try{validate(record.data);stamp=Math.max(stamp,record.updatedAt||0);return {record,rejected}}catch{rejected=true}}return {record:null,rejected}}
function readLocal(validate){return select(localCandidates(),validate)}
async function load(validate){let records=localCandidates();try{records.push(await readDatabase())}catch{}return select(records,validate)}
function save(data){
// Capture now, not after previous asynchronous writes finish.
const record={updatedAt:stamp=Math.max(Date.now(),stamp+1),data:JSON.parse(JSON.stringify(data))};
const work=queue.then(async()=>{let local=false,indexed=false;try{let raw=JSON.stringify(record);environment.localStorage.setItem(KEY,raw);if(environment.localStorage.getItem(KEY)!==raw)throw Error('Storage verification failed');local=true}catch{}try{await writeDatabase(record);indexed=true}catch{}return {ok:local||indexed,backend:indexed?'IndexedDB':local?'LocalStorage':null}});
queue=work.catch(()=>{});return work;
}
return {readLocal,load,save};
}
window.createArcadeStore=createStore;window.ArcadeStore=createStore();
})();
