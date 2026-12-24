"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileNav } from "./mobile-nav";
import { PageTransition } from "./page-transition";
import { useAuth } from "@/contexts/auth-context";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  // If on login page, render clean standalone layout
  if (pathname === "/login") {
    return <div className="min-h-screen bg-[#EDF0EC] dark:bg-[#0E1714] text-[#16201B] dark:text-[#E9EFEA]">{children}</div>;
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#EDF0EC] dark:bg-[#0E1714] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-[#59645E] dark:text-[#95A59C] text-[13.5px] font-medium">
          <Loader2 className="w-6 h-6 animate-spin text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
          <span>Verifying authentication session...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated redirect
  if (!user) {
    if (typeof window !== "undefined") {
      const destination = pathname && pathname !== "/" ? `/login?from=${encodeURIComponent(pathname)}` : "/login";
      router.replace(destination);
    }
    return (
      <div className="min-h-screen bg-[#EDF0EC] dark:bg-[#0E1714] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-[#59645E] dark:text-[#95A59C] text-[13.5px] font-medium">
          <Loader2 className="w-6 h-6 animate-spin text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
          <span>Redirecting to institutional sign in...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EDF0EC] dark:bg-[#0E1714] flex flex-col font-sans text-[#16201B] dark:text-[#E9EFEA] transition-colors duration-200">
      {/* Skip to Main Content Link for Keyboard Accessibility (WCAG 2.4.1) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#15241F] focus:text-white focus:rounded-[14px] focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#255446] text-xs font-medium"
      >
        Skip to main content
      </a>

      {/* Main Layout Viewport with Floating Sidebar */}
      <div className="flex flex-1 overflow-hidden h-screen">
        {/* Desktop Collapsible Floating Capsule Sidebar (Stable across page transitions) */}
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        {/* Mobile Navigation Drawer */}
        <MobileNav
          isOpen={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
        />

        {/* Primary Content Container */}
        <div className="flex flex-1 flex-col overflow-y-auto bg-[#EDF0EC] dark:bg-[#0E1714]">
          {/* Header */}
          <Header onMenuClick={() => setMobileNavOpen(true)} />

          {/* Page Body with Global Animated Page Transitions */}
          <main id="main-content" tabIndex={-1} className="flex-1 px-4 sm:px-6 lg:px-8 pb-12 max-w-7xl w-full mx-auto outline-none flex flex-col">
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
      </div>
    </div>
  );
}
