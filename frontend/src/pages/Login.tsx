import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import { ROUTES } from "../constants/routes";
import { Button, Field, Input } from "../components/common/ui";
import { AuthShell } from "../components/AuthShell";
import { API_BASE_URL } from "../services/api/axiosClient";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
type Form = z.infer<typeof schema>;

const DEMO_EMAIL = "demo@wastehunter.app";
const DEMO_PASSWORD = "demo1234";

const loginError = (error: unknown, demo: boolean) => {
  if (axios.isAxiosError(error) && !error.response) {
    return `Cannot reach the API at ${API_BASE_URL}. Start the backend, then try again.`;
  }
  if (demo) {
    return "The demo store is not available in this database. Restart the API to reseed it.";
  }
  return "Unable to sign in. Check your email and password, then try again.";
};

export default function Login() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Form>({ defaultValues: { email: "", password: "" } });
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"form" | "demo" | null>(null);

  const submit = async (data: Form) => {
    if (!schema.safeParse(data).success) return;
    setError("");
    setBusy("form");
    try {
      await login(data.email, data.password);
      navigate(ROUTES.dashboard);
    } catch (err) {
      setError(loginError(err, data.email.trim().toLowerCase() === DEMO_EMAIL));
    } finally {
      setBusy(null);
    }
  };

  const demo = async () => {
    setError("");
    setBusy("demo");
    try {
      await login(DEMO_EMAIL, DEMO_PASSWORD);
      navigate(ROUTES.dashboard);
    } catch (err) {
      setError(loginError(err, true));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuthShell mode="login">
      <form className="mt-7 space-y-4" onSubmit={handleSubmit(submit)}>
        <Field label="Email" error={errors.email?.message}>
          <Input autoComplete="email" placeholder="you@store.com" {...register("email")} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <Input
            autoComplete="current-password"
            placeholder="At least 8 characters"
            type="password"
            {...register("password")}
          />
        </Field>

        {error && (
          <p className="rounded-lg border border-pink-accent/40 bg-pink-accent/10 p-3 text-sm text-pink-accent">
            {error}
          </p>
        )}

        <Button className="w-full" disabled={busy !== null} size="lg" type="submit">
          {busy === "form" ? (
            <Loader2 className="animate-spin" size={16} />
          ) : (
            <ArrowRight size={16} />
          )}
          Sign in
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-muted/60">
        <span className="h-px flex-1 bg-hairline" />
        or explore
        <span className="h-px flex-1 bg-hairline" />
      </div>

      <Button
        className="w-full"
        disabled={busy !== null}
        onClick={demo}
        size="lg"
        variant="secondary"
      >
        {busy === "demo" ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
        Open demo store
      </Button>
      <p className="mt-3 font-mono text-[11px] text-muted/70">
        demo@wastehunter.app · demo1234
      </p>

      <p className="mt-6 text-center text-sm text-muted">
        New here?{" "}
        <Link className="link-underline" to={ROUTES.register}>
          Register your store
        </Link>
      </p>
    </AuthShell>
  );
}
