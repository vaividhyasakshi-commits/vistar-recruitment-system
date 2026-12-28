const test=require("node:test"),assert=require("node:assert/strict");
const {extractHighlights,resumeFields}=require("./resumeHighlights.cjs");
test("CV highlights are factual excerpts from actual CV text, not form values",()=>{
 const cv="TEST PERSON\nProfessional Summary\nExperienced maths teacher with 8 years of teaching experience\nEDUCATION\nB.Ed. - Sample University, 2016\nWORK EXPERIENCE\nTGT Mathematics - Example School (2018-present)\nSKILLS: Google Classroom, MS Office\nCERTIFICATIONS\nCTET Qualified 2017\nACHIEVEMENTS\nAwarded Best Teacher 2023\nPersonal details\nDate of birth: 01-01-1990\nMarital status: married";
 const groups=extractHighlights(cv);const map=Object.fromEntries(groups.map(g=>[g.key,g.items]));
 assert.ok(map.education.includes("B.Ed. - Sample University, 2016"));assert.ok(map.experience.includes("TGT Mathematics - Example School (2018-present)"));
 assert.ok(map.skills.includes("Google Classroom, MS Office"));assert.ok(map.certifications.includes("CTET Qualified 2017"));assert.ok(map.achievements.includes("Awarded Best Teacher 2023"));assert.ok(!JSON.stringify(groups).includes("married"));
 const fields=resumeFields({text:cv,extractionStatus:"extracted"});assert.equal(fields.extractionStatus,"extracted");assert.ok(fields.resumeHighlights.length>=5);assert.ok(fields.resumeText.includes("Example School"));
});
test("failed parse never invents CV highlights",()=>{
 const f=resumeFields({text:"",extractionStatus:"manual_review_required",reason:"timeout"});
 assert.deepEqual(f.resumeHighlights,[]);assert.equal(f.resumeSummary,"");assert.equal(f.extractionReason,"timeout");
});
test("deduplicate and bound CV highlight size",()=>{
 const lines=Array.from({length:20},(_,i)=>"B.Tech -- College "+i);
 const groups=extractHighlights(["Education",...lines,...lines].join("\n"));
 const education=groups.find(g=>g.key==="education");assert.equal(education.items.length,6);
});
