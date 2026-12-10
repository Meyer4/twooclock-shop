import { useState } from "react";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { POLICY_LABEL, POLICY_SLUGS, type PolicySlug } from "@shared/policies";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function Testimonials() {
  const utils = trpc.useUtils();
  const list = trpc.testimonials.listAll.useQuery();
  const refresh = () => {
    utils.testimonials.listAll.invalidate();
    utils.testimonials.list.invalidate();
  };
  const create = trpc.testimonials.create.useMutation({
    onSuccess: () => {
      refresh();
      setAuthor("");
      setBody("");
      setPhoto("");
    },
  });
  const setPublished = trpc.testimonials.setPublished.useMutation({ onSuccess: refresh });
  const remove = trpc.testimonials.remove.useMutation({ onSuccess: refresh });

  const [author, setAuthor] = useState("");
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState("");

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-display text-2xl text-foreground">Customer testimonials</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Add only words real customers have given you, with their permission. Published ones appear on the home page.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate({ authorName: author, body, photoUrl: photo.trim() || null });
        }}
        className="grid gap-4 rounded-sm border border-border bg-card p-5 sm:grid-cols-2"
      >
        <div className="space-y-1.5">
          <Label htmlFor="t-author">Customer name</Label>
          <Input id="t-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={120} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="t-photo">Photo URL (optional)</Label>
          <Input id="t-photo" value={photo} onChange={(e) => setPhoto(e.target.value)} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="t-body">What they said</Label>
          <textarea
            id="t-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            maxLength={1000}
            required
            className="w-full rounded-sm border border-input bg-transparent px-3 py-2 text-sm"
          />
        </div>
        {create.error && <p className="text-xs text-destructive sm:col-span-2">{create.error.message}</p>}
        <div className="sm:col-span-2">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Saving…" : "Add testimonial"}
          </Button>
        </div>
      </form>

      {(list.data ?? []).length > 0 && (
        <ul className="divide-y divide-border rounded-sm border border-border bg-card">
          {(list.data ?? []).map((t) => (
            <li key={t.id} className="flex items-start gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground">{t.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t.authorName} · {t.published ? "Shown on the site" : "Hidden"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublished.mutate({ id: t.id, published: !t.published })}
                aria-label={t.published ? "Hide testimonial" : "Show testimonial"}
                className="rounded-sm p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {t.published ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Delete this testimonial?")) remove.mutate({ id: t.id });
                }}
                aria-label="Delete testimonial"
                className="rounded-sm p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PolicyEditor({ slug }: { slug: PolicySlug }) {
  const utils = trpc.useUtils();
  const page = trpc.policies.get.useQuery({ slug });
  const save = trpc.policies.update.useMutation({
    onSuccess: () => {
      utils.policies.get.invalidate({ slug });
      utils.policies.list.invalidate();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });
  const [title, setTitle] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (page.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (page.isError || !page.data) return <p className="text-sm text-destructive">Could not load this page.</p>;

  const currentTitle = title ?? page.data.title;
  const currentBody = body ?? page.data.body;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ slug, title: currentTitle, body: currentBody });
      }}
      className="space-y-4 rounded-sm border border-border bg-card p-5"
    >
      <div className="space-y-1.5">
        <Label htmlFor="pp-title">Page title</Label>
        <Input id="pp-title" value={currentTitle} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pp-body">Page text</Label>
        <textarea
          id="pp-body"
          value={currentBody}
          onChange={(e) => setBody(e.target.value)}
          rows={16}
          maxLength={20000}
          required
          className="w-full rounded-sm border border-input bg-transparent px-3 py-2 font-mono text-sm"
        />
        <p className="text-xs text-muted-foreground">
          Start a line with <code>## </code> for a heading and <code>- </code> for a bullet. Leave a blank line between paragraphs.
        </p>
      </div>
      {save.error && <p className="text-xs text-destructive">{save.error.message}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save page"}
        </Button>
        <a href={`/policy/${slug}`} target="_blank" rel="noreferrer noopener" className="text-xs text-brass hover:underline">
          View page
        </a>
        {saved && <span className="text-xs text-brass">Saved</span>}
      </div>
    </form>
  );
}

function Policies() {
  const [slug, setSlug] = useState<PolicySlug>("delivery");
  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-display text-2xl text-foreground">Shop pages and policies</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          These start as general wording. Read each one and change it to match how the shop really works — for example your exact warranty and return rules.
        </p>
      </div>
      <div className="flex flex-wrap gap-1">
        {POLICY_SLUGS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSlug(s)}
            className={cn(
              "rounded-sm px-3 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest transition-colors",
              slug === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {POLICY_LABEL[s]}
          </button>
        ))}
      </div>
      <PolicyEditor key={slug} slug={slug} />
    </section>
  );
}

export function ContentTab() {
  return (
    <div className="space-y-12">
      <Policies />
      <Testimonials />
    </div>
  );
}
