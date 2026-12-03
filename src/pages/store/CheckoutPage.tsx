import { useCart } from "@/hooks/use-cart";
import { useAuth } from "@/hooks/use-auth";
import { formatPrice } from "@/hooks/use-products";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { WhatsAppButton, buildOrderMessage } from "@/components/store/WhatsAppButton";
import { CheckCircle, CreditCard, Smartphone } from "lucide-react";
import { track } from "@/lib/tracking";
import { readAttribution } from "@/lib/attribution";
import { getProvider } from "@/lib/upal";
import SEO from "@/components/SEO";
import { CartSyncNotice } from "@/components/store/CartSyncNotice";

type PendingOrder = {
  id: string;
  total: number;
  code: string | null;
  phone: string;
  status: string;
  paymentReference: string | null;
};

export default function CheckoutPage() {
  const { items, total, clearCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const resumeOrderId = searchParams.get("order");
  const [resumeAttempt, setResumeAttempt] = useState(0);
  const [resumingOrder, setResumingOrder] = useState(Boolean(resumeOrderId));
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [payMethod, setPayMethod] = useState<"pesapal" | "mpesa">("pesapal");
  const [pending, setPending] = useState<PendingOrder | null>(null);
  const [mpesaCode, setMpesaCode] = useState("");
  const [paySubmitted, setPaySubmitted] = useState(false);

  // Restore the customer-owned pending order from Supabase, not browser storage.
  // Row-level security remains responsible for restricting this read to its owner.
  useEffect(() => {
    if (authLoading) return;
    if (!user || !resumeOrderId) {
      if (resumeOrderId && !user) setResumeError("Sign in to resume this order.");
      setResumingOrder(false);
      return;
    }

    let cancelled = false;
    setResumingOrder(true);
    setResumeError(null);

    const restoreOrder = async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id,total,external_ref,phone,payment_reference,payment_method,status")
        .eq("id", resumeOrderId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("We couldn't find that order in your account.");
      if (data.payment_method !== "mpesa_till") {
        throw new Error("This order is not awaiting an M-Pesa Till code. Check My Fitz for its latest status.");
      }
      if (cancelled) return;
      setPending({
        id: data.id,
        total: data.total,
        code: data.external_ref,
        phone: data.phone ?? "",
        status: data.status,
        paymentReference: data.payment_reference,
      });
      setPaySubmitted(Boolean(data.payment_reference));
    };

    void restoreOrder()
      .catch((error) => {
        if (!cancelled) setResumeError(error instanceof Error ? error.message : "We couldn't restore this order.");
      })
      .finally(() => {
        if (!cancelled) setResumingOrder(false);
      });

    return () => { cancelled = true; };
  }, [authLoading, user, resumeOrderId, resumeAttempt]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);

    if (!user) { toast.error("Please sign in to place an order."); return; }

    setLoading(true);
    try {
      const attribution = readAttribution();
      const phone = formData.get("phone") as string;
      const { data: created, error: fnError } = await supabase.functions.invoke("create-order", {
        body: {
          items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity, size: i.size })),
          phone,
          payment_method: payMethod === "mpesa" ? "mpesa_till" : "pesapal",
          shipping_address: formData.get("address") as string,
          delivery_notes: formData.get("notes") as string,
          attribution,
        },
      });
      if (fnError) {
        let msg = fnError.message;
        try { msg = (await (fnError as any).context?.json())?.error ?? msg; } catch { /* keep default */ }
        throw new Error(msg);
      }
      if (created?.error) throw new Error(created.error);
      track.checkoutStarted(created.order_id, created.total);

      if (payMethod === "mpesa") {
        clearCart();
        setPending({
          id: created.order_id,
          total: created.total,
          code: created.order_code ?? null,
          phone,
          status: "pending",
          paymentReference: null,
        });
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set("order", created.order_id);
        setSearchParams(nextParams, { replace: true });
        return;
      }
      const provider = getProvider("pesapal");
      const res = await provider.createCheckout({
        orderId: created.order_id,
        amount: created.total,
        callbackUrl: `${window.location.origin}/account?tab=orders`,
        customer: { phone },
      });
      if (!res.redirectUrl) throw new Error("Pesapal did not return a payment link. Your order is saved; check My Fitz before trying again.");
      window.location.href = res.redirectUrl;
    } catch (err: any) {
      toast.error(err.message || "Failed to place order");
    } finally {
      setLoading(false);
    }
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("record-payment", {
        body: { order_id: pending.id, method: "mpesa_till", provider_reference: mpesaCode, payer_phone: pending.phone },
      });
      if (error) {
        let msg = error.message;
        try { msg = (await (error as any).context?.json())?.error ?? msg; } catch { /* keep default */ }
        throw new Error(msg);
      }
      if (data?.error) throw new Error(data.error);
      setPaySubmitted(true);
      setPending((current) => current ? { ...current, paymentReference: mpesaCode } : current);
    } catch (err: any) {
      toast.error(err.message || "Could not submit payment");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading && resumeOrderId) {
    return <div className="container flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground" role="status">Restoring your order…</div>;
  }

  if (resumingOrder) {
    return <div className="container flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground" role="status">Restoring your order…</div>;
  }

  if (resumeError) {
    return (
      <div className="container mx-auto max-w-lg py-20 text-center">
        <h1 className="font-heading text-3xl text-foreground">Order recovery</h1>
        <p className="mt-3 text-sm text-muted-foreground">{resumeError}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!user ? (
            <Button asChild><Link to={`/auth/sign-in?next=${encodeURIComponent(`/checkout?order=${resumeOrderId}`)}`}>Sign in to resume</Link></Button>
          ) : (
            <Button type="button" onClick={() => setResumeAttempt((attempt) => attempt + 1)}>Try again</Button>
          )}
          <Button asChild variant="outline"><Link to="/account?tab=orders">View My Orders</Link></Button>
        </div>
      </div>
    );
  }

  if (pending) {
    return (
      <div className="container mx-auto max-w-md py-20 text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-success/20">
          <CheckCircle className="h-8 w-8 text-success" />
        </div>
        <h1 className="mb-2 font-heading text-4xl text-gold-gradient">
          {paySubmitted ? "Payment Submitted" : pending.status === "pending" ? "Order Awaiting Payment" : "Order Status"}
        </h1>
        {pending.code && <p className="mb-1 text-sm text-muted-foreground">Order <span className="font-bold text-primary">{pending.code}</span></p>}
        <p className="mb-3 text-muted-foreground">Order total: <span className="font-bold text-foreground">{formatPrice(pending.total)}</span></p>
        {pending.status !== "pending" && (
          <p className="mb-6 text-xs text-muted-foreground">Current order status: <span className="font-semibold uppercase text-foreground">{pending.status}</span></p>
        )}
        {paySubmitted ? (
          <p className="mb-8 text-sm text-foreground" role="status">
            Your M-Pesa code has been received. Payment is awaiting verification; submitting a code does not mark the order as paid. Follow the verified order status in My Fitz.
          </p>
        ) : pending.status === "pending" && pending.code ? (
          <form onSubmit={submitPayment} className="mb-8 space-y-4 text-left">
            <Label className="text-muted-foreground">Pay via M-Pesa, then enter the confirmation code</Label>
            <Input
              value={mpesaCode}
              onChange={(e) => setMpesaCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))}
              placeholder="e.g. QHD8392KLM"
              maxLength={12}
              minLength={8}
              pattern="[A-Za-z0-9]{8,12}"
              aria-describedby="mpesa-code-help"
              required
              className="bg-input border-border text-foreground uppercase focus:border-primary"
            />
            <p id="mpesa-code-help" className="text-xs text-muted-foreground">Enter the 8–12 character confirmation code exactly as shown by M-Pesa.</p>
            <Button type="submit" disabled={loading || !/^[A-Z0-9]{8,12}$/.test(mpesaCode)} className="w-full bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark">
              {loading ? "Submitting..." : "Submit M-Pesa Code"}
            </Button>
          </form>
        ) : (
          <p className="mb-8 text-sm text-muted-foreground">This order is no longer waiting for an M-Pesa code. Check My Fitz for the latest verified order and fulfilment status.</p>
        )}
        <Button asChild variant="outline" className="border-primary text-primary font-display font-bold uppercase tracking-wider">
          <Link to="/account?tab=orders">View My Orders</Link>
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container py-20 text-center">
        <h1 className="font-heading text-4xl text-foreground mb-4">Your cart is empty</h1>
        <p className="text-muted-foreground mb-6">Add some items to proceed to checkout.</p>
        <Button asChild className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark">
          <Link to="/shop">Shop Now</Link>
        </Button>
      </div>
    );
  }

  const waMessage = buildOrderMessage(
    items.map((i) => ({ name: i.product.name, size: i.size, quantity: i.quantity, price: i.product.price * i.quantity })),
    total
  );

  return (
    <div className="container py-8">
      <SEO title="Checkout | 91 Fitz" description="Complete your 91 Fitz order." noindex />
      <h1 className="font-heading text-5xl text-gold-gradient mb-8">Checkout</h1>
      <div className="mb-6"><CartSyncNotice /></div>

      {!user && (
        <div className="bg-card border border-primary/30 rounded-lg p-4 mb-6 flex items-center justify-between">
          <p className="text-muted-foreground text-sm">Sign in to place your order</p>
          <Button asChild size="sm" className="bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark">
            <Link to="/auth/sign-in?next=%2Fcheckout">Sign In</Link>
          </Button>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-card rounded-lg border border-border p-6 space-y-4">
            <h2 className="font-display font-bold uppercase tracking-wider text-foreground">Shipping Details</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label className="text-muted-foreground">First Name</Label>
                <Input name="firstName" required className="bg-input border-border text-foreground focus:border-primary" />
              </div>
              <div>
                <Label className="text-muted-foreground">Last Name</Label>
                <Input name="lastName" required className="bg-input border-border text-foreground focus:border-primary" />
              </div>
            </div>
            <div>
              <Label className="text-muted-foreground">Phone</Label>
              <Input name="phone" type="tel" required placeholder="0712345678" className="bg-input border-border text-foreground focus:border-primary" />
            </div>
            <div>
              <Label className="text-muted-foreground">Address</Label>
              <Input name="address" required className="bg-input border-border text-foreground focus:border-primary" />
            </div>
            <div>
              <Label className="text-muted-foreground">Delivery notes (optional)</Label>
              <Input name="notes" maxLength={300} placeholder="e.g. Leave at reception" className="bg-input border-border text-foreground focus:border-primary" />
            </div>
          </div>

          <div className="bg-card rounded-lg border border-border p-6">
            <h2 className="font-display font-bold uppercase tracking-wider text-foreground mb-4">Payment Method</h2>
            <div className="space-y-3" role="radiogroup" aria-label="Payment method">
              {([
                { id: "pesapal", title: "Pesapal", sub: "M-Pesa, Card, or Bank", Icon: CreditCard },
                { id: "mpesa", title: "M-Pesa Till", sub: "Pay directly, then enter your M-Pesa code", Icon: Smartphone },
              ] as const).map(({ id, title, sub, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={payMethod === id}
                  onClick={() => setPayMethod(id)}
                  className={`w-full flex items-center gap-3 p-4 rounded-lg border transition-all ${payMethod === id ? "border-primary bg-primary/10" : "border-border"}`}
                >
                  <Icon className="h-5 w-5 text-primary" />
                  <div className="text-left">
                    <p className="text-sm font-display font-bold text-foreground">{title}</p>
                    <p className="text-xs text-muted-foreground">{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={loading || !user}
            className="w-full bg-primary text-primary-foreground font-display font-bold uppercase tracking-wider hover:bg-gold-dark shadow-gold hover:shadow-gold-lg transition-all duration-300"
          >
            {loading ? "Processing..." : payMethod === "mpesa" ? `Place Order · ${formatPrice(total)}` : `Pay ${formatPrice(total)} via Pesapal`}
          </Button>

          <div className="text-center text-xs text-muted-foreground uppercase tracking-wider font-display">or</div>

          <WhatsAppButton message={waMessage} label="Complete via WhatsApp" size="lg" className="w-full" />
        </form>

        <div className="bg-card rounded-lg border border-border p-6 h-fit">
          <h2 className="font-display font-bold uppercase tracking-wider text-foreground mb-4">Order Summary</h2>
          <div className="space-y-3 mb-6">
            {items.map((item) => (
              <div key={`${item.product.id}-${item.size}`} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{item.product.name} × {item.quantity} ({item.size})</span>
                <span className="text-foreground font-medium">{formatPrice(item.product.price * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-border pt-4 flex justify-between">
            <span className="font-display font-bold uppercase tracking-wider text-foreground">Total</span>
            <span className="text-primary font-heading text-2xl">{formatPrice(total)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
