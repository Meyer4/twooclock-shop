import { useState } from "react";
import { useLocation } from "wouter";
import {
  LogOut,
  Package,
  Settings as SettingsIcon,
  Plus,
  Trash2,
  ExternalLink,
  Check,
  Pencil,
  X,
  ShieldCheck,
  LayoutDashboard,
  ShoppingBag,
  FileText,
  ChevronDown,
} from "lucide-react";
import { stockStatus, totalStock } from "@shared/stock";
import { trpc } from "@/_core/trpc";
import { useAdmin } from "@/lib/admin-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhotoUploader } from "@/components/PhotoUploader";
import { cn } from "@/lib/utils";
import { formatPrice, productColors, type Product, type Settings } from "@/lib/shop";
import { OverviewTab } from "./admin/OverviewTab";
import { OrdersTab } from "./admin/OrdersTab";
import { ContentTab } from "./admin/ContentTab";
import { ProductManager } from "./admin/ProductManager";

type Tab = "overview" | "orders" | "products" | "content" | "settings";

export default function Admin() {
  const { user, logout } = useAdmin();
  const [, navigate] = useLocation();
  const [tab, setTab] = useState<Tab>("overview");

  async function onLogout() {
    await logout();
    navigate("/");
  }

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="font-display text-lg text-foreground">Twoclock</span>
            <span className="rounded-sm bg-brass/10 px-2 py-0.5 text-[0.6rem] font-medium uppercase tracking-widest text-brass">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/"
              className="hidden items-center gap-1.5 rounded-sm border border-border px-3 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:border-brass hover:text-foreground sm:flex"
            >
              <ExternalLink className="h-3 w-3" />
              View shop
            </a>
            <Button variant="outline" size="sm" onClick={onLogout}>
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-brass" />
          <span>
            Signed in as <span className="text-foreground">{user?.email}</span>
          </span>
          <span className="text-border">·</span>
          <span>verified against the admin registry</span>
        </div>

        <div className="mt-6 flex gap-1 overflow-x-auto border-b border-border">
          {(
            [
              ["overview", "Overview", LayoutDashboard],
              ["orders", "Orders", ShoppingBag],
              ["products", "Catalogue & stock", Package],
              ["content", "Pages & reviews", FileText],
              ["settings", "Shop details", SettingsIcon],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-medium uppercase tracking-widest transition-colors",
                tab === key
                  ? "border-brass text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="mt-8">
          {tab === "overview" && (
            <OverviewTab onOpenOrders={() => setTab("orders")} onOpenProducts={() => setTab("products")} />
          )}
          {tab === "orders" && <OrdersTab />}
          {tab === "products" && <ProductsTab />}
          {tab === "content" && <ContentTab />}
          {tab === "settings" && <SettingsTab />}
        </div>
      </div>
    </div>
  );
}

// ── Catalogue & prices ────────────────────────────────────────────────────────

function ProductsTab() {
  const utils = trpc.useUtils();
  const products = trpc.products.list.useQuery();
  const remove = trpc.products.remove.useMutation({ onSuccess: () => utils.products.list.invalidate() });
  const create = trpc.products.create.useMutation({
    onSuccess: () => {
      utils.products.list.invalidate();
      utils.products.featured.invalidate();
      setOpen(false);
      reset();
    },
  });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    collection: "watch" as "watch" | "shoe" | "accessory",
    subtitle: "",
    price: "",
    description: "",
    imageUrl: "",
  });

  function reset() {
    setForm({ name: "", slug: "", collection: "watch", subtitle: "", price: "", description: "", imageUrl: "" });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const raw = form.price.replace(/[^\d.]/g, "");
    const priceCents = raw ? Math.round(Number(raw) * 100) : null;
    if (!form.name.trim()) return;
    if (priceCents !== null && (!Number.isFinite(priceCents) || priceCents <= 0)) return;
    create.mutate({
      name: form.name.trim(),
      slug: form.slug.trim() || form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      collection: form.collection,
      subtitle: form.subtitle.trim() || null,
      priceCents,
      description: form.description.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
    });
  }

  const list = (products.data ?? []) as Product[];
  const priced = list.filter((p) => p.priceCents !== null).length;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {list.length} {list.length === 1 ? "piece" : "pieces"} · {priced} priced ·{" "}
          {list.length - priced} ask for price
        </p>
        <Button size="sm" onClick={() => setOpen((v) => !v)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          {open ? "Cancel" : "Add piece"}
        </Button>
      </div>

      {open && (
        <form onSubmit={submit} className="mb-8 grid gap-4 rounded-sm border border-border bg-card p-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="p-name">Name</Label>
            <Input id="p-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-slug">Slug (URL)</Label>
            <Input
              id="p-slug"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="auto from name"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-collection">Collection</Label>
            <select
              id="p-collection"
              value={form.collection}
              onChange={(e) => setForm({ ...form, collection: e.target.value as typeof form.collection })}
              className="flex h-9 w-full rounded-sm border border-input bg-transparent px-3 py-1 text-sm"
            >
              <option value="watch">Watch</option>
              <option value="shoe">Sneaker</option>
              <option value="accessory">Accessory</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-price">Price (MK) — leave blank for “ask us”</Label>
            <Input
              id="p-price"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder="99800"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="p-subtitle">Subtitle</Label>
            <Input
              id="p-subtitle"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              placeholder="Luxury automatic · 40 mm"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="p-image">Image URL</Label>
            <Input
              id="p-image"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              placeholder="Add a photo below, or paste an image link"
            />
            <PhotoUploader label="Choose photo from your phone" onUploaded={(url) => setForm((prev) => ({ ...prev, imageUrl: url }))} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="p-desc">Description</Label>
            <textarea
              id="p-desc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="w-full rounded-sm border border-input bg-transparent px-3 py-2 text-sm"
            />
          </div>
          {create.error && (
            <p className="text-xs text-destructive sm:col-span-2">{create.error.message}</p>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Saving…" : "Save piece"}
            </Button>
          </div>
        </form>
      )}

      {products.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : list.length === 0 ? (
        <div className="rounded-sm border border-dashed border-border px-6 py-16 text-center">
          <p className="font-display text-xl text-foreground">No pieces yet</p>
          <p className="mt-2 text-sm text-muted-foreground">Add your first piece to start the catalogue.</p>
        </div>
      ) : (
        <div className="divide-y divide-border rounded-sm border border-border bg-card">
          {list.map((p) => (
            <ProductRow key={p.id} product={p} onDelete={() => remove.mutate({ id: p.id })} />
          ))}
        </div>
      )}
    </div>
  );
}

/** One catalogue row with an inline price editor.
 *
 *  The price is the thing the owner changes most, so it is editable in place
 *  rather than behind a full edit form. Saving calls `products.setPrice`, which
 *  touches ONLY the price column — a typo elsewhere cannot ride along. */
function ProductRow({ product, onDelete }: { product: Product; onDelete: () => void }) {
  const utils = trpc.useUtils();
  const setPrice = trpc.products.setPrice.useMutation({
    onSuccess: () => {
      utils.products.list.invalidate();
      utils.products.featured.invalidate();
      setEditing(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const [editing, setEditing] = useState(false);
  const [managing, setManaging] = useState(false);
  const [saved, setSaved] = useState(false);
  const stock = stockStatus(product);
  const [draft, setDraft] = useState(
    product.priceCents !== null ? String(Math.round(product.priceCents / 100)) : "",
  );

  function save() {
    const raw = draft.replace(/[^\d.]/g, "");
    if (raw === "") {
      setPrice.mutate({ id: product.id, priceCents: null });
      return;
    }
    const cents = Math.round(Number(raw) * 100);
    if (!Number.isFinite(cents) || cents < 0) return;
    setPrice.mutate({ id: product.id, priceCents: cents });
  }

  return (
    <div>
    <div className="flex flex-wrap items-center gap-3 p-3">
      <div className="product-frame h-14 w-14 shrink-0 overflow-hidden rounded-sm">
        {product.imageUrl && <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-foreground">{product.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {product.collection}
          {productColors(product).length > 0 && ` · ${productColors(product).length} colours`}
          {" · "}
          <span
            className={cn(
              (product.soldOut || stock === "out") && "text-destructive",
              !product.soldOut && stock === "low" && "text-brass",
            )}
          >
            {product.soldOut || stock === "out"
              ? "sold out"
              : stock === "untracked"
                ? "stock not counted"
                : `${totalStock(product)} in stock`}
          </span>
        </p>
      </div>

      {editing ? (
        <div className="flex items-center gap-1.5">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") setEditing(false);
            }}
            placeholder="blank = ask us"
            className="h-8 w-28 text-sm tabular-nums"
            autoFocus
          />
          <button
            type="button"
            onClick={save}
            disabled={setPrice.isPending}
            aria-label="Save price"
            className="rounded-sm p-1.5 text-brass transition-colors hover:bg-brass/10"
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            aria-label="Cancel"
            className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(product.priceCents !== null ? String(Math.round(product.priceCents / 100)) : "");
            setEditing(true);
          }}
          className={cn(
            "group flex items-center gap-1.5 rounded-sm border border-transparent px-2 py-1 text-sm tabular-nums transition-colors hover:border-border",
            product.priceCents === null ? "text-muted-foreground italic" : "text-foreground",
          )}
          title="Click to change the price"
        >
          {formatPrice(product.priceCents, product.currency)}
          <Pencil className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
        </button>
      )}

      {saved && <span className="text-xs text-brass">Saved</span>}
      {setPrice.error && <span className="text-xs text-destructive">{setPrice.error.message}</span>}

      <button
        type="button"
        onClick={() => setManaging((v) => !v)}
        aria-expanded={managing}
        className="flex items-center gap-1 rounded-sm border border-border px-2.5 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:border-brass hover:text-foreground"
      >
        Manage
        <ChevronDown className={cn("h-3 w-3 transition-transform", managing && "rotate-180")} />
      </button>

      <button
        type="button"
        onClick={() => {
          if (window.confirm(`Delete ${product.name}? This cannot be undone.`)) onDelete();
        }}
        aria-label={`Delete ${product.name}`}
        className="rounded-sm p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
    {managing && <ProductManager product={product} />}
    </div>
  );
}

// ── Shop details ──────────────────────────────────────────────────────────────

function SettingsTab() {
  const utils = trpc.useUtils();
  const settings = trpc.settings.get.useQuery();
  const update = trpc.settings.update.useMutation({
    onSuccess: () => {
      utils.settings.get.invalidate();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });

  const s = settings.data as Settings | null | undefined;
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  // Seed the form from the loaded row, once.
  const value = (key: keyof Settings) =>
    form[key] ?? ((s?.[key] as string | null | undefined) ?? "");

  function set(key: string, v: string) {
    setForm((f) => ({ ...f, [key]: v }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    update.mutate({
      shopName: value("shopName") || undefined,
      tagline: value("tagline") || null,
      city: value("city") || null,
      address: value("address") || null,
      phone: value("phone") || null,
      whatsappShoes: value("whatsappShoes") || null,
      whatsappWatches: value("whatsappWatches") || null,
      whatsappAccessories: value("whatsappAccessories") || null,
      instagram: value("instagram") || null,
      instagramWatches: value("instagramWatches") || null,
      tiktok: value("tiktok") || null,
      facebook: value("facebook") || null,
      email: value("email") || null,
      airtelMoneyNumber: value("airtelMoneyNumber") || null,
      mpambaNumber: value("mpambaNumber") || null,
      paymentAccountName: value("paymentAccountName") || null,
      paymentNotes: value("paymentNotes") || null,
      deliveryNotes: value("deliveryNotes") || null,
    });
  }

  if (settings.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const fields: Array<[keyof Settings, string, string]> = [
    ["shopName", "Shop name", "Twoclock Watch Store"],
    ["tagline", "Tagline", "Watches and sneakers, picked with care."],
    ["city", "City", "Lilongwe, Malawi"],
    ["address", "Address", "Glalle Complex, Lilongwe"],
    ["phone", "Phone", "+265 997 326474"],
    ["email", "Email", "shop@example.mw"],
    ["whatsappWatches", "WhatsApp — watches", "+265 996 564 740"],
    ["whatsappShoes", "WhatsApp — sneakers", "+265 997 326474"],
    ["whatsappAccessories", "WhatsApp — accessories", "+265 997 326474"],
    ["instagram", "Instagram (main)", "https://www.instagram.com/theworldofkicks_mw/"],
    ["instagramWatches", "Instagram (watches)", "https://www.instagram.com/twoclock_watch_store/"],
    ["tiktok", "TikTok", "https://www.tiktok.com/@theworld_of_kicks_mw"],
    ["facebook", "Facebook", "https://www.facebook.com/theworldofkicksmw"],
  ];

  const paymentFields: Array<[keyof Settings, string, string]> = [
    ["airtelMoneyNumber", "Airtel Money number", "Leave empty if you don't use it"],
    ["mpambaNumber", "TNM Mpamba number", "Leave empty if you don't use it"],
    ["paymentAccountName", "Name on the mobile money account", "Shown to customers so they can check it"],
  ];

  const noteFields: Array<[keyof Settings, string, string]> = [
    ["paymentNotes", "Payment instructions", "For example: send the exact amount and your order number."],
    ["deliveryNotes", "Delivery information", "For example: delivery within Lilongwe, cost confirmed on WhatsApp."],
  ];

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-4 rounded-sm border border-border bg-card p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([key, label, placeholder]) => (
          <div key={key} className={cn("space-y-1.5", key === "address" && "sm:col-span-2")}>
            <Label htmlFor={`s-${key}`}>{label}</Label>
            <Input
              id={`s-${key}`}
              value={value(key)}
              onChange={(e) => set(key, e.target.value)}
              placeholder={placeholder}
            />
          </div>
        ))}
      </div>

      <div className="border-t border-border pt-4">
        <p className="eyebrow">Payments and delivery (shown on the cart page)</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {paymentFields.map(([key, label, placeholder]) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`s-${key}`}>{label}</Label>
              <Input id={`s-${key}`} value={value(key)} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} />
            </div>
          ))}
          {noteFields.map(([key, label, placeholder]) => (
            <div key={key} className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`s-${key}`}>{label}</Label>
              <textarea
                id={`s-${key}`}
                value={value(key)}
                onChange={(e) => set(key, e.target.value)}
                placeholder={placeholder}
                rows={2}
                maxLength={600}
                className="w-full rounded-sm border border-input bg-transparent px-3 py-2 text-sm"
              />
            </div>
          ))}
        </div>
      </div>

      {update.error && <p className="text-xs text-destructive">{update.error.message}</p>}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={update.isPending}>
          {update.isPending ? "Saving…" : "Save details"}
        </Button>
        {saved && <span className="text-xs text-brass">Saved</span>}
      </div>
    </form>
  );
}
