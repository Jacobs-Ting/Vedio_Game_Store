const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const context={window:{},console,Promise,Number,Error};vm.createContext(context);vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/wallet.js'),'utf8'),context);const create=context.window.createArcadeWallet,copy=x=>JSON.parse(JSON.stringify(x));
function memoryStore(){let saved=null;return {fail:false,writes:0,async load(validate){if(saved)validate(saved);return {record:saved?{data:copy(saved)}:null}},async save(data){if(this.fail)return {ok:false};this.writes++;saved=copy(data);return {ok:true}}}}
(async()=>{
const store=memoryStore();let wallet=create(store);await wallet.ready;assert.equal(wallet.snapshot().balance,100);assert.equal(store.writes,1);
for(let cost of [2,3,4,5])assert((await wallet.spend(cost)).ok);assert.equal(wallet.snapshot().balance,86);wallet=create(store);await wallet.ready;assert.equal(wallet.snapshot().balance,86,'Refresh must preserve a nonempty balance');
let before=wallet.snapshot().balance;for(let cost of [-1,0,1,6,2.5,'3'])assert(!(await wallet.spend(cost)).ok);assert.equal(wallet.snapshot().balance,before);
store.fail=true;assert.equal((await wallet.spend(5)).reason,'storage');assert.equal(wallet.snapshot().balance,before,'Failed writes must not spend tokens');store.fail=false;
await Promise.all([wallet.spend(2),wallet.spend(3)]);assert.equal(wallet.snapshot().balance,before-5,'Serialized purchases cannot overwrite each other');await wallet.refund(3);assert.equal(wallet.snapshot().balance,before-2);
const empty=memoryStore();wallet=create(empty);await wallet.ready;for(let i=0;i<20;i++)assert((await wallet.spend(5)).ok);assert.equal(wallet.snapshot().balance,0);assert.equal((await wallet.spend(2)).reason,'insufficient');assert.equal(wallet.snapshot().balance,0,'No automatic mid-visit topup');wallet=create(empty);await wallet.ready;assert.equal(wallet.snapshot().balance,100,'Empty wallet refills only after reload');
const odd=memoryStore();wallet=create(odd);await wallet.ready;for(let i=0;i<33;i++)await wallet.spend(3);assert.equal(wallet.snapshot().balance,1);wallet=create(odd);await wallet.ready;assert.equal(wallet.snapshot().balance,100,'Unspendable single token refills on entry');
console.log('PASS: initial 100 tokens, 2–5 pricing, persistent balance, depleted-entry refill, insufficient balance, serial spending, failed-write safety and refunds.');
})().catch(error=>{console.error(error);process.exitCode=1});
