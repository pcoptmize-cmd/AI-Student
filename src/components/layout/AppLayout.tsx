/**
 * AppLayout
 *
 * Generic page shell that renders the navigation bar and a content
 * slot. Wrapping the content in `page-enter` produces a soft fade-in
 * each time the user navigates to a new route, giving the app a
 * polished, app-like feel.
 */

import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Navbar } from "./Navbar";

export function AppLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      {/* Re-mount the content on every route change so the entrance
          animation runs each time the user navigates. */}
      <main key={location.pathname} className="page-enter flex-1">
        {children}
      </main>
    </div>
  );
}