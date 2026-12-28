// Isolated process reads the exact same bytes from an ephemeral local file.
const fs=require("node:fs");
const {extractHighlights}=require("./resumeHighlights.cjs");
const {detectResumeMime,hash,classifyParserError}=require("./resumeFormat.cjs");
process.once("message",async(data)=>{
 try{
  const buffer=fs.readFileSync(data.filePath);
  if(hash(buffer)!==data.sha256)return send({text:"",extractionStatus:"manual_review_required",reason:"transport_mismatch"});
  const mime=detectResumeMime(buffer);
  if(!mime)return send({text:"",extractionStatus:"manual_review_required",reason:"invalid_file"});
  const {parseResume}=require("./resumeParser.cjs");
  const result=await parseResume(buffer,mime);
  const text=String(result.text||"");
  send({...result,text:text.slice(0,12000),highlights:extractHighlights(text)});
 }catch(error){
  const reason=classifyParserError(error);
  console.warn("Extraction error:",reason,error?.name||"Error",error?.code||"");
  send({text:"",extractionStatus:"manual_review_required",reason});
 }
});
function send(result){if(process.connected)process.send(result,()=>{if(process.connected)process.disconnect();});}
