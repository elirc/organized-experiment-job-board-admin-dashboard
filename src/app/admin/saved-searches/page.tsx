import { SavedSearchesPanel } from "@/components/admin/SavedSearchesPanel";
import { AdminShell } from "@/components/layout/AdminShell";

export default function SavedSearchesPage() {
  return (
    <AdminShell
      title="Saved Searches"
      description="Saved searches persist validated filter JSON, remain owner-scoped, and can run manually or from the internal digest workflow."
    >
      <SavedSearchesPanel />
    </AdminShell>
  );
}
