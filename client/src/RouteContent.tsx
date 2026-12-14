import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const trackPath = /^\/learn\/[^/]+\/?$/;

export function RouteContent({ children }: { children: ReactNode }) {
  const { pathname, hash } = useLocation();
  const navigation = useNavigationType();
  const previousPath = useRef(pathname);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const from = previousPath.current;
    previousPath.current = pathname;
    if (from === pathname) return;

    if (!hash && navigation !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
    if (!hash && navigation !== "POP" && !document.querySelector("dialog[open],[aria-modal=true]")) {
      const target = document.getElementById("workspace-main") ?? content.current;
      target?.focus({ preventScroll: true });
    }
    const sharedEmblem = (from === "/" && trackPath.test(pathname)) || (pathname === "/" && trackPath.test(from));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const page = content.current;
    if (!page || motion.matches) return;

    // Transforming the parent of a fixed overlay would change its containing block.
    const fadeOnly = sharedEmblem || page.querySelector('[aria-modal="true"]');
    const frames = fadeOnly
      ? [{ opacity: 0.5 }, { opacity: 1 }]
      : [{ opacity: 0.38, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }];
    const animation = page.animate?.(frames, { duration: 280, easing: "cubic-bezier(.2,.75,.25,1)" });
    if (!animation) return;
    const stop = () => animation.cancel();
    motion.addEventListener("change", stop);
    return () => {
      motion.removeEventListener("change", stop);
      stop();
    };
  }, [pathname, hash, navigation]);

  return <div ref={content} className="route-content" tabIndex={-1}>{children}</div>;
}
