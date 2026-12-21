import { MapPin, Clock, Phone, MessageCircle, Wallet } from "lucide-react";
import { InstagramIcon } from "@/components/InstagramIcon";
import { trpc } from "@/_core/trpc";
import { SiteLayout } from "@/components/SiteLayout";
import { openingHours, openStatus, whatsappLink } from "@/lib/shop";

export default function VisitPage() {
  const settings = trpc.settings.get.useQuery();
  const s = settings.data;
  const hours = openingHours(s);
  const status = openStatus(hours);
  const hasPayment = Boolean(s?.airtelMoneyNumber || s?.mpambaNumber || s?.paymentNotes);

  const mapSrc =
    s?.mapLat && s?.mapLng
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${Number(s.mapLng) - 0.01}%2C${
          Number(s.mapLat) - 0.01
        }%2C${Number(s.mapLng) + 0.01}%2C${Number(s.mapLat) + 0.01}&layer=mapnik&marker=${s.mapLat}%2C${s.mapLng}`
      : null;

  return (
    <SiteLayout>
      <section className="border-b border-border bg-secondary/30">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <p className="eyebrow">Come and see</p>
          <h1 className="mt-3 font-display text-4xl text-foreground sm:text-5xl">Visit the shop</h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Everything is in the case and on the shelf. Drop in, or message us first and we&rsquo;ll
            have it ready.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-8">
            <div className="flex gap-4">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brass" />
              <div>
                <p className="eyebrow">Address</p>
                <p className="mt-2 text-sm leading-relaxed text-foreground">
                  {s?.address ?? "Glalle Complex, opposite Bingu National Stadium, Lilongwe"}
                </p>
                {s?.city && <p className="mt-1 text-sm text-muted-foreground">{s.city}</p>}
              </div>
            </div>

            <div className="flex gap-4">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-brass" />
              <div>
                <p className="eyebrow">Opening hours</p>
                {status && (
                  <p className={status.open ? "mt-2 text-sm font-medium text-green-600" : "mt-2 text-sm font-medium text-muted-foreground"}>
                    {status.label}
                  </p>
                )}
                <div className="mt-2 space-y-1 text-sm text-foreground">
                  {hours.length > 0 ? (
                    hours.map((h) => (
                      <p key={h.day} className="flex justify-between gap-6 border-b border-border/60 py-1">
                        <span className="text-muted-foreground">{h.day}</span>
                        <span>{h.hours}</span>
                      </p>
                    ))
                  ) : (
                    <p className="text-muted-foreground">Message us for current hours.</p>
                  )}
                </div>
                {!s?.hoursConfirmed && hours.length > 0 && (
                  <p className="mt-2 text-[0.7rem] text-muted-foreground">
                    Please confirm hours on WhatsApp before travelling.
                  </p>
                )}
              </div>
            </div>

            {hasPayment && (
              <div className="flex gap-4">
                <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-brass" />
                <div>
                  <p className="eyebrow">How to pay</p>
                  <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                    {s?.airtelMoneyNumber && <p>Airtel Money: <span className="text-foreground">{s.airtelMoneyNumber}</span></p>}
                    {s?.mpambaNumber && <p>TNM Mpamba: <span className="text-foreground">{s.mpambaNumber}</span></p>}
                    {s?.paymentAccountName && <p>Account name: <span className="text-foreground">{s.paymentAccountName}</span></p>}
                    {s?.paymentNotes && <p>{s.paymentNotes}</p>}
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-4">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-brass" />
              <div>
                <p className="eyebrow">Phone &amp; WhatsApp</p>
                <div className="mt-2 space-y-1.5 text-sm">
                  {s?.phone && <p className="text-foreground">{s.phone}</p>}
                  {s?.whatsappWatches && (
                    <p className="text-muted-foreground">
                      Watches: <span className="text-foreground">{s.whatsappWatches}</span>
                    </p>
                  )}
                  {s?.whatsappShoes && (
                    <p className="text-muted-foreground">
                      Sneakers: <span className="text-foreground">{s.whatsappShoes}</span>
                    </p>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {s?.phone && (
                    <a
                      href={whatsappLink(s.phone, "Hello Twoclock Watch Store — I'd like to visit.") ?? "#"}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-2 rounded-sm bg-primary px-4 py-2.5 text-[0.65rem] font-medium uppercase tracking-widest text-primary-foreground"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp us
                    </a>
                  )}
                  {s?.instagram && (
                    <a
                      href={s.instagram}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-2 rounded-sm border border-border px-4 py-2.5 text-[0.65rem] font-medium uppercase tracking-widest text-foreground transition-colors hover:border-brass"
                    >
                      <InstagramIcon className="h-3.5 w-3.5" />
                      Instagram
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-sm border border-border">
            {mapSrc ? (
              <iframe
                title="Shop location"
                src={mapSrc}
                className="h-[420px] w-full"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="flex h-[420px] items-center justify-center bg-secondary/40">
                <p className="text-sm text-muted-foreground">Map location coming soon.</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
