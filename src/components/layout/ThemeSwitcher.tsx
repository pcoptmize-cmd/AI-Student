/**
 * ThemeSwitcher
 *
 * Compact dropdown that lets the user pick one of the supported visual
 * themes. The selection is persisted by `ThemeContext`. The current
 * theme is communicated to assistive technology via `aria-label`.
 */

import { Check, Palette } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { THEMES, useTheme, type ThemeId } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

/**
 * Small color swatch displayed next to each theme entry to give users a
 * quick visual hint of the palette before applying it.
 */
function Swatch({ theme }: { theme: ThemeId }) {
  const palette: Record<ThemeId, string> = {
    dark: "bg-gradient-to-br from-teal-400 to-slate-900",
    light: "bg-gradient-to-br from-teal-400 to-white",
    sunset: "bg-gradient-to-br from-orange-500 to-black",
  };
  return (
    <span
      className={cn(
        "inline-block h-4 w-4 shrink-0 rounded-full ring-1 ring-border",
        palette[theme]
      )}
    />
  );
}

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="nav-press"
          aria-label="تغيير النمط"
        >
          <Palette className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>اختر النمط</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {THEMES.map((entry) => (
          <DropdownMenuItem
            key={entry.id}
            onClick={() => setTheme(entry.id)}
            className="flex items-start gap-2"
          >
            <Swatch theme={entry.id} />
            <div className="flex-1">
              <p className="text-sm font-medium">{entry.label}</p>
              <p className="text-[11px] text-muted-foreground">
                {entry.description}
              </p>
            </div>
            {theme === entry.id && (
              <Check className="mt-1 h-3.5 w-3.5 text-primary" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}