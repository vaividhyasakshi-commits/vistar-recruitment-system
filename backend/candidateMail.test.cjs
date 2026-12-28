const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
function setup(){
 const routes=new Map(),calls=[],candidate={token:"AAA00001",fullName:"Test Candidate",stage:"round2",status:"active"};
 const entries=[{id:"2",data:()=>({candidateId:"c1",createdAtMs:20,status:"sent",body:"Second"})},{id:"1",data:()=>({candidateId:"c1",createdAtMs:10,status:"pending",body:"First"})}];
 const db={collection(name){if(name==="walkinCandidates")return {doc(id){calls.push(["candidate",id]);return {get:async()=>({exists:id==="c1",data:()=>candidate})}}};return {where(field,op,id){calls.push([field,op,id]);return {get:async()=>({docs:id==="c1"?entries:[]})}}};}};
 const app={get(url,...handlers){routes.set(url,handlers.at(-1))},post(){}};
 const sandbox={module:{exports:{}},require(name){if(name==="firebase-admin/firestore")return {};if(name==="./walkinWorkflow.cjs")return {project:c=>c};if(name==="./walkinMail.cjs")return {drain:async()=>{},mailStatus:()=>({enabled:false,configured:false})};throw Error(name)},setInterval:()=>({unref(){}}),console};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,"walkinRoutes.cjs"),"utf8"),sandbox);
 sandbox.module.exports(app,db,()=>{});
 async function call(query,role="admin"){let status=200,data;const res={set(){},status(n){status=n;return this},json(v){data=v;return this}};await routes.get("/api/walkin/mail")({query,user:{role}},res);return {status,data:JSON.parse(JSON.stringify(data))};}
 return {call,calls};
}
test("email summary does not scan messages",async()=>{const {call,calls}=setup();const r=await call({summary:"1"});assert.equal(r.status,200);assert.equal(r.data.enabled,false);assert.deepEqual(calls,[]);});
test("candidate email detail reads only selected candidate, ordered history",async()=>{const {call,calls}=setup();const r=await call({candidateId:"c1"});assert.equal(r.status,200);assert.equal(r.data.candidate.token,"AAA00001");assert.deepEqual(r.data.jobs.map(j=>j.id),["1","2"]);assert.deepEqual(calls,[["candidate","c1"],["candidateId","==","c1"]]);});
test("candidate mail is admin only; invalid or missing candidates rejected",async()=>{const {call,calls}=setup();assert.equal((await call({candidateId:"c1"},"round2")).status,403);assert.equal((await call({candidateId:"a/b"})).status,400);assert.deepEqual(calls,[]);assert.equal((await call({candidateId:"missing"})).status,404);});
