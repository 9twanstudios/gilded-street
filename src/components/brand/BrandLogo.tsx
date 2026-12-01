interface BrandLogoProps {
  variant?: "wordmark" | "mark" | "stacked";
  tone?: "gold" | "white" | "black";
  className?: string;
  alt?: string;
}

export function BrandLogo({
  variant = "wordmark",
  tone = "gold",
  className = "",
  alt,
}: BrandLogoProps) {
  const suffix = tone === "gold" ? "" : `-${tone}`;
  const src = `/brand/91fitz-${variant}${suffix}.svg`;

  return (
    <img
      src={src}
      alt={alt ?? (variant === "mark" ? "91FITZ" : "91FITZ — The Gilded Streets")}
      className={className}
      draggable={false}
      decoding="async"
    />
  );
}
