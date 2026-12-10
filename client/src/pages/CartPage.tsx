import { useMemo, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { Check, Copy, MessageCircle, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { SiteLayout } from "@/components/SiteLayout";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCart } from "@/lib/cart";
import { usePageTitle } from "@/lib/usePageTitle";
import {
  formatPrice,
  groupByWhatsapp,
  lineLabel,
  orderMessage,
  whatsappLink,
  type OrderLineView,
  type Settings,
} from "@/lib/shop";

type Placed = {
  ref: string | null;
  totalCents: number | null;
  currency: string;
  lines: OrderLineView[];
  customerName: string;
  fulfilment: "pickup" | "delivery";
  deliveryAddress: string;
  note: string;
  saved: boolean;
};

function PaymentInfo({ s }: { s: Settings | null | undefined }) {
  if (!s || (!s.airtelMoneyNumber && !s.mpambaNumber && !s.paymentNotes)) {
    return (
      <p className="text-xs leading-relaxed text-muted-foreground">
        No payment is taken on this website. We confirm your order on WhatsApp and agree how you will pay.
      </p>
    );
  }
  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
      <p className="text-foreground">How to pay (after we confirm your order on WhatsApp)</p>
      {s.airtelMoneyNumber && <p>Airtel Money: {s.airtelMoneyNumber}</p>}
      {s.mpambaNumber && <p>TNM Mpamba: {s.mpambaNumber}</p>}
      {s.paymentAccountName && <p>Account name: {s.paymentAccountName}</p>}
      {s.paymentNotes && <p>{s.paymentNotes}</p>}
      <p>Send us the payment confirmation on WhatsApp with your order number.</p>
    </div>
  );
}

