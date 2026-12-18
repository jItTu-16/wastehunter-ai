import { axiosClient } from "@/services/api/axiosClient";
import type { AuthResponse, Me } from "@/types";
import type { LoginFormValues } from "@/lib/validators";
import type { RegisterFormValues } from "@/lib/validators";

export const authApi = {
  async register(payload: RegisterFormValues): Promise<AuthResponse> {
    const { data } = await axiosClient.post<AuthResponse>("/auth/register", payload);
    return data;
  },

  async login(payload: LoginFormValues): Promise<AuthResponse> {
    const { data } = await axiosClient.post<AuthResponse>("/auth/login", payload);
    return data;
  },

  async me(): Promise<Me> {
    const { data } = await axiosClient.get<Me>("/users/me");
    return data;
  },
};
