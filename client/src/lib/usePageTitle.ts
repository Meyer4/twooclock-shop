import { useEffect } from "react";

const SUFFIX = "Twoclock Watch Store";

export function usePageTitle(title: string | null | undefined): void {
  useEffect(() => {
    document.title = title ? `${title} | ${SUFFIX}` : `${SUFFIX} — Watches & Sneakers, Lilongwe`;
  }, [title]);
}