export default function CartPage() {
  usePageTitle("Your cart");
  const cart = useCart();
  const settings = trpc.settings.get.useQuery();
  const create = trpc.orders.create.useMutation();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [fulfilment, setFulfilment] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const s = settings.data as Settings | null | undefined;

  const view = useMemo<OrderLineView[]>(
    () =>
      cart.lines.map((l) => ({
        name: l.name,
        collection: l.collection,
        color: l.color,
        size: l.size,
        qty: l.qty,
        unitPriceCents: l.priceCents,
      })),
    [cart.lines],
  );
  const currency = cart.lines[0]?.currency ?? "MWK";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (fulfilment === "delivery" && address.trim().length < 3) {
      setError("Please enter a delivery address, or choose collection from the shop.");
      return;
    }
    const base = {
      customerName: name.trim(),
      fulfilment,
      deliveryAddress: address.trim(),
      note: note.trim(),
    };
    try {
      const result = await create.mutateAsync({
        customerName: name.trim() || undefined,
        customerPhone: phone.trim() || undefined,
        fulfilment,
        deliveryAddress: fulfilment === "delivery" ? address.trim() : undefined,
        note: note.trim() || undefined,
        items: cart.lines.map((l) => ({ slug: l.slug, qty: l.qty, color: l.color, size: l.size })),
      });
      setPlaced({ ...base, ref: result.ref, totalCents: result.totalCents, currency: result.currency, lines: result.lines, saved: true });
      cart.clear();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  function sendWithoutSaving() {
    setPlaced({
      customerName: name.trim(),
      fulfilment,
      deliveryAddress: address.trim(),
      note: note.trim(),
      ref: null,
      totalCents: cart.subtotalCents,
      currency,
      lines: view,
      saved: false,
    });
  }

  async function copyRef(ref: string) {
    try {
      await navigator.clipboard.writeText(ref);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (placed) {
    const groups = groupByWhatsapp(placed.lines, s);
    return (
      <SiteLayout>
        <div className="mx-auto max-w-2xl px-5 py-14 sm:px-8 sm:py-20">
          <p className="eyebrow">{placed.saved ? "Order saved" : "Almost there"}</p>
          <h1 className="mt-3 font-display text-4xl text-foreground sm:text-5xl">
            {placed.saved ? "Now send it on WhatsApp" : "Send your order on WhatsApp"}
          </h1>
          {placed.ref && (
            <div className="mt-6 flex items-center gap-3 rounded-sm border border-border bg-card px-4 py-3">
              <div className="flex-1">
                <p className="eyebrow">Your order number</p>
                <p className="mt-1 font-mono text-lg tracking-wider text-foreground">{placed.ref}</p>
              </div>
              <button
                type="button"
                onClick={() => copyRef(placed.ref ?? "")}
                className="flex items-center gap-1.5 rounded-sm border border-border px-2.5 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:border-brass hover:text-foreground"
              >
                {copied ? <Check className="h-3 w-3 text-brass" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          )}
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            {placed.saved
              ? "Your order is not final until you send it to us on WhatsApp and we confirm it. Tap below to open WhatsApp with your order already written."
              : "We could not save your order online, but you can still send it to us directly. Tap below to open WhatsApp with your order already written."}
          </p>

          <div className="mt-6 space-y-3">
            {groups.map((group, i) => {
              const link = whatsappLink(
                group.phone,
                orderMessage(group.lines, {
                  ref: placed.ref,
                  customerName: placed.customerName || undefined,
                  fulfilment: placed.fulfilment,
                  deliveryAddress: placed.deliveryAddress || undefined,
                  note: placed.note || undefined,
                  totalCents: placed.totalCents,
                  currency: placed.currency,
                  part: { index: i + 1, of: groups.length },
                }),
              );
              return link ? (
                <a
                  key={group.phone ?? i}
                  href={link}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-6 py-4 text-[0.7rem] font-medium uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-85"
                >
                  <MessageCircle className="h-4 w-4" />
                  {groups.length > 1
                    ? `Send message ${i + 1} of ${groups.length} (${group.lines.map((l) => l.name).join(", ").slice(0, 40)})`
                    : "Send order on WhatsApp"}
                </a>
              ) : (
                <p key={i} className="rounded-sm border border-border px-4 py-3 text-xs text-muted-foreground">
                  WhatsApp is not set up for part of this order yet. Please call the shop.
                </p>
              );
            })}
          </div>

          <div className="mt-8 rounded-sm border border-border bg-card p-5">
            <PaymentInfo s={s} />
          </div>
          <Link to="/" className="mt-8 inline-block text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
            Back to the shop
          </Link>
        </div>
      </SiteLayout>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-xl px-5 py-24 text-center sm:px-8">
          <ShoppingBag className="mx-auto h-8 w-8 text-brass" />
          <h1 className="mt-4 font-display text-4xl text-foreground">Your cart is empty</h1>
          <p className="mt-3 text-sm text-muted-foreground">Pick a few pieces and send them to us in one message.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/watches" className="rounded-sm bg-primary px-6 py-3 text-[0.7rem] font-medium uppercase tracking-widest text-primary-foreground">
              Shop watches
            </Link>
            <Link to="/sneakers" className="rounded-sm border border-border px-6 py-3 text-[0.7rem] font-medium uppercase tracking-widest text-foreground hover:border-brass">
              Shop sneakers
            </Link>
          </div>
        </div>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <p className="eyebrow">Your cart</p>
        <h1 className="mt-2 font-display text-4xl text-foreground sm:text-5xl">Review your order</h1>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
          <ul className="divide-y divide-border border-y border-border">
            {cart.lines.map((l) => (
              <li key={l.key} className="flex gap-4 py-5">
                <Link to={`/product/${l.slug}`} className="product-frame h-24 w-20 shrink-0 overflow-hidden rounded-sm">
                  {l.imageUrl && <img src={l.imageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link to={`/product/${l.slug}`} className="text-sm text-foreground hover:text-brass">
                    {l.name}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">{lineLabel(l).replace(/^ \(|\)$/g, "") || "—"}</p>
                  <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                    <div className="flex items-center rounded-sm border border-border">
                      <button
                        type="button"
                        onClick={() => cart.setQty(l.key, l.qty - 1)}
                        disabled={l.qty <= 1}
                        aria-label={`Fewer ${l.name}`}
                        className="p-2 text-muted-foreground hover:text-foreground disabled:opacity-40"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[2rem] text-center text-sm tabular-nums" aria-live="polite">
                        {l.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => cart.setQty(l.key, l.qty + 1)}
                        aria-label={`More ${l.name}`}
                        className="p-2 text-muted-foreground hover:text-foreground"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-sm tabular-nums text-foreground">
                      {l.priceCents !== null ? formatPrice(l.priceCents * l.qty, l.currency) : "Ask for price"}
                    </p>
                    <button
                      type="button"
                      onClick={() => cart.remove(l.key)}
                      aria-label={`Remove ${l.name}`}
                      className="p-2 text-muted-foreground transition-colors hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <form onSubmit={submit} className="space-y-5 rounded-sm border border-border bg-card p-6">
            <div className="flex items-baseline justify-between">
              <p className="eyebrow">Total</p>
              <p className="font-display text-3xl text-foreground">
                {cart.subtotalCents !== null ? formatPrice(cart.subtotalCents, currency) : "To be confirmed"}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="c-name">Your name</Label>
              <Input id="c-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-phone">Phone number</Label>
              <Input id="c-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} autoComplete="tel" />
            </div>

            <fieldset className="space-y-2">
              <legend className="eyebrow">How would you like to receive it?</legend>
              {(
                [
                  ["pickup", "Collect from the shop"],
                  ["delivery", "Deliver to me"],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="radio"
                    name="fulfilment"
                    checked={fulfilment === value}
                    onChange={() => setFulfilment(value)}
                    className="h-4 w-4 accent-[var(--brass)]"
                  />
                  {label}
                </label>
              ))}
            </fieldset>

            {fulfilment === "delivery" && (
              <div className="space-y-1.5">
                <Label htmlFor="c-address">Delivery address</Label>
                <textarea
                  id="c-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  rows={2}
                  maxLength={400}
                  className="w-full rounded-sm border border-input bg-transparent px-3 py-2 text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  {s?.deliveryNotes ?? "We confirm the delivery cost and time with you on WhatsApp before you pay."}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="c-note">Note (optional)</Label>
              <textarea
                id="c-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={1000}
                className="w-full rounded-sm border border-input bg-transparent px-3 py-2 text-sm"
              />
            </div>

            {error && (
              <div className="space-y-2 rounded-sm border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs leading-relaxed text-destructive" role="alert">
                <p>{error}</p>
                <button type="button" onClick={sendWithoutSaving} className="underline">
                  Send it on WhatsApp anyway
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={create.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-6 py-4 text-[0.7rem] font-medium uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-85 disabled:opacity-60"
            >
              <MessageCircle className="h-4 w-4" />
              {create.isPending ? "Saving your order…" : "Continue to WhatsApp"}
            </button>

            <PaymentInfo s={s} />
          </form>
        </div>
      </div>
    </SiteLayout>
  );
}
