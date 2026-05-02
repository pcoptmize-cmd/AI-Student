/**
 * Navbar
 *
 * Top navigation bar shared by every page. Mirrors the layout from the
 * reference design: brand on the right (RTL), navigation links centered,
 * and authentication actions on the left.
 */

import { Link, NavLink, useNavigate } from "react-router-dom";
import { Sparkles, LogOut, Menu, X, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { ThemeSwitcher } from "./ThemeSwitcher";

/** Site-wide navigation items. */
const NAV_ITEMS = [
  { to: "/", label: "الرئيسية" },
  { to: "/lab", label: "المختبر" },
  { to: "/archive", label: "البطاقات" },
  { to: "/planner", label: "المخطط" },
  { to: "/faq", label: "الأسئلة" },
];

export function Navbar() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  /**
   * Track scroll position so the navbar can take a more solid background
   * once the user has moved past the hero. This keeps the navigation
   * legible over content of any color.
   */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-300",
        scrolled
          ? "glass-surface border-b border-border/70 shadow-soft"
          : "border-b border-transparent bg-background/40 backdrop-blur-md"
      )}
    >
      <div className="container mx-auto flex h-16 items-center justify-between gap-4 px-4">
        {/* Brand */}
        <Link to="/" className="group flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-primary shadow-glow transition-transform group-hover:scale-110">
            <Sparkles className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold tracking-tight">StudentAI</span>
        </Link>

        {/* Desktop navigation links */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                cn(
                  "nav-press rounded-full px-4 py-2 text-sm font-medium",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-glow"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right side: theme switcher + auth + mobile burger */}
        <div className="flex items-center gap-2">
          <ThemeSwitcher />

          {user ? (
            <>
              <span className="hidden text-sm text-muted-foreground lg:inline">
                {profile?.username ?? profile?.full_name ?? "الحساب"}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                className="hidden gap-2 sm:inline-flex"
              >
                <LogOut className="h-4 w-4" />
                خروج
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/auth")}
              className="hidden sm:inline-flex"
            >
              تسجيل الدخول
            </Button>
          )}

          {/* Mobile menu trigger */}
          <Button
            variant="outline"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="القائمة"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-border/60 bg-background/95 backdrop-blur md:hidden">
          <div className="container mx-auto flex flex-col gap-1 px-4 py-3">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 flex gap-2">
              {user ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 gap-2"
                  onClick={() => {
                    setMobileOpen(false);
                    void handleSignOut();
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  تسجيل الخروج
                </Button>
              ) : (
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate("/auth");
                  }}
                >
                  تسجيل الدخول
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => {
                  setMobileOpen(false);
                  navigate("/faq");
                }}
              >
                <HelpCircle className="h-4 w-4" />
                مساعدة
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}