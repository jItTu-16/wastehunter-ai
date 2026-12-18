import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { LocateFixed } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { extractErrorMessage } from "@/services/api/axiosClient";
import { useAuth } from "@/hooks/useAuth";
import { useGeolocation } from "@/hooks/useGeolocation";
import { registerSchema, type RegisterFormValues } from "@/lib/validators";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

export function Register() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const geolocation = useGeolocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>("donor");

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: "donor" } as Partial<RegisterFormValues>,
  });

  useEffect(() => {
    setValue("role", role);
  }, [role, setValue]);

  useEffect(() => {
    if (geolocation.latitude !== null && geolocation.longitude !== null) {
      setValue("latitude", geolocation.latitude);
      setValue("longitude", geolocation.longitude);
    }
  }, [geolocation.latitude, geolocation.longitude, setValue]);

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerUser(values);
      navigate("/dashboard");
    } catch (error) {
      setServerError(extractErrorMessage(error));
    }
  };

  const fieldErrors = errors as Record<string, { message?: string } | undefined>;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Create your account</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Join as a food donor or a receiving NGO.</p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
        {(["donor", "ngo"] as UserRole[]).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setRole(option)}
            className={cn(
              "rounded-md py-2 text-sm font-medium capitalize transition-colors",
              role === option
                ? "bg-white text-brand-700 shadow-sm dark:bg-gray-900 dark:text-brand-400"
                : "text-gray-500 dark:text-gray-400",
            )}
          >
            {option === "donor" ? "Donor" : "NGO"}
          </button>
        ))}
      </div>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="full_name">Full name</Label>
            <Input id="full_name" error={fieldErrors.full_name?.message} {...register("full_name")} />
            <FieldError message={fieldErrors.full_name?.message} />
          </div>
          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" error={fieldErrors.phone?.message} {...register("phone")} />
            <FieldError message={fieldErrors.phone?.message} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" error={fieldErrors.email?.message} {...register("email")} />
            <FieldError message={fieldErrors.email?.message} />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" error={fieldErrors.password?.message} {...register("password")} />
            <FieldError message={fieldErrors.password?.message} />
          </div>
        </div>

        <div>
          <Label htmlFor="organization_name">
            {role === "ngo" ? "Organization name" : "Organization name (optional)"}
          </Label>
          <Input
            id="organization_name"
            error={fieldErrors.organization_name?.message}
            {...register("organization_name")}
          />
          <FieldError message={fieldErrors.organization_name?.message} />
        </div>

        {role === "ngo" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="registration_number">Registration number</Label>
              <Input
                id="registration_number"
                error={fieldErrors.registration_number?.message}
                {...register("registration_number")}
              />
              <FieldError message={fieldErrors.registration_number?.message} />
            </div>
            <div />
            <div>
              <Label htmlFor="service_radius_km">Service radius (km)</Label>
              <Input
                id="service_radius_km"
                type="number"
                step="0.1"
                error={fieldErrors.service_radius_km?.message}
                {...register("service_radius_km", { valueAsNumber: true })}
              />
              <FieldError message={fieldErrors.service_radius_km?.message} />
            </div>
            <div>
              <Label htmlFor="daily_capacity_kg">Daily capacity (kg)</Label>
              <Input
                id="daily_capacity_kg"
                type="number"
                step="0.1"
                error={fieldErrors.daily_capacity_kg?.message}
                {...register("daily_capacity_kg", { valueAsNumber: true })}
              />
              <FieldError message={fieldErrors.daily_capacity_kg?.message} />
            </div>
          </div>
        )}

        <div>
          <Label htmlFor="address_line">Address</Label>
          <Textarea id="address_line" rows={2} error={fieldErrors.address_line?.message} {...register("address_line")} />
          <FieldError message={fieldErrors.address_line?.message} />
        </div>

        <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-800">
          <span className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
            <LocateFixed className="h-4 w-4" />
            {geolocation.status === "success"
              ? `Location detected (${geolocation.latitude?.toFixed(3)}, ${geolocation.longitude?.toFixed(3)})`
              : geolocation.status === "loading"
                ? "Detecting your location..."
                : "Using default location — allow location access for accuracy"}
          </span>
        </div>

        {serverError && <p className="text-sm text-red-600 dark:text-red-400">{serverError}</p>}

        <Button type="submit" isLoading={isSubmitting} className="mt-2">
          Create account
        </Button>
      </form>

      <p className="text-center text-sm text-gray-500 dark:text-gray-400">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-brand-700 dark:text-brand-400">
          Log in
        </Link>
      </p>
    </div>
  );
}
