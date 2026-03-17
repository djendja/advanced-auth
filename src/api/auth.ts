import type { LoginCredentials, RegisterData, User } from "../types/auth";
import { api } from "./axios";

export async function loginAPI(credentials: LoginCredentials): Promise<User> {
    const { data } = await api.post<{user: User}>('/login', credentials);
    return data.user;
}

export async function registerAPI(userData: RegisterData): Promise<User> {
  const { data } = await api.post<{ user: User }>("/register", userData);
  return data.user;
}

export async function logoutAPI(): Promise<void> {
  await api.post("/logout");
}

export async function getCurrentUser(): Promise<User> {
  const { data } = await api.get<User>("/me");
  return data;
}

export async function refreshToken(): Promise<void> {
  await api.post("/refresh");
}
