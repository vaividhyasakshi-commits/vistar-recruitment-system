const test=require("node:test"),assert=require("node:assert/strict");
const {initial,tokenNumber,transition,criteria,project,writtenRating}=require("./walkinWorkflow.cjs");
const scores=role=>Object.fromEntries(criteria[role].map(k=>[k,4]));
function act(c,role,body,now=1){return {...c,...transition(c,role,{version:c.version,...body},now).update};}
function evalAt(c,role,extra={}){return act(c,role,{action:"evaluate",scores:scores(role),decision:"advance",remarks:"Evidence recorded",...extra});}
test("400 unique sequential tokens",()=>{assert.equal(tokenNumber(400),"AAA00400");assert.equal(new Set(Array.from({length:400},(_,i)=>tokenNumber(i+1))).size,400);});
test("attendance-first complete progression",()=>{
 let c=initial("after");assert.throws(()=>evalAt(c,"screening"));
 c=act(c,"frontdesk",{action:"checkin"});assert.equal(c.stage,"screening");
 c=evalAt(c,"screening");assert.equal(c.stage,"round1");
 c=evalAt(c,"round1");assert.equal(c.stage,"testdesk");
 assert.throws(()=>act(c,"testdesk",{action:"submitTest"}));
 c=act(c,"testdesk",{action:"startTest"},1000);assert.equal(c.test.deadlineAt,2401000);
 c=act(c,"testdesk",{action:"submitTest"},2000);
 c=evalAt(c,"round2",{testPercent:82});assert.equal(c.stage,"hr");assert.equal(c.evaluations.at(-1).scores["Written test score"],5);
 assert.throws(()=>evalAt(c,"hr",{terms:{negotiationStatus:"Aligned"}}));
 c=evalAt(c,"hr",{terms:{negotiationStatus:"Aligned",proposedSalary:"40000"},demoTopic:"Fractions"});assert.equal(c.status,"demo_invited");assert.equal(c.stage,"closed");
 assert.equal(project(c,"frontdesk").evaluations,undefined);assert.ok(!project(c,"round2").evaluations.some(e=>e.role==="hr"));
});
test("pre-screening mode and rejection lock",()=>{
 let c=initial("before");assert.throws(()=>act(c,"frontdesk",{action:"checkin"}));c=evalAt(c,"screening");assert.equal(c.stage,"reception");c=act(c,"frontdesk",{action:"checkin"});assert.equal(c.stage,"round1");
 c=evalAt(c,"round1",{decision:"reject"});assert.equal(c.status,"rejected");assert.throws(()=>evalAt(c,"round1"));
});
test("reject stale mutation, unrelated role and invalid rating",()=>{let c=initial("after");assert.throws(()=>transition(c,"frontdesk",{version:2,action:"checkin"}));c=act(c,"frontdesk",{action:"checkin"});assert.throws(()=>evalAt(c,"round1"));assert.throws(()=>evalAt(c,"screening",{scores:{}}));assert.equal(writtenRating(40),2);});
