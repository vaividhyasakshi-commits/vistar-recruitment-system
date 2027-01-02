import {useEffect,useMemo,useRef,useState} from "react";
import {useAuth} from "../../context/AuthContext";
import {branding} from "../../config/branding";
import {criteria,stages} from "../../config/walkin";
import {request} from "../../services/walkinService";
import {openResume} from "../../services/resumeService";
import { Search,LogOut,Download,RefreshCw,X,FileText,ChevronRight} from "lucide-react";
import toast from "react-hot-toast";
import {downloadXlsx} from "../../utils/xlsx";
const titles={screening:"HR · CV Screening",frontdesk:"Front Desk Attendance",round1:"Preliminary Interview · AV Hall 2",round2:"Round 2 · Subject Expert & Written Test",hr:"Final HR Discussion",admin:"Master Administration"};
const btn="px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#102B46] text-white disabled:opacity-40 hover:bg-[#214D78]";
const field="w-full border border-slate-300 rounded-lg px-3 py-2.5 bg-white text-sm";
function status(c){return c.status==="rejected"?"Rejected":c.status==="demo_invited"?"Demo invited":c.stage==="reception"?"Awaiting arrival":stages[c.stage]||c.stage;}
function guardExport(candidates){
 const eligible=candidates.filter(c=>
   c.status!=="rejected"&&
   (c.registrationType==="walkin"||c.screeningDecision==="advance")
 ).sort((a,b)=>a.token.localeCompare(b.token));

 downloadXlsx([
   ["S.No.","Token Number","Candidate Name","Position","Subject","Registration","Gate Entry","Remarks"],
   ...eligible.map((c,i)=>[
     i+1,c.token,c.fullName,c.position,c.subject||"",
     c.registrationType==="walkin"?"Walk-in":"Online","",""
   ])
 ],"KIS_Guard_Entry_List.xlsx");
}
function Assessment({role,onAction,busy}){
 const [scores,setScores]=useState({}),[remarks,setRemarks]=useState(""),[testMarks,setTestMarks]=useState(""),[testMaxMarks,setTestMaxMarks]=useState("");
 const [terms,setTerms]=useState({currentSalary:"",expectedSalary:"",proposedSalary:"",joining:"",negotiationStatus:""}),[demoTopic,setDemoTopic]=useState("");
 const validTest=testMarks.trim()!==""&&testMaxMarks.trim()!==""&&Number.isFinite(Number(testMarks))&&Number.isFinite(Number(testMaxMarks))&&Number(testMaxMarks)>0&&Number(testMaxMarks)<=1000000&&Number(testMarks)>=0&&Number(testMarks)<=Number(testMaxMarks);
 const testPercent=validTest?Number(testMarks)/Number(testMaxMarks)*100:null;
 const rating=testPercent===null?null:testPercent<40?1:testPercent<50?2:testPercent<65?3:testPercent<80?4:5;
 const values=criteria[role].map(k=>k==="Written test score"?rating:scores[k]);const complete=values.every(n=>Number.isInteger(n)&&n>=1&&n<=5);
 function submit(decision){onAction({action:"evaluate",scores,remarks,decision,testMarks,testMaxMarks,terms,demoTopic});}
 return <section className="bg-white border border-slate-200 p-5 rounded-xl space-y-4"><div className="flex justify-between items-center"><h3 className="font-bold text-lg text-[#102B46]">Assessment scorecard</h3><span className="text-lg font-bold text-[#102B46]">{values.reduce((a,b)=>a+(b||0),0)}/50</span></div><p className="text-xs text-slate-500">1 Not met · 2 Below expectation · 3 Meets expectation · 4 Above expectation · 5 Outstanding. Scores support the evaluator's decision; no automatic rejection.</p>
 {role==="round2"&&<section className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3"><div><h4 className="font-bold text-[#102B46]">Written test score</h4><p className="text-xs text-slate-600 mt-1">40-minute manual paper · Subject expert enters checked marks.</p></div><div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Marks obtained<input type="number" min="0" max={testMaxMarks||undefined} step="any" value={testMarks} onChange={e=>setTestMarks(e.target.value)} placeholder="e.g. 32" className={field+" mt-1"}/></label><label className="text-sm font-medium">Maximum marks<input type="number" min="0.01" max="1000000" step="any" value={testMaxMarks} onChange={e=>setTestMaxMarks(e.target.value)} placeholder="e.g. 40" className={field+" mt-1"}/></label></div>{validTest?<p className="text-sm font-semibold text-[#102B46]">Test percentage: {Number(testPercent.toFixed(2))}% · Assessment rating: {rating}/5</p>:<p className="text-xs text-slate-500">Enter valid marks to calculate the test rating.</p>}</section>}
 {criteria[role].map(k=><div className="border-b border-slate-100 pb-3 flex flex-wrap justify-between items-center gap-2" key={k}><span className="text-sm font-medium">{k}</span>{k==="Written test score"?<span className="text-sm text-slate-600">Calculated: {rating??"—"}/5</span>:<div className="flex gap-1">{[1,2,3,4,5].map(n=><button key={n} type="button" aria-label={k+" "+n} onClick={()=>setScores(prev=>({...prev,[k]:n}))} className={"w-9 h-9 rounded-md border text-sm font-semibold "+(scores[k]===n?"bg-[#102B46] border-[#102B46] text-white":"bg-white border-slate-200 hover:bg-slate-100")}>{n}</button>)}</div>}</div>)}
 {role==="hr"&&<div className="bg-slate-50 p-4 rounded-lg grid sm:grid-cols-2 gap-3"><h4 className="font-bold sm:col-span-2">Confidential salary discussion (INR monthly)</h4>{[["currentSalary","Current salary"],["expectedSalary","Expected salary"],["proposedSalary","Proposed salary"],["joining","Joining availability"]].map(([k,l])=><label key={k} className="text-sm">{l}<input type={k==="joining"?"text":"number"} min={k==="joining"?undefined:0} className={field+" mt-1"} value={terms[k]} onChange={e=>setTerms(p=>({...p,[k]:e.target.value}))}/></label>)}<label className="sm:col-span-2 text-sm">Negotiation status<select className={field+" mt-1"} value={terms.negotiationStatus} onChange={e=>setTerms(p=>({...p,negotiationStatus:e.target.value}))}><option value="">Select</option>{["Aligned","Under discussion","Not aligned","Approval required"].map(x=><option key={x}>{x}</option>)}</select></label><label className="sm:col-span-2 text-sm">Demo topic (required to accept)<textarea className={field+" mt-1"} maxLength={500} value={demoTopic} onChange={e=>setDemoTopic(e.target.value)}/></label><p className="sm:col-span-2 text-xs text-slate-500">Demo date and time will be communicated separately.</p></div>}
 <label className="block text-sm">Evidence and decision remarks<textarea className={field+" mt-1 min-h-24"} maxLength={2500} value={remarks} onChange={e=>setRemarks(e.target.value)} placeholder="Record job-related evidence and decision rationale."/></label>
 <div className="flex gap-3"><button disabled={busy||!complete||!remarks.trim()||(role==="hr"&&(!terms.negotiationStatus||!demoTopic.trim()))} onClick={()=>submit("advance")} className="flex-1 bg-emerald-700 text-white rounded-lg py-3 font-semibold disabled:opacity-40">{role==="hr"?"Accept & invite for demo":"Accept / Advance"}</button><button disabled={busy||!complete||!remarks.trim()||(role==="hr"&&!terms.negotiationStatus)} onClick={()=>submit("reject")} className="flex-1 bg-red-50 border border-red-200 text-red-700 rounded-lg py-3 font-semibold disabled:opacity-40">Reject</button></div></section>;
}
function ScreeningDecision({onAction,busy}){
 function decide(decision){
  onAction({action:"evaluate",decision});
 }
 return <section className="bg-white rounded-xl border border-slate-200 p-5"><div className="flex gap-3"><button type="button" disabled={busy} onClick={()=>decide("advance")} className="flex-1 bg-emerald-700 text-white rounded-lg py-3 font-semibold disabled:opacity-40">Accept</button><button type="button" disabled={busy} onClick={()=>decide("reject")} className="flex-1 bg-red-50 border border-red-200 text-red-700 rounded-lg py-3 font-semibold disabled:opacity-40">Reject</button></div></section>;
}
function CandidateEmails({candidateId}){
 const [data,setData]=useState(null),[error,setError]=useState(""),[retrying,setRetrying]=useState(null),[revision,setRevision]=useState(0);
 useEffect(()=>{
  let active=true,inFlight=false;
  async function load(){
   if(inFlight)return;inFlight=true;
   try{const result=await request("/api/walkin/mail?candidateId="+encodeURIComponent(candidateId));if(active){setData(result);setError("");}}
   catch(e){if(active)setError(e.message);}
   finally{inFlight=false;}
  }
  load();
  return()=>{active=false};
 },[candidateId,revision]);
 async function retry(id){if(retrying)return;setRetrying(id);try{await request("/api/walkin/mail/retry",{id});toast.success("Email queued for retry");setRevision(n=>n+1);}catch(e){toast.error(e.message)}finally{setRetrying(null)}}
 const jobs=data?.jobs||[];
 const counts={sent:0,pending:0,failed:0,sending:0,uncertain:0};
 jobs.forEach(j=>{if(Object.hasOwn(counts,j.status))counts[j.status]++;});
 const styles={sent:"bg-green-100 text-green-800",pending:"bg-amber-100 text-amber-800",failed:"bg-red-100 text-red-800",sending:"bg-blue-100 text-blue-800",uncertain:"bg-orange-100 text-orange-800"};
 return <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
  <div className="flex flex-wrap gap-2 items-center justify-between"><div><h3 className="font-bold text-[#102B46]">Candidate email history</h3>{data&&<p className="text-xs text-slate-500 mt-1">{jobs.length} emails · {counts.sent} sent · {counts.pending} pending · {counts.failed} failed{counts.sending?" · "+counts.sending+" sending":""}{counts.uncertain?" · "+counts.uncertain+" uncertain":""}</p>}</div><button className="border border-slate-300 rounded-lg px-3 py-2 text-sm" onClick={()=>setRevision(n=>n+1)}>Refresh emails</button></div>
  {data&&<p className="text-sm font-medium text-[#102B46]">Current stage: {stages[data.candidate.stage]||data.candidate.stage} · {status(data.candidate)}</p>}
  {error&&<p className="text-sm text-red-700">{error}</p>}
  {!data&&!error&&<p className="text-sm text-slate-500">Loading email history…</p>}
  {data&&!jobs.length&&<p className="text-sm text-slate-500">No email notifications yet.</p>}
  {jobs.map(j=><article key={j.id} className="border border-slate-200 rounded-lg p-3"><div className="flex gap-2 flex-wrap items-start justify-between"><div><p className="font-medium text-sm text-[#102B46]">{j.subject}</p><p className="text-xs text-slate-500 mt-1">{j.createdAtMs?new Date(j.createdAtMs).toLocaleString("en-IN"):""}</p></div><span className={"px-2.5 py-1 rounded-full text-xs font-semibold capitalize "+(styles[j.status]||"bg-slate-100 text-slate-700")}>{j.status}</span></div>{j.sentAt&&<p className="text-xs text-slate-500 mt-2">Accepted by Gmail: {new Date(j.sentAt).toLocaleString("en-IN")}</p>}{j.lastError&&<p className="text-xs text-red-700 mt-2 break-words">{j.lastError}</p>}<details className="mt-3 text-sm"><summary className="text-[#214D78] font-semibold cursor-pointer">View email</summary><p className="text-xs text-slate-500 mt-2 break-all">To: {j.to}</p><p className="mt-2 whitespace-pre-wrap break-words">{j.body||"Email content unavailable."}</p></details>{j.status==="failed"&&<button className={btn+" mt-3"} disabled={!!retrying} onClick={()=>retry(j.id)}>{retrying===j.id?"Retrying…":"Retry"}</button>}</article>)}
 </section>;
}
function ResumeHighlights({candidate:c,role,onExtracted}){
 const [reading,setReading]=useState(false);
 const groups=Array.isArray(c.resumeHighlights)?c.resumeHighlights:[];
 const extracted=c.extractionStatus==="extracted"&&Boolean(c.resumeText);
 async function reread(){
  if(reading)return;setReading(true);
  try{const result=await request("/api/walkin/candidates/"+encodeURIComponent(c.id)+"/resume/extract",{});onExtracted(result.candidate);if(result.candidate.extractionStatus==="extracted")toast.success("CV read successfully");else toast.error("CV text could not be extracted. Open the original CV.");}
  catch(e){toast.error(e.message)}finally{setReading(false);}
 }
 return <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-[#102B46]">Resume key details</h3><p className="text-xs text-slate-500 mt-1">Extracted from the uploaded CV, separate from application form details.</p></div><div className="flex flex-wrap gap-2"><button className={btn} onClick={()=>openResume(c).catch(e=>toast.error(e.message))}><FileText size={16} className="inline mr-1"/>Original CV</button>{["screening","admin"].includes(role)&&<button disabled={reading} className="border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={reread}>{reading?"Reading CV…":"Re-read CV"}</button>}</div></div>
 {extracted?<><p className="text-xs text-emerald-700 font-medium">CV text extracted · Verify key details against the original.</p>{groups.length?<div className="grid sm:grid-cols-2 gap-3">{groups.map(group=><div key={group.key} className="rounded-lg border border-slate-200 bg-slate-50 p-3"><h4 className="text-sm font-bold text-[#102B46] mb-2">{group.label}</h4><ul className="list-disc pl-4 space-y-1 text-sm text-slate-700 break-words">{group.items.map((item,i)=><li key={i}>{item}</li>)}</ul></div>)}</div>:<p className="text-sm text-slate-600">Text was extracted, but no structured highlights were identified. Review the extracted text below.</p>}<details className="border-t border-slate-200 pt-3"><summary className="text-sm font-medium text-[#214D78] cursor-pointer">Read extracted CV text</summary><pre className="mt-3 text-sm whitespace-pre-wrap break-words font-sans max-h-80 overflow-auto">{c.resumeText}</pre></details></>:<div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 text-sm"><p className="font-semibold">CV text not extracted</p><p className="mt-1">{c.extractionReason==="timeout"?"Reading timed out.":c.extractionReason==="busy"?"Extraction service was busy.":c.extractionReason==="parser_process_exit"||c.extractionReason==="parser_process_error"?"The PDF reader process failed.":c.extractionReason==="parse_error"?"The document reader encountered an error.":c.extractionReason==="password_protected"?"This PDF is password-protected.":c.extractionReason==="invalid_pdf"||c.extractionReason==="invalid_file"?"The stored document is not a readable PDF or DOCX.":c.extractionReason==="missing_parser_dependency"?"The PDF reader dependency is missing.":c.extractionReason==="transport_mismatch"?"The file transfer integrity check failed.":"The CV may be scanned, image-only, password-protected or unreadable."} Re-read the CV or review the original before making a decision.{c.extractionReason&&<span className="block mt-1 text-xs">Diagnostic: {c.extractionReason}</span>}</p></div>}
 </section>;
}
function Profile({candidate:c,role,onAction,busy,close,onExtracted}){
 const eligible=c.stage===role&&c.status==="active";
 const screening=role==="screening";
 return <div className="fixed inset-0 bg-[#081B2D]/70 z-50 p-3 md:p-6 overflow-y-auto"><div className={(screening?"max-w-3xl":"max-w-6xl")+" mx-auto bg-[#F5F7FA] rounded-xl overflow-hidden"}><header className="bg-[#102B46] text-white p-5 flex justify-between gap-3 items-center"><div><p className="text-[#D5B77B] font-semibold tracking-wide">{c.token}</p><h2 className="text-2xl font-bold">{c.fullName}</h2><p className="text-sm text-slate-200">{c.position} · {c.subject||"—"}</p></div><button onClick={close} aria-label="Close"><X/></button></header><div className={"p-4 md:p-6 grid gap-4 "+(eligible&&!screening&&criteria[role]?"lg:grid-cols-2":"")}><div className="space-y-4">{role==="admin"&&<CandidateEmails key={c.id} candidateId={c.id}/>}<section className="bg-white rounded-xl border border-slate-200 p-5"><h3 className="font-bold text-[#102B46] mb-4">Candidate profile</h3><div className="grid sm:grid-cols-2 gap-3">{[["Status",status(c)],["Attendance",c.attendance],["Curriculum",c.curriculum],["Email",c.email],["Phone",c.phone],["City",c.city],["Qualification",c.qualification],["Experience",c.experience==null?null:c.experience+" years"],["Organisation",c.currentOrganisation],["Notice period",c.noticePeriod],["Teaching qualification",c.professionalQualification],["Classes / programme",c.gradePreference],["Boards taught",c.boardsTaught],["CTET / TET",c.teachingEligibility],["Certifications",c.certifications],["Languages",c.languages],["Digital tools",c.digitalTools],["Reason for change",c.reasonForChange],["Application source",c.source]].filter(([l,v])=>v!=null&&v!==""&&(!screening||!["Certifications","Languages","Digital tools","Reason for change","Application source"].includes(l))).map(([l,v])=><div key={l}><p className="text-xs text-slate-500">{l}</p><p className="text-sm font-medium break-words">{v}</p></div>)}</div></section>{(c.resumeSummary||c.resumeFileName||c.resumeText)&&<ResumeHighlights key={c.id} candidate={c} role={role} onExtracted={onExtracted}/>}
 {screening&&eligible&&<ScreeningDecision onAction={onAction} busy={busy}/>}

 {role==="frontdesk"&&eligible&&<button className={btn} disabled={busy} onClick={()=>onAction({action:"checkin"})}>Mark Present</button>}
 {c.demoTopic&&<section className="bg-emerald-50 rounded-xl p-5"><h3 className="font-bold">Demo topic</h3><p>{c.demoTopic}</p><p className="text-xs">Date and time to be intimated.</p></section>}
 {!screening&&!!c.evaluations?.length&&<section className="bg-white border border-slate-200 rounded-xl p-5"><h3 className="font-bold mb-3">Assessment history</h3>{c.evaluations.map(e=><details className="border-t py-3" key={e.id}><summary className="cursor-pointer font-medium">{stages[e.role]||e.role}{Number(e.maxScore)>0?" · "+e.total+"/"+e.maxScore:""} · {e.decision==="advance"?"Accepted":"Rejected"}</summary><div className="text-sm mt-3 space-y-1">{Object.entries(e.scores||{}).map(([k,v])=><div className="flex justify-between" key={k}><span>{k}</span><span>{v}/5</span></div>)}{e.role==="round2"&&Number.isFinite(e.testPercent)&&<p className="mt-2 font-semibold">Written test: {e.testMarks!=null&&e.testMaxMarks!=null?e.testMarks+"/"+e.testMaxMarks+" · ":""}{Number(e.testPercent.toFixed(2))}%</p>}<p className="mt-2 whitespace-pre-wrap">{e.remarks}</p>{e.terms&&<p className="mt-2">HR terms: {Object.entries(e.terms).map(([k,v])=>k+": "+v).join(" · ")}</p>}</div></details>)}</section>}
 </div>{eligible&&!screening&&criteria[role]&&<Assessment key={c.id+"-"+c.version} role={role} onAction={onAction} busy={busy}/>}</div></div></div>;
}
function postWiseKey(value){
 return String(value||"").trim().replace(/\s+/g," ").toLowerCase();
}

function postWiseSubject(c){
 const subject=String(c.subject||"").trim();

 if(/^(math|maths|mathematics)$/i.test(subject))
  return "Mathematics";

 if(!subject && /\b(math|maths|mathematics)\b/i.test(c.position||""))
  return "Mathematics";

 return subject||"Not specified";
}

function postWiseOptions(items,getLabel){
 const groups=new Map();

 for(const c of items){
  const label=getLabel(c);
  const key=postWiseKey(label);

  if(!groups.has(key)){
   groups.set(key,{key,label,count:0});
  }

  groups.get(key).count++;
 }

 return [...groups.values()].sort(
  (a,b)=>a.label.localeCompare(b.label)
 );
}

function PostWiseCandidates({records,loaded}){
 const [post,setPost]=useState("");
 const [subject,setSubject]=useState("");
 const [scope,setScope]=useState("all");
 const [exporting,setExporting]=useState(false);

 const postName=c=>String(c.position||"").trim()||"Not specified";

 const inScope=c=>
  scope==="all"||c.screeningDecision==="advance";

 const matchesPost=c=>
  !post||postWiseKey(postName(c))===post;

 const scoped=records.filter(inScope);

 const posts=postWiseOptions(scoped,postName);

 const subjects=postWiseOptions(
  scoped.filter(matchesPost),
  postWiseSubject
 );

 function filterCandidates(items){
  return items.filter(c=>
   inScope(c)&&
   matchesPost(c)&&
   (!subject||postWiseKey(postWiseSubject(c))===subject)
  ).sort((a,b)=>
   String(a.token||"").localeCompare(
    String(b.token||""),"en",{numeric:true}
   )
  );
 }

 const filtered=filterCandidates(records);

 async function exportReport(){
  if(exporting)return;
  setExporting(true);

  try{
   const data=await request("/api/walkin/candidates?since=0");

   if(!Array.isArray(data.candidates)){
    throw new Error("Unable to load candidate records.");
   }

   const latest=filterCandidates(data.candidates);

   if(!latest.length){
    toast.error("No matching candidates found.");
    return;
   }

   const parts=Object.fromEntries(
    new Intl.DateTimeFormat("en-GB",{
     timeZone:"Asia/Kolkata",
     year:"numeric",
     month:"2-digit",
     day:"2-digit",
     hour:"2-digit",
     minute:"2-digit",
     second:"2-digit",
     hourCycle:"h23"
    }).formatToParts(new Date()).map(p=>[p.type,p.value])
   );

   const {year,month,day,hour,minute,second}=parts;

   const stamp=`${day}/${month}/${year} ${hour}:${minute}:${second} IST`;

   const fileStamp=`${year}-${month}-${day}_${hour}-${minute}-${second}_IST`;

   const selectedPost=posts.find(p=>p.key===post)?.label;
   const selectedSubject=subjects.find(s=>s.key===subject)?.label;

   const reportName=(
    [selectedPost,selectedSubject,scope==="approved"?"Screening-Approved":""]
    .filter(Boolean).join("_")||"All-Candidates"
   ).replace(/[^a-zA-Z0-9_-]+/g,"-").slice(0,100);

   downloadXlsx([
    [
     "S.No.",
     "Token Number",
     "Candidate Name",
     "Post Applied For",
     "Subject",
     "Exported At (IST)",
     "Current Status"
    ],
    ...latest.map((c,i)=>[
     i+1,
     c.token,
     c.fullName,
     postName(c),
     postWiseSubject(c),
     stamp,
     status(c)
    ])
   ],`KIS_${reportName}_${fileStamp}.xlsx`);

   toast.success(`${latest.length} candidates exported successfully.`);

  }catch(e){
   toast.error(e.message||"Export failed.");
  }finally{
   setExporting(false);
  }
 }

 return <div className="p-4 md:p-6">

  <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
   <div>
    <h3 className="text-xl font-bold text-[#102B46]">
     Post-wise Candidates
    </h3>
    <p className="text-sm text-slate-500 mt-1">
     Cumulative candidate lists, ordered by token number.
    </p>
   </div>

   <button
    className={btn}
    disabled={!loaded||exporting||!filtered.length}
    onClick={exportReport}>
    <Download size={16} className="inline mr-2"/>
    {exporting?"Preparing latest report...":"Download Candidate List"}
   </button>
  </div>

  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
   {[
    ["Total Applications",records.length],
    ["Matching Candidates",filtered.length],
    ["Screening Approved",filtered.filter(c=>c.screeningDecision==="advance").length],
    ["Present",filtered.filter(c=>c.attendance==="present").length]
   ].map(([label,count])=>
    <div key={label} className="border rounded-xl bg-slate-50 p-4">
     <p className="text-sm text-slate-500">{label}</p>
     <p className="text-3xl font-bold text-[#102B46] mt-2">
      {loaded?count:"--"}
     </p>
    </div>
   )}
  </div>

  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">

   <label className="text-sm font-semibold text-[#102B46]">
    Post Applied For
    <select className={field+" mt-2"} value={post}
     onChange={e=>{
      setPost(e.target.value);
      setSubject("");
     }}>
     <option value="">All Posts ({scoped.length})</option>
     {posts.map(p=>
      <option key={p.key} value={p.key}>
       {p.label} ({p.count})
      </option>
     )}
    </select>
   </label>

   <label className="text-sm font-semibold text-[#102B46]">
    Subject
    <select className={field+" mt-2"} value={subject}
     onChange={e=>setSubject(e.target.value)}>
     <option value="">All Subjects</option>
     {subjects.map(s=>
      <option key={s.key} value={s.key}>
       {s.label} ({s.count})
      </option>
     )}
    </select>
   </label>

   <label className="text-sm font-semibold text-[#102B46]">
    Application Category
    <select className={field+" mt-2"} value={scope}
     onChange={e=>{
      setScope(e.target.value);
      setPost("");
      setSubject("");
     }}>
     <option value="all">All Applications</option>
     <option value="approved">Screening Approved Only</option>
    </select>
   </label>

  </div>

  <div className="border rounded-xl overflow-x-auto">
   <table className="w-full text-sm text-left">
    <thead className="bg-[#102B46] text-white">
     <tr>
      {["S.No.","Token Number","Candidate Name","Post","Subject","Status"].map(h=>
       <th key={h} className="p-4 whitespace-nowrap">{h}</th>
      )}
     </tr>
    </thead>
    <tbody>
     {filtered.map((c,i)=>
      <tr key={c.id} className="border-b hover:bg-slate-50">
       <td className="p-4">{i+1}</td>
       <td className="p-4 font-semibold">{c.token}</td>
       <td className="p-4">{c.fullName}</td>
       <td className="p-4">{postName(c)}</td>
       <td className="p-4">{postWiseSubject(c)}</td>
       <td className="p-4">{status(c)}</td>
      </tr>
     )}
     {!filtered.length&&
      <tr>
       <td colSpan={6} className="p-8 text-center text-slate-500">
        {loaded?"No matching candidates found.":"Loading candidates..."}
       </td>
      </tr>
     }
    </tbody>
   </table>
  </div>

  <p className="text-xs text-slate-500 mt-4">
   Showing {filtered.length} candidates. New registrations appear below earlier tokens.
   Reports include the export date and time in IST.
  </p>

 </div>;
}

export default function Dashboard(){
 const {session,logout}=useAuth(),role=session.role;
 const [records,setRecords]=useState([]),[query,setQuery]=useState(""),[tab,setTab]=useState("Queue"),[selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[loaded,setLoaded]=useState(false),[mail,setMail]=useState(null);
 const cursor=useRef(0),inFlight=useRef(false);
 const [subjectFilter,setSubjectFilter]=useState("");
 const [detail,setDetail]=useState(null);
 const [detailError,setDetailError]=useState("");
 const subjectOptions=useMemo(()=>[
   ...new Set(records.map(c=>String(c.subject||"").trim()).filter(Boolean))
 ].sort((a,b)=>a.localeCompare(b)),[records]);
 async function refresh(full=false){
  if(inFlight.current)return;inFlight.current=true;
  try{const data=await request("/api/walkin/candidates?since="+(full?0:cursor.current));cursor.current=data.watermark;setRecords(prev=>{const m=new Map((full?[]:prev).map(x=>[x.id,x]));data.candidates.forEach(x=>m.set(x.id,x));return [...m.values()]});setError("");setLoaded(true);}catch(e){setError(e.message);}finally{inFlight.current=false;}
 }
 useEffect(()=>{
   cursor.current=0;
   refresh(true);
   const resume=()=>{if(document.visibilityState==="visible")refresh()};
   const timer=setInterval(resume,45000+Math.floor(Math.random()*10000));
   document.addEventListener("visibilitychange",resume);
   return()=>{
     clearInterval(timer);
     document.removeEventListener("visibilitychange",resume);
   };
 },[role]);
 async function refreshMail(){try{setMail(await request("/api/walkin/mail?summary=1"))}catch(e){toast.error(e.message)}}
 useEffect(()=>{if(tab==="Email")refreshMail()},[tab]);
 async function action(c,body){if(busy)return;setBusy(true);try{const r=await request("/api/walkin/candidates/"+c.id+"/action",{...body,version:c.version});setRecords(p=>p.map(x=>x.id===c.id?r.candidate:x));if(body.action==="evaluate")setSelected(null);toast.success(body.action==="evaluate"?(role==="screening"?"Decision saved and email queued":"Decision saved and candidate status updated"):"Updated successfully")}catch(e){toast.error(e.message)}finally{setBusy(false)}}
 const isQueue=c=>c.status==="active"&&(role==="admin"||c.stage===(role==="frontdesk"?"reception":role));
 const visible=useMemo(()=>records.filter(c=>{const term=query.toLowerCase().trim();
 if(tab==="Online"&&c.registrationType==="walkin")return false;
 if(tab==="Walk-in"&&c.registrationType!=="walkin")return false;if(role==="screening"&&subjectFilter&&String(c.subject||"").trim()!==subjectFilter)return false;return [c.token,c.fullName,c.position,c.subject,c.curriculum,c.email].some(x=>String(x||"").toLowerCase().includes(term))&&(tab==="Queue"?isQueue(c):tab==="Selected"?(c.roundDecision==="advance"||(role==="screening"&&c.screeningDecision==="advance")):tab==="Rejected"?c.status==="rejected":tab==="Present"?c.attendance==="present":true)}).sort((a,b)=>a.token.localeCompare(b.token)),[records,query,tab,role,subjectFilter]);
 const selectedRecord=records.find(c=>c.id===selected);

 useEffect(()=>{
   let active=true;
   setDetail(null);
   setDetailError("");
   if(!selected)return;
   request("/api/walkin/candidates/"+encodeURIComponent(selected))
   .then(r=>{if(active)setDetail(r.candidate)})
   .catch(e=>{if(active)setDetailError(e.message)});
   return()=>{active=false};
 },[selected,selectedRecord?.version,selectedRecord?.updatedAtMs,role]);

 const candidate=detail?.id===selected?detail:null;
 const stats=[["Total candidates",records.length],["Present",records.filter(c=>c.attendance==="present").length],["Awaiting action",records.filter(isQueue).length],["Rejected",records.filter(c=>c.status==="rejected").length]];
 return <div className="min-h-screen bg-[#F5F7FA]"><header className="bg-[#102B46] text-white px-4 md:px-8 py-4 flex justify-between items-center gap-3"><div className="flex items-center gap-3"><img src={branding.logo} className="bg-white rounded-lg w-14 h-14 object-contain" alt="Kothari logo"/><div><h1 className="font-semibold">Kothari International School</h1><p className="text-xs text-[#D5B77B]">Noida · Recruitment Management System</p></div></div><button className="flex gap-2 items-center text-sm" onClick={logout}><LogOut size={18}/> <span className="hidden sm:inline">Sign out</span></button></header>
 <main className="max-w-[1500px] mx-auto p-4 md:p-8"><div className="flex flex-wrap justify-between items-end gap-4 mb-6"><div><p className="text-sm text-slate-500">Recruitment dashboard</p><h2 className="text-2xl md:text-3xl font-bold text-[#102B46]">{titles[role]}</h2></div><div className="flex flex-wrap gap-2"><button className="border border-slate-300 bg-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm" onClick={()=>refresh()}><RefreshCw size={16}/> Refresh</button>{["admin","frontdesk","screening"].includes(role)&&<button className={btn} disabled={!loaded} onClick={()=>guardExport(records)}><Download size={16} className="inline mr-1"/> Download Gate Entry List</button>}{role==="admin"&&<button className={btn} onClick={()=>downloadXlsx([["Token","Name","Position","Subject","Attendance","Status"],...records.map(c=>[c.token,c.fullName,c.position,c.subject,c.attendance,status(c)])],"KIS_Recruitment_Report.xlsx")}><Download size={16} className="inline mr-1"/> Report</button>}</div></div>
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">{stats.map(([l,v])=><section key={l} className="bg-white border border-slate-200 rounded-xl p-4"><p className="text-xs text-slate-500">{l}</p><p className="font-bold text-3xl text-[#102B46] mt-2">{loaded?v:"—"}</p></section>)}</div>
 <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
  {role==="screening"&&<div className="px-4 py-3 border-b border-slate-200 flex items-center gap-3">
   <label className="text-sm font-semibold text-[#102B46]">Subject</label>
   <select className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white max-w-full" value={subjectFilter} onChange={e=>setSubjectFilter(e.target.value)}>
    <option value="">All Subjects</option>
    {subjectOptions.map(s=><option key={s} value={s}>{s}</option>)}
   </select>
  </div>}<nav className="flex overflow-auto border-b border-slate-200 gap-1 p-2">{["Queue","All Candidates","Present",...(["screening","round1","round2","hr"].includes(role)?["Selected"]:[]),"Rejected",...(role==="frontdesk"?["Online","Walk-in"]:[]),...(role==="admin"?["Post-wise Candidates","Email"]:[])].map(t=><button key={t} onClick={()=>setTab(t)} className={"whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold "+(tab===t?"bg-[#102B46] text-white":"text-slate-600 hover:bg-slate-100")}>{t}</button>)}</nav>
 {tab==="Post-wise Candidates"&&role==="admin"?<PostWiseCandidates records={records} loaded={loaded}/>:tab==="Email"?<div className="p-4"><div className="flex flex-wrap items-end justify-between gap-3 mb-4"><div><h3 className="font-semibold text-[#102B46]">Candidate emails</h3><p className="text-xs text-slate-500 mt-1">{visible.length} candidates · {mail?.configured?(mail.enabled?"Gmail API enabled ("+mail.mode+")":"Gmail configured; sending disabled"):"Gmail not configured; queued emails retained"}</p></div><div className="flex flex-wrap gap-2"><button className={btn} onClick={async()=>{try{await request("/api/walkin/mail/retry",{});toast.success("Queue processing requested");await refreshMail();}catch(e){toast.error(e.message)}}}>Process pending</button><button className="border rounded-lg px-3 py-2 text-sm" onClick={()=>{refresh(true);refreshMail()}}>Refresh</button><div className="relative"><Search className="absolute top-3 left-3 text-slate-400" size={17}/><input className={field+" pl-10"} placeholder="Search name, token or email" value={query} onChange={e=>setQuery(e.target.value)}/></div></div></div>{error&&<p className="bg-red-50 text-red-700 p-3 text-sm">{error}</p>}<div className="overflow-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Candidate / Token","Registered email","Position","Current stage","Status","Action"].map(t=><th className="p-3 whitespace-nowrap" key={t}>{t}</th>)}</tr></thead><tbody>{visible.map(c=><tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50"><td className="p-3"><button className="text-left font-semibold text-[#102B46]" onClick={()=>setSelected(c.id)}>{c.fullName}<span className="block text-xs text-slate-500 mt-1">{c.token}</span></button></td><td className="p-3"><button className="text-[#214D78] text-left break-all hover:underline" onClick={()=>setSelected(c.id)}>{c.email||"—"}</button></td><td className="p-3">{c.position}{c.subject&&<p className="text-xs text-slate-500">{c.subject}</p>}</td><td className="p-3">{stages[c.stage]||c.stage}</td><td className="p-3">{status(c)}</td><td className="p-3"><button onClick={()=>setSelected(c.id)} className="text-[#214D78] font-semibold whitespace-nowrap flex items-center gap-1">Open history <ChevronRight size={16}/></button></td></tr>)}</tbody></table>{!visible.length&&<p className="p-10 text-center text-slate-500">{loaded?"No matching candidates.":"Loading candidates…"}</p>}</div></div>:<><div className="p-4 flex flex-wrap justify-between items-center gap-3"><div><h3 className="font-semibold text-[#102B46]">{tab==="Queue"?"Awaiting action":tab}</h3><p className="text-xs text-slate-500">{visible.length} candidates · optimized auto-refresh</p></div><div className="relative w-full sm:w-80"><Search className="absolute top-3 left-3 text-slate-400" size={17}/><input className={field+" pl-10"} placeholder="Search token, name, subject" value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
 {error&&<p className="bg-red-50 text-red-700 p-3 text-sm">{error}</p>}
 <div className="overflow-auto"><table className="w-full text-sm text-left whitespace-nowrap"><thead className="bg-slate-50 text-slate-600"><tr>{["Token / Candidate","Position & subject","Attendance","Status","Action"].map(x=><th key={x} className="p-4 font-semibold">{x}</th>)}</tr></thead><tbody>{visible.map(c=><tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50"><td className="p-4"><p className="font-semibold text-[#102B46]">{c.token}</p><p>{c.fullName}</p>
 {role==="frontdesk"&&
 <span className={"inline-block rounded-full px-2 py-1 text-xs font-semibold mt-1 "+
 (c.registrationType==="walkin"
 ?"bg-amber-100 text-amber-800"
 :"bg-blue-100 text-blue-800")}>
 {c.registrationType==="walkin"?"Walk-in":"Online"}
 </span>}
 </td><td className="p-4">{c.position}<p className="text-xs text-slate-500">{c.subject||"—"}</p></td><td className="p-4"><span className={"rounded-full px-3 py-1 text-xs font-semibold "+(c.attendance==="present"?"bg-green-100 text-green-800":"bg-amber-100 text-amber-800")}>{c.attendance==="present"?"Present":"Pending"}</span></td><td className="p-4"><span className={c.status==="rejected"?"text-red-700":c.status==="demo_invited"?"text-green-700":"text-slate-700"}>{status(c)}</span></td><td className="p-4">{role==="frontdesk"&&isQueue(c)?<button disabled={busy} className={btn} onClick={()=>action(c,{action:"checkin"})}>Mark present</button>:<button className="text-[#214D78] font-semibold flex gap-1 items-center" onClick={()=>setSelected(c.id)}>Open <ChevronRight size={16}/></button>}</td></tr>)}</tbody></table>{!visible.length&&<p className="p-12 text-center text-slate-500">{loaded?"No candidates in this view.":"Loading candidates…"}</p>}</div></>}
 </div><p className="text-center text-xs text-slate-500 mt-10">Powered by Build With Vistar</p></main>{selected&&!candidate&&
  <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
   <div className="bg-white rounded-xl p-6 w-full max-w-sm">
    <p className="font-semibold">{detailError||"Loading candidate profile..."}</p>
    <button className={btn+" mt-4"} onClick={()=>setSelected(null)}>Close</button>
   </div>
  </div>
 }{candidate&&<Profile candidate={candidate} role={role} busy={busy} close={()=>setSelected(null)} onExtracted={updated=>setDetail(updated)} onAction={body=>action(candidate,body)}/>}</div>;
}




