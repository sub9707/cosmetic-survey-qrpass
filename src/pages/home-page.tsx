import { Navigate } from "react-router-dom";
import { EVENT } from "@/lib/data/event";
import { ROUTES } from "@/lib/constants";

export default function HomePage() {
  return <Navigate to={ROUTES.event(EVENT.slug)} replace />;
}
