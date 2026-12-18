import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AuthLayout } from "@/layouts/AuthLayout";
import { MainLayout } from "@/layouts/MainLayout";
import { Landing } from "@/pages/Landing";
import { Login } from "@/pages/Login";
import { NotFound } from "@/pages/NotFound";
import { Register } from "@/pages/Register";

const Dashboard = lazy(() => import("@/pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const DonationDetails = lazy(() =>
  import("@/pages/DonationDetails").then((m) => ({ default: m.DonationDetails })),
);
const NearbyNgos = lazy(() => import("@/pages/NearbyNgos").then((m) => ({ default: m.NearbyNgos })));
const PickupTracking = lazy(() =>
  import("@/pages/PickupTracking").then((m) => ({ default: m.PickupTracking })),
);
const UploadFood = lazy(() => import("@/pages/UploadFood").then((m) => ({ default: m.UploadFood })));

export function AppRoutes() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Landing />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/donations/new"
            element={
              <ProtectedRoute allowedRoles={["donor"]}>
                <UploadFood />
              </ProtectedRoute>
            }
          />
          <Route
            path="/donations/:id"
            element={
              <ProtectedRoute>
                <DonationDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ngos/nearby"
            element={
              <ProtectedRoute allowedRoles={["donor"]}>
                <NearbyNgos />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pickups"
            element={
              <ProtectedRoute allowedRoles={["ngo"]}>
                <PickupTracking />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Route>

        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
