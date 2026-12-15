import { useLayoutEffect, useRef, ViewTransition, type ReactNode } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const trackPath = /^\/learn\/[^/]+\/?$/;

export function RouteContent({ children, workspace }: { children: ReactNode; workspace: boolean }) {
  const { pathname, hash } = useLocation();
  const navigation = useNavigationType();
  const previousPath = useRef(pathname);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const from = previousPath.current;
    previousPath.current = pathname;
    if (from === pathname || content.current?.closest("[inert]")) return;

    if (!hash && navigation !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
    if (!hash && navigation !== "POP" && !document.querySelector("dialog[open],[aria-modal=true]")) {
      const target = document.getElementById("workspace-main") ?? content.current;
      target?.focus({ preventScroll: true });
    }
    const sharedEmblem = (from === "/" && trackPath.test(pathname)) || (pathname === "/" && trackPath.test(from));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const page = content.current;
    if (!page || motion.matches || (workspace && "startViewTransition" in document)) return;

    // Transforming the parent of a fixed overlay would change its containing block.
    const fadeOnly = sharedEmblem || page.querySelector('[aria-modal="true"]');
    const frames = fadeOnly
      ? [{ opacity: 0.5 }, { opacity: 1 }]
      : [{ opacity: 0.38, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }];
    const animation = page.animate?.(frames, { duration: 250, easing: getComputedStyle(page).getPropertyValue("--ease-out") });
    if (!animation) return;
    const stop = () => animation.cancel();
    motion.addEventListener("change", stop);
    return () => {
      motion.removeEventListener("change", stop);
      stop();
    };
  }, [pathname, hash, navigation, workspace]);

  const page = <div ref={content} className="route-content" tabIndex={-1}>{children}</div>;
  return workspace ? <ViewTransition key={pathname} name="workspace-page" default="none" share="workspace-route">
    {page}
  </ViewTransition> : page;
}
