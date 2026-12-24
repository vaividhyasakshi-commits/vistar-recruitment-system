import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  Eye, EyeOff, ArrowRight, ShieldCheck,
  Users, ClipboardCheck, GraduationCap, LockKeyhole
} from "lucide-react";
import { motion } from "framer-motion";
import Footer from "../../components/layout/Footer";
import { branding } from "../../config/branding";

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login, session, loading } = useAuth();

  async function handleLogin(e) {
    e.preventDefault();

    if (submitting) return;

    setMessage("");
    setSubmitting(true);

    try {
      await login(username, password);
    } catch (error) {
      setMessage(
        error.code === "auth/too-many-requests"
          ? "Too many attempts. Please try again later."
          : error.code === "auth/network-request-failed"
          ? "Network error. Please check your connection."
          : "Unable to sign in. Check your credentials or contact HR."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#102B46] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (session) {
    return <Navigate to={`/dashboard/${session.role}`} replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <main className="flex flex-1 min-h-[calc(100vh-53px)]">

        <section className="hidden lg:flex lg:w-1/2 lg:shrink-0 relative overflow-hidden bg-[#102B46] text-white flex-col justify-between p-8 xl:p-12">

          <div className="absolute inset-0 bg-gradient-to-br from-[#214D78] via-[#102B46] to-[#081B2D]" />

          <div className="absolute -right-32 -top-32 w-96 h-96 rounded-full border border-white/10" />
          <div className="absolute -right-44 -top-44 w-[480px] h-[480px] rounded-full border border-white/10" />
          <div className="absolute -left-40 -bottom-40 w-96 h-96 rounded-full border border-[#C5A365]/20" />

          <div className="relative z-10">
            <div className="flex items-center gap-4">
              <div className="bg-white rounded-2xl p-0 overflow-hidden">
                <img src={branding.logo} alt="Kothari Logo"
                  className="w-[88px] h-[88px] object-contain scale-[1.4]" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">
                  Kothari International School
                </h2>
                <p className="text-white/60 text-sm mt-1">
                  Noida, India
                </p>
              </div>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="relative z-10 max-w-xl py-8"
          >
            <div className="inline-flex items-center gap-2 border border-[#C5A365]/40 bg-[#C5A365]/10 text-[#E4CA94] rounded-full px-4 py-2 text-xs tracking-widest uppercase">
              <ShieldCheck size={15} />
              Secure Recruitment Portal
            </div>

            <h1 className="text-4xl xl:text-5xl font-semibold leading-tight mt-7">
              Building the
              <span className="block text-[#D5B77B]">
                Future of Education.
              </span>
            </h1>

            <p className="text-white/60 leading-relaxed mt-6 text-lg">
              A unified recruitment platform designed to simplify
              candidate assessment, interview management and
              professional hiring.
            </p>

            <div className="grid grid-cols-3 gap-3 mt-10">
              {[
                [Users, "Candidates"],
                [ClipboardCheck, "Assessments"],
                [GraduationCap, "Recruitment"]
              ].map(([Icon, label]) => (
                <div key={label}
                  className="border border-white/10 bg-white/5 rounded-2xl p-4">
                  <Icon className="text-[#D5B77B] mb-3" size={24} />
                  <p className="text-xs text-white/80">{label}</p>
                </div>
              ))}
            </div>
          </motion.div>

          <div className="relative z-10 border-t border-white/10 pt-6">
            <p className="text-sm text-white/50">
              Excellence in Education. Excellence in Recruitment.
            </p>
          </div>
        </section>

        <section className="w-full lg:w-1/2 flex items-center justify-center px-8 lg:px-16 py-10 bg-[#F8FAFC]">

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-[460px]"
          >

            

            <p className="text-[#B39458] text-[14px] font-semibold uppercase tracking-[0.12em]">
              Recruitment Management System
            </p>

            <h2 className="text-[32px] xl:text-[38px] font-semibold tracking-tight text-[#102B46] mt-3">
              Welcome to Kothari.
            </h2>

            <p className="text-slate-500 mt-3 text-[16px] leading-relaxed">
              Sign in to your recruitment dashboard using your assigned login credentials.
            </p>

            <form onSubmit={handleLogin} className="mt-8 space-y-5">

              <div>
                <label htmlFor="username" className="block text-[16px] font-medium mb-2">
                  Login ID
                </label>

                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="Enter your login ID"
                  autoComplete="username"
                  required
                  className="w-full border border-slate-200 bg-white rounded-xl px-4 py-4 text-sm outline-none focus:border-[#214D78] focus:ring-4 focus:ring-blue-900/5 transition"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-[16px] font-medium mb-2">
                  Password
                </label>

                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="w-full border border-slate-200 bg-white rounded-xl px-4 py-4 pr-12 text-sm outline-none focus:border-[#214D78] focus:ring-4 focus:ring-blue-900/5 transition"
                  />

                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              <button
                type="submit" disabled={submitting}
                className="w-full flex items-center justify-center gap-3 bg-[#102B46] hover:bg-[#214D78] text-white rounded-xl py-4 text-[18px] font-medium transition shadow-lg shadow-blue-950/10"
              >
                {submitting ? "Signing In..." : "Sign In"}
                <ArrowRight size={18} />
              </button>

              {message && (
                <p role="status" className="text-sm bg-amber-50 text-amber-800 border border-amber-200 rounded-xl p-3">
                  {message}
                </p>
              )}
            </form>

            <div className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-400">
              <LockKeyhole size={14} />
              Restricted to authorised recruitment personnel
            </div>

          </motion.div>
        </section>
      </main>

      <Footer />
    </div>
  );
}





