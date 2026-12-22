"use client";
import { useEffect, useState } from "react";
import { Icon, Logo } from "./ui";

interface InstallPrompt extends Event { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

// The browser can offer installation before the page has finished starting, so this listens from the first moment
let waiting: InstallPrompt | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    waiting = e as InstallPrompt;
    listeners.forEach((f) => f());
  });
}

function steps() {
  const agent = navigator.userAgent;
  if (/iPhone|iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return "Tap the Share button, then “Add to Home Screen”.";
  if (/Macintosh/.test(agent) && !/Chrome|Firefox/.test(agent)) return "In Safari’s menu bar, choose File, then “Add to Dock”.";
  if (/Firefox/.test(agent) && !/Android/.test(agent)) return "This browser can’t install web apps. Open this page in Chrome, Edge or Safari.";
  return "Open the browser’s menu and choose “Install” or “Add to Home screen”. If it isn’t there, this device may not allow it.";
}

/** Front-page card that installs the site as an app. Hidden once it is running as one. */
export default function Install() {
  const [shown, setShown] = useState(false);
  const [help, setHelp] = useState("");
  const [, refresh] = useState(0);

  useEffect(() => {
    setShown(!matchMedia("(display-mode: standalone)").matches && !(navigator as Navigator & { standalone?: boolean }).standalone);
    const update = () => refresh((n) => n + 1), installed = () => setShown(false);
    listeners.add(update);
    addEventListener("appinstalled", installed);
    return () => {
      listeners.delete(update);
      removeEventListener("appinstalled", installed);
    };
  }, []);

  async function install() {
    if (!waiting) return setHelp(steps());
    const offer = waiting;
    waiting = null; // an offer can only be used once
    await offer.prompt();
    if ((await offer.userChoice).outcome === "accepted") setShown(false);
  }

  if (!shown) return null;
  return (
    <section className="card flex flex-wrap items-center gap-4 p-5">
      <Logo className="h-12 w-12" />
      <div className="min-w-48 flex-1">
        <h2 className="kicker">Get the app</h2>
        <p className="label" aria-live="polite">{help || "Free, on any device. Works without internet once installed."}</p>
      </div>
      <button className="primary flex items-center gap-2 px-4 py-2" onClick={install}><Icon name="install" className="h-4 w-4" />Install</button>
    </section>
  );
}
