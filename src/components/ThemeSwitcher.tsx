import * as React from "react";
import { Check, ChevronDown, Monitor, Moon, Palette, Sun } from "lucide-react";
import {
  DEFAULT_COLOR_MODE,
  DEFAULT_COLOR_THEME,
  THEMES,
} from "@/config/themes";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ColorMode = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "site-color-theme";
const MODE_STORAGE_KEY = "site-color-mode";

function resolveDark(mode: ColorMode): boolean {
  if (typeof window === "undefined") return false;
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyThemeToDocument(colorTheme: string, mode: ColorMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isDark = resolveDark(mode);

  root.dataset.colorTheme = colorTheme;
  root.classList.toggle("dark", isDark);
  root.dataset.theme = isDark ? "dark" : "light";

  try {
    localStorage.setItem(THEME_STORAGE_KEY, colorTheme);
    localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage failures in restricted contexts
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const bg = getComputedStyle(root).getPropertyValue("--background").trim();
    if (bg) metaTheme.setAttribute("content", bg);
  }

  window.dispatchEvent(
    new CustomEvent("site-theme-change", {
      detail: { colorTheme, mode, isDark },
    })
  );
}

export function ThemeSwitcher() {
  const [mounted, setMounted] = React.useState(false);
  const [colorTheme, setColorTheme] = React.useState<string>(DEFAULT_COLOR_THEME);
  const [mode, setMode] = React.useState<ColorMode>(DEFAULT_COLOR_MODE);
  const [systemDark, setSystemDark] = React.useState(false);
  const colorThemeRef = React.useRef(colorTheme);
  colorThemeRef.current = colorTheme;

  React.useEffect(() => {
    setMounted(true);
    let savedTheme = DEFAULT_COLOR_THEME;
    let savedMode: ColorMode = DEFAULT_COLOR_MODE;
    try {
      const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      const storedMode = localStorage.getItem(MODE_STORAGE_KEY);
      if (storedTheme && THEMES.some((t) => t.id === storedTheme)) {
        savedTheme = storedTheme;
      }
      if (storedMode === "light" || storedMode === "dark" || storedMode === "system") {
        savedMode = storedMode;
      }
    } catch {
      // ignore
    }

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    setColorTheme(savedTheme);
    setMode(savedMode);
    applyThemeToDocument(savedTheme, savedMode);

    const onSystemChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
      setMode((currentMode) => {
        if (currentMode === "system") {
          applyThemeToDocument(colorThemeRef.current, "system");
        }
        return currentMode;
      });
    };

    mq.addEventListener("change", onSystemChange);
    return () => mq.removeEventListener("change", onSystemChange);
  }, []);

  const handleThemeChange = (nextTheme: string) => {
    setColorTheme(nextTheme);
    applyThemeToDocument(nextTheme, mode);
  };

  const handleModeChange = (nextMode: ColorMode) => {
    setMode(nextMode);
    applyThemeToDocument(colorTheme, nextMode);
  };

  const activeTheme = THEMES.find((t) => t.id === colorTheme) ?? THEMES[0];
  const isDark = mode === "dark" || (mode === "system" && systemDark);
  const activeSwatches = isDark
    ? activeTheme.swatches.dark
    : activeTheme.swatches.light;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-2 rounded-full border-border/75 bg-background/80 px-3 text-xs font-medium shadow-none hover:bg-accent/70"
          aria-label="切换主题与明暗模式"
          data-theme-switcher
        >
          <span className="flex items-center gap-1" aria-hidden="true">
            {mounted ? (
              <span
                className="inline-flex size-3.5 rounded-full border border-border shadow-2xs"
                style={{ backgroundColor: activeSwatches[1] }}
              />
            ) : (
              <Palette className="size-3.5 text-muted-foreground" />
            )}
          </span>
          <span className="hidden sm:inline max-w-[96px] truncate">
            {mounted ? activeTheme.name : "主题"}
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground opacity-70" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64 rounded-2xl border-border/80 p-2 shadow-lg">
        <DropdownMenuLabel className="flex items-center justify-between px-2 py-1.5 text-xs font-medium text-muted-foreground">
          <span>主题风格</span>
          <span className="text-[11px] font-normal">
            {isDark ? "深色" : "浅色"}
          </span>
        </DropdownMenuLabel>

        <DropdownMenuRadioGroup
          value={colorTheme}
          onValueChange={handleThemeChange}
        >
          {THEMES.map((theme) => {
            const swatches = isDark ? theme.swatches.dark : theme.swatches.light;
            const selected = colorTheme === theme.id;
            return (
              <DropdownMenuRadioItem
                key={theme.id}
                value={theme.id}
                className={cn(
                  "flex items-center justify-between gap-2.5 rounded-md py-2 pr-2.5 pl-2 [&>span:first-child]:hidden",
                  selected && "bg-accent text-accent-foreground"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex shrink-0 items-center -space-x-1"
                    aria-hidden="true"
                  >
                    <span
                      className="size-3.5 rounded-full border border-border/80 shadow-2xs"
                      style={{ backgroundColor: swatches[0] }}
                    />
                    <span
                      className="size-3.5 rounded-full border border-border/80 shadow-2xs"
                      style={{ backgroundColor: swatches[1] }}
                    />
                    <span
                      className="size-3.5 rounded-full border border-border/80 shadow-2xs"
                      style={{ backgroundColor: swatches[2] }}
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium leading-tight">
                      {theme.name}
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground leading-tight mt-0.5">
                      {theme.label}
                    </div>
                  </div>
                </div>
                {selected && <Check className="size-4 shrink-0 text-primary" />}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator className="my-1.5" />

        <div className="px-2 py-1">
          <div className="mb-1.5 text-xs font-medium text-muted-foreground">
            外观模式
          </div>
          <div
            className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1"
            role="radiogroup"
            aria-label="外观模式"
          >
            {(
              [
                { value: "light", label: "浅色", Icon: Sun },
                { value: "dark", label: "深色", Icon: Moon },
                { value: "system", label: "系统", Icon: Monitor },
              ] as const
            ).map(({ value, label, Icon }) => {
              const active = mode === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleModeChange(value)}
                  className={cn(
                    "inline-flex items-center justify-center gap-1 rounded-sm px-2 py-1.5 text-xs font-medium transition-all cursor-pointer",
                    active
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
export default ThemeSwitcher;
