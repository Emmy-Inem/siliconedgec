export interface SalaryBenchmark {
  region: string;
  role: string;
  salary: string;
  sourceLabel: string;
  sourceUrl: string;
}

export interface CareerGuide {
  introduction: string;
  pathways: string[];
  portfolioProof: string;
  benchmarks: [SalaryBenchmark, SalaryBenchmark];
  outlook: string;
  note?: string;
}

const cloud: CareerGuide = {
  introduction: "Build practical Azure administration experience that can support a move into cloud support and infrastructure roles.",
  pathways: ["Cloud support associate", "Junior Azure administrator", "Junior cloud engineer", "Cloud operations analyst"],
  portfolioProof: "A documented Azure environment with identity controls, networking, monitoring, recovery and infrastructure as code.",
  benchmarks: [
    {
      region: "United States",
      role: "Network and computer systems administrators",
      salary: "$99,130 median annual pay, latest official figure (published 2026)",
      sourceLabel: "U.S. Bureau of Labor Statistics",
      sourceUrl: "https://www.bls.gov/ooh/computer-and-information-technology/network-and-computer-systems-administrators.htm",
    },
    {
      region: "United Kingdom",
      role: "Network managers working with on-site, hybrid and cloud systems",
      salary: "£36,000 starter to £75,000 experienced",
      sourceLabel: "UK National Careers Service",
      sourceUrl: "https://nationalcareers.service.gov.uk/job-profiles/network-manager",
    },
  ],
  outlook: "The BLS projects about 13,400 U.S. network and systems administrator openings a year from 2025 to 2035, including replacement openings.",
};

const cybersecurity: CareerGuide = {
  introduction: "Develop the investigation, documentation and lab experience used in entry-level security operations work.",
  pathways: ["Junior SOC analyst", "Security operations associate", "Information security analyst", "Vulnerability management assistant"],
  portfolioProof: "A complete incident investigation with an evidence log, timeline, severity assessment, containment plan and professional report.",
  benchmarks: [
    {
      region: "United States",
      role: "Information security analysts",
      salary: "$129,180 median annual pay, latest official figure (published 2026)",
      sourceLabel: "U.S. Bureau of Labor Statistics",
      sourceUrl: "https://www.bls.gov/ooh/computer-and-information-technology/information-security-analysts.htm",
    },
    {
      region: "United Kingdom",
      role: "IT security co-ordinators and information security analysts",
      salary: "£35,000 starter to £76,000 experienced",
      sourceLabel: "UK National Careers Service",
      sourceUrl: "https://nationalcareers.service.gov.uk/job-profiles/it-security-co-ordinator",
    },
  ],
  outlook: "The BLS projects 21% employment growth for U.S. information security analysts from 2025 to 2035, much faster than its average for all occupations.",
};

const ai: CareerGuide = {
  introduction: "Apply AI confidently in research, analysis, communication and process improvement within your existing profession.",
  pathways: ["AI-literate business analyst", "Operations and process improvement", "Research and reporting specialist", "AI workflow coordinator"],
  portfolioProof: "A responsible AI-assisted workflow with prompts, validation checks, privacy safeguards and a comparison against the manual process.",
  benchmarks: [
    {
      region: "United States",
      role: "Operations research analysts, an adjacent analytical role",
      salary: "$88,940 median annual pay, latest official figure (published 2026)",
      sourceLabel: "U.S. Bureau of Labor Statistics",
      sourceUrl: "https://www.bls.gov/ooh/math/operations-research-analysts.htm",
    },
    {
      region: "United Kingdom",
      role: "Business analysts, an adjacent process-improvement role",
      salary: "£23,000 starter to £55,000 experienced",
      sourceLabel: "UK National Careers Service",
      sourceUrl: "https://nationalcareers.service.gov.uk/job-profiles/business-analyst",
    },
  ],
  outlook: "The BLS projects 12% employment growth for U.S. operations research analysts from 2025 to 2035. AI capability can complement, rather than replace, the requirements of these roles.",
  note: "This is a professional AI literacy programme, not an AI engineering or MLOps qualification. The related-role figures are context, not a direct salary outcome of this course.",
};

const data: CareerGuide = {
  introduction: "Practise the Python, SQL, pipeline and cloud workflow skills used across junior data engineering and data operations roles.",
  pathways: ["Junior data engineer", "Data operations associate", "ETL developer", "Junior analytics engineer"],
  portfolioProof: "A scheduled end-to-end pipeline with validated ingestion, transformations, warehouse modelling, tests and an operations runbook.",
  benchmarks: [
    {
      region: "United States",
      role: "Data scientists, a related data occupation",
      salary: "$120,230 median annual pay, latest official figure (published 2026)",
      sourceLabel: "U.S. Bureau of Labor Statistics",
      sourceUrl: "https://www.bls.gov/ooh/math/data-scientists.htm",
    },
    {
      region: "United Kingdom",
      role: "Data scientists, whose profile also lists data engineer as an alternative title",
      salary: "£32,000 starter to £83,000 experienced",
      sourceLabel: "UK National Careers Service",
      sourceUrl: "https://nationalcareers.service.gov.uk/job-profiles/data-scientist",
    },
  ],
  outlook: "The BLS projects 35% employment growth for U.S. data scientists from 2025 to 2035. This broader occupation is related to, but not identical with, data engineering.",
};

const software: CareerGuide = {
  introduction: "Build and document backend applications, APIs and databases as evidence for junior software development opportunities.",
  pathways: ["Junior backend developer", "Software developer", "API developer", "Junior full-stack developer"],
  portfolioProof: "A working backend project with APIs, database design, authentication, tests and clear technical documentation.",
  benchmarks: [
    {
      region: "United States",
      role: "Software developers",
      salary: "$135,980 median annual pay, latest official figure (published 2026)",
      sourceLabel: "U.S. Bureau of Labor Statistics",
      sourceUrl: "https://www.bls.gov/ooh/computer-and-information-technology/software-developers.htm",
    },
    {
      region: "United Kingdom",
      role: "Software developers",
      salary: "£30,000 starter to £75,000 experienced",
      sourceLabel: "UK National Careers Service",
      sourceUrl: "https://nationalcareers.service.gov.uk/job-profiles/software-developer",
    },
  ],
  outlook: "The BLS projects 10% growth across U.S. software developers, quality assurance analysts and testers from 2025 to 2035.",
};

const GUIDES: Record<string, CareerGuide> = {
  "cloud-engineering-microsoft-azure": cloud,
  "cloud-engineering-accelerator-4-week-hands-on-bootcamp": cloud,
  "cybersecurity-fundamentals-network-security": cybersecurity,
  "ai-beginners-llm-productivity": ai,
  "data-engineering-sql-etl-warehousing": data,
  "software-engineering-backend-dev": software,
};

export function careerGuideForCourse(course: { slug?: string | null; category?: string | null }): CareerGuide {
  if (course.slug && GUIDES[course.slug]) return GUIDES[course.slug];

  switch (course.category) {
    case "Cloud Engineering":
    case "DevOps":
      return cloud;
    case "Cybersecurity":
      return cybersecurity;
    case "Artificial Intelligence & Machine Learning":
      return ai;
    case "Data Engineering":
      return data;
    default:
      return software;
  }
}
