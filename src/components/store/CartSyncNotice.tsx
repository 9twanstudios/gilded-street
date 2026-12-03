import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";

export function CartSyncNotice({ compact = false }: { compact?: boolean }) {
  const { syncStatus, syncError, storageError, retrySync } = useCart();
  const spacing = compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm";

  let message = "Cart saved on this device. Sign in to sync it across devices.";
  if (syncStatus === "syncing") message = "Syncing your cart with your account…";
  if (syncStatus === "synced") message = "Your cart is saved on this device and synced to your account.";
  if (syncStatus === "error") message = "Your cart is still available on this device, but account sync failed.";
  if (storageError && syncStatus === "synced") {
    message = "Your account cart is synced, but this browser could not keep an offline copy.";
  }
  if (storageError && syncStatus === "guest") {
    message = "Your cart is available in this tab only because this browser could not save an offline copy.";
  }

  return (
    <div
      className={`rounded-lg border border-border bg-surface text-muted-foreground ${spacing}`}
      role={syncStatus === "error" || storageError ? "alert" : "status"}
      aria-live="polite"
    >
      <p>{message}</p>
      {syncError && <p className="mt-1 break-words text-destructive">{syncError}</p>}
      {storageError && <p className="mt-1 text-destructive">{storageError}</p>}
      {syncStatus === "error" && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="mt-2 border-primary text-primary"
          onClick={() => { void retrySync(); }}
        >
          Retry account sync
        </Button>
      )}
    </div>
  );
}
