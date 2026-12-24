import { useState } from "react";
import { ClipboardCheck, ArrowRight, PauseCircle, XCircle } from "lucide-react";
import { assessmentConfig } from "../../config/assessmentConfig";

export default function AssessmentForm({
  role,
  onSubmit,
  submitting = false
}) {
  const config = assessmentConfig[role];
  const [scores, setScores] = useState({});
  const [remarks, setRemarks] = useState("");
  const [observer, setObserver] = useState("");

  if (!config) return null;

  const total = Object.values(scores).reduce(
    (sum, value) => sum + Number(value), 0
  );

  const complete = config.criteria.every(
    ([name]) => scores[name] !== undefined
  );

  const ready =
    complete &&
    remarks.trim().length > 0 &&
    (!config.observers || observer);

  function submit(decision) {
    if (!ready || submitting) return;

    onSubmit({
      role,
      scores,
      total,
      maxScore: config.maxScore,
      remarks: remarks.trim(),
      observer: observer || null,
      decision
    });
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6">

      <div className="flex items-center gap-3">
        <ClipboardCheck className="text-[#214D78]" />
        <h2 className="text-xl font-semibold text-[#102B46]">
          {config.title}
        </h2>
      </div>

      {config.observers && (
        <div className="mt-6">
          <label className="block text-sm font-medium mb-2">
            Observer
          </label>
          <select
            value={observer}
            onChange={e => setObserver(e.target.value)}
            className="w-full border border-slate-200 rounded-xl p-3"
          >
            <option value="">Select observer</option>
            {config.observers.map(name => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
      )}

      <div className="space-y-4 mt-6">
        {config.criteria.map(([name, max]) => (
          <div key={name}
            className="border border-slate-100 rounded-xl p-4">

            <div className="flex justify-between gap-3 mb-3">
              <span className="font-medium text-sm">{name}</span>
              <span className="text-sm text-slate-500">
                {scores[name] ?? "--"} / {max}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {Array.from({ length: max + 1 }, (_, value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={scores[name] === value}
                  onClick={() => setScores(prev => ({
                    ...prev,
                    [name]: value
                  }))}
                  className={`w-10 h-10 rounded-lg border text-sm
                    transition ${
                      scores[name] === value
                        ? "bg-[#102B46] text-white border-[#102B46]"
                        : "border-slate-200 hover:border-[#214D78]"
                    }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-[#102B46] text-white rounded-xl p-5 mt-6">
        <p className="text-sm text-white/60">Total Assessment Score</p>
        <h3 className="text-3xl font-semibold mt-2">
          {total} / {config.maxScore}
        </h3>
        <div className="h-2 bg-white/20 rounded-full mt-4">
          <div
            className="h-2 bg-[#D5B77B] rounded-full transition-all"
            style={{ width: `${total / config.maxScore * 100}%` }}
          />
        </div>
      </div>

      <label className="block text-sm font-medium mt-6 mb-2">
        Assessment Remarks *
      </label>

      <textarea
        value={remarks}
        onChange={e => setRemarks(e.target.value)}
        placeholder="Enter your assessment remarks..."
        maxLength={3000}
        rows={4}
        className="w-full border border-slate-200 rounded-xl p-4
          text-sm outline-none focus:border-[#214D78]"
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-6">

        <button
          disabled={!ready || submitting}
          onClick={() => submit("advance")}
          className="flex items-center justify-center gap-2
            bg-emerald-600 text-white rounded-xl py-3
            disabled:opacity-40"
        >
          <ArrowRight size={18} />
          {role === "round5" ? "Recommend Selection" : "Advance"}
        </button>

        <button
          disabled={!ready || submitting}
          onClick={() => submit("hold")}
          className="flex items-center justify-center gap-2
            bg-amber-50 text-amber-700 border border-amber-200
            rounded-xl py-3 disabled:opacity-40"
        >
          <PauseCircle size={18} /> On Hold
        </button>

        <button
          disabled={!ready || submitting}
          onClick={() => submit("reject")}
          className="flex items-center justify-center gap-2
            bg-red-50 text-red-700 border border-red-200
            rounded-xl py-3 disabled:opacity-40"
        >
          <XCircle size={18} /> Reject
        </button>

      </div>
    </div>
  );
}
