import type { PropsWithChildren } from "react";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { ROUTES } from "../../constants/routes";

export default function ProtectedRoute({ children }: PropsWithChildren) {
  const { isAuthenticated, loading } = useAuth();
  if (loading)
    return (
      <div className="grid min-h-screen place-items-center bg-night text-muted">
        <span className="flex items-center gap-2 text-sm">
          <Loader2 className="animate-spin text-lime-accent" size={16} /> Checking your session…
        </span>
      </div>
    );
  return isAuthenticated ? <>{children}</> : <Navigate to={ROUTES.login} replace />;
}
