import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { parseSizeStock } from "@shared/stock";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShareButton } from "@/components/ShareButton";
import { PhotoUploader } from "@/components/PhotoUploader";
import { parseJson, productSizes, type Product } from "@/lib/shop";

function toCount(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

function StockEditor({ product }: { product: Product }) {
  const utils = trpc.useUtils();
  const sizes = productSizes(product);
  const existing = parseSizeStock(product.sizeStock);
  const save = trpc.products.setStock.useMutation({
    onSuccess: () => {
      utils.products.list.invalidate();
      utils.reports.summary.invalidate();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const [total, setTotal] = useState(product.stock !== null ? String(product.stock) : "");
  const [bySize, setBySize] = useState<Record<string, string>>(
    Object.fromEntries(sizes.map((s) => [s, existing[s] !== undefined ? String(existing[s]) : ""])),
  );
  const [saved, setSaved] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sizes.length > 0) {
      const anyFilled = sizes.some((s) => toCount(bySize[s] ?? "") !== null);
      const sizeStock = anyFilled ? Object.fromEntries(sizes.map((s) => [s, toCount(bySize[s] ?? "") ?? 0])) : {};
      save.mutate({ id: product.id, stock: null, sizeStock });
    } else {
      save.mutate({ id: product.id, stock: toCount(total), sizeStock: {} });
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="eyebrow">Stock</p>
      {sizes.length > 0 ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {sizes.map((s) => (
            <label key={s} className="space-y-1 text-xs text-muted-foreground">
              Size {s}
              <Input
                inputMode="numeric"
                value={bySize[s] ?? ""}
                onChange={(e) => setBySize((prev) => ({ ...prev, [s]: e.target.value }))}
                placeholder="—"
                className="h-8"
              />
            </label>
          ))}
        </div>
      ) : (
        <label className="block max-w-[10rem] space-y-1 text-xs text-muted-foreground">
          How many do you have?
          <Input inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="not counted" className="h-8" />
        </label>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Leave empty to stop counting. When the count reaches 0 the piece is marked sold out automatically, and customers can&rsquo;t pick a sold-out size.
      </p>
      {save.error && <p className="text-xs text-destructive">{save.error.message}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save stock"}
        </Button>
        {saved && <span className="text-xs text-brass">Saved</span>}
      </div>
    </form>
  );
}

function DetailsEditor({ product }: { product: Product }) {
  const utils = trpc.useUtils();
  const save = trpc.products.update.useMutation({
    onSuccess: () => {
      utils.products.list.invalidate();
      utils.products.featured.invalidate();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const [sizes, setSizes] = useState(productSizes(product).join(", "));
  const [image, setImage] = useState(product.imageUrl ?? "");
  const [extra, setExtra] = useState(parseJson<string[]>(product.images, []).join("\n"));
  const [saved, setSaved] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    save.mutate({
      id: product.id,
      patch: {
        sizes: sizes.split(",").map((s) => s.trim()).filter(Boolean),
        imageUrl: image.trim() || null,
        images: extra.split("\n").map((s) => s.trim()).filter(Boolean),
      },
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="eyebrow">Sizes and photos</p>
      <div className="space-y-1.5">
        <Label htmlFor={`sz-${product.id}`}>Sizes (separate with commas)</Label>
        <Input id={`sz-${product.id}`} value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="40, 41, 42, 43" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`im-${product.id}`}>Main photo</Label>
        <Input id={`im-${product.id}`} value={image} onChange={(e) => setImage(e.target.value)} placeholder="Add a photo below, or paste an image link" />
        <PhotoUploader label="Choose main photo" onUploaded={(url) => setImage(url)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`ex-${product.id}`}>More photos (one link per line)</Label>
        <textarea
          id={`ex-${product.id}`}
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          rows={3}
          className="w-full rounded-sm border border-input bg-transparent px-3 py-2 text-sm"
        />
        <PhotoUploader
          label="Add more photos"
          onUploaded={(url) => setExtra((prev) => (prev.trim() ? `${prev.trim()}\n${url}` : url))}
        />
      </div>
      {save.error && <p className="text-xs text-destructive">{save.error.message}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save details"}
        </Button>
        {saved && <span className="text-xs text-brass">Saved</span>}
      </div>
    </form>
  );
}

export function ProductManager({ product }: { product: Product }) {
  const utils = trpc.useUtils();
  const toggle = trpc.products.setSoldOut.useMutation({
    onSuccess: () => {
      utils.products.list.invalidate();
      utils.reports.summary.invalidate();
    },
  });

  return (
    <div className="grid gap-8 border-t border-border bg-secondary/30 p-4 lg:grid-cols-2">
      <div className="space-y-6">
        <StockEditor key={`${product.stock}|${product.sizeStock}`} product={product} />
        <div className="space-y-2">
          <p className="eyebrow">Availability</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={toggle.isPending}
            onClick={() => toggle.mutate({ id: product.id, soldOut: !product.soldOut })}
          >
            {product.soldOut ? "Mark as available" : "Mark as sold out"}
          </Button>
          {toggle.error && <p className="text-xs text-destructive">{toggle.error.message}</p>}
        </div>
        <div className="space-y-2">
          <p className="eyebrow">Share</p>
          <ShareButton path={`/product/${product.slug}`} title={product.name} text={`${product.name} at Twoclock Watch Store`} compact />
          <a
            href={`/product/${product.slug}`}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 text-xs text-brass hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            View on the site · {product.views} views
          </a>
        </div>
      </div>
      <DetailsEditor key={`${product.imageUrl}|${product.images}|${product.sizes}`} product={product} />
    </div>
  );
}
