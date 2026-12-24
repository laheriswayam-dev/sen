import * as React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "./card";
import { Button } from "./button";

interface UnauthorizedProps {
  title?: string;
  description?: string;
  requiredRole?: string;
}

export function Unauthorized({
  title = "Access Restricted",
  description = "You do not have the required role or permissions to access this administrative module.",
  requiredRole,
}: UnauthorizedProps) {
  return (
    <div className="flex items-center justify-center min-h-[60vh] p-4">
      <Card className="max-w-md w-full rounded-[26px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-olvara text-center overflow-hidden">
        <CardHeader className="pb-4 pt-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 mb-3 border border-rose-200/80 dark:border-rose-800">
            <ShieldAlert className="h-7 w-7 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          </div>
          <CardTitle className="text-lg font-bold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">{title}</CardTitle>
          <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1.5 leading-relaxed">
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pb-8">
          {requiredRole && (
            <div className="p-3 bg-[rgba(20,32,27,0.04)] dark:bg-white/[0.06] rounded-[14px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-xs text-[#15241F] dark:text-[#E9EFEA] font-mono">
              Required Permission: <span className="font-bold">{requiredRole}</span>
            </div>
          )}
          <div className="pt-2">
            <Link href="/">
              <Button size="sm" className="gap-2 text-xs h-9 bg-[#15241F] dark:bg-[#255446] hover:bg-[#255446] text-[#FBFCFA] rounded-[14px]">
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Return to Overview Dashboard
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
