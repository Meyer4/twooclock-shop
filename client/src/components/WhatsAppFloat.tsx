import { MessageCircle } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { whatsappLink } from "@/lib/shop";

export function WhatsAppFloat() {
  const settings = trpc.settings.get.useQuery();
  const link = whatsappLink(
    settings.data?.whatsappWatches ?? settings.data?.phone,
    "Hello Two O'Clock Watch Store — I'd like to ask about a piece.",
  );
  if (!link) return null;
  return (
    <a
      href={link}
      target="_blank"
      rel="noreferrer noopener"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-4 right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 sm:hidden"
    >
      <MessageCircle className="h-5 w-5" />
    </a>
  );
}
