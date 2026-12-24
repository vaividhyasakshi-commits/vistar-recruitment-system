import ResumeHighlights from "./ResumeHighlights";
import {
  X, UserRound, Mail, Phone, MapPin,
  Briefcase, GraduationCap, FileText, History
} from "lucide-react";

import AssessmentForm from "../evaluation/AssessmentForm";
import { assessmentConfig } from "../../config/assessmentConfig";

export default function CandidateProfile({
  candidate,
  role,
  onClose,
  onEvaluate,
  onOpenResume,
  submitting = false
}) {
  if (!candidate) return null;

  const canEvaluate =
    role !== "admin" &&
    candidate.currentRound === role &&
    ["pending", "hold"].includes(candidate.status);

  const details = [
    [Mail, "Email Address", candidate.email],
    [Phone, "Mobile Number", candidate.phone],
    [MapPin, "Current City", candidate.city],
    [Briefcase, "Applied Position", candidate.position],
    [GraduationCap, "Qualification", candidate.qualification],
    [Briefcase, "Experience", candidate.experience != null
      ? `${candidate.experience} Years` : null],
    [GraduationCap, "Specialisation", candidate.subject],
    [Briefcase, "Current Organisation", candidate.currentOrganisation]
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#081B2D]/70
      backdrop-blur-sm flex items-center justify-center p-3 md:p-6">

      <div role="dialog" aria-modal="true"
        aria-label="Candidate profile"
        className="bg-[#F5F7FA] w-full max-w-7xl
          max-h-[94vh] rounded-2xl overflow-y-auto shadow-2xl">

        <header className="sticky top-0 z-10 bg-[#102B46]
          text-white p-5 md:p-7 flex justify-between items-center">

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/10
              flex items-center justify-center">
              <UserRound size={28} />
            </div>
            <div>
              <h2 className="text-xl font-semibold">
                {candidate.fullName}
              </h2>
              <p className="text-sm text-white/60 mt-1">
                {candidate.position}
              </p>
            </div>
          </div>

          <button onClick={onClose}
            aria-label="Close candidate profile"
            className="p-2 rounded-lg hover:bg-white/10">
            <X size={24} />
          </button>
        </header>

        <div className={`p-5 md:p-7 grid gap-6
          ${canEvaluate ? "xl:grid-cols-2" : "grid-cols-1"}`}>

          <div className="space-y-6">

            <section className="bg-white rounded-2xl
              border border-slate-200 p-6">

              <h3 className="text-lg font-semibold text-[#102B46]">
                Candidate Information
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2
                gap-5 mt-6">

                {details.map(([Icon, label, value]) => (
                  <div key={label} className="flex gap-3">
                    <Icon size={19}
                      className="text-[#214D78] shrink-0 mt-1" />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">{label}</p>
                      <p className="text-sm font-medium
                        text-[#102B46] mt-1 break-words">
                        {value || "Not provided"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <ResumeHighlights
                candidate={candidate}
                onOpenResume={onOpenResume}
              />

            <section className="bg-white rounded-2xl
              border border-slate-200 p-6">

              <div className="flex items-center gap-3">
                <History size={21} className="text-[#214D78]" />
                <h3 className="text-lg font-semibold text-[#102B46]">
                  Assessment History
                </h3>
              </div>

              {!candidate.evaluations?.length && (
                <p className="text-sm text-slate-400 mt-5">
                  No previous assessments available.
                </p>
              )}

              <div className="space-y-4 mt-5">

                {(candidate.evaluations || []).map((evaluation, i) => (
                  <div key={evaluation.id || i}
                    className="border border-slate-200 rounded-xl p-4">

                    <div className="flex justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-sm text-[#102B46]">
                          {assessmentConfig[evaluation.role]?.title ||
                            evaluation.role}
                        </h4>

                        {evaluation.observer && (
                          <p className="text-xs text-slate-500 mt-1">
                            Observer: {evaluation.observer}
                          </p>
                        )}
                      </div>

                      <span className="font-semibold text-[#214D78]">
                        {evaluation.total}/{evaluation.maxScore}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2">
                      {Object.entries(evaluation.scores || {}).map(
                        ([label, score]) => (
                          <div key={label}
                            className="flex justify-between gap-3 text-xs">
                            <span className="text-slate-500">{label}</span>
                            <span className="font-medium">{score}</span>
                          </div>
                        )
                      )}
                    </div>

                    <p className="text-sm text-slate-600 mt-4
                      whitespace-pre-wrap">
                      {evaluation.remarks}
                    </p>

                    <p className="text-xs font-semibold uppercase
                      text-[#214D78] mt-3">
                      Decision: {evaluation.decision}
                    </p>
                  </div>
                ))}
              </div>
            </section>

          </div>

          {canEvaluate && (
            <AssessmentForm
              key={`${candidate.id}-${role}`}
              role={role}
              submitting={submitting}
              onSubmit={evaluation =>
                onEvaluate(candidate.id, evaluation)}
            />
          )}

        </div>

        <footer className="border-t border-slate-200
          text-center py-4 text-xs text-slate-400">
          Powered by Build with Vistar
        </footer>
      </div>
    </div>
  );
}

