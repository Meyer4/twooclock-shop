import { useCallback, useEffect, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";

export function ImageGallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");

  const count = images.length;
  const current = Math.min(active, Math.max(0, count - 1));

  const step = useCallback(
    (delta: number) => {
      setActive((i) => (i + delta + count) % count);
      setZoomed(false);
    },
    [count],
  );

  const close = useCallback(() => {
    setOpen(false);
    setZoomed(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowLeft" && count > 1) step(-1);
      if (event.key === "ArrowRight" && count > 1) step(1);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, close, step, count]);

  if (count === 0) {
    return (
      <div className="product-frame flex aspect-[4/5] items-center justify-center overflow-hidden rounded-sm">
        <span className="eyebrow text-muted-foreground">Photo coming soon</span>
      </div>
    );
  }

  function trackPointer(event: PointerEvent<HTMLImageElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Enlarge photo of ${alt}`}
        className="product-frame group relative block aspect-[4/5] w-full cursor-zoom-in overflow-hidden rounded-sm"
      >
        <img
          src={images[current]}
          alt={alt}
          decoding="async"
          fetchPriority="high"
          className="h-full w-full object-cover"
        />
        <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-sm bg-background/85 px-2 py-1 text-[0.6rem] font-medium uppercase tracking-widest text-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <ZoomIn className="h-3 w-3" />
          Zoom
        </span>
      </button>

      {count > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show photo ${i + 1} of ${count}`}
              aria-current={i === current}
              className={cn(
                "product-frame h-16 w-16 shrink-0 overflow-hidden rounded-sm border transition-colors",
                i === current ? "border-brass" : "border-transparent hover:border-brass/60",
              )}
            >
              <img src={src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} photos`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
          onClick={close}
        >
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-sm bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                aria-label="Previous photo"
                className="absolute left-3 rounded-sm bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                aria-label="Next photo"
                className="absolute right-3 rounded-sm bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
          <div className="flex h-full w-full items-center justify-center overflow-hidden p-4" onClick={(e) => e.stopPropagation()}>
            <img
              src={images[current]}
              alt={alt}
              onClick={() => setZoomed((z) => !z)}
              onPointerMove={zoomed ? trackPointer : undefined}
              style={{ transformOrigin: origin }}
              className={cn(
                "max-h-full max-w-full object-contain transition-transform duration-200",
                zoomed ? "scale-[2.2] cursor-zoom-out" : "cursor-zoom-in",
              )}
            />
          </div>
        </div>
      )}
    </div>
  );
}
