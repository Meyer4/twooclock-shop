import { useState } from "react";
import { MessageCircle, Trash2 } from "lucide-react";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, type OrderStatus } from "@shared/orders";
import { trpc } from "@/_core/trpc";
import { cn } from "@/lib/utils";
import { formatPrice, lineLabel, whatsappLink } from "@/lib/shop";

type Filter = OrderStatus | "all";

const BADGE: Record<OrderStatus, string> = {
  new: "bg-brass/15 text-brass",
  confirmed: "bg-secondary text-foreground",
  paid: "bg-secondary text-foreground",
  collected: "bg-secondary text-muted-foreground",
  delivered: "bg-secondary text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive",
};

export function OrdersTab() {
  const utils = trpc.useUtils();
  const orders = trpc.orders.list.useQuery(undefined, { refetchInterval: 30_000 });
  const refresh = () => {
    utils.orders.list.invalidate();
    utils.products.list.invalidate();
    utils.reports.summary.invalidate();
  };
  const setStatus = trpc.orders.setStatus.useMutation({ onSuccess: refresh });
  const remove = trpc.orders.remove.useMutation({ onSuccess: refresh });
  const [filter, setFilter] = useState<Filter>("all");

  const list = orders.data ?? [];
  const shown = filter === "all" ? list : list.filter((o) => o.status === filter);
  const count = (status: OrderStatus) => list.filter((o) => o.status === status).length;

  if (orders.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (orders.isError) return <p className="text-sm text-destructive">Could not load orders. {orders.error.message}</p>;

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-1">
        {(["all", ...ORDER_STATUSES] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={cn(
              "rounded-sm px-3 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest transition-colors",
              filter === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {key === "all" ? `All (${list.length})` : `${ORDER_STATUS_LABEL[key]} (${count(key)})`}
          </button>
        ))}
      </div>

      {(setStatus.error || remove.error) && (
        <p className="mb-4 text-xs text-destructive" role="alert">
          {setStatus.error?.message ?? remove.error?.message}
        </p>
      )}

      {shown.length === 0 ? (
        <div className="rounded-sm border border-dashed border-border px-6 py-16 text-center">
          <p className="font-display text-xl text-foreground">No orders here</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Orders appear when a customer sends their cart. Confirming one takes its items off your stock.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {shown.map((o) => {
            const status = o.status as OrderStatus;
            const chat = o.customerPhone
              ? whatsappLink(
                  o.customerPhone,
                  `Hello${o.customerName ? ` ${o.customerName}` : ""}, this is Two O'Clock Watch Store about your order ${o.ref}.`,
                )
              : null;
            return (
              <li key={o.id} className="rounded-sm border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="font-mono text-sm tracking-wider text-foreground">{o.ref}</p>
                  <span className={cn("rounded-sm px-2 py-0.5 text-[0.6rem] font-medium uppercase tracking-widest", BADGE[status])}>
                    {ORDER_STATUS_LABEL[status]}
                  </span>
                  <p className="text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleString()}</p>
                  <div className="ml-auto flex items-center gap-2">
                    <select
                      value={status}
                      disabled={setStatus.isPending}
                      onChange={(e) => setStatus.mutate({ id: o.id, status: e.target.value as OrderStatus })}
                      aria-label={`Status of order ${o.ref}`}
                      className="h-8 rounded-sm border border-input bg-transparent px-2 text-xs"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABEL[st]}
                        </option>
                      ))}
                    </select>
                    {!o.stockApplied && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete order ${o.ref}? This cannot be undone.`)) remove.mutate({ id: o.id });
                        }}
                        aria-label={`Delete order ${o.ref}`}
                        className="rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <ul className="mt-3 divide-y divide-border/60 text-sm">
                  {o.items.map((i) => (
                    <li key={i.id} className="flex justify-between gap-4 py-1.5">
                      <span className="text-foreground">
                        {i.qty} × {i.name}
                        <span className="text-muted-foreground">{lineLabel({ color: i.color, size: i.size })}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {i.unitPriceCents !== null ? formatPrice(i.unitPriceCents * i.qty, o.currency) : "ask"}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                  <p>
                    <span className="text-foreground">{o.customerName || "No name given"}</span>
                    {o.customerPhone && ` · ${o.customerPhone}`}
                  </p>
                  <p className="sm:text-right">
                    Total:{" "}
                    <span className="text-foreground">{o.totalCents !== null ? formatPrice(o.totalCents, o.currency) : "to confirm"}</span>
                  </p>
                  <p>
                    {o.fulfilment === "delivery" ? `Delivery to ${o.deliveryAddress ?? "—"}` : "Collect from the shop"}
                  </p>
                  {o.note && <p className="sm:text-right">Note: {o.note}</p>}
                </div>

                {chat && (
                  <a
                    href={chat}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-sm border border-border px-2.5 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:border-brass hover:text-foreground"
                  >
                    <MessageCircle className="h-3 w-3" />
                    Message customer
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
