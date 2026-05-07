"use client";

import { ToastProvider } from "@/components/ui/toast-provider";
import { RouteTransitionFeedback } from "@/components/layout/route-transition-feedback";

export function AppProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ToastProvider>
      <RouteTransitionFeedback />
      {children}
    </ToastProvider>
  );
}
