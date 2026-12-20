import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { shrinkPhoto } from "@/lib/imageResize";

type Props = {
  label?: string;
  onUploaded: (url: string) => void;
};

export function PhotoUploader({ label = "Add photo from your phone", onUploaded }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const upload = trpc.media.upload.useMutation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of files) {
        const dataBase64 = await shrinkPhoto(file);
        const result = await upload.mutateAsync({ dataBase64 });
        onUploaded(result.url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "The photo could not be added.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={onPick} />
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
        {busy ? "Adding…" : label}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
