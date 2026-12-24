"use client";

import * as React from "react";
import {
  Users,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  BarChart2,
  ShieldCheck,
  ShieldAlert,
  Info,
  GraduationCap,
  Layers,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/ui/animated-number";

interface CohortIntelligenceTabProps {
  onSelectStudent?: (studentId: string) => void;
}

export function CohortIntelligenceTab({ onSelectStudent }: CohortIntelligenceTabProps) {
  const [profiles, setProfiles] = React.useState<any[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);

  const fetchCohort = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/ai/advisory");
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.availableProfiles)) {
        setProfiles(data.availableProfiles);
      } else {
        setProfiles([]);
      }
    } catch {
      setProfiles([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchCohort();
  }, [fetchCohort]);

  // Derived metrics from genuine profiles
  const summary = React.useMemo(() => {
    const total = profiles.length;
    if (total === 0) {
      return null;
    }

    const atRisk = profiles.filter(
      (p) => (p.activeBacklogsCount && p.activeBacklogsCount >= 2) || (p.currentSgpa && p.currentSgpa < 5.0)
    ).length;
    const borderline = profiles.filter(
      (p) =>
        !((p.activeBacklogsCount && p.activeBacklogsCount >= 2) || (p.currentSgpa && p.currentSgpa < 5.0)) &&
        ((p.activeBacklogsCount && p.activeBacklogsCount > 0) || (p.currentSgpa && p.currentSgpa < 6.75))
    ).length;
    const normal = total - atRisk - borderline;

    const gpaSum = profiles.reduce((acc, p) => acc + (p.currentSgpa || p.currentCgpa || 0), 0);
    const avgGpa = total > 0 ? (gpaSum / total).toFixed(2) : "0.00";
    const totalBacklogs = profiles.reduce((acc, p) => acc + (p.activeBacklogsCount || 0), 0);

    return {
      total,
      atRisk,
      borderline,
      normal,
      avgGpa,
      totalBacklogs,
    };
  }, [profiles]);

  return (
    <div className="space-y-6">
      {/* Information Header */}
      <div className="p-4 rounded-[16px] border border-[#255446]/20 bg-[#255446]/5 dark:bg-[#1E312B]/40 text-[#16201B] dark:text-[#E9EFEA] space-y-1.5">
        <div className="flex items-center gap-2 font-bold text-[13px] text-[#255446] dark:text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          Institutional Cohort Analytics
        </div>
        <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] leading-relaxed">
          Aggregates academic standing, cumulative GPA momentum, and active course backlog distributions computed directly from authentic Supabase student records.
        </p>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-xs text-[#59645E] dark:text-[#95A59C] flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-[#255446]" />
          <span>Computing cohort intelligence from database...</span>
        </div>
      ) : summary ? (
        <>
          {/* Cohort Key Statistics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Cohort Size */}
            <Card variant="porcelain" className="p-4 space-y-1">
              <div className="flex items-center justify-between text-[#59645E] dark:text-[#95A59C]">
                <span className="text-[11px] font-bold uppercase tracking-wider">Cohort Population</span>
                <Users className="w-4 h-4" />
              </div>
              <div className="text-[24px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
                N = <AnimatedNumber value={summary.total} />
              </div>
              <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] block">
                Enrolled Students Scoped to Scope
              </span>
            </Card>

            {/* AT_RISK Students */}
            <Card variant="porcelain" className="p-4 space-y-1 border-rose-500/20">
              <div className="flex items-center justify-between text-rose-700 dark:text-rose-400">
                <span className="text-[11px] font-bold uppercase tracking-wider">High / Critical Risk</span>
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div className="text-[24px] font-bold text-rose-700 dark:text-rose-400">
                <AnimatedNumber value={summary.atRisk} /> / <AnimatedNumber value={summary.total} />
              </div>
              <span className="text-[11px] text-rose-700/80 dark:text-rose-400/80 block">
                {((summary.atRisk / summary.total) * 100).toFixed(0)}% of Enrolled Cohort
              </span>
            </Card>

            {/* Watchlist Students */}
            <Card variant="porcelain" className="p-4 space-y-1 border-amber-500/20">
              <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
                <span className="text-[11px] font-bold uppercase tracking-wider">Borderline Watchlist</span>
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="text-[24px] font-bold text-amber-700 dark:text-amber-400">
                <AnimatedNumber value={summary.borderline} /> / <AnimatedNumber value={summary.total} />
              </div>
              <span className="text-[11px] text-amber-700/80 dark:text-amber-400/80 block">
                Single Backlog or Marginal SGPA
              </span>
            </Card>

            {/* Normal Academic Standing */}
            <Card variant="porcelain" className="p-4 space-y-1 border-emerald-500/20">
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                <span className="text-[11px] font-bold uppercase tracking-wider">Normal Standing</span>
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="text-[24px] font-bold text-emerald-700 dark:text-emerald-400">
                <AnimatedNumber value={summary.normal} /> / <AnimatedNumber value={summary.total} />
              </div>
              <span className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 block">
                Zero Uncleared Backlogs
              </span>
            </Card>
          </div>

          {/* Student Roster Table */}
          <Card variant="porcelain" className="overflow-hidden">
            <CardHeader className="p-4 sm:p-5 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
              <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                Enrolled Students in Cohort ({profiles.length})
              </CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-[#59645E] dark:text-[#95A59C]">
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Department / Sem</th>
                    <th className="py-2.5 px-3 text-center">SGPA</th>
                    <th className="py-2.5 px-3 text-center">CGPA</th>
                    <th className="py-2.5 px-3 text-center">Backlogs</th>
                    <th className="py-2.5 px-3">Standing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(20,32,27,0.04)] dark:divide-white/[0.04]">
                  {profiles.map((p) => {
                    const isAtRisk =
                      (p.activeBacklogsCount && p.activeBacklogsCount >= 2) ||
                      (p.currentSgpa && p.currentSgpa < 5.0);
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[rgba(20,32,27,0.02)] dark:hover:bg-white/[0.02] cursor-pointer"
                        onClick={() => onSelectStudent && onSelectStudent(p.id)}
                      >
                        <td className="py-2.5 px-3 font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                          {p.displayName}
                        </td>
                        <td className="py-2.5 px-3 text-[#59645E] dark:text-[#95A59C]">
                          {p.department || "Engineering"} · Sem {p.semester || 1}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {p.currentSgpa !== null && p.currentSgpa !== undefined ? p.currentSgpa.toFixed(2) : "N/A"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {p.currentCgpa !== null && p.currentCgpa !== undefined ? p.currentCgpa.toFixed(2) : "N/A"}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold">
                          {p.activeBacklogsCount ?? 0}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge
                            variant={isAtRisk ? "destructive" : "forest"}
                            className="text-[10px]"
                          >
                            {isAtRisk ? "AT_RISK" : "NORMAL"}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : (
        <div className="p-8 text-center rounded-[16px] border border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white/50 dark:bg-[#121E1A]/50 space-y-2">
          <Users className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
          <h5 className="font-semibold text-[13.5px] text-[#16201B] dark:text-[#E9EFEA]">
            No Cohort Records Enrolled
          </h5>
          <p className="text-[12px] text-[#59645E] dark:text-[#95A59C] max-w-md mx-auto">
            No enrolled students currently registered in Supabase PostgreSQL for this scope. Import students via ERP integration or register students to activate cohort analytics.
          </p>
        </div>
      )}
    </div>
  );
}
