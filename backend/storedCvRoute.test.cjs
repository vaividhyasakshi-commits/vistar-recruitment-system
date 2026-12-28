const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const {detectResumeMime}=require("./resumeFormat.cjs");
function setup(){
 const state={token:"AAA00001",stage:"closed",status:"demo_invited",attendance:"present",version:6,resumePath:"id/resume.pdf",resumeMimeType:"application/octet-stream"};
 let update,readerMime,mailCalls=0;
 const ref={id:"candidate1",get:async()=>({data:()=>state})};
 const db={collection:()=>({doc:()=>ref}),runTransaction:async fn=>fn({get:async()=>({data:()=>state}),update(_ref,body){update=body;}})};
 const posts=new Map();const app={post(url,...handlers){posts.set(url,handlers.at(-1));},get(){}};
 const file=Buffer.from("%PDF-1.4\nexample");
 const sandbox={module:{exports:{}},Buffer,process:{env:{}},console:{log(){},warn(){},error(){}},require(name){
  if(name==="./walkinWorkflow.cjs")return {canSee:()=>true,project:c=>c};
  if(name==="./registrationCapacity.cjs")return {createAdmission:()=>({acquire:()=>()=>{}}),extractResume:async(b,mime)=>{readerMime=mime;assert.deepEqual(b,file);return {text:"Education: B.Ed.",extractionStatus:"extracted"};}};
  if(name==="./resumeHighlights.cjs")return {resumeFields:p=>({resumeText:p.text,extractionStatus:p.extractionStatus,extractionReason:"",resumeHighlights:[]})};
  if(name==="./resumeFormat.cjs")return {detectResumeMime};
  if(name==="./supabase.cjs")return {storage:{from:()=>({download:async()=>({data:new Blob([file]),error:null})})}};
  mailCalls++;throw Error(name);
 }};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,"walkinResume.cjs"),"utf8"),sandbox);
 sandbox.module.exports(app,db,()=>{});
 return {call:async(role)=>{let code=200,body;const res={status(n){code=n;return this},set(){},json(v){body=v;return this}};await posts.get("/api/walkin/candidates/:id/resume/extract")({params:{id:"candidate1"},user:{role}},res);return {code,body,update,readerMime,mailCalls};}};
}
test("old CV metadata is ignored; stored PDF repair leaves stage, decisions, attendance unchanged",async()=>{
 const {call}=setup();const r=await call("screening");assert.equal(r.code,200);assert.equal(r.readerMime,"application/pdf");assert.equal(r.body.candidate.status,"demo_invited");assert.equal(r.body.candidate.stage,"closed");assert.equal(r.update.resumeMimeType,"application/pdf");assert.equal(r.update.status,undefined);assert.equal(r.update.version,undefined);assert.equal(r.mailCalls,0);
});
test("other roles cannot re-read stored CV",async()=>{const {call}=setup();const r=await call("frontdesk");assert.equal(r.code,403);assert.equal(r.update,undefined);});
