import type { ReactNode } from "react";
import { Redirect } from "wouter";
import { useAdmin } from "@/lib/admin-auth";

// Route guard for the admin portal. Redirects to /login when there is no live
// registry admin. This is a convenience, NOT the security boundary — every
// admin procedure re-checks the registry row server-side, so bypassing this
// component gets a caller nothing but a page full of 401s.
export default function AdminProtected({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAdmin();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="eyebrow text-muted-foreground">Checking access…</p>
      </div>
    );
  }
  if (!user) return <Redirect to="/login" />;
  return <>{children}</>;
}
