import { ModerationQueuePanel } from "@/components/admin/ModerationQueuePanel";
import { AdminShell } from "@/components/layout/AdminShell";

export default function ModerationPage() {
  return (
    <AdminShell
      title="Moderation Queue"
      description="Open flags stay visible until a moderator resolves the child flag and then makes an explicit parent posting decision."
    >
      <ModerationQueuePanel />
    </AdminShell>
  );
}
