const {Worker}=require("node:worker_threads");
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
// Serial extraction protects a small instance; unavailable extraction never blocks registration.
function createResumeExtractor(workerFactory=(data)=>new Worker(join(__dirname,"resumeWorker.cjs"),{workerData:data,resourceLimits:{maxOldGenerationSizeMb:96,maxYoungGenerationSizeMb:16}}),timeoutMs=20000){
 let tail=Promise.resolve();
 let queued=0;
 return async(buffer,mimeType)=>{
  if(queued>=3)return manual("busy");
  queued++;
  const previous=tail;
  let unlock;tail=new Promise(resolve=>{unlock=resolve;});
  await previous;
  let worker,timer;
  try{
   return await new Promise(resolve=>{
    worker=workerFactory({buffer,mimeType});
    timer=setTimeout(()=>resolve(manual("timeout")),timeoutMs);
    worker.once("message",result=>resolve(result?.extractionStatus?result:manual()));
    worker.once("error",()=>resolve(manual()));
    worker.once("exit",()=>resolve(manual()));
   });
  }catch{return manual();}
  finally{clearTimeout(timer);if(worker)await worker.terminate().catch(()=>{});queued--;unlock();}
 };
}
const extractResume=createResumeExtractor();
module.exports={resumeLimitMb,createAdmission,createResumeExtractor,extractResume};
