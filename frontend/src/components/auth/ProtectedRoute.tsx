import type {PropsWithChildren} from "react";import {Navigate} from "react-router-dom";import {useAuth} from "../../contexts/AuthContext";import {ROUTES} from "../../constants/routes";
export default function ProtectedRoute({children}:PropsWithChildren){const {isAuthenticated,loading}=useAuth();if(loading)return null;return isAuthenticated?<>{children}</>:<Navigate to={ROUTES.login} replace/>}
