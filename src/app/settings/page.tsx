"use client";

import * as React from "react";
import {
  Settings,
  BookOpen,
  Sliders,
  Calendar,
  ShieldCheck,
  Lock,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { useAuth } from "@/contexts/auth-context";
import { PolicyConfigTab } from "@/components/settings/policy-config-tab";
import { ThresholdsConfigTab } from "@/components/settings/thresholds-config-tab";
import { AcademicTermTab } from "@/components/settings/academic-term-tab";

type SettingsTab = "policies" | "thresholds" | "terms";

export default function SettingsPage() {
  const { user, hasPermission } = useAuth();
  const [activeTab, setActiveTab] = React.useState<SettingsTab>("policies");

  const canModifySettings =
    hasPermission("institution:configure") ||
    user?.role === "INSTITUTION_ADMIN" ||
    user?.role === "SUPER_ADMIN";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Institutional Standards"
        description="Configure dynamic early-warning heuristic thresholds, institutional academic policies, and academic calendar sessions for MIT-ADT University"
      />

      {/* Permissions & Governance Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-xs shadow-olvara">
        <div className="flex items-center gap-3 text-[#16201B] dark:text-[#E9EFEA]">
          <div className="p-2 rounded-[14px] bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shrink-0">
            {canModifySettings ? (
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            ) : (
              <Lock className="w-4 h-4 text-amber-400" />
            )}
          </div>
          <span>
            {canModifySettings ? (
              <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                Administrative Write Authorization Active: Changes are audited and scoped to your institutional tenant.
              </span>
            ) : (
              <span className="text-[#59645E] dark:text-[#95A59C]">
                Read-Only View: Policy and threshold modifications require an Institution Administrator account.
              </span>
            )}
          </span>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="font-mono text-xs text-[#15241F] dark:text-[#E9EFEA] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1] px-3 py-1 rounded-[14px] font-semibold">
            Tenant: {user?.institutionId || "inst-mitadt-pune"}
          </span>
        </div>
      </div>

      {/* Olvara Floating Pill Navigation Tabs */}
      <div className="bg-[#FBFCFA] dark:bg-[#172621] p-1.5 rounded-[22px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-olvara inline-flex flex-wrap gap-1.5" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "policies"}
          onClick={() => setActiveTab("policies")}
          className={`flex items-center gap-2 px-4 py-2 rounded-[16px] text-xs font-semibold transition-all ${activeTab === "policies"
              ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
              : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#EDF0EC] dark:hover:bg-[#121E1A]"
            }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Institutional Academic Policies</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "thresholds"}
          onClick={() => setActiveTab("thresholds")}
          className={`flex items-center gap-2 px-4 py-2 rounded-[16px] text-xs font-semibold transition-all ${activeTab === "thresholds"
              ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
              : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#EDF0EC] dark:hover:bg-[#121E1A]"
            }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Risk Heuristic Thresholds</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "terms"}
          onClick={() => setActiveTab("terms")}
          className={`flex items-center gap-2 px-4 py-2 rounded-[16px] text-xs font-semibold transition-all ${activeTab === "terms"
              ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm"
              : "text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#EDF0EC] dark:hover:bg-[#121E1A]"
            }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Academic Term &amp; Calendar</span>
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "policies" && <PolicyConfigTab canModifySettings={canModifySettings} />}
      {activeTab === "thresholds" && <ThresholdsConfigTab canModifySettings={canModifySettings} />}
      {activeTab === "terms" && <AcademicTermTab canModifySettings={canModifySettings} />}
    </div>
  );
}
