import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  title: string;
  /** 관리자로 로그인했을 때 이동할 기본 경로 (?next= 가 있으면 그쪽이 우선). */
  afterLoginPath: string;
  /** 아이디 기억하기 저장 키. 관리자/스태프 로그인이 서로 덮어쓰지 않도록 분리한다. */
  rememberKey: string;
}

/**
 * 아이디만 브라우저에 남긴다. 비밀번호는 절대 저장하지 않는다 —
 * localStorage 는 같은 기기를 쓰는 누구나 읽을 수 있고 XSS 로도 새어나간다.
 *
 * 시크릿 창이나 저장소가 차단된 환경에서는 읽기/쓰기가 예외를 던지므로 모두 감싼다.
 */
function readRemembered(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeRemembered(key: string, username: string | null): void {
  try {
    if (username) window.localStorage.setItem(key, username);
    else window.localStorage.removeItem(key);
  } catch {
    // 저장이 안 되는 환경이면 조용히 넘어간다 — 로그인 자체를 막을 이유가 없다.
  }
}

/**
 * 로그인 결과의 역할에 따라 도착지를 정한다.
 *
 * 스태프를 관리자 화면으로 보내면 /api/admin/* 이 403 을 주고, 그 화면이 다시
 * 로그인으로 되돌려서 "로그인이 안 되는" 것처럼 보이는 무한 루프가 된다.
 * 그래서 스태프는 ?next= 가 관리자 경로를 가리켜도 스태프 화면으로 보낸다.
 */
function destinationFor(role: string | undefined, next: string | null, adminPath: string): string {
  if (role === "ADMIN") return next || adminPath;
  return next && !next.startsWith("/admin") ? next : "/staff";
}

/**
 * 스태프/관리자 로그인 — 아이디와 비밀번호를 직접 입력한다.
 *
 * 데모 단계의 "버튼 한 번으로 고정 계정 로그인"을 대체한 것이다. 그 방식은
 * 자격증명이 번들에 들어가 있어 누구나 관리자 화면에 들어올 수 있었다.
 *
 * 아이디가 틀렸는지 비밀번호가 틀렸는지 구분해서 알려주지 않는다 — 계정 존재
 * 여부를 흘리지 않기 위함이고, 서버(POST /api/auth/staff-login)도 같은 이유로
 * 둘 다 INVALID_CREDENTIALS 로만 응답한다.
 */
export function StaffCredentialsForm({ title, afterLoginPath, rememberKey }: Props) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // 저장된 아이디가 있으면 채워두고 체크박스도 켜둔 상태로 시작한다.
  const [username, setUsername] = useState(() => readRemembered(rememberKey));
  const [remember, setRemember] = useState(() => readRemembered(rememberKey) !== "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);

    try {
      const response = await fetch("/api/auth/staff-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await response.json()) as {
        success?: boolean;
        status?: string;
        staff?: { role?: string };
      };

      if (!response.ok || !data.success) {
        // 로그인 시도는 IP 기준으로 제한된다 (RL_LOGIN) — 429 는 따로 안내한다.
        setError(
          data.status === "RATE_LIMITED"
            ? "시도가 너무 잦아요. 1분 후 다시 시도해주세요."
            : "아이디 또는 비밀번호가 올바르지 않아요.",
        );
        setPending(false);
        return;
      }

      // 로그인에 성공한 아이디만 기억한다 (오타난 아이디가 남지 않도록).
      writeRemembered(rememberKey, remember ? username.trim() : null);

      navigate(destinationFor(data.staff?.role, searchParams.get("next"), afterLoginPath), {
        replace: true,
      });
    } catch {
      setError("로그인에 실패했어요. 잠시 후 다시 시도해주세요.");
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-muted/30 px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="username" className="text-xs font-bold">
                아이디
              </Label>
              <Input
                id="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-bold">
                비밀번호
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Label className="gap-2 text-sm font-normal">
              <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
              아이디 기억하기
            </Label>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
              {pending ? "로그인 중..." : "로그인"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
