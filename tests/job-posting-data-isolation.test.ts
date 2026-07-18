import { describe, expect, it, vi } from "vitest";

import { createJobPostingService } from "@/services/jobPostingService";

describe("organization ownership isolation", () => {
  it("does not return a posting when an employer asks for another organization's job", async () => {
    // This catches the classic data leak where ownership checks validate the user but forget the row-level scope.
    const service = createJobPostingService({
      jobPostingRepository: {
        createSubmittedJobPosting: vi.fn(),
        listForAdmin: vi.fn(),
        findById: vi.fn(),
        findByIdForOrganization: vi.fn().mockResolvedValue(null),
        updateReview: vi.fn(),
        getAdminSummary: vi.fn()
      },
      auditLogRepository: {
        create: vi.fn()
      }
    });

    await expect(service.getEmployerJobPosting("job_other_org", "org_acme")).rejects.toMatchObject({
      status: 404
    });
  });
});
