import { Link, useLocation } from "wouter";
import { useEffect, useState } from "react";
import { Menu, X, MessageCircle, Search, ShoppingBag } from "lucide-react";
import { InstagramIcon } from "./InstagramIcon";
import { trpc } from "@/_core/trpc";
import { useAdmin } from "@/lib/admin-auth";
import { cn } from "@/lib/utils";
import { openingHours, whatsappLink } from "@/lib/shop";
import { useCart } from "@/lib/cart";
import { POLICY_FOOTER_ORDER, POLICY_LABEL } from "@shared/policies";
import { WhatsAppFloat } from "./WhatsAppFloat";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/watches", label: "Watches" },
  { href: "/sneakers", label: "Sneakers" },
  { href: "/accessories", label: "Accessories" },
  { href: "/visit", label: "Visit" },
];

export function SiteHeader() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const { user } = useAdmin();
  const settings = trpc.settings.get.useQuery();
  const { count } = useCart();

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setOpen(false), [location]);

  const isActive = (href: string) =>
    href === "/" ? location === "/" : location.startsWith(href);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:h-20 sm:px-8">
        <Link to="/" className="group flex flex-col leading-none">
          <span className="font-display text-lg tracking-tight text-foreground sm:text-xl">
            Twoclock
          </span>
          <span className="eyebrow mt-1 text-[0.6rem] sm:text-[0.65rem]">Watch Store</span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "relative text-[0.8rem] font-medium tracking-wide transition-colors",
                isActive(item.href)
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              {isActive(item.href) && (
                <span className="absolute -bottom-1.5 left-0 h-px w-full bg-brass" />
              )}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            to="/search"
            aria-label="Search the shop"
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-border text-foreground transition-colors hover:border-brass"
          >
            <Search className="h-4 w-4" />
          </Link>
          <Link
            to="/cart"
            aria-label={count > 0 ? `Cart, ${count} items` : "Cart"}
            className="relative flex h-9 w-9 items-center justify-center rounded-sm border border-border text-foreground transition-colors hover:border-brass"
          >
            <ShoppingBag className="h-4 w-4" />
            {count > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brass px-1 text-[0.6rem] font-medium text-paper">
                {count}
              </span>
            )}
          </Link>
          {user && (
            <Link
              to="/admin"
              className="hidden rounded-sm border border-border px-3 py-1.5 text-[0.7rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:border-brass hover:text-foreground sm:block"
            >
              Admin
            </Link>
          )}
          <a
            href={whatsappLink(settings.data?.phone, "Hello Twoclock Watch Store — I'd like to ask about a piece.") ?? "#"}
            target="_blank"
            rel="noreferrer noopener"
            className="hidden items-center gap-2 rounded-sm bg-primary px-4 py-2 text-[0.7rem] font-medium uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-85 sm:flex"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="flex h-9 w-9 items-center justify-center rounded-sm border border-border text-foreground md:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-background md:hidden">
          <nav className="mx-auto flex max-w-6xl flex-col px-5 py-2">
            {NAV.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  "border-b border-border/60 py-3 text-sm",
                  isActive(item.href) ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {item.label}
              </Link>
            ))}
            {user && (
              <Link to="/admin" className="py-3 text-sm text-brass">
                Admin
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const settings = trpc.settings.get.useQuery();
  const s = settings.data;
  const hours = openingHours(s);

  return (
    <footer className="mt-24 border-t border-border bg-secondary/40">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-5">
        <div className="md:col-span-2">
          <p className="font-display text-2xl text-foreground">Twoclock</p>
          <p className="eyebrow mt-1">Watch Store</p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {s?.tagline ?? "Watches and sneakers, picked with care."}
          </p>
          <div className="mt-5 flex items-center gap-3">
            {s?.instagram && (
              <a
                href={s.instagram}
                target="_blank"
                rel="noreferrer noopener"
                aria-label="Instagram"
                className="flex h-9 w-9 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors hover:border-brass hover:text-foreground"
              >
                <InstagramIcon className="h-4 w-4" />
              </a>
            )}
            {s?.phone && (
              <a
                href={whatsappLink(s.phone, "Hello Twoclock Watch Store.") ?? "#"}
                target="_blank"
                rel="noreferrer noopener"
                aria-label="WhatsApp"
                className="flex h-9 w-9 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors hover:border-brass hover:text-foreground"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>

        <div>
          <p className="eyebrow">Shop</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {NAV.slice(1).map((item) => (
              <li key={item.href}>
                <Link to={item.href} className="transition-colors hover:text-foreground">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow">Information</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {POLICY_FOOTER_ORDER.map((slug) => (
              <li key={slug}>
                <Link to={`/policy/${slug}`} className="transition-colors hover:text-foreground">
                  {POLICY_LABEL[slug]}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow">Visit</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {s?.address && <li className="leading-relaxed">{s.address}</li>}
            {s?.phone && (
              <li>
                <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="hover:text-foreground">
                  {s.phone}
                </a>
              </li>
            )}
            {s?.whatsappWatches && s.whatsappWatches !== s.phone && <li>Watches: {s.whatsappWatches}</li>}
            {s?.email && (
              <li>
                <a href={`mailto:${s.email}`} className="hover:text-foreground">
                  {s.email}
                </a>
              </li>
            )}
            {hours.length > 0 && (
              <li className="pt-1 text-xs leading-relaxed">
                {hours.map((h) => (
                  <span key={h.day} className="block">
                    {h.day}: {h.hours}
                  </span>
                ))}
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            &copy; {new Date().getFullYear()} {s?.shopName ?? "Twoclock Watch Store"}. All rights
            reserved.
          </p>
          <p>Lilongwe, Malawi</p>
        </div>
      </div>
    </footer>
  );
}

/** Page shell: header, main, footer. Every public page uses this. */
export function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <WhatsAppFloat />
    </div>
  );
}
