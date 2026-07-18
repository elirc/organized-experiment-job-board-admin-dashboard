import { AdminJobPostingsPanel } from "@/components/admin/AdminJobPostingsPanel";
import { AdminShell } from "@/components/layout/AdminShell";

export default function JobPostingsPage() {
  return (
    <AdminShell
      title="Posting Approval Queue"
      description="This view is optimized for explicit review decisions: validate input, authorize the reviewer, apply a service-layer transition, and audit the result."
    >
      <AdminJobPostingsPanel />
    </AdminShell>
  );
}
