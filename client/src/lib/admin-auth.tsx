import { createContext, useContext, useMemo, type ReactNode } from "react";
import { trpc } from "@/_core/trpc";
import { requestStorageAccessIfEmbedded } from "@/_core/storage-access";

// Frontend admin-auth seam. Wraps the tRPC auth router so pages consume a single
// `useAdmin()` — they never see the session mechanism (cookie/JWT).
//
// This is the ADMIN identity, not a shop-customer identity: it is backed by
// `admin_registry` on the server, so `user` is non-null only for an account the
// owner created on the sign-up site.
//
// Lives in lib/ rather than _core/ on purpose: _core is the platform's, and the
// admin registry is this app's own business logic.
export type AdminUser = { id: string; email: string; name: string | null };

interface AdminAuthContextValue {
  user: AdminUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (input: {
    ownerEmail: string;
    ownerPassword: string;
    email: string;
    password: string;
    name?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery();
  const loginM = trpc.auth.login.useMutation();
  const createAdminM = trpc.auth.createAdmin.useMutation();
  const logoutM = trpc.auth.logout.useMutation();

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      user: (me.data as AdminUser | null) ?? null,
      isLoading: me.isLoading,
      login: async (email, password) => {
        await requestStorageAccessIfEmbedded();
        await loginM.mutateAsync({ email, password });
        await utils.auth.me.invalidate();
      },
      signup: async (input) => {
        await requestStorageAccessIfEmbedded();
        await createAdminM.mutateAsync(input);
        await utils.auth.me.invalidate();
      },
      logout: async () => {
        await requestStorageAccessIfEmbedded();
        await logoutM.mutateAsync();
        await utils.auth.me.invalidate();
      },
    }),
    [me.data, me.isLoading, loginM, createAdminM, logoutM, utils],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdmin(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdmin must be used within <AdminAuthProvider>");
  return ctx;
}
