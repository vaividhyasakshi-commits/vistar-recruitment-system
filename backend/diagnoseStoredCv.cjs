// Local administrator utility. Reads only the selected candidate's stored CV;
// --repair writes successful CV extraction fields only. No emails or decisions.
const path=require("node:path"),fs=require("node:fs");
require("dotenv").config({path:path.join(__dirname,".env"),quiet:true});
const {initializeApp,applicationDefault,deleteApp}=require("firebase-admin/app");
const {getFirestore}=require("firebase-admin/firestore");
const {detectResumeMime,hash,classifyParserError}=require("./resumeFormat.cjs");
const {extractResume}=require("./registrationCapacity.cjs");
const {resumeFields,extractHighlights}=require("./resumeHighlights.cjs");
const {parseResume}=require("./resumeParser.cjs");
const [token,...args]=process.argv.slice(2);
(async()=>{
 if(!/^AAA\d{5}$/.test(token||""))throw new Error("Usage: node diagnoseStoredCv.cjs AAA00001 [--repair] [--compare \"C:\\path\\resume.pdf\"]");
 const app=initializeApp({credential:applicationDefault(),projectId:process.env.FIREBASE_PROJECT_ID});
 try{
  const db=getFirestore(app),supabase=require("./supabase.cjs");
  const found=await db.collection("walkinCandidates").where("token","==",token).limit(2).get();
  if(found.size!==1)throw new Error("Token missing or ambiguous. No data changed.");
  const ref=found.docs[0].ref,candidate=found.docs[0].data();
  if(!candidate.resumePath)throw new Error("Candidate has no stored resume path.");
  const {data,error}=await supabase.storage.from(process.env.SUPABASE_BUCKET||"resumes").download(candidate.resumePath);
  if(error||!data)throw new Error("Storage download failed. Check the original CV and Supabase configuration.");
  if(data.size>5*1024*1024)throw new Error("Stored CV exceeds 5 MB.");
  const bytes=Buffer.from(await data.arrayBuffer()),detected=detectResumeMime(bytes);
  console.log(JSON.stringify({token,stage:candidate.stage,storedBytes:bytes.length,recordedBytes:candidate.resumeSize??null,recordedMime:candidate.resumeMimeType??null,detectedMime:detected,priorExtraction:candidate.extractionStatus??null},null,2));
  const compare=args.indexOf("--compare");
  if(compare!==-1){if(!args[compare+1])throw new Error("Provide a file path after --compare");console.log("Original matches local file:",hash(bytes)===hash(fs.readFileSync(args[compare+1])));}
  if(!detected)throw new Error("Stored bytes are not a supported PDF or DOCX. No data changed.");
  let parsed=await extractResume(bytes,detected),mode="isolated";
  console.log("Isolated parser:",parsed.extractionStatus,parsed.reason||"OK");
  if(parsed.extractionStatus!=="extracted"){
   // This CLI itself is isolated from the server; direct reading is safe here.
   mode="direct";
   try{parsed=await parseResume(bytes,detected);parsed.highlights=extractHighlights(parsed.text);}
   catch(e){console.error("Direct parser:",classifyParserError(e),e.name,e.code||"");throw new Error("The stored CV could not be read by either route. No data changed.");}
  }
  const fields=resumeFields(parsed);
  console.log(JSON.stringify({mode,status:fields.extractionStatus,reason:fields.extractionReason,characters:fields.resumeText.length,highlightCategories:fields.resumeHighlights.length},null,2));
  if(fields.extractionStatus!=="extracted")throw new Error("No embedded text. No data changed.");
  if(args.includes("--repair")){
   await db.runTransaction(async tx=>{
    const latest=(await tx.get(ref)).data();
    if(!latest||latest.resumePath!==candidate.resumePath)throw new Error("Candidate resume changed; aborting repair.");
    tx.update(ref,{...fields,resumeMimeType:detected,updatedAtMs:Date.now()});
   });
   console.log("REPAIRED: CV fields saved. Recruitment status, decisions and emails unchanged.");
  }else console.log("READ ONLY: run with --repair to save successful extraction.");
 }finally{await deleteApp(app);}
})().catch(e=>{console.error(e.message);process.exitCode=1});
