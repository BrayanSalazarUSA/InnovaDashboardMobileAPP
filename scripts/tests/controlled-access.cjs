const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');
function load(file, mocks, globals={}) {
 const exports={};
 const source=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(source,{exports,require:name=>{if(!(name in mocks))throw Error(name);return mocks[name];},URL,Headers,AbortController,setTimeout,clearTimeout,Error,console,...globals});return exports;
}
(async()=>{
 const sent=[];let status=200;
 const transport=load('utils/controlledTransport.ts',{'./apiBaseUrl':{resolveApiBaseUrl:()=> 'https://local.invalid/api'}},{fetch:async(input,options)=>{sent.push({input,options});return {status};}});
 transport.setInstallationCredentials('installation','secret');transport.setControlledSessionToken('session');
 await transport.controlledFetch('https://local.invalid/api/properties');
 assert.equal(sent[0].options.headers.get('X-Installation-Secret'),'secret');
 assert.equal(sent[0].options.headers.get('Authorization'),'Bearer session');
 for(const url of ['https://other.invalid/api/properties','https://local.invalid/api-evil','file:///photo.jpg','https://local.invalid.evil/api']){
  await transport.controlledFetch(url);assert.equal(sent.at(-1).options.headers.has('X-Installation-Secret'),false,url);assert.equal(sent.at(-1).options.headers.has('Authorization'),false,url);
 }
 await transport.controlledFetch('https://local.invalid/api/test',{headers:{Authorization:'Basic explicit'}});
 assert.equal(sent.at(-1).options.headers.get('Authorization'),'Basic explicit');
 let denied=0;const remove=transport.onControlledAccessDenied(()=>denied++);status=403;
 await transport.controlledFetch('https://other.invalid/api');assert.equal(denied,0);
 await transport.controlledFetch('https://local.invalid/api/test');assert.equal(denied,1);remove();
 const rows=new Map();let requestBody;let offline=true;let generated=0;
 const api=load('services/deviceAccess.ts',{
  '@react-native-async-storage/async-storage':{default:{getItem:async key=>rows.get(key)||null,setItem:async(key,value)=>rows.set(key,value)}},
  'expo-secure-store':{WHEN_UNLOCKED_THIS_DEVICE_ONLY:1,getItemAsync:async key=>rows.get(key)||null,setItemAsync:async(key,value)=>rows.set(key,value)},
  'expo-crypto':{getRandomBytesAsync:async()=>new Uint8Array(32).fill(42),randomUUID:()=>{generated++;return 'd8a2d782-2dd9-4cc5-9aa1-79796c11af82';}},
  'react-native':{Platform:{OS:'android'}},'@/utils/apiBaseUrl':{resolveApiBaseUrl:()=> 'https://local.invalid/api'},
  '@/utils/controlledTransport':{setInstallationCredentials:()=>{},controlledFetch:async(url,options)=>{
   requestBody=JSON.parse(options.body);assert.ok(rows.has('innova_installation_credentials_v1'),'persist identity before request');
   if(offline)throw Error('lost response');return {ok:true,json:async()=>({installationId:requestBody.installationId,requestedName:requestBody.name,status:'APPROVED',stableDeviceId:'permanent-mesa',equipmentName:'Mesa 1'})};
  }}
 });
 await assert.rejects(()=>api.requestDeviceApproval('Mesa 1'));const first=requestBody.installationId;offline=false;
 await api.requestDeviceApproval('Mesa 1');assert.equal(requestBody.installationId,first);assert.equal(generated,1);
 assert.equal(JSON.parse(rows.get(api.STABLE_DEVICE_KEY)).deviceId,'permanent-mesa');
 console.log('Passed: credential isolation, explicit auth, denial notification, durable enrollment retry and server-owned equipment identity.');
})().catch(error=>{console.error(error);process.exitCode=1;});
