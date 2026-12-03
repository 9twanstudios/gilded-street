import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { CartItem, Product } from "@/lib/cart-types";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { track } from "@/lib/tracking";
import { mergeCartItems } from "@/lib/cart-persistence";

type CartSyncStatus = "guest" | "syncing" | "synced" | "error";

interface CartContextType {
  items: CartItem[];
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  addItem: (product: Product, size: string, options?: { openCart?: boolean }) => void;
  removeItem: (productId: string, size: string) => void;
  updateQuantity: (productId: string, size: string, quantity: number) => void;
  clearCart: () => void;
  total: number;
  itemCount: number;
  syncStatus: CartSyncStatus;
  syncError: string | null;
  storageError: string | null;
  retrySync: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "91fitz_cart_v1";

function readStoredCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is CartItem => {
      const item = entry as any;
      return !!item
        && typeof item.quantity === "number"
        && Number.isFinite(item.quantity)
        && item.quantity > 0
        && typeof item.size === "string"
        && !!item.product
        && typeof item.product.id === "string"
        && typeof item.product.name === "string"
        && typeof item.product.price === "number";
    });
  } catch {
    return [];
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(readStoredCart);
  const [isOpen, setIsOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CartSyncStatus>("guest");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const syncRequestRef = useRef(0);
  const { user } = useAuth();

  // Keep a local copy so guest carts survive refreshes and sign-in handoff.
  // A storage failure is surfaced; the in-memory cart remains usable for this session.
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      setStorageError(null);
    } catch {
      setStorageError("This browser could not save the cart for the next visit. Keep this tab open while you shop.");
    }
  }, [items]);

  // Serialize account-cart replacement writes so older requests cannot overtake newer ones.
  // The local cart remains the source of truth when a remote write fails.
  const syncToDb = useCallback(async (updatedItems: CartItem[]) => {
    if (!user) {
      setSyncStatus("guest");
      setSyncError(null);
      return;
    }

    const requestId = ++syncRequestRef.current;
    setSyncStatus("syncing");
    setSyncError(null);

    const write = async () => {
      const { error: deleteError } = await supabase.from("cart_items").delete().eq("user_id", user.id);
      if (deleteError) throw deleteError;

      if (updatedItems.length > 0) {
        const { error: insertError } = await supabase.from("cart_items").insert(
          updatedItems.map((item) => ({
            user_id: user.id,
            product_id: item.product.id,
            size: item.size,
            quantity: item.quantity,
          })),
        );
        if (insertError) throw insertError;
      }
    };

    const queuedWrite = syncQueueRef.current.catch(() => undefined).then(write);
    syncQueueRef.current = queuedWrite;

    try {
      await queuedWrite;
      if (requestId === syncRequestRef.current) {
        setSyncStatus("synced");
        setSyncError(null);
      }
    } catch (error) {
      if (requestId === syncRequestRef.current) {
        setSyncStatus("error");
        setSyncError(error instanceof Error ? error.message : "Account cart sync failed.");
      }
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      syncRequestRef.current += 1;
      setSyncStatus("guest");
      setSyncError(null);
    }
  }, [user]);

  const retrySync = useCallback(async () => {
    if (!user) return;
    const requestId = ++syncRequestRef.current;
    setSyncStatus("syncing");
    setSyncError(null);
    try {
      // Re-read first: a previous read failure must never overwrite an unseen account cart.
      const { data: dbItems, error } = await supabase
        .from("cart_items")
        .select("*, products(*)")
        .eq("user_id", user.id);
      if (requestId !== syncRequestRef.current) return;
      if (error) throw error;

      const loaded: CartItem[] = (dbItems ?? [])
        .filter((item: any) => item.products)
        .map((item: any) => ({
          product: {
            id: item.products.id,
            slug: item.products.slug ?? undefined,
            name: item.products.name,
            price: item.products.price,
            originalPrice: item.products.original_price ?? undefined,
            image: item.products.image,
            category: item.products.category,
            badge: item.products.badge as any,
            description: item.products.description ?? "",
            sizes: item.products.sizes,
            inStock: item.products.in_stock,
          },
          quantity: item.quantity,
          size: item.size || "",
        }));
      const merged = mergeCartItems(loaded, items);
      setItems(merged);
      await syncToDb(merged);
    } catch (error) {
      if (requestId === syncRequestRef.current) {
        setSyncStatus("error");
        setSyncError(error instanceof Error ? error.message : "Could not retry account cart sync.");
      }
    }
  }, [user, items, syncToDb]);

  // Hydrate the account cart after auth resolves. A failed read leaves the local cart intact.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const loadCart = async () => {
      setSyncStatus("syncing");
      setSyncError(null);
      try {
        const { data: dbItems, error } = await supabase
          .from("cart_items")
          .select("*, products(*)")
          .eq("user_id", user.id);
        if (error) throw error;
        if (cancelled) return;

        const loaded: CartItem[] = (dbItems ?? [])
          .filter((item: any) => item.products)
          .map((item: any) => ({
            product: {
              id: item.products.id,
              slug: item.products.slug ?? undefined,
              name: item.products.name,
              price: item.products.price,
              originalPrice: item.products.original_price ?? undefined,
              image: item.products.image,
              category: item.products.category,
              badge: item.products.badge as any,
              description: item.products.description ?? "",
              sizes: item.products.sizes,
              inStock: item.products.in_stock,
            },
            quantity: item.quantity,
            size: item.size || "",
          }));

        const merged = mergeCartItems(loaded, items);
        setItems(merged);
        await syncToDb(merged);
      } catch (error) {
        if (!cancelled) {
          setSyncStatus("error");
          setSyncError(error instanceof Error ? error.message : "Could not load your account cart.");
        }
      }
    };
    void loadCart();
    return () => { cancelled = true; };
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const addItem = useCallback((product: Product, size: string, options?: { openCart?: boolean }) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id && i.size === size);
      let updated: CartItem[];
      if (existing) {
        updated = prev.map((i) =>
          i.product.id === product.id && i.size === size
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      } else {
        updated = [...prev, { product, quantity: 1, size }];
      }
      syncToDb(updated);
      return updated;
    });
    track.addToCart(product.id, size, product.price);
    setIsOpen(options?.openCart ?? true);
  }, [syncToDb]);

  const removeItem = useCallback((productId: string, size: string) => {
    setItems((prev) => {
      const updated = prev.filter((i) => !(i.product.id === productId && i.size === size));
      syncToDb(updated);
      return updated;
    });
  }, [syncToDb]);

  const updateQuantity = useCallback((productId: string, size: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId, size);
      return;
    }
    setItems((prev) => {
      const updated = prev.map((i) =>
        i.product.id === productId && i.size === size ? { ...i, quantity } : i
      );
      syncToDb(updated);
      return updated;
    });
  }, [removeItem, syncToDb]);

  const clearCart = useCallback(() => {
    setItems([]);
    syncToDb([]);
  }, [syncToDb]);

  const total = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider value={{
      items, isOpen, setIsOpen, addItem, removeItem, updateQuantity, clearCart,
      total, itemCount, syncStatus, syncError, storageError, retrySync,
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
};
