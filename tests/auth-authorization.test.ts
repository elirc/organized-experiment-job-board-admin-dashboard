import { describe, expect, it } from "vitest";

import { assertPermissionForUser } from "@/lib/auth/guards";
import { ApiError } from "@/lib/http/api-error";

describe("authorization guard", () => {
  it("rejects a support analyst from a review-only action with 403", () => {
    // This catches the production bug where a read-only role accidentally gains approval powers.
    const actor = {
      id: "user_1",
      email: "support@jobboard.local",
      name: "Support Analyst",
      role: "SUPPORT_ANALYST" as const,
      organizationId: null
    };

    expect(() => assertPermissionForUser(actor, "adminJobsReview")).toThrowError(ApiError);

    try {
      assertPermissionForUser(actor, "adminJobsReview");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(403);
    }
  });
});
