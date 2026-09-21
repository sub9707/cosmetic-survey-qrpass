import { useEffect, useRef } from "react";

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string;
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
      theme?: "auto" | "light" | "dark";
      size?: "normal" | "flexible" | "compact";
    },
  ) => string;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;

/** api.js 를 한 번만 불러온다 (위젯이 여러 번 마운트돼도 스크립트는 하나). */
function loadScript(): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = SCRIPT_SRC;
    el.async = true;
    el.defer = true;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error("turnstile script load failed"));
    document.head.appendChild(el);
  });
  return scriptPromise;
}

/**
 * Cloudflare Turnstile 위젯. 토큰이 준비되면 onToken 으로 올려보낸다.
 *
 * siteKey 가 없으면(= 위젯 미설정) 아무것도 렌더하지 않는다 — 서버도 시크릿이 없으면
 * 검증을 건너뛰므로, 위젯을 만들기 전에도 폼이 그대로 동작한다.
 *
 * 토큰은 한 번 쓰면 무효가 되고 약 5분 뒤 만료되므로, 만료·오류 시 null 로 되돌려
 * 폼이 "아직 준비 안 됨" 상태를 알 수 있게 한다.
 */
export function TurnstileWidget({
  siteKey,
  onToken,
}: {
  siteKey: string | null;
  onToken: (token: string | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // onToken 이 렌더마다 새 함수여도 위젯을 다시 만들지 않도록 ref 로 고정한다.
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!siteKey || !ref.current) return;
    let widgetId: string | null = null;
    let cancelled = false;
    const el = ref.current;

    loadScript()
      .then(() => {
        if (cancelled || !window.turnstile) return;
        widgetId = window.turnstile.render(el, {
          sitekey: siteKey,
          callback: (token) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(null),
          "error-callback": () => onTokenRef.current(null),
          theme: "light",
          size: "flexible",
        });
      })
      .catch(() => {
        // 스크립트를 못 불러오면 서버가 판단하게 둔다 (여기서 폼을 막지 않는다).
        if (!cancelled) onTokenRef.current(null);
      });

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [siteKey]);

  if (!siteKey) return null;
  return <div ref={ref} className="flex justify-center" />;
}
