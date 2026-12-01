export type TextSize = "normal" | "large" | "xlarge";

export type BindableAction =
  | "up"
  | "down"
  | "left"
  | "right"
  | "interact"
  | "inventory"
  | "journal"
  | "strike"
  | "dodge"
  | "pause";

export type KeyBindings = Record<BindableAction, string>;

export interface UserSettings {
  textSize: TextSize;
  highContrast: boolean;
  reducedMotion: boolean;
  bindings: KeyBindings;
}

export const SETTINGS_KEY = "hollowmere.settings.v1";

export const DEFAULT_BINDINGS: KeyBindings = {
  up: "W",
  down: "S",
  left: "A",
  right: "D",
  interact: "E",
  inventory: "I",
  journal: "J",
  strike: "SPACE",
  dodge: "SHIFT",
  pause: "ESC",
};

export const ACTION_LABELS: Record<BindableAction, string> = {
  up: "Move north",
  down: "Move south",
  left: "Move west",
  right: "Move east",
  interact: "Interact",
  inventory: "Satchel",
  journal: "Journal",
  strike: "Strike",
  dodge: "Dodge",
  pause: "Pause",
};

export function defaultSettings(): UserSettings {
  return {
    textSize: "normal",
    highContrast: false,
    reducedMotion:
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    bindings: { ...DEFAULT_BINDINGS },
  };
}

export function normalizeKeyToken(raw: string): string | null {
  if (raw === " ") return "SPACE";
  const s = raw.trim().toUpperCase();
  if (!s) return null;
  if (s === "SPACE" || s === "SPACEBAR") return "SPACE";
  if (s === "ESCAPE" || s === "ESC") return "ESC";
  if (s === "SHIFT" || s === "SHIFTLEFT" || s === "SHIFTRIGHT") return "SHIFT";
  if (s === "ARROWUP" || s === "UP") return "UP";
  if (s === "ARROWDOWN" || s === "DOWN") return "DOWN";
  if (s === "ARROWLEFT" || s === "LEFT") return "LEFT";
  if (s === "ARROWRIGHT" || s === "RIGHT") return "RIGHT";
  if (s === "ENTER") return "ENTER";
  if (/^KEY([A-Z])$/.test(s)) return s.slice(3);
  if (/^DIGIT([0-9])$/.test(s)) return s.slice(5);
  if (/^[A-Z0-9]$/.test(s)) return s;
  return null;
}

export function displayKeyLabel(token: string): string {
  if (token === "SPACE") return "Space";
  if (token === "SHIFT") return "Shift";
  if (token === "ESC") return "Esc";
  return token;
}

export function loadSettings(): UserSettings {
  const base = defaultSettings();
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
    if (!raw || typeof raw !== "object") return base;
    if (
      raw.textSize === "normal" ||
      raw.textSize === "large" ||
      raw.textSize === "xlarge"
    ) {
      base.textSize = raw.textSize;
    }
    if (typeof raw.highContrast === "boolean")
      base.highContrast = raw.highContrast;
    if (typeof raw.reducedMotion === "boolean")
      base.reducedMotion = raw.reducedMotion;
    if (raw.bindings && typeof raw.bindings === "object") {
      for (const action of Object.keys(DEFAULT_BINDINGS) as BindableAction[]) {
        const token =
          typeof raw.bindings[action] === "string"
            ? normalizeKeyToken(raw.bindings[action])
            : null;
        if (token) base.bindings[action] = token;
      }
    }
  } catch {
    /* ignore unreadable settings */
  }
  return base;
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* local storage unavailable */
  }
}

export function applySettingsToDocument(settings: UserSettings): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.textSize = settings.textSize;
  document.documentElement.dataset.highContrast = String(settings.highContrast);
  document.documentElement.dataset.reducedMotion = String(
    settings.reducedMotion,
  );
}
