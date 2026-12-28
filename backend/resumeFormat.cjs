const {createHash}=require("node:crypto");
const PDF="application/pdf",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
function detectResumeMime(buffer){
 if(!Buffer.isBuffer(buffer))buffer=Buffer.from(buffer);
 if(buffer.subarray(0,1024).includes(Buffer.from("%PDF-")))return PDF;
 if(buffer.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04])))return DOCX;
 return null;
}
const hash=buffer=>createHash("sha256").update(buffer).digest("hex");
function classifyParserError(error){
 const name=String(error?.name||""),code=String(error?.code||""),message=String(error?.message||"");
 if(/password/i.test(name+" "+message))return "password_protected";
 if(/InvalidPDF|invalid PDF|invalid document|bad PDF/i.test(name+" "+message))return "invalid_pdf";
 if(/ERR_MODULE_NOT_FOUND|MODULE_NOT_FOUND/.test(code))return "missing_parser_dependency";
 if(/unsupported resume format|invalid_file/i.test(message))return "invalid_file";
 return "parse_error";
}
module.exports={detectResumeMime,hash,classifyParserError,PDF,DOCX};
