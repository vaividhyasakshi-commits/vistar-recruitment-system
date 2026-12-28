const {parentPort,workerData}=require("node:worker_threads");
const {parseResume}=require("./resumeParser.cjs");
(async()=>{
 try{const result=await parseResume(Buffer.from(workerData.buffer),workerData.mimeType);parentPort.postMessage({text:String(result.text||"").slice(0,12000),extractionStatus:result.extractionStatus});}
 catch{parentPort.postMessage({text:"",extractionStatus:"manual_review_required"});}
})();
