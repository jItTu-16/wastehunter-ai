import { HashRouter } from "react-router-dom";

import { AppRoutes } from "@/routes/AppRoutes";

export function App() {
  // Hash routing keeps the FreshShare flow self-contained inside the unified
  // single-page frontend (served from /freshshare.html) without server rewrites.
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}
