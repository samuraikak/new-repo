import { apiFetch } from "./api";

export interface NotificationPrefs {
  emailAlerts: boolean
  tradeAlerts: boolean
  chatSound: boolean
  desktopNotifications: boolean
}

const PREFS_KEY = "sn_prefs";

const DEFAULT_PREFS: NotificationPrefs = {
  emailAlerts: true,
  tradeAlerts: true,
  chatSound: true,
  desktopNotifications: true,
};

export function reportAuthEvent(event: "signup" | "login", payload: { email: string; name?: string; plan?: string | null }) {
  apiFetch("/api/notify/auth-event", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ event, timestamp: new Date().toISOString(), ...payload }),
  }).catch(() => {
    // Never block the user flow on a notification failure.
  })
}

export function readNotificationPrefs(): NotificationPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
  return DEFAULT_PREFS;
}

export function saveNotificationPrefs(prefs: NotificationPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    void 0;
  }
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

export async function requestDesktopNotifications(): Promise<NotificationPermission | "unsupported"> {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "granted") return "granted";
  return Notification.requestPermission();
}

type AudioContextConstructor = typeof AudioContext;

let audioContext: AudioContext | null = null;

function playChatSound(): void {
  const ctor = window.AudioContext
    ?? (window as Window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;
  if (!ctor) return;
  try {
    const context = audioContext ?? (audioContext = new ctor());
    if (context.state === "suspended") void context.resume();
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, now);
    oscillator.frequency.exponentialRampToValueAtTime(1320, now + 0.12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.27);
  } catch {
    void 0;
  }
}

function showToast(title: string, body: string): void {
  const toast = document.createElement("div");
  toast.className = "sn-toast";
  toast.setAttribute("role", "status");

  const heading = document.createElement("strong");
  heading.textContent = title;
  const text = document.createElement("span");
  text.textContent = body;
  toast.append(heading, text);

  document.body.appendChild(toast);
  window.setTimeout(() => toast.remove(), 6000);
  toast.addEventListener("click", () => toast.remove());
}

export function notifyUser(title: string, body: string, options: { tag?: string; sound?: boolean } = {}): void {
  const prefs = readNotificationPrefs();

  if (prefs.desktopNotifications && typeof Notification !== "undefined" && Notification.permission === "granted") {
    try {
      new Notification(title, { body, tag: options.tag });
    } catch {
      showToast(title, body);
    }
  } else {
    showToast(title, body);
  }

  if (prefs.chatSound && options.sound !== false) playChatSound();
}
