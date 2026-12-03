import { useEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";
import QRCode from "qrcode";
import { Download, Share2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface StoryCardGeneratorProps {
  title: string;
  image?: string | null;
  price?: number | null;
  tag?: string | null;
  href: string;
}

export function StoryCardGenerator({
  title,
  image,
  price,
  tag,
  href,
}: StoryCardGeneratorProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [qrCode, setQrCode] = useState("");
  const [working, setWorking] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const shareUrl = new URL(href, window.location.origin).toString();
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: "H",
      color: { dark: "#080808", light: "#F4F0E6" },
    })
      .then((value) => {
        if (!cancelled) setQrCode(value);
      })
      .catch(() => {
        if (!cancelled) setQrCode("");
      });
    return () => {
      cancelled = true;
    };
  }, [href]);

  const createStoryFile = async () => {
    if (!cardRef.current) throw new Error("Story card is not ready yet.");
    const canvas = await html2canvas(cardRef.current, {
      backgroundColor: "#080808",
      scale: 10 / 3,
      width: 324,
      height: 576,
      useCORS: true,
      allowTaint: false,
      logging: false,
      imageTimeout: 15000,
    });
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error("The story image could not be exported."));
      }, "image/png");
    });
    const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "91fitz";
    return new File([blob], `91fitz-${safeName}-story.png`, { type: "image/png" });
  };

  const download = async () => {
    setWorking(true);
    try {
      const file = await createStoryFile();
      const objectUrl = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      toast.success("1080 × 1920 story card exported");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Story export failed. Try again.");
    } finally {
      setWorking(false);
    }
  };

  const share = async () => {
    setWorking(true);
    try {
      const file = await createStoryFile();
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "91FITZ — The Gilded Streets",
          text: `${title} · @sipajuice`,
        });
      } else {
        const objectUrl = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        toast.info("Image downloaded. Add it to your Instagram Story.");
      }
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        toast.error(error.message || "Story sharing failed. Download the image instead.");
      }
    } finally {
      setWorking(false);
    }
  };

  const displayPrice = typeof price === "number" && Number.isFinite(price)
    ? `KES ${Math.round(price).toLocaleString("en-KE")}`
    : null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="border-primary/50 text-primary hover:bg-primary/10">
          <Sparkles className="mr-2 h-4 w-4" />
          Create Story
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[min(96vw,28rem)] border-border bg-card p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="font-display uppercase tracking-wider">91FITZ Story Studio</DialogTitle>
          <p className="text-xs text-muted-foreground">Vertical 9:16 artwork · 1080 × 1920 export</p>
        </DialogHeader>

        <div className="mx-auto w-full min-w-0 overflow-x-auto rounded-xl bg-muted/30 p-2">
          <div
            ref={cardRef}
            className="relative mx-auto h-[576px] w-[324px] overflow-hidden bg-[#080808] text-[#F4F0E6]"
            style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
          >
            {image ? (
              <img
                src={image}
                alt=""
                crossOrigin="anonymous"
                className="absolute inset-0 h-full w-full object-cover"
                style={{ opacity: 0.62 }}
              />
            ) : (
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,#29251b_0%,#080808_68%)]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/10 to-black" />
            <div className="absolute inset-0 border-[10px] border-[#DDB653]/90" />
            <div className="absolute left-5 top-5 h-8 w-8 border-l-[5px] border-t-[5px] border-[#DDB653]" />
            <div className="absolute right-5 top-5 h-8 w-8 border-r-[5px] border-t-[5px] border-[#DDB653]" />
            <div className="absolute bottom-5 left-5 h-8 w-8 border-b-[5px] border-l-[5px] border-[#DDB653]" />
            <div className="absolute bottom-5 right-5 h-8 w-8 border-b-[5px] border-r-[5px] border-[#DDB653]" />

            <div className="absolute inset-x-7 top-8 flex items-center justify-between">
              <img src="/brand/91fitz-wordmark.svg" alt="91FITZ — The Gilded Streets" crossOrigin="anonymous" className="h-9 w-auto max-w-[190px] object-contain object-left" />
              <span className="rounded-full border border-[#DDB653]/70 bg-black/50 px-2.5 py-1 text-[9px] font-black tracking-[.2em] text-[#DDB653]">NAIROBI / KE</span>
            </div>

            <div className="absolute inset-x-7 bottom-[158px]">
              <p className="mb-3 inline-flex max-w-full items-center rounded-sm bg-[#DDB653] px-3 py-1.5 text-[10px] font-black uppercase tracking-[.22em] text-[#080808]">
                {(tag || "THE LATEST DROP").slice(0, 30)}
              </p>
              <h2 className="max-h-[106px] overflow-hidden text-[34px] font-black uppercase leading-[.98] tracking-[-.055em] text-[#F4F0E6]">
                {title}
              </h2>
              {displayPrice && (
                <p className="mt-3 inline-block border-b-2 border-[#DDB653] pb-1 text-[23px] font-black tracking-tight text-[#DDB653]">
                  {displayPrice}
                </p>
              )}
            </div>

            <div className="absolute inset-x-7 bottom-8 flex items-end justify-between border-t border-[#DDB653]/60 pt-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[.25em] text-[#DDB653]">The Gilded Streets</p>
                <p className="mt-1 text-[16px] font-black tracking-wide text-[#F4F0E6]">@sipajuice</p>
                <p className="mt-1 text-[8px] uppercase tracking-[.16em] text-white/65">Wear the statement.</p>
              </div>
              <div className="w-[72px] rounded-md bg-[#F4F0E6] p-1.5">
                {qrCode ? (
                  <img src={qrCode} alt="Scan to open this 91FITZ item" className="block aspect-square w-full" />
                ) : (
                  <div className="aspect-square w-full animate-pulse bg-black/10" />
                )}
                <p className="mt-1 text-center text-[7px] font-black uppercase tracking-wider text-[#080808]">Scan to shop</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button type="button" onClick={download} disabled={working || !qrCode} className="font-display font-bold uppercase tracking-wider">
            <Download className="mr-2 h-4 w-4" /> Download PNG
          </Button>
          <Button type="button" onClick={share} disabled={working || !qrCode} variant="outline" className="border-primary text-primary font-display font-bold uppercase tracking-wider">
            <Share2 className="mr-2 h-4 w-4" /> Share image
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
