import { addDays, format, subDays } from 'date-fns';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/utils/crypto.js';
import { createProjectInTx } from '../src/services/projectService.js';
import { applyProjectCompletionRatingTx } from '../src/services/ratingEngine.js';

const prisma = new PrismaClient();

async function seedDevelopment() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo seed in production environment.');
  }

  console.log('Seeding BriefLoop development database...');
  const demoPasswordHash = await hashPassword('demo12345');
  const now = new Date();

  const demoBuilder = await prisma.user.upsert({
    where: { email: 'builder@demo.briefloop' },
    create: {
      name: 'Ronak (Demo Builder)',
      email: 'builder@demo.briefloop',
      passwordHash: demoPasswordHash,
      roles: ['BUILDER', 'CLIENT'],
      emailVerified: true,
    },
    update: {},
  });

  await prisma.builderProfile.upsert({
    where: { userId: demoBuilder.id },
    create: {
      userId: demoBuilder.id,
      fullName: 'Ronak Samal',
      professionalTitle: 'Full-Stack Web & BriefLoop Builder',
      bio: 'Transforming rough client ideas into clear, verifiable web products with daily visual proof.',
      location: 'Gurugram, India',
      experienceLevel: 'Advanced',
      availability: 'Available',
      published: true,
      memberSince: '2025-02-01',
      primarySkills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL'],
      secondarySkills: ['Tailwind CSS', 'Prisma'],
      languages: ['TypeScript', 'JavaScript'],
      frameworks: ['React', 'Express', 'Vite'],
      tools: ['Git', 'Docker'],
      specializations: ['E-Commerce', 'Web Development'],
      preferredCategories: ['Web Development', 'E-Commerce'],
      preferredWorkload: 'Medium',
    },
    update: {},
  });

  const demoClient = await prisma.user.upsert({
    where: { email: 'client@demo.briefloop' },
    create: {
      name: 'Rohan Mehra (Demo Client)',
      email: 'client@demo.briefloop',
      passwordHash: demoPasswordHash,
      roles: ['CLIENT'],
      emailVerified: true,
    },
    update: {},
  });

  await prisma.clientProfile.upsert({
    where: { userId: demoClient.id },
    create: {
      userId: demoClient.id,
      fullName: 'Rohan Mehra',
      companyName: 'KalaVastra Textiles',
      clientType: 'Startup',
      bio: 'Launching modern ethnic wear storefronts with clean WhatsApp & UPI ordering.',
      location: 'Delhi, India',
      published: true,
      showHistoryPublicly: true,
      interestedCategories: ['E-Commerce', 'Web Development'],
      preferredTechnologies: ['React', 'Node.js'],
      budgetRange: '₹20,000 – ₹60,000',
      preferredDuration: '2–4 weeks',
      preferredExperience: 'Any',
    },
    update: {},
  });

  // Seed 6 diverse published marketplace builders (spanning 650 BR to 1410 BR)
  const marketplaceSeeds = [
    {
      email: 'aarav@seed.briefloop',
      name: 'Aarav Kulkarni',
      title: 'Full-Stack React & Node.js Engineer',
      bio: 'Building fast D2C storefronts, SaaS dashboards, and reliable APIs for early-stage startups.',
      location: 'Bengaluru, India',
      experienceLevel: 'Expert' as const,
      availability: 'Available' as const,
      memberSince: '2024-06-15',
      primarySkills: ['React', 'Node.js', 'MongoDB', 'TypeScript'],
      secondarySkills: ['PostgreSQL', 'Tailwind CSS'],
      languages: ['TypeScript', 'JavaScript'],
      frameworks: ['React', 'Express', 'Next.js'],
      tools: ['Docker', 'Vite', 'Git'],
      specializations: ['E-Commerce', 'SaaS Dashboards'],
      preferredCategories: ['Web Development', 'E-Commerce', 'Backend Development'],
      preferredWorkload: 'Heavy',
      buildRating: 1410,
      completedProjects: 14,
      onTimeRate: 96,
      updateConsistency: 94,
      service: {
        title: 'Full-Stack Web App MVP',
        description: 'End-to-end React + Node.js web application with auth and database.',
        category: 'Web Development',
        priceMin: 25000,
        priceMax: 60000,
        priceLabel: '₹25,000 – ₹60,000',
        deliveryDays: 21,
        technologies: ['React', 'Node.js', 'MongoDB'],
      },
      portfolio: {
        title: 'KalaVastra D2C Storefront',
        description: 'Custom storefront with WhatsApp ordering and UPI checkout.',
        techStack: ['React', 'Node.js', 'MongoDB'],
        category: 'E-Commerce',
        liveUrl: 'https://example.com/kalavastra',
        completionDate: '2026-02-18',
      },
    },
    {
      email: 'zoya@seed.briefloop',
      name: 'Zoya Merchant',
      title: 'Product Designer & Figma Systems Lead',
      bio: 'Crafting editorial web experiences, design systems, and high-converting mobile flows.',
      location: 'Mumbai, India',
      experienceLevel: 'Advanced' as const,
      availability: 'Limited_Availability' as const,
      memberSince: '2025-01-10',
      primarySkills: ['UI/UX', 'Figma', 'React'],
      secondarySkills: ['Prototyping', 'Design Systems'],
      languages: ['HTML', 'CSS'],
      frameworks: ['Tailwind CSS'],
      tools: ['Figma', 'Framer'],
      specializations: ['UI/UX Design', 'Design Systems'],
      preferredCategories: ['UI/UX Design', 'Frontend Development'],
      preferredWorkload: 'Medium',
      buildRating: 1240,
      completedProjects: 8,
      onTimeRate: 92,
      updateConsistency: 90,
      service: {
        title: 'Product UI/UX & Interactive Prototype',
        description: 'Wireframes, visual design system, and clickable Figma prototype.',
        category: 'UI/UX Design',
        priceMin: 15000,
        priceMax: 35000,
        priceLabel: '₹15,000 – ₹35,000',
        deliveryDays: 12,
        technologies: ['Figma', 'UI/UX'],
      },
      portfolio: {
        title: 'Noor Wellness Mobile UI',
        description: 'Complete iOS & Android Figma kit with 40+ screens.',
        techStack: ['Figma', 'UI/UX'],
        category: 'UI/UX Design',
        completionDate: '2026-01-22',
      },
    },
    {
      email: 'kabir@seed.briefloop',
      name: 'Kabir Sen',
      title: 'Flutter & Mobile App Developer',
      bio: 'Cross-platform Flutter apps with offline-first sync and clean animations.',
      location: 'Pune, India',
      experienceLevel: 'Intermediate' as const,
      availability: 'Available' as const,
      memberSince: subDays(now, 9).toISOString().slice(0, 10),
      primarySkills: ['Flutter', 'Node.js', 'MongoDB'],
      secondarySkills: ['Firebase', 'UI/UX'],
      languages: ['Dart', 'JavaScript'],
      frameworks: ['Flutter'],
      tools: ['Android Studio', 'Git'],
      specializations: ['Mobile App Development'],
      preferredCategories: ['Mobile App Development'],
      preferredWorkload: 'Medium',
      buildRating: 1080,
      completedProjects: 3,
      onTimeRate: 100,
      updateConsistency: 88,
      service: {
        title: 'Cross-Platform Flutter App',
        description: 'iOS + Android Flutter build with REST API integration.',
        category: 'Mobile App Development',
        priceMin: 18000,
        priceMax: 42000,
        priceLabel: '₹18,000 – ₹42,000',
        deliveryDays: 18,
        technologies: ['Flutter', 'Node.js'],
      },
      portfolio: {
        title: 'TrackFit Habit Companion',
        description: 'Personal offline-first Flutter habit tracker.',
        techStack: ['Flutter', 'Dart'],
        category: 'Mobile App Development',
        completionDate: '2026-03-01',
      },
    },
    {
      email: 'isha@seed.briefloop',
      name: 'Isha Deshmukh',
      title: 'Python & AI/ML Automation Builder',
      bio: 'Building practical LLM workflows, FastAPI backends, and data pipelines.',
      location: 'Hyderabad, India',
      experienceLevel: 'Intermediate' as const,
      availability: 'Available' as const,
      memberSince: subDays(now, 4).toISOString().slice(0, 10),
      primarySkills: ['Python', 'AI/ML', 'React'],
      secondarySkills: ['PostgreSQL', 'Docker'],
      languages: ['Python', 'TypeScript'],
      frameworks: ['FastAPI', 'React'],
      tools: ['PyTorch', 'LangChain'],
      specializations: ['AI/ML', 'Backend Development'],
      preferredCategories: ['AI/ML', 'Backend Development'],
      preferredWorkload: 'Medium',
      buildRating: 980,
      completedProjects: 2,
      onTimeRate: 85,
      updateConsistency: 82,
      service: {
        title: 'AI Workflow & Python Backend',
        description: 'Custom document/chat AI endpoint with clean React UI.',
        category: 'AI/ML',
        priceMin: 14000,
        priceMax: 38000,
        priceLabel: '₹14,000 – ₹38,000',
        deliveryDays: 14,
        technologies: ['Python', 'AI/ML', 'React'],
      },
      portfolio: {
        title: 'DocuParse Invoice Extractor',
        description: 'Personal AI document parsing pipeline using Python.',
        techStack: ['Python', 'AI/ML'],
        category: 'AI/ML',
        completionDate: '2026-03-10',
      },
    },
    {
      email: 'devansh@seed.briefloop',
      name: 'Devansh Joshi',
      title: 'Java & Database Backend Developer',
      bio: 'Focused on Spring Boot APIs, relational database tuning, and clean microservices.',
      location: 'Remote',
      experienceLevel: 'Beginner' as const,
      availability: 'Available' as const,
      memberSince: subDays(now, 2).toISOString().slice(0, 10),
      primarySkills: ['Java', 'MongoDB', 'Node.js'],
      secondarySkills: ['SQL', 'REST APIs'],
      languages: ['Java', 'JavaScript'],
      frameworks: ['Spring Boot'],
      tools: ['Postman', 'Git'],
      specializations: ['Database Development', 'Backend Development'],
      preferredCategories: ['Backend Development', 'Database Development'],
      preferredWorkload: 'Light',
      buildRating: 650,
      completedProjects: 1,
      onTimeRate: 70,
      updateConsistency: 75,
      service: {
        title: 'REST API & Database Schema Setup',
        description: 'Clean backend service with schema design and docs.',
        category: 'Backend Development',
        priceMin: 8000,
        priceMax: 20000,
        priceLabel: '₹8,000 – ₹20,000',
        deliveryDays: 10,
        technologies: ['Java', 'MongoDB'],
      },
      portfolio: {
        title: 'Inventory Ledger API',
        description: 'Personal Java + MongoDB REST API with role-based auth.',
        techStack: ['Java', 'MongoDB'],
        category: 'Backend Development',
        completionDate: '2026-02-28',
      },
    },
    {
      email: 'tara@seed.briefloop',
      name: 'Tara Nair',
      title: 'Frontend & Interactive Web Specialist',
      bio: 'Accessible React interfaces, landing pages, and smooth micro-interactions.',
      location: 'Kochi, India',
      experienceLevel: 'Beginner' as const,
      availability: 'Available' as const,
      memberSince: subDays(now, 6).toISOString().slice(0, 10),
      primarySkills: ['React', 'UI/UX', 'Figma'],
      secondarySkills: ['HTML', 'CSS'],
      languages: ['JavaScript', 'TypeScript'],
      frameworks: ['React', 'Vite'],
      tools: ['Figma'],
      specializations: ['Frontend Development', 'Web Development'],
      preferredCategories: ['Frontend Development', 'Web Development'],
      preferredWorkload: 'Light',
      buildRating: 840,
      completedProjects: 2,
      onTimeRate: 88,
      updateConsistency: 80,
      service: {
        title: 'Custom Landing Page Build',
        description: 'Responsive React landing page from Figma or brief.',
        category: 'Frontend Development',
        priceMin: 7500,
        priceMax: 18000,
        priceLabel: '₹7,500 – ₹18,000',
        deliveryDays: 7,
        technologies: ['React', 'Figma'],
      },
      portfolio: {
        title: 'Botanica Studio Landing Page',
        description: 'Editorial landing page built with React and Figma.',
        techStack: ['React', 'Figma'],
        category: 'Frontend Development',
        completionDate: '2026-03-04',
      },
    },
  ];

  for (const seed of marketplaceSeeds) {
    const existing = await prisma.user.findUnique({ where: { email: seed.email } });
    if (existing) continue;

    const u = await prisma.user.create({
      data: {
        name: seed.name,
        email: seed.email,
        passwordHash: demoPasswordHash,
        roles: ['BUILDER'],
        emailVerified: true,
      },
    });

    const bp = await prisma.builderProfile.create({
      data: {
        userId: u.id,
        fullName: seed.name,
        professionalTitle: seed.title,
        bio: seed.bio,
        location: seed.location,
        experienceLevel: seed.experienceLevel,
        availability: seed.availability,
        published: true,
        memberSince: seed.memberSince,
        primarySkills: seed.primarySkills,
        secondarySkills: seed.secondarySkills,
        languages: seed.languages,
        frameworks: seed.frameworks,
        tools: seed.tools,
        specializations: seed.specializations,
        preferredCategories: seed.preferredCategories,
        preferredWorkload: seed.preferredWorkload,
        buildRating: seed.buildRating,
        completedProjects: seed.completedProjects,
        onTimeRate: seed.onTimeRate,
        updateConsistency: seed.updateConsistency,
        weightExperience: { Light: 1, Medium: 1, Heavy: 0, Critical: 0 },
      },
    });

    await prisma.builderService.create({
      data: {
        builderId: bp.id,
        ...seed.service,
      },
    });

    await prisma.portfolioProject.create({
      data: {
        builderId: bp.id,
        ...seed.portfolio,
        isVerifiedClientWork: false,
      },
    });
  }

  // Seed sample project for Demo Builder + Demo Client if none exists
  const existingProjects = await prisma.project.count({ where: { builderId: demoBuilder.id } });
  if (existingProjects === 0) {
    await prisma.$transaction(async (tx) => {
      const activeProj = await createProjectInTx(tx, {
        builderId: demoBuilder.id,
        clientId: demoClient.id,
        title: 'KalaVastra Clothing Store',
        clientName: 'Rohan Mehra',
        rawMessage:
          'Bhai ek website chahiye mere clothing store ke liye, modern look aur simple navigation ho. 4 pages honge (Home, Shop, About, Contact) aur WhatsApp order button chahiye. Next month tak live karni hai, photos main Friday tak bhej dunga. Budget around 25k hai, ASAP start karte hain.',
        overrideType: 'ecommerce',
        deadlineIso: format(addDays(now, 14), 'yyyy-MM-dd'),
        budget: '₹25,000',
      });

      await tx.dailyUpdate.createMany({
        data: [
          {
            projectId: activeProj.id,
            builderId: demoBuilder.id,
            date: format(subDays(now, 2), 'yyyy-MM-dd'),
            note: 'Mapped Home, Shop, About, Contact + sticky WhatsApp CTA.',
            clientSummary: 'Mapped Home, Shop, About, Contact + sticky WhatsApp CTA.',
          },
          {
            projectId: activeProj.id,
            builderId: demoBuilder.id,
            date: format(now, 'yyyy-MM-dd'),
            note: 'Order button pre-fills SKU, size, and price in WhatsApp.',
            clientSummary: 'Order button pre-fills SKU, size, and price in WhatsApp.',
          },
        ],
      });

      // Past completed project for real rating transaction
      const pastProj = await createProjectInTx(tx, {
        builderId: demoBuilder.id,
        clientId: demoClient.id,
        title: 'Veda Yoga Studio Landing',
        clientName: 'Meera Nair',
        rawMessage:
          'Clean 3-page landing site for our yoga studio with class schedule, trainer bios, and WhatsApp trial booking.',
        overrideType: 'website',
        deadlineIso: format(subDays(now, 2), 'yyyy-MM-dd'),
        projectWeight: 'Medium',
      });

      await tx.project.update({
        where: { id: pastProj.id },
        data: {
          status: 'closed',
          createdAt: subDays(now, 10),
          completedAt: subDays(now, 4),
          progress: 100,
        },
      });
      await tx.milestone.updateMany({
        where: { projectId: pastProj.id },
        data: { status: 'APPROVED', approvedAt: subDays(now, 4) },
      });
      await applyProjectCompletionRatingTx(tx, pastProj.id, subDays(now, 4));

      await tx.projectRequest.createMany({
        data: [
          {
            clientId: demoClient.id,
            builderId: demoBuilder.id,
            clientName: 'Ananya Verma',
            title: 'Aura Skincare D2C Store',
            description:
              'Need a clean 5-page storefront for 18 organic skincare products with WhatsApp & UPI checkout.',
            category: 'E-Commerce',
            budget: '₹32,000',
            expectedDeadline: format(addDays(now, 21), 'yyyy-MM-dd'),
            features: ['Product catalog', 'Mobile-first shop', 'WhatsApp & UPI checkout'],
            projectWeight: 'Heavy',
            status: 'PENDING',
          },
        ],
      });
    });
  }

  console.log('Development seed completed.');
}

seedDevelopment()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
