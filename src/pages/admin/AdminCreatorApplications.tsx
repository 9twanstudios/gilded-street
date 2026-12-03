import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable } from "@/components/admin/DataTable";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";
import { QueryError } from "@/components/QueryError";

export default function AdminCreatorApplications() {
  const qc = useQueryClient();
  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["creator-applications"],
    queryFn: async () => {
      const { data: applications, error } = await supabase
        .from("creator_applications" as any)
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return applications ?? [];
    },
  });

  const decide = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      // Compare-and-set avoids a second admin action overwriting a decision already made.
      const { data: updated, error } = await supabase
        .from("creator_applications" as any)
        .update({ status } as any)
        .eq("id", id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!updated) throw new Error("This application is no longer pending. Refresh the queue and check its current status.");

      // Creator role/profile provisioning runs in the database decision trigger.
      // Audit logging is best-effort and must not roll back or misreport the decision.
      try {
        const { error: auditError } = await supabase.rpc("log_admin_action" as any, {
          _action: `creator_app_${status}`,
          _target_type: "creator_application",
          _target_id: id,
          _meta: {},
        });
        if (auditError && import.meta.env.DEV) console.warn("[admin creator applications] audit log failed", auditError);
      } catch (auditError) {
        if (import.meta.env.DEV) console.warn("[admin creator applications] audit log failed", auditError);
      }

      return status;
    },
    onSuccess: async (status) => {
      toast.success(status === "approved" ? "Creator application approved" : "Creator application rejected");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["creator-applications"] }),
        qc.invalidateQueries({ queryKey: ["creator-map"] }),
        qc.invalidateQueries({ queryKey: ["admin-creator-options"] }),
        qc.invalidateQueries({ queryKey: ["creators-public"] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || "Creator application decision failed. Retry."),
  });

  return (
    <div>
      <PageHeader title="Creator Applications" subtitle="Approve or reject creator-program submissions." />
      {isError ? (
        <div className="rounded-lg border border-border bg-card">
          <QueryError message="Creator applications could not be loaded. The empty queue is hidden until the query succeeds." onRetry={() => { void refetch(); }} />
        </div>
      ) : (
        <DataTable
          rows={(data ?? []) as any[]}
          loading={isLoading}
          empty="No applications."
          columns={[
            { key: "brand", header: "Brand", render: (row: any) => <span className="font-medium">{row.brand_name}</span> },
            { key: "bio", header: "Bio", render: (row: any) => <span className="block max-w-md line-clamp-2 text-muted-foreground">{row.bio}</span> },
            { key: "status", header: "Status", render: (row: any) => <span className="text-xs font-display uppercase tracking-wider text-primary">{row.status}</span> },
            { key: "date", header: "Submitted", render: (row: any) => <span className="text-muted-foreground">{formatDate(row.created_at)}</span> },
            { key: "actions", header: "", render: (row: any) => row.status === "pending" ? (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate({ id: row.id, status: "approved" })}
                  className="bg-primary text-primary-foreground"
                >
                  {decide.isPending && decide.variables?.id === row.id ? "Saving…" : "Approve"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate({ id: row.id, status: "rejected" })}
                  className="border-destructive text-destructive"
                >
                  Reject
                </Button>
              </div>
            ) : null },
          ]}
        />
      )}
    </div>
  );
}
