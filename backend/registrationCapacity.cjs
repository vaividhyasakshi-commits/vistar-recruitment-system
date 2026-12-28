const {fork}=require("node:child_process");
const {join}=require("node:path");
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
 const child=fork(join(__dirname,"resumeWorker.cjs"),[],{
  execArgv:["--max-old-space-size=128"],
  stdio:["ignore","ignore","pipe","ipc"],
  serialization:"advanced",
  windowsHide:true
 });
 // Drain stderr promptly. Only parser diagnostics are printed, never CV text.
 child.stderr?.on("data",chunk=>{const msg=String(chunk).trim();if(msg)console.warn("[CV parser]",msg.slice(0,500));});
 const closed=new Promise(resolve=>child.once("close",resolve));
 child.terminate=async()=>{
  if(child.exitCode===null&&child.signalCode===null){try{child.kill("SIGTERM");}catch{}}
  await closed;
 };
 child.send(data,error=>{if(error)child.emit("error",error);});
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
