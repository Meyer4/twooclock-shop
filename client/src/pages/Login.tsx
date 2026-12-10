import { useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import { Lock, ShieldCheck, ArrowRight } from "lucide-react";
import { useAdmin } from "@/lib/admin-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Admin sign-in for the shop.
 *
 * There is NO sign-up here. Accounts are created on the separate admin sign-up
 * site (/registry), which is gated by the owner's OWNER_EMAIL +
 * OWNER_SETUP_PASSWORD. This page only authenticates against `admin_registry`,
 * so an email that was never registered there is refused by the server.
 */
export default function Login() {
  const { login, user } = useAdmin();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Redirect to="/admin" />;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-secondary/40 px-5 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex flex-col items-center leading-none">
          <span className="font-display text-2xl text-foreground">Two O&rsquo;Clock</span>
          <span className="eyebrow mt-1.5">Watch Store</span>
        </Link>

        <div className="rounded-sm border border-border bg-card p-7 shadow-sm">
          <div className="mb-6 flex items-center gap-2">
            <Lock className="h-4 w-4 text-brass" />
            <h1 className="font-display text-xl text-foreground">Admin sign-in</h1>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            {error && (
              <p className="rounded-sm border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs leading-relaxed text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="mt-6 border-t border-border pt-5">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Only accounts created on the admin sign-up site can open this portal. There is no
              public sign-up here.
            </p>
            <Link
              to="/registry"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-brass underline-offset-2 hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin sign-up site
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            &larr; Back to the shop
          </Link>
        </p>
      </div>
    </main>
  );
}
