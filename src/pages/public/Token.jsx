import {useEffect,useState} from "react";
import {useParams} from "react-router-dom";
import {request} from "../../services/walkinService";
import {branding} from "../../config/branding";
import {Download,Printer} from "lucide-react";
function putText(ctx,text,y,size=30,color="#102B46",weight="normal"){
 ctx.fillStyle=color;ctx.font=weight+" "+size+"px Arial";ctx.textAlign="center";
 const words=String(text||"").split(/\s+/);let line="",lines=[];
 for(const word of words){const next=(line+" "+word).trim();if(ctx.measureText(next).width>900&&line){lines.push(line);line=word;}else line=next;}
 lines.push(line);lines.slice(0,3).forEach((l,i)=>ctx.fillText(l,500,y+i*(size+5),900));
}
async function downloadPDF(data){
 const canvas=document.createElement("canvas");canvas.width=1000;canvas.height=1050;const ctx=canvas.getContext("2d");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,1000,1050);ctx.strokeStyle="#C5A365";ctx.lineWidth=5;ctx.strokeRect(28,28,944,994);
 try{const img=new Image();img.src=branding.logo;await img.decode();const scale=Math.min(140/img.width,140/img.height);ctx.drawImage(img,(1000-img.width*scale)/2,48,img.width*scale,img.height*scale);}catch{/* school text remains */}
 putText(ctx,"KOTHARI INTERNATIONAL SCHOOL",224,34,"#102B46","bold");putText(ctx,"NOIDA",260,23);
 putText(ctx,"WALK-IN INTERVIEW TOKEN",340,34,"#102B46","bold");
 ctx.fillStyle="#102B46";ctx.fillRect(90,375,820,130);putText(ctx,data.token,465,72,"#FFFFFF","bold");
 putText(ctx,data.confirmed?"CONFIRMED ENTRY TOKEN":"APPLICATION ACKNOWLEDGEMENT — NOT AN INVITATION",560,24,data.confirmed?"#15803d":"#B45309","bold");
 putText(ctx,"CANDIDATE NAME",630,22);putText(ctx,data.fullName,679,37,"#102B46","bold");
 putText(ctx,"POSITION APPLIED FOR",745,22);putText(ctx,[data.position,data.subject].filter(Boolean).join(" | "),789,30,"#102B46","bold");
 putText(ctx,[data.eventDate,data.reportingTime].filter(Boolean).join("  |  ")||"Reporting details as communicated by HR",890,23);
 putText(ctx,"Present this token at the main gate and reception if confirmed.",944,20);
 putText(ctx,"Powered by Build With Vistar",990,18,"#64748b");
 const jpeg=Uint8Array.from(atob(canvas.toDataURL("image/jpeg",.93).split(",")[1]),c=>c.charCodeAt(0));
 const encoder=new TextEncoder(),chunks=[],offsets=[0];let len=0;
 function add(v){const b=typeof v==="string"?encoder.encode(v):v;chunks.push(b);len+=b.length;}
 function obj(n,s){offsets[n]=len;add(n+" 0 obj\n"+s+"\nendobj\n");}
 add("%PDF-1.4\n");obj(1,"<< /Type /Catalog /Pages 2 0 R >>");obj(2,"<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
 obj(3,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>");
 offsets[4]=len;add("4 0 obj\n<< /Type /XObject /Subtype /Image /Width 1000 /Height 1050 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+jpeg.length+" >>\nstream\n");add(jpeg);add("\nendstream\nendobj\n");
 const stream="q 555 0 0 582.75 20 129 cm /Im0 Do Q";obj(5,"<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream");
 const xref=len;add("xref\n0 6\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF");
 const url=URL.createObjectURL(new Blob(chunks,{type:"application/pdf"}));const a=document.createElement("a");a.href=url;a.download=data.token+".pdf";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function TokenCard({data}){
 return <div className="min-h-screen bg-slate-100 flex flex-col items-center py-8 px-4"><div className="w-full max-w-xl"><section className="bg-white p-8 border-2 border-[#C5A365] rounded-xl text-center print:shadow-none"><img src={branding.logo} className="w-24 h-24 object-contain mx-auto" alt="Kothari logo"/><h1 className="text-2xl font-bold text-[#102B46]">KOTHARI INTERNATIONAL SCHOOL</h1><p className="text-slate-500">NOIDA</p><h2 className="mt-8 text-lg font-bold">WALK-IN INTERVIEW TOKEN</h2><div className="bg-[#102B46] text-white text-5xl md:text-6xl font-bold tracking-wider rounded-xl py-7 my-4">{data.token}</div><p className={data.confirmed?"text-green-700 font-semibold":"text-amber-700 font-semibold"}>{data.confirmed?"Confirmed entry token":"Application acknowledgement — not an invitation"}</p><p className="mt-7 text-xs text-slate-500">CANDIDATE NAME</p><h3 className="text-2xl font-bold">{data.fullName}</h3><p className="mt-6 text-xs text-slate-500">POSITION APPLIED FOR</p><h3 className="text-xl font-semibold">{data.position} {data.subject&&"· "+data.subject}</h3><p className="mt-6 text-slate-600">{[data.eventDate,data.reportingTime].filter(Boolean).join(" · ")||"Reporting details as communicated by HR"}</p><p className="mt-5 text-sm text-slate-500">Present this token at the main gate and reception if confirmed.</p><p className="text-xs mt-8 text-slate-400">Powered by Build With Vistar</p></section><div className="flex gap-3 mt-4 print:hidden"><button className="flex-1 bg-[#102B46] text-white py-3 rounded-lg flex justify-center items-center gap-2" onClick={()=>downloadPDF(data)}><Download size={18}/> Download PDF</button><button className="border border-slate-300 rounded-lg px-5 flex items-center gap-2" onClick={()=>window.print()}><Printer size={18}/> Print</button></div></div></div>;
}
export default function Token(){
 const {id,secret}=useParams();const [data,setData]=useState(null),[error,setError]=useState("");
 useEffect(()=>{request("/api/walkin/token/"+encodeURIComponent(id)+"/"+encodeURIComponent(secret)).then(setData).catch(e=>setError(e.message));},[id,secret]);
 return data?<TokenCard data={data}/>:<main className="p-10 text-center">{error||"Loading token…"}</main>;
}
