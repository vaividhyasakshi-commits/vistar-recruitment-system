const test=require("node:test"),assert=require("node:assert/strict");
const {extractResume}=require("./registrationCapacity.cjs");
let installed=true;try{require.resolve("pdf-parse");require.resolve("pdfjs-dist/legacy/build/pdf.mjs");}catch{installed=false;}
function samplePdf(){
 const stream="BT /F1 12 Tf 72 700 Td (Education) Tj 0 -20 Td (Bachelor of Education - Example University) Tj 0 -20 Td (Work Experience) Tj 0 -20 Td (TGT Mathematics - Example School) Tj ET";
 const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+Buffer.byteLength(stream)+" >>\nstream\n"+stream+"\nendstream"];
 let pdf="%PDF-1.4\n",offsets=[0];objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});const xref=Buffer.byteLength(pdf);pdf+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";return Buffer.from(pdf);
}
test("real PDF extraction child process reads embedded text and categorizes CV", {skip:!installed,timeout:40000}, async()=>{
 const result=await extractResume(samplePdf(),"application/pdf");
 assert.equal(result.extractionStatus,"extracted",result.reason);
 assert.match(result.text,/Bachelor of Education/);
 assert.ok(result.highlights.some(g=>g.key==="education"&&g.items.some(x=>x.includes("Example University"))));
});
