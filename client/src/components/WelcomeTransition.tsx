import { useLayoutEffect, useRef } from "react";
import { Braces, LockKeyhole, Sparkle } from "lucide-react";

function fit(source: DOMRect, target: DOMRect) {
  const x = target.left - source.left + (target.width - source.width) / 2;
  const y = target.top - source.top + (target.height - source.height) / 2;
  return `translate(${x}px, ${y}px) scale(${target.width / source.width}, ${target.height / source.height})`;
}

export function WelcomeTransition({ displayName, onFinish }: {
  displayName: string; onFinish: () => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const emblem = useRef<HTMLDivElement>(null);
  const name = displayName.trim().split(/\s+/)[0];
  const greeting = name && name.length <= 18 ? `Welcome, ${name}!` : "Welcome!";

  useLayoutEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const card = document.querySelector(".public-stage .auth-card");
    const lock = card?.querySelector(".auth-icon");
    const panel = surface.current!;
    const mark = emblem.current!;
    if (!card || !lock || motion.matches) {
      onFinish();
      return;
    }

    window.scrollTo({ top: 0, behavior: "instant" });
    const easing = getComputedStyle(mark).getPropertyValue("--ease-out").trim();
    const enter = { delay: 220, duration: 330, easing, fill: "backwards" } as const;
    const start = card.getBoundingClientRect();
    const center = panel.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius);
    const shrink = panel.animate([
      { transform: fit(center, start),
        borderRadius: `${radius * center.width / start.width}px / ${radius * center.height / start.height}px` },
      { transform: "none", borderRadius: getComputedStyle(panel).borderRadius },
    ], enter);
    const lockStyle = getComputedStyle(lock);
    const unlock = mark.animate([
      { transform: fit(mark.getBoundingClientRect(), lock.getBoundingClientRect()),
        color: lockStyle.color, backgroundColor: lockStyle.backgroundColor, boxShadow: "none" },
      { transform: "none" },
    ], enter);

    // Measure at departure so a mobile keyboard closing during sign-in doesn't shift the landing point.
    let landing: Animation | undefined;
    function depart() {
      const rail = document.querySelector(".workspace-rail .shell-brand span");
      const target = rail ?? document.querySelector(".workspace-top .mobile-brand");
      if (!target) return;
      const destination = target.getBoundingClientRect();
      const origin = mark.getBoundingClientRect();
      if (!rail) {
        destination.x += (destination.width - destination.height) / 2;
        destination.width = destination.height;
      }
      landing = mark.animate([
        { transform: "none", opacity: 1 },
        { opacity: 1, offset: rail ? 0.8 : 0.45 },
        { transform: fit(origin, destination), opacity: 0 },
      ], { duration: 450, easing: "cubic-bezier(.55,0,.18,1)", fill: "forwards" });
    }
    const departure = window.setTimeout(depart, 1150);
    const end = window.setTimeout(onFinish, 1600);
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onFinish();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onFinish);
    document.addEventListener("visibilitychange", onFinish);
    motion.addEventListener("change", onFinish);
    return () => {
      window.clearTimeout(departure);
      window.clearTimeout(end);
      shrink.cancel();
      unlock.cancel();
      landing?.cancel();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onFinish);
      document.removeEventListener("visibilitychange", onFinish);
      motion.removeEventListener("change", onFinish);
    };
  }, [onFinish]);

  return <div className="login-welcome" role="status" aria-atomic="true">
    <div className="welcome-card">
      <div className="welcome-surface" ref={surface} />
      <div className="welcome-symbol" aria-hidden="true">
        <div className="welcome-orbit"><Sparkle size={18} /><Sparkle size={11} /><Sparkle size={15} /></div>
        <div className="welcome-mark" ref={emblem}><LockKeyhole size={36} /><Braces size={44} /></div>
      </div>
      <strong>{greeting}</strong>
    </div>
  </div>;
}
