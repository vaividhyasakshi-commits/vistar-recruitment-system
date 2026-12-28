const {parentPort,workerData}=require("node:worker_threads");
const {extractHighlights}=require("./resumeHighlights.cjs");
(async()=>{
 try{
  const {parseResume}=require("./resumeParser.cjs");
  const result=await parseResume(Buffer.from(workerData.buffer),workerData.mimeType);
  const text=String(result.text||"");
  parentPort.postMessage({...result,text:text.slice(0,12000),highlights:extractHighlights(text)});
 }catch{parentPort.postMessage({text:"",extractionStatus:"manual_review_required",reason:"parse_error"});}
})();
