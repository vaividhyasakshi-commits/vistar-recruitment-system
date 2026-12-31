const { randomUUID } = require("node:crypto");
const {extractHighlights}=require("./resumeHighlights.cjs");
const ROLES = ["screening","frontdesk","round1","round2","hr","admin"];
const STAGES = { reception:"Reception", screening:"CV Screening", round1:"Preliminary Interview",  round2:"Subject Expert", hr:"Final HR", closed:"Demo Invitation"};
const criteria = {
 screening:[],
 round1:["Spoken fluency","Clarity and structure of ideas","Listening and responding","Professional preparedness","Composure and communication","Motivation to teach","School readiness","Attitude towards children","Teamwork and feedback","Judgement in difficult situations"],
 round2:["Subject content knowledge","Written test score","Concept explanation","Curriculum and board awareness","Lesson planning","Teaching methods","Classroom management","Assessment and feedback","Inclusion of different learners","Technology and real-life links"],
 hr:["Are you ready for IMI?","Career stability and intent","Salary expectation fit","Joining availability","Commute feasibility","Acceptance of HR policy","Child safeguarding awareness","Integrity and consistency","Fit with school values","Engaging diverse families"]
};
function fail(msg,status=400){throw Object.assign(new Error(msg),{status});}
function tokenNumber(n){if(!Number.isSafeInteger(n)||n<1||n>99999)fail("Token sequence exhausted.",409);return "AAA"+String(n).padStart(5,"0");}
function initial(mode){return {workflowMode:mode,stage:mode==="before"?"screening":"reception",status:"active",attendance:"pending",version:0,evaluations:[],timeline:[]};}
function writtenRating(p){return p<40?1:p<50?2:p<65?3:p<80?4:5;}
function effectiveStage(c){return c.stage==="testdesk"?"round2":c.stage;}
function transition(c, role, body, now=Date.now()){
 if(!ROLES.includes(role))fail("Access denied.",403);
 const stage=effectiveStage(c);
 if(!Number.isInteger(body.version)||body.version!==c.version)fail("Candidate changed. Refresh and try again.",409);
 if(c.status!=="active")fail("Candidate is no longer active.",409);
 const action=body.action;
 const update={version:c.version+1, updatedAtMs:now};
 let notice=null;
 if(action==="checkin"){
  if(role!=="frontdesk")fail("Access denied.",403);
  if(c.stage!=="reception"||c.attendance==="present")fail("Candidate cannot be checked in at this stage.",409);
  Object.assign(update,{attendance:"present",checkedInAt:now,stage:c.workflowMode==="before"?"round1":"screening"});
 }else if(action==="evaluate"){
  if(role!==stage||!criteria[role])fail("Assessment unavailable at this stage.",403);
  if(role!=="screening"&&c.attendance!=="present")fail("Candidate must be present.",409);
  if(role==="screening"&&c.workflowMode!=="before"&&c.attendance!=="present")fail("Candidate must be present.",409);
  if(!["advance","reject"].includes(body.decision))fail("Choose accept or reject.");
  const remarks=role==="screening"?"":String(body.remarks||"").trim();
  if(role!=="screening"&&(!remarks||remarks.length>2500))fail("Assessment remarks are required.");
  const scores={}; let testPercent,testMarks,testMaxMarks;
  if(role==="round2"){
   const validNumber=v=>(typeof v==="number"||(typeof v==="string"&&v.trim()!==""))&&Number.isFinite(Number(v));
   if(!validNumber(body.testMarks)||!validNumber(body.testMaxMarks))fail("Enter marks obtained and maximum test marks.");
   testMarks=Number(body.testMarks);testMaxMarks=Number(body.testMaxMarks);
   if(testMaxMarks<=0||testMaxMarks>1000000||testMarks<0||testMarks>testMaxMarks)fail("Test marks must be between zero and the maximum marks.");
   testPercent=testMarks/testMaxMarks*100;
  }
  for(const key of criteria[role]){
   const value=role==="round2"&&key==="Written test score"?writtenRating(testPercent):body.scores?.[key];
   if(!Number.isInteger(value)||value<1||value>5)fail("Rate every criterion from 1 to 5.");
   scores[key]=value;
  }
  const evaluation={id:randomUUID(),role,scores,total:role==="screening"?null:Object.values(scores).reduce((a,b)=>a+b,0),maxScore:role==="screening"?null:50,remarks,decision:body.decision,evaluatedAt:now};
  if(role==="round2"){Object.assign(evaluation,{testPercent,testMarks,testMaxMarks});if(c.stage==="testdesk")update.stage="round2";}
  if(role==="hr"){
   const terms={};
   for(const f of ["currentSalary","expectedSalary","proposedSalary","joining","negotiationStatus"]){
    terms[f]=String(body.terms?.[f]??"").trim().slice(0,150);
   }
   if(!["Aligned","Under discussion","Not aligned","Approval required"].includes(terms.negotiationStatus))fail("Choose negotiation status.");
   for(const f of ["currentSalary","expectedSalary","proposedSalary"]){if(terms[f]!==""&&(!/^\d+(\.\d{1,2})?$/.test(terms[f])||Number(terms[f])>100000000))fail("Salary amounts must be valid INR values.");}
   evaluation.terms=terms;
   const topic=String(body.demoTopic||"").trim();
   if(body.decision==="advance"&&!topic)fail("Enter a demo topic before accepting.");
   if(topic.length>500)fail("Demo topic is too long.");
   if(body.decision==="advance")update.demoTopic=topic;
  }
  update.evaluations=[...(c.evaluations||[]),evaluation];
  if(body.decision==="reject"){update.status="rejected";notice=role+"_reject";}
  else{
   update.stage=({screening:c.workflowMode==="before"?"reception":"round1",round1:"round2",round2:"hr",hr:"closed"})[role];
   if(role==="hr")update.status="demo_invited";
   notice=role+"_advance";
  }
 }else fail("Invalid action.");
 update.timeline=[...(c.timeline||[]),{action,role,at:now,stage:update.stage||stage,status:update.status||c.status}];
 return {update,notice};
}
function canSee(c, role){
 if(!ROLES.includes(role))return false;
 if(role==="admin")return true;
 if(role==="frontdesk")return true;
 if(role==="screening")return c.stage==="screening"||c.evaluations?.some(e=>e.role===role);
 return effectiveStage(c)===role||c.evaluations?.some(e=>e.role===role);
}
function project(c, role){
 const {id,token,fullName,position,subject,curriculum,stage,status,attendance,checkedInAt,version,workflowMode,test,updatedAtMs}=c;
 const basic={id,token,fullName,position,subject,curriculum,stage:effectiveStage(c),status,attendance,checkedInAt,version,workflowMode,test:role==="frontdesk"?undefined:test,updatedAtMs};
 if(role==="frontdesk")return basic;
 const {email,phone,city,qualification,experience,currentOrganisation,noticePeriod,resumeSummary,resumeText,resumeHighlights,extractionReason,extractionStatus,resumeFileName,evaluations,professionalQualification,gradePreference,boardsTaught,teachingEligibility,certifications,languages,digitalTools,reasonForChange,source}=c;
 const order=["screening","round1","round2","hr"];
 const history=(evaluations||[]).filter(e=>role==="admin"||(order.indexOf(e.role)>=0&&order.indexOf(e.role)<=order.indexOf(role)));
 return {...basic,email,phone,city,qualification,experience,currentOrganisation,noticePeriod,resumeSummary,resumeText,resumeHighlights:resumeHighlights??(resumeText?extractHighlights(resumeText):[]),extractionReason,extractionStatus,resumeFileName,professionalQualification,gradePreference,boardsTaught,teachingEligibility,certifications,languages,digitalTools,reasonForChange,source,evaluations:history,...(role==="admin"||role==="hr"?{demoTopic:c.demoTopic,timeline:c.timeline}: {})};
}
module.exports={ROLES,STAGES,criteria,tokenNumber,initial,transition,canSee,project,writtenRating};
