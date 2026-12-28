const {fork}=require("node:child_process");
const {join}=require("node:path");
const fs=require("node:fs");
const os=require("node:os");
const {hash}=require("./resumeFormat.cjs");
function resumeLimitMb(value){const n=Number(value);return Number.isFinite(n)&&n>=0.5?Math.min(1.5,n):1.5;}
function createAdmission(max=3){
 let active=0;
 return {
  acquire(){if(active>=max)return null;active++;let released=false;return ()=>{if(!released){released=true;active--;}};},
  get active(){return active;}
 };
}
const manual=(reason="parse_error")=>({text:"",extractionStatus:"manual_review_required",reason});
// PDF.js 5.x can crash the host when imported inside a Windows worker thread.
// Use one isolated OS process, never load a PDF parser in the API process.
function createParserProcess(data){
 const dir=fs.mkdtempSync(join(os.tmpdir(),"vistar-cv-"));
 const filePath=join(dir,"resume.bin");
 let child;
 try{
  fs.writeFileSync(filePath,data.buffer,{mode:0o600,flag:"wx"});
  child=fork(join(__dirname,"resumeWorker.cjs"),[],{
   execArgv:["--max-old-space-size=128"],stdio:["ignore","ignore","pipe","ipc"],windowsHide:true
  });
 }catch(error){fs.rmSync(dir,{recursive:true,force:true});throw error;}
 child.stderr?.on("data",chunk=>{const msg=String(chunk).trim();if(msg)console.warn("[CV parser]",msg.slice(0,500));});
 const closed=new Promise(resolve=>child.once("close",()=>{try{fs.rmSync(dir,{recursive:true,force:true});}catch{console.warn("[CV parser] Temporary file cleanup failed.");}resolve();}));
 child.terminate=async()=>{
  if(child.exitCode===null&&child.signalCode===null){try{child.kill("SIGTERM");}catch{}}
  await closed;
 };
 child.send({filePath,sha256:hash(data.buffer),mimeType:data.mimeType},error=>{if(error)child.emit("error",error);});
 return child;
}
function createResumeExtractor(workerFactory=createParserProcess,timeoutMs=25000){
 let tail=Promise.resolve();
 let queued=0;
 return async(buffer,mimeType)=>{
  if(queued>=3)return manual("busy");
  queued++;
  const previous=tail;
  let unlock;tail=new Promise(resolve=>{unlock=resolve;});
  await previous;
  let worker,timer,settled=false;
  try{
   return await new Promise(resolve=>{
    const finish=result=>{if(settled)return;settled=true;resolve(result);};
    worker=workerFactory({buffer,mimeType});
    timer=setTimeout(()=>finish(manual("timeout")),timeoutMs);
    worker.once("message",result=>finish(result?.extractionStatus?result:manual()));
    worker.on("error",error=>{if(!settled)console.warn("[CV parser] child process error:",error?.code||error?.name||"unknown");finish(manual("parser_process_error"));});
    worker.once("exit",(code,signal)=>{if(!settled)console.warn("[CV parser] child exited:",code,signal||"");finish(manual("parser_process_exit"));});
   });
  }catch{return manual();}
  finally{clearTimeout(timer);if(worker)await worker.terminate().catch(()=>{});queued--;unlock();}
 };
}
const extractResume=createResumeExtractor();
module.exports={resumeLimitMb,createAdmission,createParserProcess,createResumeExtractor,extractResume};
