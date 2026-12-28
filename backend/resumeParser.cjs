const PDF="application/pdf";
const DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const cleanText=text=>String(text||"").replace(/\u0000/g,"").replace(/--\s*\d+\s+of\s+\d+\s*--/gi,"").trim();
async function pdfText(buffer){
 // Read the embedded PDF text directly, without canvas rendering or font-face loading.
 const {getResolvedPDFJS}=await import("unpdf");
 const {getDocument}=await getResolvedPDFJS();
 const task=getDocument({data:Uint8Array.from(buffer),disableFontFace:true,useSystemFonts:false,isEvalSupported:false,stopAtErrors:false,verbosity:0});
 try{
  const doc=await task.promise;const pages=[];let length=0;
  for(let n=1;n<=doc.numPages&&length<50000;n++){
   const page=await doc.getPage(n);const content=await page.getTextContent();let text="";
   for(const item of content.items){if(typeof item.str==="string")text+=item.str+(item.hasEOL?"\n":" ");}
   pages.push(text);length+=text.length;page.cleanup();
  }
  return pages.join("\n");
 }finally{await task.destroy().catch(()=>{});}
}
async function parseResume(buffer,mimeType){
 let text="";
 if(mimeType===PDF)text=await pdfText(buffer);
 else if(mimeType===DOCX){const mammoth=await import("mammoth");const result=await (mammoth.extractRawText||mammoth.default.extractRawText)({buffer});text=result.value;}
 else throw new Error("Unsupported resume format.");
 const readable=cleanText(text);
 return {text:readable.slice(0,50000),extractionStatus:readable.length?"extracted":"manual_review_required",reason:readable.length?"":"no_text"};
}
module.exports={parseResume};
