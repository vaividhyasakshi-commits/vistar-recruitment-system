const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

export async function submitApplication(form, resume, consent, onsite=false) {
  const body = new FormData();

  Object.entries(form).forEach(([key, value]) => {
    body.append(key, value);
  });

  body.append("resume", resume);
  body.append("consent", String(consent));

  const response = await fetch(API_URL+(onsite?"/api/walkin/onsite":"/api/walkin/apply"), {
    method: "POST",
    headers:onsite?{
      "X-Walkin-Test-Key":
        new URLSearchParams(window.location.hash.slice(1)).get("test")||""
    }:{},
    body
  });

  const data = await response.json().catch(() => ({}));
  if ([502,503,504].includes(response.status) && !data.error) throw new Error("The recruitment server is starting or busy. Please wait a minute and try again.");

  if (!response.ok) {
    throw new Error(data.error || "Application submission failed.");
  }

  return data;
}



export async function downloadGatePass(token,code){
  const response=await fetch(API_URL+"/api/walkin/pass",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({token,code})
  });

  if(!response.ok){
    const data=await response.json().catch(()=>({}));
    throw new Error(data.error||"Pass download failed.");
  }

  const url=URL.createObjectURL(await response.blob());
  const a=document.createElement("a");
  a.href=url;
  a.download="KIS_Interview_Pass_"+token+".pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
