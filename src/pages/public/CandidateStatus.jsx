
import {useState,useEffect,useRef} from "react";
import {downloadGatePass} from "../../services/applicationService";
import {branding} from "../../config/branding";

const API=import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function CandidateStatus(){
  const [token,setToken]=useState("");
  const [code,setCode]=useState("");
  const [session,setSession]=useState(null);
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [checked,setChecked]=useState(null);
  const refreshRef=useRef(null);

  useEffect(()=>{
    if(!session)return;

    let active=true;
    let pending=false;
    let controller=null;

    async function refresh(){
      if(!active||pending||document.visibilityState!=="visible")return;
      pending=true;
      controller=new AbortController();
      setLoading(true);

      try{
        const response=await fetch(API+"/api/walkin/status",{
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify(session),
          signal:controller.signal
        });

        const result=await response.json();

        if(!active)return;

        if(!response.ok){
          if(response.status===400||response.status===404){
            setData(null);
            setSession(null);
          }
          throw new Error(result.error||"Unable to load status.");
        }

        setData(result);
        setChecked(new Date());
        setError("");
      }catch(e){
        if(active&&e.name!=="AbortError")setError(e.message);
      }finally{
        pending=false;
        if(active)setLoading(false);
      }
    }

    refreshRef.current=refresh;
    refresh();

    const timer=setInterval(refresh,45000+Math.floor(Math.random()*10000));
    document.addEventListener("visibilitychange",refresh);

    return()=>{
      active=false;
      controller?.abort();
      clearInterval(timer);
      refreshRef.current=null;
      document.removeEventListener("visibilitychange",refresh);
    };
  },[session]);

  function submit(e){
    e.preventDefault();
    setError("");
    setData(null);
    setSession({
      token:token.replace(/[\s\u200B-\u200D\uFEFF]/g,"").toUpperCase(),
      code:code.replace(/[\s\u200B-\u200D\uFEFF]/g,"").toUpperCase()
    });
  }

  function logout(){
    setSession(null);
    setData(null);
    setCode("");
    setError("");
    setLoading(false);
  }

  const inputClass="w-full border border-slate-300 rounded-lg px-4 py-3 uppercase bg-white";

  return <div className="min-h-screen bg-[#F5F7FA]">
    <header className="bg-[#102B46] text-white px-4 py-5">
      <div className="max-w-3xl mx-auto flex items-center gap-3">
        <img src={branding.logo} alt="Kothari logo"
          className="w-14 h-14 bg-white rounded-lg object-contain"/>
        <div>
          <h1 className="font-semibold">Kothari International School</h1>
          <p className="text-sm text-[#D5B77B]">Noida - Recruitment Portal</p>
        </div>
      </div>
    </header>

    <main className="max-w-2xl mx-auto p-4 py-8">

      {!session?<form onSubmit={submit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h2 className="text-2xl font-bold text-[#102B46]">Track your application</h2>
        <p className="text-sm text-slate-600">
          Enter the token number and private access code from your invitation email or walk-in entry pass.
        </p>

        <label className="block text-sm font-medium">
          Token number
          <input required className={inputClass+" mt-2"}
            placeholder="AAA00001" maxLength={24}
            value={token} onChange={e=>setToken(e.target.value)}/>
        </label>

        <label className="block text-sm font-medium">
          Private access code
          <input required type="password" autoComplete="off"
            className={inputClass+" mt-2"}
            placeholder="12-character access code" maxLength={32}
            value={code} onChange={e=>setCode(e.target.value)}/>
        </label>

        <button className="w-full bg-[#102B46] text-white py-3 rounded-lg font-semibold">
          Check status
        </button>
      </form>:null}

      {session&&!data&&!error&&
        <p className="text-center p-8">Loading your status...</p>}

      {error&&<p className="mt-4 bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-lg">
        {error}
      </p>}

      {data&&<div className="space-y-4">

        <section className="bg-white border rounded-xl p-6">
          <p className="text-sm text-slate-500">Candidate name</p>
          <h2 className="text-2xl font-bold text-[#102B46]">{data.fullName}</h2>
          <p className="mt-2 text-slate-600">{data.position} - {data.subject}</p>
          <div className="mt-5 bg-[#102B46] text-white text-center rounded-xl py-5">
            <p className="text-xs text-[#D5B77B]">CANDIDATE TOKEN</p>
            <p className="text-4xl font-bold tracking-wider mt-1">{data.token}</p>
          </div>
          <p className="mt-4 text-sm text-slate-600">
            {data.eventDate} {data.reportingTime}
          </p>
        </section>

        <section className={"rounded-xl border p-6 "+(
          data.tone==="rejected"
          ?"bg-red-50 border-red-200 text-red-900"
          :"bg-emerald-50 border-emerald-200 text-emerald-900"
        )}>
          <p className="text-sm font-medium">Current status</p>
          <h2 className="text-xl font-bold mt-1">{data.headline}</h2>
          <p className="mt-2 text-sm">{data.message}</p>
        </section>

        <section className="bg-white border rounded-xl p-6">
          <h3 className="font-bold text-[#102B46] mb-5">Recruitment progress</h3>

          <div className="space-y-5">
            {data.steps.map(step=><div key={step.label}
              className="flex items-center justify-between gap-3">
              <span className="text-sm">{step.label}</span>
              <span className={"text-xs font-semibold px-3 py-1 rounded-full "+
                (step.status==="completed"?"bg-green-100 text-green-800":
                 step.status==="rejected"?"bg-red-100 text-red-800":
                 step.status==="current"?"bg-amber-100 text-amber-800":
                 "bg-slate-100 text-slate-600")}>
                {step.status==="completed"?"Completed":
                 step.status==="current"?"Current round":
                 step.status==="rejected"?"Not selected":"Pending"}
              </span>
            </div>)}
          </div>

          <p className="text-xs text-slate-500 mt-6">
            {checked?"Last checked: "+checked.toLocaleTimeString("en-IN"):""}
          </p>
        </section>
      </div>}

      {session&&data&&data.tone!=="rejected"&&
        <button className="w-full border border-[#102B46] rounded-lg py-3 mt-4"
          onClick={()=>downloadGatePass(session.token,session.code)
            .catch(e=>setError(e.message))}>
          Download Interview Entry Pass
        </button>}
      {session&&<div className="flex gap-3 mt-4">
        <button disabled={loading} onClick={()=>refreshRef.current?.()}
          className="flex-1 bg-[#102B46] text-white py-3 rounded-lg disabled:opacity-50">
          {loading?"Updating...":"Refresh status"}
        </button>
        <button onClick={logout} className="border rounded-lg px-5 bg-white">
          Sign out
        </button>
      </div>}

      <p className="mt-8 text-center text-xs text-slate-500">
        Powered by Build With Vistar
      </p>
    </main>
  </div>;
}

