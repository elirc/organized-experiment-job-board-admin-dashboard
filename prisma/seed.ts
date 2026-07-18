import { PrismaClient, UserRole, EmploymentType, JobPostingStatus } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const acme = await prisma.organization.upsert({
    where: { slug: "acme-industries" },
    update: {},
    create: {
      slug: "acme-industries",
      name: "Acme Industries"
    }
  });

  const users = [
    {
      email: "admin@jobboard.local",
      name: "Avery Admin",
      role: UserRole.PLATFORM_ADMIN
    },
    {
      email: "moderator@jobboard.local",
      name: "Morgan Moderator",
      role: UserRole.MODERATOR
    },
    {
      email: "support@jobboard.local",
      name: "Skyler Support",
      role: UserRole.SUPPORT_ANALYST
    },
    {
      email: "employer@acme.local",
      name: "Emerson Employer",
      role: UserRole.EMPLOYER,
      organizationId: acme.id
    }
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: user,
      create: user
    });
  }

  const employer = await prisma.user.findUniqueOrThrow({
    where: { email: "employer@acme.local" }
  });

  await prisma.jobPosting.upsert({
    where: { id: "sample-job-posting-1" },
    update: {},
    create: {
      id: "sample-job-posting-1",
      organizationId: acme.id,
      submittedById: employer.id,
      title: "Senior Backend Engineer",
      description: "Own core APIs, moderation tooling, and employer workflows.",
      location: "Remote (US)",
      employmentType: EmploymentType.FULL_TIME,
      salaryMin: 150000,
      salaryMax: 190000,
      status: JobPostingStatus.SUBMITTED,
      submittedAt: new Date()
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
