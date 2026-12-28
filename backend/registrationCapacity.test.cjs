const test=require("node:test"),assert=require("node:assert/strict");
const {EventEmitter}=require("node:events");
const {resumeLimitMb,createAdmission,createResumeExtractor}=require("./registrationCapacity.cjs");
test("1.5 MiB maximum, defaults and lower configured limit",()=>{
 for(const v of [undefined,"",0,-1,"invalid",2,5,Infinity])assert.equal(resumeLimitMb(v),1.5);
 assert.equal(resumeLimitMb("1"),1);
 assert.equal(400*resumeLimitMb(5),600);
});
test("bursts are bounded and admission releases once",()=>{
 const gate=createAdmission(3);
 const a=gate.acquire(),b=gate.acquire(),c=gate.acquire();
 assert.equal(gate.active,3);assert.equal(gate.acquire(),null);
 b();b();assert.equal(gate.active,2);
 const d=gate.acquire();assert.ok(d);assert.equal(gate.active,3);
 a();c();d();assert.equal(gate.active,0);
});
test("extraction serializes three requests, falls back safely on extra work",async()=>{
 let active=0,peak=0;
 const extractor=createResumeExtractor(()=>{
  const worker=new EventEmitter();active++;peak=Math.max(peak,active);
  setTimeout(()=>worker.emit("message",{text:"hello",extractionStatus:"extracted"}),10);
  worker.terminate=async()=>{active--;};
  return worker;
 },1000);
 const results=await Promise.all(Array.from({length:4},()=>extractor(Buffer.from("dummy"),"application/pdf")));
 assert.equal(peak,1);assert.equal(results.filter(r=>r.extractionStatus==="extracted").length,3);
 assert.equal(results[3].extractionStatus,"manual_review_required");
});
test("worker timeout and errors do not lose registrations",async()=>{
 let terminated=0;
 const extractor=createResumeExtractor(()=>{const worker=new EventEmitter();worker.terminate=async()=>{terminated++;};return worker;},10);
 assert.equal((await extractor(Buffer.alloc(0),"application/pdf")).extractionStatus,"manual_review_required");
 assert.equal(terminated,1);
});

test("parser crash returns diagnostic failure and subsequent extraction still runs",async()=>{
 let calls=0;
 const extractor=createResumeExtractor(()=>{
  const worker=new EventEmitter();worker.terminate=async()=>{};
  if(++calls===1)setImmediate(()=>worker.emit("exit",3221225477,null));
  else setImmediate(()=>worker.emit("message",{text:"resume",extractionStatus:"extracted"}));
  return worker;
 },1000);
 const failed=await extractor(Buffer.from("bad"),"application/pdf");
 assert.equal(failed.extractionStatus,"manual_review_required");assert.equal(failed.reason,"parser_process_exit");
 assert.equal((await extractor(Buffer.from("good"),"application/pdf")).extractionStatus,"extracted");
});
