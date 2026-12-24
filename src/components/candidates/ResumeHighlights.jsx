import {
  GraduationCap,
  BriefcaseBusiness,
  Building2,
  Award,
  Layers3,
  FileText,
  ExternalLink,
  ClipboardList
} from "lucide-react";

import { getResumeHighlights } from "../../utils/resumeHighlights";

const icons = {
  "Education & Qualification": GraduationCap,
  "Professional Experience": BriefcaseBusiness,
  "Previous Experience": Building2,
  "Core Skills": Award,
  "Projects & Achievements": Layers3
};

export default function ResumeHighlights({
  candidate,
  onOpenResume
}) {
  const highlights = getResumeHighlights(candidate);

  return (
    <section className="bg-white rounded-2xl
      border border-slate-200 p-6 shadow-sm">

      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#102B46]
          text-white flex items-center justify-center">
          <ClipboardList size={22} />
        </div>

        <div>
          <h3 className="text-lg font-semibold text-[#102B46]">
            Resume Highlights
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Key information extracted from resume
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {highlights.map(item => {
          const Icon = icons[item.label] || FileText;

          return (
            <div key={item.label}
              className="flex items-start gap-3 rounded-xl
                border border-slate-100 bg-[#F5F8FC] p-4">

              <div className="w-10 h-10 shrink-0 rounded-lg
                bg-[#E5EDF7] text-[#214D78]
                flex items-center justify-center">
                <Icon size={20} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase
                  tracking-wide text-slate-500">
                  {item.label}
                </p>

                <p className="text-sm font-semibold text-[#102B46]
                  leading-relaxed mt-1 break-words">
                  {item.value}
                </p>

                {item.description && (
                  <p className="text-xs text-slate-500 mt-1
                    leading-relaxed break-words">
                    {item.description}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {!highlights.length && (
          <div className="bg-slate-50 rounded-xl p-4
            text-sm text-slate-500">
            Structured highlights are unavailable.
            Please review the original resume.
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-400 mt-4">
        Automatically extracted. Verify details against
        the original resume.
      </p>

      <button
        type="button"
        disabled={!candidate.resumePath || !onOpenResume}
        onClick={() => onOpenResume(candidate)}
        className="mt-5 w-full flex items-center justify-center
          gap-3 bg-[#102B46] hover:bg-[#214D78]
          text-white rounded-xl px-5 py-3.5 text-sm
          font-medium transition disabled:opacity-40">

        <FileText size={18} />
        View Original Resume
        <ExternalLink size={15} />
      </button>
    </section>
  );
}
