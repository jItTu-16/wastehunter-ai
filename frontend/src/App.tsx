import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import DashboardPage from "./pages/Dashboard";
import InventoryPage from "./pages/Inventory";
import SuggestionsPage from "./pages/Suggestions";
import { ActiveDonationsPage, HistoryPage } from "./pages/Donations";
import { EmailDetailPage, EmailLogsPage } from "./pages/Emails";
import NotificationsPage from "./pages/Notifications";
import NgosPage from "./pages/Ngos";
import ProfilePage from "./pages/Profile";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Landing from "./pages/Landing";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

const protectedRoutes = [
  ["/", DashboardPage],
  ["/inventory", InventoryPage],
  ["/suggestions", SuggestionsPage],
  ["/emails", EmailLogsPage],
  ["/emails/:id", EmailDetailPage],
  ["/active", ActiveDonationsPage],
  ["/history", HistoryPage],
  ["/notifications", NotificationsPage],
  ["/ngos", NgosPage],
  ["/profile", ProfilePage],
] as const;

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/welcome" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        {protectedRoutes.map(([path, Page]) => (
          <Route
            key={path}
            path={path}
            element={
              <ProtectedRoute>
                <MainLayout>
                  <Page />
                </MainLayout>
              </ProtectedRoute>
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
