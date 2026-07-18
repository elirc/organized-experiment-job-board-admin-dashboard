import { describe, expect, it, vi } from "vitest";

import { createJobPostingService } from "@/services/jobPostingService";

describe("job posting state transitions", () => {
  it("rejects approving a posting that is already approved", async () => {
    // This catches double-processing bugs where retried requests silently mutate already-reviewed records.
    const service = createJobPostingService({
      jobPostingRepository: {
        createSubmittedJobPosting: vi.fn(),
        listForAdmin: vi.fn(),
        findById: vi.fn().mockResolvedValue({
          id: "job_1",
          status: "APPROVED"
        }),
        findByIdForOrganization: vi.fn(),
        updateReview: vi.fn(),
        getAdminSummary: vi.fn()
      },
      auditLogRepository: {
        create: vi.fn()
      }
    });

    await expect(
      service.approveJobPosting("job_1", {
        id: "admin_1",
        email: "admin@jobboard.local",
        name: "Admin",
        role: "PLATFORM_ADMIN",
        organizationId: null
      })
    ).rejects.toMatchObject({
      status: 409
    });
  });
});
