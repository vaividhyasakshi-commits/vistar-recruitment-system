const PDF="application/pdf";
const DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
async function pdfText(buffer){
 let parser;
 try {
  const {PDFParse}=await import("pdf-parse");
  parser=new PDFParse({data:Uint8Array.from(buffer)});
  const result=await parser.getText();
  if(result.text?.replace(/--\s*\d+\s+of\s+\d+\s*--/gi,"").trim())return result.text;
 }catch(error){
  // Retry through the underlying PDF.js text API without exposing document contents.
  console.warn("Primary PDF text extraction failed; trying text-only fallback.",error?.name||"Error",error?.code||"");
 }finally{if(parser)await parser.destroy().catch(()=>{});}
 // pdfjs-dist is a locked dependency of pdf-parse. This fallback reads text, not OCR.
 const {getDocument}=await import("pdfjs-dist/legacy/build/pdf.mjs");
 const task=getDocument({data:Uint8Array.from(buffer),isEvalSupported:false,useSystemFonts:true});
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
 text=String(text||"").replace(/\u0000/g,"").trim();
 const readable=text.replace(/--\s*\d+\s+of\s+\d+\s*--/gi,"").trim();
 return {text:readable.slice(0,50000),extractionStatus:readable.length?"extracted":"manual_review_required",reason:readable.length?"":"no_text"};
}
module.exports={parseResume};
