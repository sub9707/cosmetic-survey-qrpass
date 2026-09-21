import { StaffCredentialsForm } from "@/components/shared/staff-credentials-form";

export function StaffLoginForm() {
  return <StaffCredentialsForm title="직원 로그인" afterLoginPath="/staff" rememberKey="qr-pass:username:staff" />;
}
