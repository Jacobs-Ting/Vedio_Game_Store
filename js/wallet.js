/* Cosmetic arcade tokens. No real payments, account or backend. */
(()=>{'use strict';
function createWallet(store,onChange=()=>{}){
let state={schemaVersion:1,balance:100,spent:0},loaded=false,persisted=true,queue=Promise.resolve(),entryGrant=0;
function validate(value){if(!value||value.schemaVersion!==1||!Number.isInteger(value.balance)||value.balance<0||value.balance>100||!Number.isSafeInteger(value.spent)||value.spent<0)throw Error('Invalid token wallet');return value}
function snapshot(){return {...state,loaded,persisted,entryGrant}}
function notify(){onChange(snapshot())}
const ready=(async()=>{const restored=await store.load(validate);if(restored.record)state=restored.record.data;
// One remaining token cannot pay the cheapest cabinet. Refill only on entry,
// never during this visit, so the visitor still experiences spending the balance.
if(!restored.record||state.balance<2){entryGrant=100-state.balance;state={...state,balance:100};try{persisted=(await store.save(state)).ok}catch{persisted=false}}
loaded=true;notify();return snapshot()})();
function transact(change){const operation=queue.then(async()=>{await ready;const next=change({...state});if(!next)return {ok:false,reason:'insufficient',balance:state.balance};validate(next);let result;try{result=await store.save(next)}catch{result={ok:false}}if(!result.ok){persisted=false;notify();return {ok:false,reason:'storage',balance:state.balance}}state=next;persisted=true;notify();return {ok:true,balance:state.balance}});queue=operation.catch(()=>{});return operation}
function spend(cost){if(!Number.isInteger(cost)||cost<2||cost>5)return Promise.resolve({ok:false,reason:'price'});return transact(s=>s.balance<cost?null:{...s,balance:s.balance-cost,spent:s.spent+cost})}
function refund(cost){if(!Number.isInteger(cost)||cost<2||cost>5)return Promise.resolve({ok:false,reason:'price'});return transact(s=>({...s,balance:Math.min(100,s.balance+cost),spent:Math.max(0,s.spent-cost)}))}
return {ready,snapshot,spend,refund};
}
window.createArcadeWallet=createWallet;
})();
