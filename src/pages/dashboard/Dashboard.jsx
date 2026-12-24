import toast from "react-hot-toast";
import { useState } from "react";
import useCandidates from "../../hooks/useCandidates";
import { openResume } from "../../services/resumeService";
import { saveEvaluation } from "../../services/evaluationService";
import CandidateProfile from "../../components/candidates/CandidateProfile";
import { useAuth } from "../../context/AuthContext";
import { branding } from "../../config/branding";
import Footer from "../../components/layout/Footer";

import {
  LayoutDashboard, Users, Clock, CheckCircle2,
  ArrowUpRight, XCircle, LogOut, Search,
  ChevronDown, ShieldCheck, Menu, X,
  ClipboardList, Mail, BarChart3, PauseCircle
} from "lucide-react";

const titles = {
  round1: "Preliminary Screening",
  round2: "Subject Assessment",
  round3: "Principal Interaction",
  round4: "Classroom Demo",
  round5: "HR Assessment",
  admin: "HR Master Administration"
};

export default function Dashboard() {
  const { session, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("Overview");
  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);

  const isAdmin = session.role === "admin";

  const { candidates, loading, error } = useCandidates(session.role);
  const [selectedId, setSelectedId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [evaluationVersion, setEvaluationVersion] = useState(0);

  const selectedCandidate = candidates.find(c => c.id === selectedId);

  function getStatus(candidate) {
    if (isAdmin) return candidate.status;

    if (candidate.currentRound === session.role) {
      return candidate.status;
    }

    if (candidate.evaluations?.some(
      e => e.role === session.role && e.decision === "advance"
    )) {
      return "forwarded";
    }

    return "completed";
  }

  const counts = {
    total: candidates.length,
    pending: candidates.filter(c => getStatus(c) === "pending").length,
    forwarded: candidates.filter(c => isAdmin
      ? c.accessibleRounds?.length > 1
      : getStatus(c) === "forwarded").length,
    rejected: candidates.filter(c => getStatus(c) === "rejected").length
  };

  const statusLabels = {
    pending: "Pending",
    hold: "On Hold",
    forwarded: "Forwarded",
    completed: "Completed",
    rejected: "Rejected",
    selected: "Recommended"
  };

  const statusColors = {
    pending: "bg-amber-50 text-amber-700",
    hold: "bg-orange-50 text-orange-700",
    forwarded: "bg-blue-50 text-blue-700",
    completed: "bg-emerald-50 text-emerald-700",
    rejected: "bg-red-50 text-red-700",
    selected: "bg-emerald-50 text-emerald-700"
  };

  const filteredCandidates = candidates.filter(candidate => {
    const term = search.trim().toLowerCase();

    const matchesSearch = [
      candidate.fullName,
      candidate.email,
      candidate.phone,
      candidate.position,
      candidate.subject
    ].some(value => String(value || "").toLowerCase().includes(term));

    const status = getStatus(candidate);

    const matchesTab = {
      "Overview": isAdmin || ["pending", "hold"].includes(status),
      "All Candidates": true,
      "Pending": status === "pending",
      "On Hold": status === "hold",
      "Completed": ["completed", "forwarded", "selected"].includes(status),
      "Forwarded": isAdmin
        ? candidate.accessibleRounds?.length > 1
        : status === "forwarded",
      "Rejected": status === "rejected"
    };

    return matchesSearch && Boolean(matchesTab[activeTab]);
  });

  const statValues = {
    "Total Candidates": counts.total,
    "Pending Assessment": counts.pending,
    "Forwarded": counts.forwarded,
    "Rejected": counts.rejected
  };

  async function handleEvaluation(candidateId, evaluation) {
    if (submitting) return;

    

    setSubmitting(true);

    try {
      const result = await saveEvaluation(
        candidateId,
        evaluation,
        evaluationVersion
      );

      setSelectedId(null);

      toast(
        result.status === "selected"
          ? "Candidate recommended for selection."
          : "Assessment saved successfully."
      );

    } catch (error) {
      toast(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  const navigation = [
    [LayoutDashboard, "Overview"],
    [Users, "All Candidates"],
    [Clock, "Pending"],
    [PauseCircle, "On Hold"],
    [CheckCircle2, "Completed"],
    [ArrowUpRight, "Forwarded"],
    [XCircle, "Rejected"],
    ...(isAdmin ? [
      [Mail, "Email Management"],
      [BarChart3, "Reports"]
    ] : [])
  ];

  const stats = [
    [Users, "Total Candidates", "bg-blue-50 text-blue-700"],
    [Clock, "Pending Assessment", "bg-amber-50 text-amber-700"],
    [ArrowUpRight, "Forwarded", "bg-emerald-50 text-emerald-700"],
    [XCircle, "Rejected", "bg-red-50 text-red-700"]
  ];

  return (
    <div className="min-h-screen flex bg-[#F5F7FA]">

      {mobileMenu && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setMobileMenu(false)}
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-40 w-[265px]
        bg-[#102B46] text-white flex flex-col
        transition-transform duration-300
        ${mobileMenu ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0`}>

        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="bg-white rounded-xl overflow-hidden shrink-0">
              <img
                src={branding.logo}
                alt="Kothari"
                className="w-14 h-14 object-contain"
              />
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-snug">
                Kothari International School
              </h1>
              <p className="text-xs text-white/50 mt-1">Noida, India</p>
            </div>
          </div>
        </div>

        <div className="px-5 pt-7 pb-3">
          <p className="text-[10px] font-semibold tracking-[0.18em] text-white/40 uppercase">
            Recruitment Workspace
          </p>
        </div>

        <nav className="px-3 space-y-1.5 flex-1 overflow-y-auto">
          {navigation.map(([Icon, label]) => (
            <button
              key={label}
              onClick={() => {
                setActiveTab(label);
                setMobileMenu(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3.5
                rounded-xl text-sm text-left transition
                ${activeTab === label
                  ? "bg-[#214D78] text-white"
                  : "text-white/65 hover:bg-white/5 hover:text-white"}`}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-4 mb-3">
            <div className="flex items-center gap-2 text-[#D5B77B]">
              <ShieldCheck size={17} />
              <span className="text-xs font-semibold">Authorised Access</span>
            </div>
            <p className="text-xs text-white/60 mt-2">
              {titles[session.role]}
            </p>
          </div>

          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-4 py-3
              rounded-xl text-sm text-white/70 hover:bg-white/10"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="lg:ml-[265px] flex-1 min-w-0 flex flex-col min-h-screen">

        <header className="sticky top-0 z-20 bg-white border-b
          border-slate-200 px-5 lg:px-8 py-4 flex
          items-center justify-between gap-4">

          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenu(!mobileMenu)}
              className="lg:hidden text-[#102B46]"
            >
              <Menu size={24} />
            </button>
            <div>
              <p className="text-xs text-slate-400">Recruitment Portal</p>
              <h2 className="text-sm font-semibold text-[#102B46]">
                {activeTab}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#102B46]
              text-white flex items-center justify-center font-semibold">
              {isAdmin ? "HR" : session.role.replace("round", "R")}
            </div>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-[#102B46]">
                {isAdmin ? "HR Administrator" : `Round ${session.role.slice(-1)} Panel`}
              </p>
              <p className="text-xs text-slate-400">Recruitment Team</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8">

          <div className="rounded-2xl bg-gradient-to-r
            from-[#102B46] to-[#214D78] text-white p-7 lg:p-9">

            <p className="text-[#D5B77B] text-xs uppercase
              font-semibold tracking-[0.15em]">
              {isAdmin ? "Master Administration" : `Recruitment Round 0${session.role.slice(-1)}`}
            </p>

            <h1 className="text-2xl lg:text-3xl font-semibold mt-3">
              {titles[session.role]}
            </h1>

            <p className="text-white/65 text-sm mt-3 max-w-xl">
              Manage applications, review candidate profiles and
              streamline your recruitment process.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2
            xl:grid-cols-4 gap-5 mt-6">

            {stats.map(([Icon, label, color]) => (
              <div key={label} className="bg-white border
                border-slate-200 rounded-2xl p-5 shadow-sm">

                <div className={`w-11 h-11 rounded-xl
                  flex items-center justify-center ${color}`}>
                  <Icon size={22} />
                </div>

                <p className="text-sm text-slate-500 mt-4">{label}</p>
                <h3 className="text-3xl font-semibold text-[#102B46] mt-2">
                  {loading || error ? "--" : statValues[label]}
                </h3>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200
            rounded-2xl mt-7 overflow-hidden shadow-sm">

            <div className="p-6 flex flex-wrap
              items-center justify-between gap-4">

              <div>
                <h2 className="text-lg font-semibold text-[#102B46]">
                  {activeTab === "Overview" ? "Candidate Applications" : activeTab}
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  Recruitment management workspace
                </p>
              </div>

              <div className="relative">
                <Search size={17} className="absolute left-3
                  top-1/2 -translate-y-1/2 text-slate-400" />

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search candidates..."
                  className="border border-slate-200 rounded-xl
                    pl-10 pr-4 py-3 text-sm outline-none
                    focus:border-[#214D78] w-full sm:w-64"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FAFC] border-y
                  border-slate-100 text-slate-500">
                  <tr>
                    {["Candidate Name", "Applied Position",
                      "Experience", "Status", "Action"].map(label => (
                      <th key={label}
                        className="px-6 py-4 font-medium whitespace-nowrap">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
  {loading || error || !filteredCandidates.length ? (
    <tr>
      <td colSpan={5} className="py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-50
          mx-auto flex items-center justify-center">
          <ClipboardList size={30} className="text-slate-300" />
        </div>

        <h3 className="font-semibold text-[#102B46] mt-4">
          {loading
            ? "Loading candidates..."
            : error
            ? "Unable to load candidates"
            : ["Email Management", "Reports"].includes(activeTab)
            ? "Module under development"
            : "No candidates found"}
        </h3>

        <p className="text-sm text-slate-400 mt-2">
          {error || (
            loading
              ? "Connecting to recruitment database."
              : ["Email Management", "Reports"].includes(activeTab)
              ? "This module will be connected in a later step."
              : "Candidate applications will appear here."
          )}
        </p>
      </td>
    </tr>
  ) : (
    filteredCandidates.map(candidate => {
      const status = getStatus(candidate);

      return (
        <tr key={candidate.id}
          className="border-b border-slate-100 hover:bg-slate-50">

          <td className="px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50
                text-[#214D78] flex items-center justify-center
                font-semibold shrink-0">
                {(candidate.fullName || "?").charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-[#102B46]">
                  {candidate.fullName}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {candidate.email}
                </p>
              </div>
            </div>
          </td>

          <td className="px-6 py-5">
            <p className="font-medium text-slate-700">
              {candidate.position}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {candidate.subject || ""}
            </p>
          </td>

          <td className="px-6 py-5 whitespace-nowrap">
            {candidate.experience != null
              ? `${candidate.experience} Years`
              : "Not provided"}
          </td>

          <td className="px-6 py-5">
            <span className={`px-3 py-1.5 rounded-full text-xs
              font-medium whitespace-nowrap ${
                statusColors[status] || "bg-slate-100 text-slate-600"
              }`}>
              {statusLabels[status] || status || "Unknown"}
            </span>

            {isAdmin && (
              <p className="text-xs text-slate-400 mt-2">
                {titles[candidate.currentRound] || "Final Stage"}
              </p>
            )}
          </td>

          <td className="px-6 py-5">
            <button
              onClick={() => {
  setEvaluationVersion(candidate.evaluations?.length || 0);
  setSelectedId(candidate.id);
}}
              className="bg-[#102B46] text-white px-4 py-2.5
                rounded-lg text-xs font-medium whitespace-nowrap
                hover:bg-[#214D78]">
              View Profile
            </button>
          </td>
        </tr>
      );
    })
  )}
</tbody>
              </table>
            </div>

          </div>
        </main>

        <Footer />

        {selectedCandidate && (
          <CandidateProfile
            candidate={selectedCandidate}
            role={session.role}
            onClose={() => setSelectedId(null)}
            onEvaluate={handleEvaluation}
            onOpenResume={openResume}
            submitting={submitting}
          />
        )}
      </div>
    </div>
  );
}




