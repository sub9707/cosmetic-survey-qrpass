import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  title: string;
  /** 관리자 로그인 후 기본 경로 (?next= 가 우선) */
  afterLoginPath: string;
  /** 아이디 저장 키 (관리자/스태프 분리) */
  rememberKey: string;
}

/** 아이디만 저장한다 (비밀번호는 저장하지 않는다). 저장소 접근 예외는 무시한다. */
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
    // 저장할 수 없는 환경이면 무시한다.
  }
}

/**
 * 역할에 따른 로그인 후 이동 경로.
 * 스태프는 ?next= 가 관리자 경로여도 스태프 화면으로 보낸다 (403 로그인 루프 방지).
 */
function destinationFor(role: string | undefined, next: string | null, adminPath: string): string {
  if (role === "ADMIN") return next || adminPath;
  return next && !next.startsWith("/admin") ? next : "/staff";
}

/**
 * 스태프/관리자 로그인 폼.
 * 계정 존재 여부가 드러나지 않도록 아이디/비밀번호 오류를 구분하지 않는다.
 */
export function StaffCredentialsForm({ title, afterLoginPath, rememberKey }: Props) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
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
        // 로그인 시도 제한 (RL_LOGIN)
        setError(
          data.status === "RATE_LIMITED"
            ? "시도가 너무 잦아요. 1분 후 다시 시도해주세요."
            : "아이디 또는 비밀번호가 올바르지 않아요.",
        );
        setPending(false);
        return;
      }

      // 로그인에 성공한 아이디만 저장한다.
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
