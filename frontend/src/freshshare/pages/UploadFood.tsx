import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, MapPinned } from "lucide-react";

import { FreshnessBadge } from "@/components/donation/FreshnessBadge";
import { UploadDropzone } from "@/components/donation/UploadDropzone";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { useCreateDonation } from "@/hooks/queries";
import { extractErrorMessage } from "@/services/api/axiosClient";
import { formatHours } from "@/lib/utils";
import { uploadFoodSchema, type UploadFoodFormValues } from "@/lib/validators";
import type { DonationCreateResult } from "@/types";

export function UploadFood() {
  const navigate = useNavigate();
  const createDonation = useCreateDonation();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [result, setResult] = useState<DonationCreateResult | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UploadFoodFormValues>({ resolver: zodResolver(uploadFoodSchema) });

  const onSubmit = async (values: UploadFoodFormValues) => {
    setServerError(null);
    setImageError(null);

    if (!imageFile) {
      setImageError("Please add a photo of the food.");
      return;
    }

    try {
      const donation = await createDonation.mutateAsync({ payload: values, image: imageFile });
      setResult(donation);
    } catch (error) {
      setServerError(extractErrorMessage(error));
    }
  };

  if (result) {
    return (
      <div className="mx-auto max-w-lg">
        <Card>
          <CardHeader>
            <CardTitle>
              {result.status === "rejected" ? "This donation was not accepted" : "Donation listed successfully"}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">AI freshness assessment</span>
              <FreshnessBadge label={result.freshness_label} />
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500 dark:text-gray-400">Freshness score</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">{result.freshness_score}/100</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Confidence</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                  {Math.round(result.confidence_score * 100)}%
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Est. safe window</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                  {formatHours(result.estimated_safe_hours)}
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Nearby NGOs matched</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">{result.matched_ngo_count}</p>
              </div>
            </div>

            {result.status === "rejected" ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Our freshness check couldn't recommend this item for donation. It's saved to your history but
                wasn't sent to any NGOs.
              </p>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link to={`/donations/${result.id}`} className="flex-1">
                  <Button className="w-full">
                    View donation
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/ngos/nearby" state={{ donationId: result.id }} className="flex-1">
                  <Button variant="secondary" className="w-full">
                    <MapPinned className="h-4 w-4" />
                    View matched NGOs
                  </Button>
                </Link>
              </div>
            )}

            <Button variant="ghost" onClick={() => navigate("/dashboard")}>
              Back to dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Donate surplus food</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Upload a clear photo — our AI checks freshness before it's listed for NGOs.
        </p>
      </div>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
        <UploadDropzone onFileSelected={setImageFile} error={imageError ?? undefined} />

        <div>
          <Label htmlFor="food_name">Food name</Label>
          <Input id="food_name" error={errors.food_name?.message} {...register("food_name")} />
          <FieldError message={errors.food_name?.message} />
        </div>

        <div>
          <Label htmlFor="description">Description (optional)</Label>
          <Textarea id="description" rows={3} {...register("description")} />
        </div>

        <div>
          <Label htmlFor="quantity_servings">Quantity (servings)</Label>
          <Input
            id="quantity_servings"
            type="number"
            error={errors.quantity_servings?.message}
            {...register("quantity_servings", { valueAsNumber: true })}
          />
          <FieldError message={errors.quantity_servings?.message} />
        </div>

        {serverError && <p className="text-sm text-red-600 dark:text-red-400">{serverError}</p>}

        <Button type="submit" isLoading={isSubmitting} className="mt-2">
          {isSubmitting ? "Analyzing freshness..." : "Submit donation"}
        </Button>
      </form>
    </div>
  );
}
