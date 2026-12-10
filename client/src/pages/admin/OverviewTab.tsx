import { useState } from "react";
import { AlertTriangle, ShoppingBag } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/lib/shop";

const PERIODS = [7, 30, 90] as const;

function Stat({ label, value, hint, onClick }: { label: string; value: string; hint?: string; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "rounded-sm border border-border bg-card p-4 text-left",
        onClick && "transition-colors hover:border-brass",
      )}
    >
      <p className="eyebrow">{label}</p>
      <p className="mt-2 font-display text-3xl text-foreground">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Tag>
  );
}

function RankList({ title, empty, rows }: { title: string; empty: string; rows: Array<{ label: string; value: string }> }) {
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <p className="eyebrow">{title}</p>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {rows.map((r) => (
            <li key={r.label} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="truncate text-foreground">{r.label}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function OverviewTab({ onOpenOrders, onOpenProducts }: { onOpenOrders: () => void; onOpenProducts: () => void }) {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const report = trpc.reports.summary.useQuery({ days }, { refetchInterval: 60_000 });
  const r = report.data;

  if (report.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (report.isError || !r) {
    return <p className="text-sm text-destructive">Could not load the report. {report.error?.message}</p>;
  }

  return (
    <div className="space-y-6">
      {r.openOrders > 0 && (
        <button
          type="button"
          onClick={onOpenOrders}
          className="flex w-full items-center gap-3 rounded-sm border border-brass/40 bg-brass/5 px-4 py-3 text-left text-sm text-foreground transition-colors hover:bg-brass/10"
        >
          <ShoppingBag className="h-4 w-4 text-brass" />
          {r.byStatus.new > 0
            ? `${r.byStatus.new} new ${r.byStatus.new === 1 ? "order is" : "orders are"} waiting for you`
            : `${r.openOrders} ${r.openOrders === 1 ? "order is" : "orders are"} confirmed and not yet paid`}
        </button>
      )}

      {r.needsRestock.length > 0 && (
        <button
          type="button"
          onClick={onOpenProducts}
          className="flex w-full items-start gap-3 rounded-sm border border-destructive/30 bg-destructive/5 px-4 py-3 text-left text-sm text-foreground"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <span>
            Restock soon:{" "}
            {r.needsRestock.map((p) => `${p.name} (${p.status === "out" ? "sold out" : `${p.left} left`})`).join(", ")}
          </span>
        </button>
      )}

      <div className="flex items-center gap-1">
        {PERIODS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDays(d)}
            className={cn(
              "rounded-sm px-3 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest transition-colors",
              days === d ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Last {d} days
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Orders" value={String(r.ordersTotal)} hint={`${r.byStatus.cancelled} cancelled`} onClick={onOpenOrders} />
        <Stat
          label="Sales received"
          value={formatPrice(r.revenueCents)}
          hint={
            r.revenueOrdersWithoutPrice > 0
              ? `${r.revenueOrdersWithoutPrice} paid ${r.revenueOrdersWithoutPrice === 1 ? "order has" : "orders have"} no stated price`
              : "Paid, collected and delivered orders"
          }
        />
        <Stat label="Waiting" value={String(r.openOrders)} hint="New or confirmed, not yet paid" onClick={onOpenOrders} />
        <Stat label="Sold out" value={String(r.soldOutCount)} hint="Pieces currently unavailable" onClick={onOpenProducts} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <RankList
          title="Best sellers"
          empty="No orders in this period yet."
          rows={r.topSold.map((p) => ({ label: p.name, value: `${p.qty} sold` }))}
        />
        <RankList
          title="Most viewed"
          empty="No product views counted yet."
          rows={r.topViewed.map((p) => ({ label: p.name, value: `${p.views} views` }))}
        />
        <RankList
          title="Needs restocking"
          empty="Nothing is running low. Counted stock shows here."
          rows={r.needsRestock.map((p) => ({ label: p.name, value: p.status === "out" ? "sold out" : `${p.left} left` }))}
        />
      </div>
    </div>
  );
}
