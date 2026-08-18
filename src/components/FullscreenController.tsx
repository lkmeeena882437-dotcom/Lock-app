"use client";
import { useEffect } from "react";
import { useFlashlightStore } from "@/store/useFlashlightStore";

export default function FullscreenController() {
  const setFullscreen = useFlashlightStore((s) => s.setFullscreen);

  useEffect(() => {
    const request = async () => {
      if (document.fullscreenElement) return;
      const el = document.documentElement as any;
      if (el.requestFullscreen) {
        try {
          await el.requestFullscreen();
          setFullscreen(true);
        } catch {
          setFullscreen(false);
        }
      }
    };

    // Browsers require a user gesture for fullscreen -> retry on first tap
    document.addEventListener("pointerdown", request, { once: true });
    request();

    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("pointerdown", request);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, [setFullscreen]);

  return null;
}
