"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  GraduationCap,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { getRoleDefaultLandingPage } from "@/lib/auth/rbac";
import { ThemeToggle } from "@/components/ui/theme-toggle";

function sanitizeRedirectUrl(urlStr: string | null): string {
  if (!urlStr) return "/";
  if (urlStr.startsWith("/") && !urlStr.startsWith("//") && !urlStr.startsWith("/\\")) {
    return urlStr;
  }
  return "/";
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromParam = searchParams ? searchParams.get("from") : null;
  const { login, user, isLoading } = useAuth();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  // Redirect if already authenticated
  React.useEffect(() => {
    if (!isLoading && user) {
      const destination = fromParam
        ? sanitizeRedirectUrl(fromParam)
        : getRoleDefaultLandingPage(user.role);
      router.replace(destination);
    }
  }, [user, isLoading, fromParam, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg("Please enter your institutional email address.");
      return;
    }
    if (!password) {
      setErrorMsg("Please enter your account password.");
      return;
    }

    setLoading(true);

    try {
      const result = await login(trimmedEmail, password);
      if (result.success) {
        const destination = fromParam
          ? sanitizeRedirectUrl(fromParam)
          : getRoleDefaultLandingPage(result.user?.role);
        router.push(destination);
      } else {
        setErrorMsg(result.error || "Authentication failed. Please check your credentials and try again.");
      }
    } catch {
      setErrorMsg("An unexpected connection error occurred. Please check network connectivity and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-[26px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#FBFCFA] dark:bg-[#172621] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_24px_50px_-28px_rgba(20,40,32,0.32)] dark:shadow-[0_24px_50px_-28px_rgba(0,0,0,0.7)] overflow-hidden transition-all">
      {/* Card Header */}
      <div className="pb-4 pt-6 px-6 sm:px-8 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
        <div className="flex items-center justify-between">
          <h2 className="text-[19px] font-bold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
            Sign In to Portal
          </h2>
          <span className="text-[11px] font-semibold text-[#15241F] dark:text-[#E9EFEA] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] px-3 py-1 rounded-[16px]">
            Institutional Access
          </span>
        </div>
        <p className="text-[13px] text-[#59645E] dark:text-[#95A59C] mt-1 font-medium leading-relaxed">
          Enter your university credentials to access academic analytics and caseload.
        </p>
      </div>

      {/* Card Content Form */}
      <div className="p-6 sm:p-8 space-y-4">
        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            className="p-3.5 rounded-[16px] bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2.5 animate-in fade-in duration-200"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 leading-normal font-semibold">{errorMsg}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate={false} autoComplete="off">
          {/* Email Address Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA]"
            >
              Institutional Email
            </label>
            <div className="relative">
              <Mail
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#59645E] dark:text-[#95A59C]"
                aria-hidden="true"
              />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@institution.edu.in"
                autoComplete="off"
                disabled={loading}
                className="w-full h-11 rounded-[16px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#F3F5F1] dark:bg-[#121E1A] pl-10 pr-3.5 text-[13.5px] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 focus:bg-[#FBFCFA] dark:focus:bg-[#172621] focus:outline-none focus:border-[#255446] focus:ring-2 focus:ring-[#255446]/20 transition-all disabled:opacity-50 font-medium"
              />
            </div>
          </div>

          {/* Password Field with Show/Hide Toggle */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA]"
              >
                Password
              </label>
            </div>
            <div className="relative">
              <Lock
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#59645E] dark:text-[#95A59C]"
                aria-hidden="true"
              />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="new-password"
                disabled={loading}
                className="w-full h-11 rounded-[16px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-[#F3F5F1] dark:bg-[#121E1A] pl-10 pr-11 text-[13.5px] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 focus:bg-[#FBFCFA] dark:focus:bg-[#172621] focus:outline-none focus:border-[#255446] focus:ring-2 focus:ring-[#255446]/20 transition-all disabled:opacity-50 font-medium"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                disabled={loading}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255446] rounded-md transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 h-11 text-[14px] font-semibold bg-[#255446] hover:bg-[#1D4237] text-white rounded-[21px] shadow-[0_4px_16px_rgba(37,84,70,0.3)] transition-all mt-4 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign In to Portal</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>

      {/* Card Footer */}
      <div className="bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] py-3.5 px-6 sm:px-8 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
        <div className="flex items-center justify-center gap-2 text-[12px] text-[#59645E] dark:text-[#95A59C] font-medium mx-auto">
          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 flex-shrink-0" aria-hidden="true" />
          <span>Secure role-based access control active</span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#EDF0EC] dark:bg-[#0E1714] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans relative overflow-hidden select-none transition-colors duration-200">
      {/* Top Bar with Theme Toggle */}
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle variant="compact" />
      </div>

      {/* Gentle ambient background decoration */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle 800px at 50% 0%, rgba(37, 84, 70, 0.08) 0%, transparent 60%)",
        }}
        aria-hidden="true"
      />

      <div className="relative sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3 mb-6 z-10">
        {/* University Crest Glyph */}
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-[#15241F] dark:bg-[#172621] border border-[#ebdfc6]/40 text-[#ebdfc6] shadow-[0_8px_24px_rgba(20,36,31,0.25)]">
          <GraduationCap className="h-7 w-7 text-[#ebdfc6]" aria-hidden="true" />
        </div>

        <div className="space-y-1">
          <h1 className="text-[22px] font-bold tracking-tight text-[#16201B] dark:text-[#E9EFEA]">
            MIT ART, DESIGN AND TECHNOLOGY UNIVERSITY
          </h1>
          <p className="text-[11.5px] text-[#C97520] dark:text-[#FFCB50] font-semibold tracking-wider uppercase font-mono">
            Pune, Maharashtra • Engineering &amp; Applied Sciences
          </p>
          <div className="pt-1">
            <p className="text-[14px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
              EDU-INSIGHT — Academic Management &amp; Early Warning
            </p>
            <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] font-medium">
              Authorized institutional portal for academic leadership, faculty, and mentors.
            </p>
          </div>
        </div>
      </div>

      <div className="relative sm:mx-auto sm:w-full sm:max-w-md z-10">
        <React.Suspense fallback={<div className="text-center text-[#59645E] dark:text-[#95A59C] text-xs py-8 font-medium">Loading secure sign-in...</div>}>
          <LoginForm />
        </React.Suspense>
      </div>

      <div className="relative mt-8 text-center z-10">
        <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] font-mono">
          Authorized University Personnel Only • Confidential Academic Records
        </p>
      </div>
    </div>
  );
}
