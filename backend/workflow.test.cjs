const test=require("node:test"),assert=require("node:assert/strict");
const {initial,tokenNumber,transition,criteria,project,writtenRating,canSee,ROLES}=require("./walkinWorkflow.cjs");
const scores=role=>Object.fromEntries(criteria[role].map(k=>[k,4]));
function act(c,role,body,now=1){return {...c,...transition(c,role,{version:c.version,...body},now).update};}
function evalAt(c,role,extra={}){return act(c,role,{action:"evaluate",scores:scores(role),decision:"advance",remarks:"Evidence recorded",...extra});}
test("400 unique sequential tokens",()=>{assert.equal(tokenNumber(400),"AAA00400");assert.equal(new Set(Array.from({length:400},(_,i)=>tokenNumber(i+1))).size,400);});
test("attendance-first complete progression",()=>{
 let c=initial("after");assert.throws(()=>evalAt(c,"screening"));
 c=act(c,"frontdesk",{action:"checkin"});assert.equal(c.stage,"screening");
 c=evalAt(c,"screening");assert.equal(c.stage,"round1");
 c=evalAt(c,"round1");assert.equal(c.stage,"round2");
 assert.throws(()=>evalAt(c,"round2"));
 c=evalAt(c,"round2",{testMarks:41,testMaxMarks:50});assert.equal(c.stage,"hr");assert.equal(c.evaluations.at(-1).scores["Written test score"],5);assert.equal(c.evaluations.at(-1).testPercent,82);
 assert.throws(()=>evalAt(c,"hr",{terms:{negotiationStatus:"Aligned"}}));
 c=evalAt(c,"hr",{terms:{negotiationStatus:"Aligned",proposedSalary:"40000"},demoTopic:"Fractions"});assert.equal(c.status,"demo_invited");assert.equal(c.stage,"closed");
 assert.equal(project(c,"frontdesk").evaluations,undefined);assert.ok(!project(c,"round2").evaluations.some(e=>e.role==="hr"));
});
test("pre-screening mode and rejection lock",()=>{
 let c=initial("before");assert.throws(()=>act(c,"frontdesk",{action:"checkin"}));c=evalAt(c,"screening");assert.equal(c.stage,"reception");c=act(c,"frontdesk",{action:"checkin"});assert.equal(c.stage,"round1");
 c=evalAt(c,"round1",{decision:"reject"});assert.equal(c.status,"rejected");assert.throws(()=>evalAt(c,"round1"));
});
test("reject stale mutation, unrelated role and invalid rating",()=>{let c=initial("after");assert.throws(()=>transition(c,"frontdesk",{version:2,action:"checkin"}));c=act(c,"frontdesk",{action:"checkin"});assert.throws(()=>evalAt(c,"round1"));c=act(c,"screening",{action:"evaluate",decision:"advance"});assert.throws(()=>evalAt(c,"round1",{scores:{}}));assert.throws(()=>evalAt(c,"round1",{remarks:""}));assert.equal(writtenRating(40),2);});

test("CV screening requires only valid decision, preserves attendance, audit and mail events",()=>{
 let c=initial("after");
 assert.throws(()=>transition(c,"screening",{version:0,action:"evaluate",decision:"advance"}));
 c=act(c,"frontdesk",{action:"checkin"});
 assert.throws(()=>transition(c,"screening",{version:c.version,action:"evaluate",decision:"maybe"}));
 const accepted=transition(c,"screening",{version:c.version,action:"evaluate",decision:"advance"});
 assert.equal(accepted.update.stage,"round1");
 assert.equal(accepted.notice,"screening_advance");
 const evaluation=accepted.update.evaluations.at(-1);
 assert.equal(evaluation.total,null);assert.equal(evaluation.maxScore,null);
 assert.deepEqual(evaluation.scores,{});assert.equal(evaluation.remarks,"");
 const rejected=transition(c,"screening",{version:c.version,action:"evaluate",decision:"reject"});
 assert.equal(rejected.update.status,"rejected");assert.equal(rejected.notice,"screening_reject");
 assert.throws(()=>transition({...c,...rejected.update},"screening",{version:rejected.update.version,action:"evaluate",decision:"advance"}));
});

test("Subject expert handles paper and marks directly; legacy candidates remain accessible",()=>{
 let c=initial("after");c=act(c,"frontdesk",{action:"checkin"});c=evalAt(c,"screening");c=evalAt(c,"round1");
 assert.equal(c.stage,"round2");assert.ok(!ROLES.includes("testdesk"));
 assert.throws(()=>act(c,"testdesk",{action:"startTest"}));
 for(const [testMarks,testMaxMarks] of [[41,40],[-1,40],[1,0],[null,40],["",40],[1,"not a number"]])assert.throws(()=>evalAt(c,"round2",{testMarks,testMaxMarks}));
 const legacy={...c,stage:"testdesk",test:{startedAt:123}};
 assert.ok(canSee(legacy,"round2"));assert.ok(!canSee(legacy,"testdesk"));assert.equal(project(legacy,"round2").stage,"round2");
 const rejected=transition(legacy,"round2",{version:legacy.version,action:"evaluate",decision:"reject",scores:scores("round2"),remarks:"Checked paper",testMarks:0,testMaxMarks:40});
 assert.equal(rejected.update.status,"rejected");assert.equal(rejected.update.stage,"round2");assert.equal(rejected.notice,"round2_reject");assert.equal(rejected.update.evaluations.at(-1).testMarks,0);
 const accepted=transition(legacy,"round2",{version:legacy.version,action:"evaluate",decision:"advance",scores:scores("round2"),remarks:"Checked paper",testMarks:24,testMaxMarks:40});
 assert.equal(accepted.update.stage,"hr");assert.equal(accepted.notice,"round2_advance");assert.equal(accepted.update.evaluations.at(-1).scores["Written test score"],3);
});
