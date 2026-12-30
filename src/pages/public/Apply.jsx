import { useState } from "react";
import { submitApplication, downloadGatePass } from "../../services/applicationService";
import { CheckCircle2 } from "lucide-react";
import { GraduationCap, UploadCloud, ArrowRight, FileText } from "lucide-react";
import { branding } from "../../config/branding";
import Footer from "../../components/layout/Footer";

const MAX_RESUME_MB=Number.isFinite(Number(import.meta.env.VITE_MAX_RESUME_MB))&&Number(import.meta.env.VITE_MAX_RESUME_MB)>=0.5?Math.min(1.5,Number(import.meta.env.VITE_MAX_RESUME_MB)):1.5;

const initialForm = {
  fullName: "",
  email: "",
  phone: "",
  city: "",
  position: "",
  subject: "",
  qualification: "",
  experience: "",
  currentOrganisation: "",
  noticePeriod: "",
  curriculum:"", professionalQualification:"", gradePreference:"", boardsTaught:"", source:"", teachingEligibility:"", certifications:"", languages:"", digitalTools:"", reasonForChange:""
};

export default function Apply({onsite=false}) {
  const [pass,setPass]=useState(null);

  async function getPass(p=pass){
    if(!p)return;
    try{
      await downloadGatePass(p.token,p.accessCode);
      setMessage("");
    }catch(error){
      setMessage(error.message);
    }
  }
  const [form, setForm] = useState(initialForm);
  const [resume, setResume] = useState(null);
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [applicationId, setApplicationId] = useState("");
  

  function update(e) {
    setForm(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  }

  function handleResume(e) {
    const file = e.target.files?.[0];

    setMessage("");
    setResume(null);

    if (!file) return;

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setMessage("Please select a PDF or DOCX file.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_RESUME_MB * 1024 * 1024) {
      setMessage("Resume must not exceed "+MAX_RESUME_MB+" MB.");
      e.target.value = "";
      return;
    }

    setResume(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (submitting || applicationId) return;

    if (!resume || !consent) {
      setMessage("Please upload your resume and provide consent.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const result = await submitApplication(form, resume, consent, onsite);

      setApplicationId(result.applicationId);
      if(result.pass){
        setPass(result.pass);
        await getPass(result.pass);
      }
      
      setForm(initialForm);
      setResume(null);
      setConsent(false);

    } catch (error) {
      setMessage(error.message || "Unable to submit application.");
    } finally {
      setSubmitting(false);
    }
  }

  const fields = [
    ["fullName", "Full Name", "text", "Enter your full name"],
    ["email", "Email Address", "email", "Enter your email"],
    ["phone", "Mobile Number", "tel", "Enter your mobile number"],
    ["city", "Current City", "text", "Enter your city"],
    ["position", "Position Applied For", "text", "Enter the desired position"],
    ["subject", "Subject / Specialisation", "text", "Enter your specialisation"],
    ["qualification", "Highest Qualification", "text", "Enter your qualification"],
    ["experience", "Total Experience (Years)", "number", "Enter years of experience"],
    ["currentOrganisation", "Current Organisation", "text", "Enter organisation name"],
    ["noticePeriod", "Notice Period", "text", "Immediate / 30 days / Other"],
    ["curriculum","Curriculum / Wing","text","CBSE / Cambridge / IBDP"],
    ["professionalQualification","Teaching Qualification","text","B.Ed. / D.El.Ed. / Equivalent"],
    ["gradePreference","Classes / Programme","text","Classes you can teach"],
    ["boardsTaught","Boards Taught","text","CBSE / Cambridge / IB / Other"],
    ["source","How did you hear about us?","text","Website / Referral / Job portal / Other"],
    ["teachingEligibility","CTET / TET Status","text","Status and year, where applicable"],
    ["certifications","Other Certifications","text","Training and certificates"],
    ["languages","Languages","text","Languages spoken / read / written"],
    ["digitalTools","Digital Teaching Tools","text","Platforms used"],
    ["reasonForChange","Reason for Change","text","Professional motivation"]
  ];

  const optional = ["subject","currentOrganisation","curriculum","professionalQualification","gradePreference","boardsTaught","source","teachingEligibility","certifications","languages","digitalTools","reasonForChange"];
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">

      <header className="bg-[#102B46] text-white px-6 py-5">
        <div className="max-w-5xl mx-auto flex items-center gap-4">
          <div className="bg-white rounded-xl overflow-hidden">
            <img src={branding.logo}
              alt="Kothari International School"
              className="w-16 h-16 object-contain" />
          </div>

          <div>
            <h1 className="text-lg font-semibold">
              Kothari International School
            </h1>
            <p className="text-sm text-white/60">
              Careers & Recruitment | Noida
            </p>
          </div>
        </div>
      </header>

      <section className="bg-gradient-to-br from-[#102B46]
        to-[#214D78] text-white px-6 py-14">

        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-2
            text-[#D5B77B] text-sm uppercase tracking-widest">
            <GraduationCap size={22} />
            Career Opportunities
          </div>

          <h2 className="text-3xl md:text-5xl font-semibold mt-5">
            {onsite?"On-Spot Walk-in Registration":"Build Your Future With Us."}
          </h2>

          <p className="text-white/70 mt-4 max-w-2xl leading-relaxed">
            Join a community of passionate educators and professionals
            committed to excellence in education.
          </p>
        </div>
      </section>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-8">

        {applicationId ? (
          <div className="bg-white border border-slate-200
            rounded-2xl shadow-sm p-10 text-center">

            <CheckCircle2 size={64}
              className="mx-auto text-emerald-600" />

            <h2 className="text-2xl font-semibold text-[#102B46] mt-6">
              Your application has been submitted.
            </h2>

            <p className="text-slate-500 mt-4">
              {onsite?"Your entry pass is ready. Please save it and report to the reception.":"We will get back to you soon."}
            </p>
            {!onsite&&(
  <div className="mt-6 rounded-xl bg-red-50 border border-red-200 p-4 text-red-700 font-bold text-sm md:text-base">
    <p>Please check your email inbox regularly for updates regarding your application.</p>
    <p className="mt-2">Kindly ensure that you also check your Spam folder for any communication from the Recruitment Department.</p>
  </div>
)}
{pass&&<div className="mt-6 space-y-4">
              <div className="bg-[#102B46] text-white rounded-xl p-6">
                <p className="text-sm">CANDIDATE TOKEN</p>
                <p className="text-4xl font-bold">{pass.token}</p>
                <p className="mt-4">Private Access Code: {pass.accessCode}</p>
              </div>
              <p className="text-sm text-slate-600">
                Save your token, private access code and entry pass.
              </p>
              <button className="bg-[#102B46] text-white px-6 py-3 rounded-lg"
                onClick={()=>getPass()}>
                Download Gate Pass
              </button>
              <a href="/status" className="block text-blue-800 underline">
                Track Interview Status
              </a>
              {message&&<p className="text-red-700">{message}</p>}
            </div>}
          </div>
        ) : (
        <form onSubmit={handleSubmit}
          className="bg-white border border-slate-200
            rounded-2xl shadow-sm p-6 md:p-10">

          <h2 className="text-2xl font-semibold text-[#102B46]">
            {onsite?"Walk-in Registration Form":"Employment Application"}
          </h2>

          <p className="text-slate-500 mt-2 text-sm">
            Please complete the following details to submit your application.
          </p>

          <div className="border-b border-slate-200 pb-3 mt-9">
            <h3 className="font-semibold text-[#102B46]">
              01. Personal & Professional Information
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">

            {fields.map(([name, label, type, placeholder]) => (
              <div key={name}>
                <label htmlFor={name}
                  className="block text-sm font-medium text-slate-700 mb-2">
                  {label}
                  {!optional.includes(name) &&
                    <span className="text-red-500 ml-1">*</span>}
                </label>

                <input
                  id={name}
                  name={name}
                  type={type}
                  value={form[name]}
                  onChange={update}
                  placeholder={placeholder}
                  required={!optional.includes(name)}
                  min={type === "number" ? 0 : undefined}
                  max={type === "number" ? 70 : undefined}
                  step={type === "number" ? 0.5 : undefined}
                  pattern={name === "phone" ? "[+]?[0-9]{10,15}" : undefined}
                  maxLength={type !== "number" ? 150 : undefined}
                  className="w-full rounded-xl border border-slate-200
                    px-4 py-3.5 text-sm outline-none
                    focus:border-[#214D78] focus:ring-4
                    focus:ring-blue-900/5"
                />
              </div>
            ))}
          </div>

          <div className="border-b border-slate-200 pb-3 mt-10">
            <h3 className="font-semibold text-[#102B46]">
              02. Resume Upload
            </h3>
          </div>

          <label className="mt-6 flex flex-col items-center
            justify-center border-2 border-dashed border-slate-200
            rounded-2xl bg-slate-50 p-8 cursor-pointer
            hover:border-[#214D78] transition">

            {resume ? (
              <FileText size={36} className="text-[#214D78]" />
            ) : (
              <UploadCloud size={36} className="text-[#214D78]" />
            )}

            <span className="font-medium text-[#102B46] mt-4 break-all">
              {resume ? resume.name : "Click to upload your resume"}
            </span>

            <span className="text-xs text-slate-500 mt-2">
              PDF or DOCX | Maximum {MAX_RESUME_MB} MB
            </span>

            <input type="file"
              accept=".pdf,.docx"
              onChange={handleResume}
              className="sr-only" />
          </label>

          <label className="flex items-start gap-3 mt-8
            text-sm text-slate-600 leading-relaxed">

            <input type="checkbox"
              checked={consent}
              onChange={e => setConsent(e.target.checked)}
              required
              className="mt-1 accent-[#102B46]" />

            <span>
              I confirm that the information provided is accurate
              and consent to the processing of my application and
              resume for recruitment purposes.
            </span>
          </label>

          {message && (
            <p role="status" className="mt-5 bg-amber-50
              text-amber-800 rounded-xl p-4 text-sm">
              {message}
            </p>
          )}

          <button type="submit" disabled={submitting}
            className="mt-8 w-full md:w-auto flex items-center
              justify-center gap-3 bg-[#102B46] text-white
              px-8 py-4 rounded-xl font-medium hover:bg-[#214D78]">

            {submitting ? "Submitting Application..." : "Submit Application"}
            <ArrowRight size={19} />
          </button>

        </form>
        )}
      </main>

      <Footer />
    </div>
  );
}





