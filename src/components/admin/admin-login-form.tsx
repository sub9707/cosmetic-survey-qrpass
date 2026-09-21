import { StaffCredentialsForm } from "@/components/shared/staff-credentials-form";
import { ROUTES } from "@/lib/constants";

export function AdminLoginForm() {
  return <StaffCredentialsForm title="관리자 로그인" afterLoginPath={ROUTES.admin} rememberKey="qr-pass:username:admin" />;
}
