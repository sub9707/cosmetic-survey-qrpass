import { Navigate } from "react-router-dom";
import { EVENT } from "@/lib/data/event";
import { ROUTES } from "@/lib/constants";

// 단일 행사 — 루트로 오면 행사 랜딩으로 바로 이동한다.
export default function HomePage() {
  return <Navigate to={ROUTES.event(EVENT.slug)} replace />;
}
