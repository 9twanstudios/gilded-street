import { useState } from "react";
import { useAllWithdrawals, formatKES } from "@/hooks/use-wallet";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle, XCircle, Clock } from "lucide-react";
import { QueryError } from "@/components/QueryError";

export default function AdminWithdrawals() {
  const { data: withdrawals, isLoading, isError, refetch } = useAllWithdrawals();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);

  const refreshFinanceViews = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-withdrawals"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-ledger"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-wallets"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] }),
    ]);
  };

  // Server decides: checks balance, debits wallet, writes ledger + audit log atomically.
  const updateStatus = async (id: string, status: "approved" | "rejected", admin_note?: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const { error } = await (supabase.rpc as any)("decide_withdrawal", {
        _id: id, _approve: status === "approved", _note: admin_note || null,
      });
      if (error) throw error;
      toast.success(`Withdrawal ${status}`);
      await refreshFinanceViews();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Withdrawal decision failed. Refresh and try again.");
    } finally {
      setBusyId(null);
    }
  };

  const markPaid = async (id: string) => {
    if (busyId) return;
    const reference = window.prompt("Enter the M-Pesa or bank provider reference for the payout already sent:");
    if (reference === null) return;
    const cleanReference = reference.trim();
    if (cleanReference.length < 4 || cleanReference.length > 120) {
      toast.error("Enter a valid payout reference (4–120 characters).");
      return;
    }
    setBusyId(id);
    try {
      const { error } = await (supabase.rpc as any)("complete_withdrawal", {
        _id: id,
        _payment_reference: cleanReference,
      });
      if (error) throw error;
      toast.success("Payout marked completed");
      await refreshFinanceViews();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payout could not be marked completed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <h1 className="font-heading text-4xl text-gold-gradient mb-6">Withdrawals</h1>

      <p className="mb-4 text-xs text-muted-foreground">Approving reserves the creator balance and creates a pending payout ledger entry. Send the payout through your payment provider first, then record its reference with “Mark paid”.</p>
      {isError && <div className="mb-4"><QueryError message="Withdrawal requests could not be loaded." onRetry={() => { void refetch(); }} /></div>}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">User</th>
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Amount</th>
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Status</th>
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Date</th>
                <th className="text-left p-4 text-xs font-display uppercase tracking-wider text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={5} className="p-4 text-muted-foreground text-center">Loading...</td></tr>
              ) : isError ? (
                <tr><td colSpan={5} className="p-4 text-muted-foreground text-center">Retry loading withdrawal requests above.</td></tr>
              ) : !withdrawals?.length ? (
                <tr><td colSpan={5} className="p-4 text-muted-foreground text-center">No withdrawals</td></tr>
              ) : (
                withdrawals.map((w: any) => (
                  <tr key={w.id} className="border-b border-border/50 hover:bg-surface-elevated transition-colors">
                    <td className="p-4 text-sm text-foreground">{w.profiles?.full_name || w.profiles?.email || "—"}</td>
                    <td className="p-4 text-sm text-primary font-display font-bold">{formatKES(w.amount)}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-1">
                        {w.status === "approved" || w.status === "completed" ? <CheckCircle className="h-4 w-4 text-success" /> :
                         w.status === "rejected" ? <XCircle className="h-4 w-4 text-destructive" /> :
                         <Clock className="h-4 w-4 text-muted-foreground" />}
                        <span className="text-xs font-display font-bold uppercase tracking-wider">{w.status}</span>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-muted-foreground">{new Date(w.created_at).toLocaleDateString()}</td>
                    <td className="p-4">
                      {w.status === "pending" && (
                        <div className="flex gap-2">
                          <Button size="sm" disabled={!!busyId} onClick={() => updateStatus(w.id, "approved")} className="bg-success hover:bg-success/90 text-success-foreground text-xs">Approve</Button>
                          <Button size="sm" disabled={!!busyId} variant="outline" onClick={() => updateStatus(w.id, "rejected")} className="border-destructive text-destructive text-xs">Reject</Button>
                        </div>
                      )}
                      {w.status === "approved" && (
                        <Button size="sm" disabled={!!busyId} onClick={() => markPaid(w.id)} className="bg-primary text-primary-foreground text-xs">Mark paid</Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
