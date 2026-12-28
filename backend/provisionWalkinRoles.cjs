require("dotenv").config({path:require("path").join(__dirname,".env")});
const {initializeApp,applicationDefault}=require("firebase-admin/app");
const {getAuth}=require("firebase-admin/auth");
const {getFirestore}=require("firebase-admin/firestore");
const {randomBytes}=require("node:crypto");
const {ROLES}=require("./walkinWorkflow.cjs");
initializeApp({credential:applicationDefault(),projectId:process.env.FIREBASE_PROJECT_ID});
(async()=>{
 const auth=getAuth(),db=getFirestore();
 if(process.argv[2]!=="--create")throw new Error("Run with --create to provision missing role accounts.");
 for(const role of ROLES){
  const email=role+"@vistar-recruitment.example";
  try{const u=await auth.getUserByEmail(email),doc=await db.collection("users").doc(u.uid).get();if(doc.data()?.role!==role||doc.data()?.active!==true){console.log(role+": existing account requires manual role review");}else console.log(role+": existing account retained");}
  catch(e){if(e.code!=="auth/user-not-found")throw e;const password=randomBytes(18).toString("base64url")+"A9!";const u=await auth.createUser({email,password,displayName:role});await db.collection("users").doc(u.uid).set({role,active:true});console.log(role+": "+password);}
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
