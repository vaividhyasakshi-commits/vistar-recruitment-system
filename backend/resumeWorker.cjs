// Isolated child process: protects the API from native PDF parser crashes.
const {extractHighlights}=require("./resumeHighlights.cjs");
process.once("message",async(data)=>{
 try{
  const {parseResume}=require("./resumeParser.cjs");
  const result=await parseResume(Buffer.from(data.buffer),data.mimeType);
  const text=String(result.text||"");
  send({...result,text:text.slice(0,12000),highlights:extractHighlights(text)});
 }catch(error){
  console.warn("Extraction error:",error?.name||"Error",error?.code||"");
  send({text:"",extractionStatus:"manual_review_required",reason:"parse_error"});
 }
});
function send(result){if(process.connected)process.send(result,()=>{if(process.connected)process.disconnect();});}
