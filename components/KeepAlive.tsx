"use client";

import { useEffect, useRef, useState } from "react";

const KEY = "keep-alive";

type WakeLockSentinelLike = {
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
};

type WakeLockLike = {
  request: (type: "screen") => Promise<WakeLockSentinelLike>;
};

function wakeLockApi() {
  const api = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
  return api && typeof api.request === "function" ? api : null;
}

function phoneOrTablet() {
  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) return true;
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  const touchPoints = (navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints || 0;
  return navigator.platform === "MacIntel" && touchPoints > 1;
}

function canShowKeepAlive() {
  return Boolean(wakeLockApi()) && phoneOrTablet();
}

export function KeepAlive() {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const lock = useRef<WakeLockSentinelLike | null>(null);
  const want = useRef(false);

  async function acquire() {
    const api = wakeLockApi();
    if (!api || document.visibilityState !== "visible") return;
    try {
      const next = await api.request("screen");
      lock.current = next;
      next.addEventListener("release", () => {
        if (lock.current === next) lock.current = null;
        if (want.current && document.visibilityState === "visible") void acquire();
        else setOn(false);
      });
      setOn(true);
    } catch {
      setOn(false);
    }
  }

  async function release() {
    want.current = false;
    try {
      localStorage.setItem(KEY, "off");
    } catch {
      /* ignore */
    }
    const current = lock.current;
    lock.current = null;
    try {
      await current?.release();
    } catch {
      /* ignore */
    }
    setOn(false);
  }

  useEffect(() => {
    setSupported(canShowKeepAlive());
    try {
      want.current = localStorage.getItem(KEY) === "on";
    } catch {
      want.current = false;
    }
    const onVisible = () => {
      if (document.visibilityState === "visible" && want.current) void acquire();
    };
    const onGesture = () => {
      if (want.current && !lock.current) void acquire();
    };
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("pointerdown", onGesture);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("pointerdown", onGesture);
      want.current = false;
      void lock.current?.release();
    };
  }, []);

  if (!supported) return null;
  return (
    <button
      type="button"
      className={`keep-alive${on ? " is-on" : ""}`}
      aria-pressed={on}
      onClick={() => {
        if (on) {
          void release();
          return;
        }
        want.current = true;
        try {
          localStorage.setItem(KEY, "on");
        } catch {
          /* ignore */
        }
        void acquire();
      }}
    >
      {on ? "Screen stays on" : "Keep screen on"}
    </button>
  );
}
