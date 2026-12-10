import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { ShieldCheck, KeyRound, UserPlus, Check, Ban, ArrowRight, AlertTriangle } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAdmin } from "@/lib/admin-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * The separate admin sign-up site.
 *
 * This is the ONLY place an admin account can be created. It is deliberately a
 * different page from the shop's admin sign-in, and it is gated by the owner's
 * OWNER_EMAIL + OWNER_SETUP_PASSWORD — so it is safe to leave reachable: a
 * stranger who finds it cannot mint themselves an admin without those secrets.
 *
 * Every account created here lands in `admin_registry`, which is the only table
 * the shop's admin portal authenticates against. An account that was never
 * created here cannot open the portal, because there is no row for it.
 */
export default function Registry() {
  const { user, signup } = useAdmin();
  const setupState = trpc.auth.setupState.useQuery();

  // Owner credentials — held in state only, never persisted.
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  // New admin account.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The registry list is a POST (mutation) so the owner password never travels
  // in a URL or sits in the query cache. Unlocking verifies it on the server.
  const list = trpc.auth.list.useMutation();
  const setStatus = trpc.auth.setStatus.useMutation({
    onSuccess: () => list.mutate({ ownerEmail, ownerPassword }),
  });

  async function unlock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await list.mutateAsync({ ownerEmail, ownerPassword });
      setUnlocked(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function createAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setCreated(null);

    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    if (password.length < 10) {
      setError("Use at least 10 characters.");
      return;
    }

    setBusy(true);
    try {
      await signup({ ownerEmail, ownerPassword, email, password, name: name || undefined });
      setCreated(email);
      setEmail("");
      setPassword("");
      setConfirm("");
      setName("");
      list.mutate({ ownerEmail, ownerPassword });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const configured = setupState.data?.configured ?? true;

  return (
    <main className="min-h-screen bg-secondary/40 px-5 py-12">
      <div className="mx-auto w-full max-w-2xl">
        <Link to="/" className="mb-8 flex flex-col items-center leading-none">
          <span className="font-display text-2xl text-foreground">Two O&rsquo;Clock</span>
          <span className="eyebrow mt-1.5">Admin sign-up</span>
        </Link>

        {!configured && (
          <div className="mb-6 flex items-start gap-3 rounded-sm border border-destructive/30 bg-destructive/5 px-4 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <p className="text-xs leading-relaxed text-destructive">
              Owner setup is not configured. Set <strong>OWNER_EMAIL</strong> and{" "}
              <strong>OWNER_SETUP_PASSWORD</strong> under Web Admin → Secrets before creating any
              admin account.
            </p>
          </div>
        )}

        {/* ── Step 1: unlock with the owner secrets ── */}
        {!unlocked ? (
          <div className="rounded-sm border border-border bg-card p-7 shadow-sm">
            <div className="mb-2 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-brass" />
              <h1 className="font-display text-xl text-foreground">Owner access</h1>
            </div>
            <p className="mb-6 text-xs leading-relaxed text-muted-foreground">
              This page creates admin accounts for the shop. Enter the owner credentials set in{" "}
              <span className="text-foreground">OWNER_EMAIL</span> and{" "}
              <span className="text-foreground">OWNER_SETUP_PASSWORD</span> to unlock it.
            </p>

            <form onSubmit={unlock} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="owner-email">Owner email</Label>
                <Input
                  id="owner-email"
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner-password">Owner setup password</Label>
                <Input
                  id="owner-password"
                  type="password"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  autoComplete="off"
                  required
                />
              </div>
              {error && (
                <p className="rounded-sm border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs leading-relaxed text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={!configured || busy}>
                {busy ? "Checking…" : "Unlock sign-up"}
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-muted-foreground">
              <Link to="/login" className="hover:text-foreground">
                Already have an admin account? Sign in
              </Link>
            </p>
          </div>
        ) : (
          <>
            {/* ── Step 2: create an admin account ── */}
            <div className="rounded-sm border border-border bg-card p-7 shadow-sm">
              <div className="mb-2 flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-brass" />
                <h1 className="font-display text-xl text-foreground">Create an admin account</h1>
              </div>
              <p className="mb-6 text-xs leading-relaxed text-muted-foreground">
                This account will be able to sign in at the shop&rsquo;s admin portal and change
                prices. Only accounts created here can open that portal.
              </p>

              <form onSubmit={createAccount} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Optional"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-email">Email</Label>
                  <Input
                    id="new-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="off"
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="new-password">Password</Label>
                    <Input
                      id="new-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      minLength={10}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm">Confirm password</Label>
                    <Input
                      id="confirm"
                      type="password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      autoComplete="new-password"
                      minLength={10}
                      required
                    />
                  </div>
                </div>

                {error && (
                  <p className="rounded-sm border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs leading-relaxed text-destructive">
                    {error}
                  </p>
                )}
                {created && (
                  <p className="flex items-center gap-2 rounded-sm border border-brass/40 bg-brass/5 px-3 py-2 text-xs leading-relaxed text-foreground">
                    <Check className="h-3.5 w-3.5 text-brass" />
                    <span>
                      <strong>{created}</strong> can now sign in at the admin portal.
                    </span>
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Creating…" : "Create admin account"}
                </Button>
              </form>

              {user && (
                <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Check className="h-3 w-3 text-brass" />
                  You are signed in as {user.email}.
                </p>
              )}
            </div>

            {/* ── Step 3: who has access ── */}
            <div className="mt-6 rounded-sm border border-border bg-card p-7 shadow-sm">
              <h2 className="font-display text-lg text-foreground">Who can open the admin portal</h2>
              <p className="mt-1 mb-5 text-xs leading-relaxed text-muted-foreground">
                Revoking an account blocks it immediately — the portal re-checks this list on every
                request, not just at sign-in.
              </p>

              {list.isPending && !list.data ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : list.error ? (
                <p className="rounded-sm border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                  {list.error.message}
                </p>
              ) : (list.data ?? []).length === 0 ? (
                <div className="rounded-sm border border-dashed border-border px-5 py-10 text-center">
                  <p className="font-display text-lg text-foreground">No admin accounts yet</p>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Create the first one above — until then nobody can open the admin portal.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {(list.data ?? []).map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-foreground">
                          {a.name ? `${a.name} · ` : ""}
                          {a.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {a.status === "active" ? "Active" : "Revoked"}
                          {a.lastLoginAt
                            ? ` · last signed in ${new Date(a.lastLoginAt).toLocaleDateString()}`
                            : " · never signed in"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setStatus.mutate({
                            ownerEmail,
                            ownerPassword,
                            id: a.id,
                            status: a.status === "active" ? "revoked" : "active",
                          })
                        }
                        disabled={setStatus.isPending}
                        className={cn(
                          "flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest transition-colors",
                          a.status === "active"
                            ? "border-border text-muted-foreground hover:border-destructive hover:text-destructive"
                            : "border-brass/50 text-brass hover:bg-brass/5",
                        )}
                      >
                        {a.status === "active" ? (
                          <>
                            <Ban className="h-3 w-3" /> Revoke
                          </>
                        ) : (
                          <>
                            <Check className="h-3 w-3" /> Restore
                          </>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="mt-6 text-center text-xs text-muted-foreground">
              <Link to="/login" className="inline-flex items-center gap-1.5 hover:text-foreground">
                Go to the admin portal sign-in
                <ArrowRight className="h-3 w-3" />
              </Link>
            </p>
          </>
        )}

        <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-brass" />
          Accounts created here are the only ones that can open the admin portal.
        </p>
      </div>
    </main>
  );
}
