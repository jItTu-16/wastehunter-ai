import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { Crosshair, Loader2, MapPin, Store } from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import { ROUTES } from "../constants/routes";
import { Button, Field, Input } from "../components/common/ui";
import { AuthShell } from "../components/AuthShell";

const schema = z.object({
  storeName: z.string().trim().min(2, "Store name is required"),
  ownerName: z.string().trim().min(2, "Store owner name is required"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  address: z.string().trim().min(5, "Registered address is required"),
  latitude: z.coerce.number().min(-90, "Latitude must be between -90 and 90").max(90, "Latitude must be between -90 and 90"),
  longitude: z.coerce.number().min(-180, "Longitude must be between -180 and 180").max(180, "Longitude must be between -180 and 180"),
});
type Form = z.infer<typeof schema>;

const detectLocation = () =>
  new Promise<{ latitude: number; longitude: number }>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser does not support location services."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      (error) => reject(error),
      { timeout: 10000, maximumAge: 300000 },
    );
  });

export default function Register() {
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<Form>({
    defaultValues: {
      storeName: "",
      ownerName: "",
      email: "",
      password: "",
      address: "",
      latitude: 30.3165,
      longitude: 78.0322,
    },
  });
  const { register: registerStore } = useAuth();
  const navigate = useNavigate();
  const [detecting, setDetecting] = useState(false);
  const [locationMessage, setLocationMessage] = useState(
    "Location powers nearby-NGO matching. Dehradun is pre-filled — adjust it or detect automatically.",
  );
  const [formError, setFormError] = useState("");

  const detect = async () => {
    setDetecting(true);
    setLocationMessage("Detecting your store location…");
    try {
      const location = await detectLocation();
      setValue("latitude", Number(location.latitude.toFixed(5)));
      setValue("longitude", Number(location.longitude.toFixed(5)));
      setLocationMessage("Location detected and filled in below.");
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? (error as GeolocationPositionError).code
          : undefined;
      setLocationMessage(
        code === 1
          ? "Location permission was denied. Enter your coordinates manually below."
          : code === 3
            ? "Location detection timed out. Enter coordinates manually below."
            : "Could not detect your location. Enter coordinates manually below.",
      );
    } finally {
      setDetecting(false);
    }
  };

  const submit = async (data: Form) => {
    const parsed = schema.safeParse(data);
    setFormError("");
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof Form;
        setError(field, { message: issue.message });
      });
      return;
    }
    try {
      await registerStore(parsed.data);
      navigate(ROUTES.dashboard);
    } catch {
      setFormError("Unable to create your account. This email may already be registered.");
    }
  };

  return (
    <AuthShell mode="register">
      <form className="mt-7 space-y-4" onSubmit={handleSubmit(submit)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Store name" error={errors.storeName?.message}>
            <Input placeholder="Green Basket" {...register("storeName")} />
          </Field>
          <Field label="Owner name" error={errors.ownerName?.message}>
            <Input placeholder="Jitendra Singh" {...register("ownerName")} />
          </Field>
        </div>

        <Field label="Email" error={errors.email?.message}>
          <Input autoComplete="email" placeholder="you@store.com" {...register("email")} />
        </Field>
        <Field
          label="Password"
          error={errors.password?.message}
          hint="Minimum 8 characters."
        >
          <Input
            autoComplete="new-password"
            placeholder="Choose a password"
            type="password"
            {...register("password")}
          />
        </Field>
        <Field label="Registered address" error={errors.address?.message}>
          <Input placeholder="Rajpur Road, Dehradun" {...register("address")} />
        </Field>

        <div className="rounded-xl border border-hairline bg-night/60 p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet/20 text-lime-accent">
              <MapPin size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white">Store location</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{locationMessage}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label="Latitude" error={errors.latitude?.message}>
              <Input step="any" type="number" {...register("latitude")} />
            </Field>
            <Field label="Longitude" error={errors.longitude?.message}>
              <Input step="any" type="number" {...register("longitude")} />
            </Field>
          </div>

          <Button
            className="mt-3 w-full"
            disabled={detecting}
            onClick={detect}
            size="sm"
            variant="secondary"
          >
            {detecting ? <Loader2 className="animate-spin" size={14} /> : <Crosshair size={14} />}
            {detecting ? "Detecting…" : "Use my current location"}
          </Button>
        </div>

        {formError && (
          <p className="rounded-lg border border-pink-accent/40 bg-pink-accent/10 p-3 text-sm text-pink-accent">
            {formError}
          </p>
        )}

        <Button className="w-full" size="lg" type="submit">
          <Store size={16} />
          Create store account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already registered?{" "}
        <Link className="link-underline" to={ROUTES.login}>
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
