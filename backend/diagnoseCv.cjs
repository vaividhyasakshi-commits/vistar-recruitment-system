// Local-only diagnostic: no candidate details or CV text printed.
const fs=require("node:fs"),path=require("node:path");
const {extractResume}=require("./registrationCapacity.cjs");
(async()=>{
 const file=process.argv[2];if(!file)throw new Error("Usage: node diagnoseCv.cjs \"C:\\path\\resume.pdf\"");
 const ext=path.extname(file).toLowerCase();
 const mime=ext===".pdf"?"application/pdf":ext===".docx"?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":null;
 if(!mime)throw new Error("Choose a PDF or DOCX.");
 const data=fs.readFileSync(file);if(data.length>5*1024*1024)throw new Error("File exceeds 5 MB diagnostic size.");
 const result=await extractResume(data,mime);
 console.log(JSON.stringify({status:result.extractionStatus,reason:result.reason||"",characters:result.text.length,highlightCategories:(result.highlights||[]).map(g=>({label:g.label,count:g.items.length}))},null,2));
 if(result.extractionStatus!=="extracted")process.exitCode=1;
})().catch(e=>{console.error(e.message);process.exitCode=1});
