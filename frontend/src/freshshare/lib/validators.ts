import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

const baseRegisterFields = {
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  full_name: z.string().min(1, "Full name is required."),
  phone: z.string().min(6, "Enter a valid phone number."),
  address_line: z.string().min(1, "Address is required."),
  latitude: z.number({ invalid_type_error: "Location is required." }),
  longitude: z.number({ invalid_type_error: "Location is required." }),
};

export const donorRegisterSchema = z.object({
  role: z.literal("donor"),
  ...baseRegisterFields,
  organization_name: z.string().optional(),
});

export const ngoRegisterSchema = z.object({
  role: z.literal("ngo"),
  ...baseRegisterFields,
  organization_name: z.string().min(1, "Organization name is required."),
  registration_number: z.string().min(1, "Registration number is required."),
  service_radius_km: z.number().positive("Must be greater than 0."),
  daily_capacity_kg: z.number().positive("Must be greater than 0."),
});

export const registerSchema = z.discriminatedUnion("role", [donorRegisterSchema, ngoRegisterSchema]);

export type DonorRegisterFormValues = z.infer<typeof donorRegisterSchema>;
export type NgoRegisterFormValues = z.infer<typeof ngoRegisterSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;

export const uploadFoodSchema = z.object({
  food_name: z.string().min(1, "Food name is required."),
  description: z.string().optional(),
  quantity_servings: z
    .number({ invalid_type_error: "Enter the number of servings." })
    .int()
    .positive("Must be at least 1 serving."),
});

export type UploadFoodFormValues = z.infer<typeof uploadFoodSchema>;
