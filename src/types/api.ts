export type SessionResponse = {
  user: {
    id: string;
    email: string;
    name: string;
    role: "PLATFORM_ADMIN" | "MODERATOR" | "SUPPORT_ANALYST" | "EMPLOYER";
    organizationId: string | null;
  } | null;
};

export type JobPostingRecord = {
  id: string;
  title: string;
  location: string;
  status: string;
  salaryMin: number | null;
  salaryMax: number | null;
  submittedAt: string | null;
  rejectionReason: string | null;
  employmentType: string;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  submittedBy: {
    id: string;
    name: string;
    email: string;
  };
  moderationFlags: Array<{
    id: string;
    reason: string;
    note: string;
    status: string;
    createdAt: string;
  }>;
};

export type JobPostingListResponse = {
  filters: Record<string, unknown>;
  summary: Array<{
    status: string;
    _count: {
      _all: number;
    };
  }>;
  jobPostings: JobPostingRecord[];
};

export type ModerationQueueResponse = {
  moderationQueue: Array<{
    id: string;
    reason: string;
    note: string;
    createdAt: string;
    jobPostingId: string;
    jobPosting: {
      id: string;
      title: string;
      status: string;
      organization: {
        name: string;
      };
      submittedBy: {
        name: string;
        email: string;
      };
    };
  }>;
};

export type SavedSearchRecord = {
  id: string;
  name: string;
  scope: "JOB_POSTINGS" | "MODERATION_QUEUE";
  lastRunAt: string | null;
  lastMatchCount: number | null;
  filters: Record<string, unknown>;
  runs: Array<{
    id: string;
    source: string;
    matchCount: number;
    createdAt: string;
  }>;
};

export type SavedSearchListResponse = {
  savedSearches: SavedSearchRecord[];
};
