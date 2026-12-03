import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";

const ALLOWED = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_BYTES = 5 * 1024 * 1024;
type AllowedImageType = (typeof ALLOWED)[number];

const FOLDER_ROOTS: Record<string, "profiles" | "fits" | "creators"> = {
  profiles: "profiles",
  fits: "fits",
  creators: "creators",
  products: "creators",
  drops: "creators",
  media: "creators",
};

async function detectImageType(file: File): Promise<{ mime: AllowedImageType; extension: string }> {
  if (file.size <= 0) throw new Error("The selected image is empty.");
  if (file.size > MAX_BYTES) throw new Error("Image must be under 5 MB.");

  // Do not trust the browser-provided MIME type alone; check the actual file signature.
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.length >= 8
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const isWebp = bytes.length >= 12
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";

  if (isJpeg) return { mime: "image/jpeg", extension: "jpg" };
  if (isPng) return { mime: "image/png", extension: "png" };
  if (isWebp) return { mime: "image/webp", extension: "webp" };
  throw new Error("The file does not appear to be a valid JPG, PNG or WebP image.");
}

/** Owner-scoped storage path: profiles|fits|creators/<uid>/<unique-file>. */
export async function uploadImage(file: File, folder = "media"): Promise<string> {
  const root = FOLDER_ROOTS[folder];
  if (!root) throw new Error("This upload destination is not supported.");

  const { mime, extension } = await detectImageType(file);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw new Error("Your sign-in could not be verified. Sign in again and retry.");
  if (!user) throw new Error("Sign in to upload.");

  const uniqueId = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  const path = `${root}/${user.id}/${Date.now()}-${uniqueId.slice(0, 12)}.${extension}`;
  const { error } = await supabase.storage.from("product-images").upload(path, file, {
    cacheControl: "31536000",
    contentType: mime,
    upsert: false,
  });
  if (error) throw new Error(`Image upload failed: ${error.message}`);

  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  if (!data.publicUrl) throw new Error("The image uploaded, but its public URL could not be created.");
  return data.publicUrl;
}

interface Props {
  value: string;
  onChange: (url: string) => void;
  folder?: string;
  label?: string;
  onUploadingChange?: (uploading: boolean) => void;
}

export function MediaUploader({ value, onChange, folder, label = "Upload image", onUploadingChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);

  const handle = async (file?: File) => {
    if (!file || busy) return;
    setBusy(true);
    onUploadingChange?.(true);
    try {
      onChange(await uploadImage(file, folder));
      toast.success("Image uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed. Check your connection and retry.");
    } finally {
      setBusy(false);
      onUploadingChange?.(false);
    }
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!busy) setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDrag(false);
        if (!busy) void handle(event.dataTransfer.files?.[0]);
      }}
      className={`relative rounded-lg border-2 border-dashed p-3 transition-colors ${drag ? "border-primary bg-primary/5" : "border-border"} ${busy ? "opacity-80" : ""}`}
      aria-busy={busy}
    >
      {value ? (
        <div className="relative">
          <img src={value} alt="Uploaded preview" className="h-40 w-full rounded object-cover" />
          <Button type="button" size="icon" variant="secondary" aria-label="Remove image" className="absolute right-2 top-2 h-7 w-7" disabled={busy} onClick={() => onChange("")}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex h-32 w-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground hover:text-primary disabled:cursor-not-allowed">
          {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
          <span>{busy ? "Uploading…" : `${label} — drag & drop or tap`}</span>
          <span className="text-xs">JPG, PNG, WebP · max 5 MB</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={ALLOWED.join(",")}
        className="hidden"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void handle(file);
        }}
      />
    </div>
  );
}
