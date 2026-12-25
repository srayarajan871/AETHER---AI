import React, { useState } from "react";
import { Lock, Mail, User as UserIcon, ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { AetherLogo } from "../components/AetherIdentity";

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, fullName, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#F8F7FF] px-4 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[280px] rounded-full bg-[radial-gradient(circle,rgba(196,181,253,0.45)_0%,rgba(165,200,245,0.3)_55%,transparent_75%)] blur-3xl"
      />
      <div className="relative w-full max-w-md rounded-2xl border border-[#E9E6F2] bg-[#FFFFFF] shadow-[0_20px_50px_rgba(39,36,58,0.08)] p-8 animate-fade-in-up">
        <div className="flex items-center gap-3 mb-7">
          <div className="h-10 w-10 rounded-xl bg-[#F5F3FC] border border-[#E9E6F2] flex items-center justify-center">
            <AetherLogo className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-[#27243A]">
                AETHER AI
              </h1>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#E9E2FF] text-[#4C3599]">
                AI
              </span>
            </div>
            <p className="text-xs text-[#65627A]">
              Think beyond the ordinary.
            </p>
          </div>
        </div>

        <div className="flex rounded-xl bg-[#F5F3FC] p-1 mb-6 border border-[#E9E6F2]">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition ${
              mode === "login"
                ? "bg-[#FFFFFF] text-[#27243A] shadow-xs"
                : "text-[#65627A] hover:text-[#27243A]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`flex-1 py-2 text-xs font-medium rounded-lg transition ${
              mode === "register"
                ? "bg-[#FFFFFF] text-[#27243A] shadow-xs"
                : "text-[#65627A] hover:text-[#27243A]"
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-[#D85F72]/30 bg-[#D85F72]/10 px-3.5 py-2.5 text-xs text-[#D85F72]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="block text-xs font-medium text-[#65627A] mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#858198] absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-sm text-[#27243A] placeholder:text-[#858198] focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#65627A] mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#858198] absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-sm text-[#27243A] placeholder:text-[#858198] focus:outline-none focus:border-[#A78BFA]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#65627A] mb-1.5">
              Password {mode === "register" && <span className="text-[#858198]">(min 8 chars)</span>}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#858198] absolute left-3 top-3" />
              <input
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E9E6F2] bg-[#FFFFFF] text-sm text-[#27243A] placeholder:text-[#858198] focus:outline-none focus:border-[#A78BFA]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl aether-pastel-gradient hover:opacity-95 disabled:opacity-50 text-[#27243A] font-semibold text-sm flex items-center justify-center gap-2 transition shadow-xs"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                {mode === "login" ? "Sign In to AETHER" : "Create Account"}
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
