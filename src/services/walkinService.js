import { auth } from "../config/firebase";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
export async function request(path,body) {
 const token=await auth.currentUser?.getIdToken();
 const response=await fetch(API+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json();
 if(!response.ok)throw new Error(data.error||"Request failed");
 return data;
}
