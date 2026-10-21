import { Navigate, Route, Routes } from "react-router-dom";
import AdminCheckInsPage from "@/pages/admin-check-ins-page";
import AdminDailyPage from "@/pages/admin-daily-page";
import AdminHomePage from "@/pages/admin-home-page";
import AdminLayout from "@/pages/admin-layout";
import AdminLoginPage from "@/pages/admin-login-page";
import AdminParticipantsPage from "@/pages/admin-participants-page";
import AdminScanPage from "@/pages/admin-scan-page";
import AdminSettingsPage from "@/pages/admin-settings-page";
import AdminStatsPage from "@/pages/admin-stats-page";
import EventCompletePage from "@/pages/event-complete-page";
import EventLandingPage from "@/pages/event-landing-page";
import EventPassPage from "@/pages/event-pass-page";
import EventSchoolRequiredPage from "@/pages/event-school-required-page";
import EventSurveyPage from "@/pages/event-survey-page";
import HomePage from "@/pages/home-page";
import NotFoundPage from "@/pages/not-found-page";
import PublicSurveyPage from "@/pages/public-survey-page";
import StaffHomePage from "@/pages/staff-home-page";
import StaffLayout from "@/pages/staff-layout";
import StaffLoginPage from "@/pages/staff-login-page";
import StaffScannerPage from "@/pages/staff-scanner-page";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      {/* 고객 퍼널은 대학 커뮤니티별 불투명 링크 코드(:linkCode)를 달고 다닌다.
          코드 없이 들어오면 참여를 막고 안내만 한다. */}
      <Route path="/event/:eventSlug" element={<EventSchoolRequiredPage />} />
      <Route path="/event/:eventSlug/u/:linkCode" element={<EventLandingPage />} />
      <Route path="/event/:eventSlug/u/:linkCode/survey" element={<EventSurveyPage />} />
      <Route path="/event/:eventSlug/u/:linkCode/complete" element={<EventCompletePage />} />
      {/* 발급된 패스는 채널과 무관하다. */}
      <Route path="/event/:eventSlug/pass/:participantId" element={<EventPassPage />} />
      {/* 학교 코드·참가 등록 없이 누구나 들어와 설문 → 결과만 보는 공개 경로 */}
      {/* 언어별로 주소를 나눈다. key 로 구분해 언어를 바꾸면 처음 화면부터 새로 시작한다. */}
      <Route path="/public-survey" element={<PublicSurveyPage key="ko" lang="ko" />} />
      <Route path="/public-survey/zh" element={<PublicSurveyPage key="zh" lang="zh" />} />
      <Route path="/public-survey/ja" element={<PublicSurveyPage key="ja" lang="ja" />} />
      <Route path="/public-survey/en" element={<PublicSurveyPage key="en" lang="en" />} />
      <Route path="/staff/login" element={<StaffLoginPage />} />
      <Route path="/staff" element={<StaffHomePage />} />
      <Route path="/staff/:eventId" element={<StaffLayout />}>
        {/* 참여자/입장관리는 관리자 화면을 그대로 쓴다 (StaffLayout 이 /api/staff 로 돌려준다). */}
        <Route index element={<AdminParticipantsPage />} />
        <Route path="check-ins" element={<AdminCheckInsPage />} />
        <Route path="scan" element={<StaffScannerPage />} />
      </Route>
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminHomePage />} />
      <Route path="/admin/:eventId" element={<AdminLayout />}>
        <Route index element={<AdminStatsPage />} />
        <Route path="daily" element={<AdminDailyPage />} />
        <Route path="participants" element={<AdminParticipantsPage />} />
        <Route path="check-ins" element={<AdminCheckInsPage />} />
        <Route path="scan" element={<AdminScanPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>
      <Route path="/not-found" element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to="/not-found" replace />} />
    </Routes>
  );
}
