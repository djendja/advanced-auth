/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import {
  type AuthContextValue,
  type LoginCredentials,
  type RegisterData,
} from "../types/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCurrentUser, loginAPI, logoutAPI, registerAPI } from "../api/auth";

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data: user, isLoading } = useQuery({
    queryKey: ["auth", "user"],
    queryFn: getCurrentUser,
    retry: false,
  });

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      setError(null);

      try {
        const user = await loginAPI(credentials);
        queryClient.setQueryData(["auth", "user"], user);
      } catch (err: any) {
        const message = err.response.data.error || "Login failed";
        setError(message);
        throw err;
      }
    },
    [queryClient],
  );

  const register = useCallback(
    async (userData: RegisterData) => {
      setError(null);

      try {
        const user = await registerAPI(userData);
        queryClient.setQueryData(["auth", "user"], user);
      } catch (err: any) {
        const message = err.response.data.error || "Registration failed";
        setError(message);
        throw err;
      }
    },
    [queryClient],
  );

    const logout = useCallback(
    async () => {
      try {
        await logoutAPI();
        queryClient.setQueryData(["auth", "user"], null);

        queryClient.clear();

      } catch (err: any) {
       console.error("Logout failed", err)
      }
    },
    [queryClient],
  );

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider
      value={{ user: user ?? null, isLoading, error, login, register, logout, clearError }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
