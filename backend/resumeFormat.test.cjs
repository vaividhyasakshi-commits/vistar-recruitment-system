const test=require("node:test"),assert=require("node:assert/strict");
const {detectResumeMime,hash,classifyParserError}=require("./resumeFormat.cjs");
test("actual bytes determine PDF or DOCX format instead of old MIME",()=>{
 assert.equal(detectResumeMime(Buffer.from("  %PDF-1.4\n")),"application/pdf");
 assert.equal(detectResumeMime(Buffer.from([0x50,0x4b,0x03,0x04])),"application/vnd.openxmlformats-officedocument.wordprocessingml.document");
 assert.equal(detectResumeMime(Buffer.from("<html>error</html>")),null);
 assert.notEqual(hash(Buffer.from("a")),hash(Buffer.from("b")));
});
test("reader errors classified without leaking document contents",()=>{
 assert.equal(classifyParserError({name:"PasswordException"}),"password_protected");
 assert.equal(classifyParserError({name:"InvalidPDFException"}),"invalid_pdf");
 assert.equal(classifyParserError({code:"ERR_MODULE_NOT_FOUND"}),"missing_parser_dependency");
});
