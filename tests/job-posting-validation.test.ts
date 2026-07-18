import { describe, expect, it } from "vitest";

import { employerJobPostingCreateSchema } from "@/lib/validation/jobPostingSchemas";

describe("job posting validation boundary", () => {
  it("rejects salary ranges where the minimum exceeds the maximum", () => {
    // This catches malformed submissions before they enter the database or appear in review queues.
    const result = employerJobPostingCreateSchema.safeParse({
      title: "Backend Engineer",
      description:
        "Design APIs, automate moderation workflows, and help the platform team ship reliable internal tools.",
      location: "Remote",
      employmentType: "FULL_TIME",
      salaryMin: 200000,
      salaryMax: 150000
    });

    expect(result.success).toBe(false);
  });
});
