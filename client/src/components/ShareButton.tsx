import { useState } from "react";
import { Check, Link2, MessageCircle, Share2 } from "lucide-react";
import { whatsappShareLink } from "@/lib/shop";
import { cn } from "@/lib/utils";

type Props = {
  path: string;
  title: string;
  text: string;
  className?: string;
  compact?: boolean;
};

export function ShareButton({ path, title, text, className, compact = false }: Props) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}${path}`;
  const message = `${text} ${url}`;

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  const base =
    "flex items-center gap-1.5 rounded-sm border border-border px-2.5 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:border-brass hover:text-foreground";

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <button type="button" onClick={share} className={base}>
        {copied ? <Check className="h-3 w-3 text-brass" /> : typeof navigator.share === "function" ? <Share2 className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
        {copied ? "Link copied" : compact ? "Share" : "Share this piece"}
      </button>
      <a href={whatsappShareLink(message)} target="_blank" rel="noreferrer noopener" className={base}>
        <MessageCircle className="h-3 w-3" />
        {compact ? "WhatsApp" : "Send on WhatsApp"}
      </a>
    </div>
  );
}
