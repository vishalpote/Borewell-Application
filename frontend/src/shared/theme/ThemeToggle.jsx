import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeContext";

export function ThemeToggle({ variant = "pill", className = "" }) {
  const { isDark, preference, setTheme, toggleTheme } = useTheme();

  if (variant === "segmented") {
    return (
      <div className={`theme-segmented ${className}`} role="group" aria-label="Color theme">
        <button
          type="button"
          className={`theme-seg-btn ${preference === "light" ? "active" : ""}`}
          onClick={() => setTheme("light")}
          aria-pressed={preference === "light"}
          title="Light theme"
        >
          <Sun size={14} />
          <span>Light</span>
        </button>
        <button
          type="button"
          className={`theme-seg-btn ${preference === "dark" ? "active" : ""}`}
          onClick={() => setTheme("dark")}
          aria-pressed={preference === "dark"}
          title="Dark theme"
        >
          <Moon size={14} />
          <span>Dark</span>
        </button>
        <button
          type="button"
          className={`theme-seg-btn ${preference === "system" ? "active" : ""}`}
          onClick={() => setTheme("system")}
          aria-pressed={preference === "system"}
          title="Match system theme"
        >
          <Monitor size={14} />
          <span>Auto</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`theme-toggle-btn ${isDark ? "is-dark" : "is-light"} ${className}`}
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
    >
      <span className="theme-toggle-icons" aria-hidden="true">
        <Sun size={16} className="theme-icon-sun" />
        <Moon size={16} className="theme-icon-moon" />
      </span>
      <span className="theme-toggle-label">{isDark ? "Dark" : "Light"}</span>
    </button>
  );
}
