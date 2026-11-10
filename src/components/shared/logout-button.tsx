import { LogOut } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

/** 세션을 지우고 로그인 화면으로 보내는 로그아웃 버튼 */
export function LogoutButton({ redirectTo }: { redirectTo: string }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  async function logout() {
    setLoading(true);
    try {
      await fetch("/api/auth/staff-logout", { method: "POST" });
    } catch {
      // 요청이 실패해도 로그인 화면으로 보낸다.
    }
    navigate(redirectTo, { replace: true });
  }

  return (
    <Button variant="outline" size="sm" onClick={logout} disabled={loading}>
      <LogOut />
      로그아웃
    </Button>
  );
}
