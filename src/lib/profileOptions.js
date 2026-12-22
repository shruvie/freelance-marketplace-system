// Option lists for profile fields (onboarding + freelancer profile editing).
import { DESIGNATION_KEYWORDS, SKILL_KEYWORDS } from '@/lib/talentKeywords';

export const PROFESSIONAL_TITLES = [
  "Full Stack Developer", "Frontend Developer", "Backend Developer", "Web Developer", "Software Developer", "Software Engineer", "Mobile App Developer", "Android Developer", "iOS Developer", "Flutter Developer", "React Native Developer", "React Developer", "Next.js Developer", "Node.js Developer", "Python Developer", "Java Developer", "C++ Developer", "C Developer", "C# Developer", ".NET Developer", "PHP Developer", "Laravel Developer", "Django Developer", "Spring Boot Developer", "Ruby on Rails Developer", "Go Developer", "Rust Developer", "WordPress Developer", "Shopify Developer", "Webflow Developer", "Game Developer", "Unity Developer", "Unreal Engine Developer", "AR/VR Developer", "AI Engineer", "Machine Learning Engineer", "Deep Learning Engineer", "Generative AI Engineer", "AI Software Engineer", "NLP Engineer", "Computer Vision Engineer", "Data Scientist", "Data Analyst", "Data Engineer", "Business Intelligence Analyst", "BI Developer", "MLOps Engineer", "AI Researcher", "Prompt Engineer", "RAG Engineer", "LLM Engineer", "Blockchain Developer", "Web3 Developer", "Smart Contract Developer", "Solidity Developer", "Cybersecurity Analyst", "Cybersecurity Engineer", "Ethical Hacker", "Penetration Tester", "Security Engineer", "Cloud Engineer", "Cloud Architect", "DevOps Engineer", "Site Reliability Engineer", "AWS Cloud Engineer", "Azure Cloud Engineer", "Google Cloud Engineer", "Database Administrator", "Database Developer", "Systems Administrator", "Network Engineer", "QA Engineer", "Quality Assurance Tester", "Manual Tester", "Automation Tester", "SDET", "Performance Tester", "Test Engineer", "Technical Support Specialist", "IT Support Specialist", "UI/UX Designer", "UX Designer", "UI Designer", "Product Designer", "UX Researcher", "Interaction Designer", "Visual Designer", "Web Designer", "Graphic Designer", "Brand Designer", "Logo Designer", "Illustrator", "Motion Graphics Designer", "Motion Designer", "3D Designer", "3D Artist", "3D Modeler", "Character Designer", "Game UI Designer", "Design Systems Designer", "Presentation Designer", "Packaging Designer", "Content Writer", "Technical Writer", "Copywriter", "SEO Writer", "Blog Writer", "Creative Writer", "Script Writer", "Ghostwriter", "UX Writer", "Editor", "Proofreader", "Translator", "Transcriptionist", "Social Media Manager", "Social Media Specialist", "Social Media Strategist", "Community Manager", "Digital Marketing Specialist", "Digital Marketing Manager", "SEO Specialist", "SEO Consultant", "SEM Specialist", "PPC Specialist", "Google Ads Specialist", "Meta Ads Specialist", "Email Marketing Specialist", "Content Marketing Specialist", "Growth Marketer", "Marketing Analyst", "Affiliate Marketing Specialist", "Influencer Marketing Specialist", "Public Relations Specialist", "Brand Strategist", "Business Consultant", "Management Consultant", "Strategy Consultant", "Financial Analyst", "Financial Consultant", "Accounting Specialist", "Bookkeeper", "Virtual Assistant", "Project Manager", "Product Manager", "Product Owner", "Scrum Master", "Agile Coach", "Business Analyst", "Technical Project Manager", "Operations Manager", "Operations Specialist", "Recruiter", "Talent Acquisition Specialist", "HR Consultant", "Customer Success Specialist", "Customer Support Specialist", "Sales Representative", "Sales Consultant", "Business Development Representative", "Business Development Manager", "Lead Generation Specialist", "E-commerce Specialist", "E-commerce Manager", "Shopify Expert", "Amazon Seller Specialist", "Market Research Analyst", "Research Assistant", "Career Consultant", "Online Tutor", "Subject Matter Expert", "Language Tutor", "Music Teacher", "Video Editor", "Video Producer", "Videographer", "Photographer", "Voice Over Artist", "Voice Actor", "Audio Engineer", "Podcast Producer", "Animator", "2D Animator", "3D Animator", "VFX Artist", "Film Editor", "Architect", "Interior Designer", "CAD Designer", "Mechanical Designer", "Electrical Designer", "Civil Engineer", "Technical Consultant", "Legal Consultant", "Legal Researcher", "Paralegal", "Resume Writer", "Resume Designer", "Instructional Designer", "E-learning Developer", "Course Creator", "Notion Consultant", "Automation Specialist", "n8n Automation Specialist", "Zapier Specialist", "Make.com Specialist", "API Developer", "Integration Specialist", "AI Automation Specialist"
];

export const SKILLS_LIST = [
  "JavaScript", "TypeScript", "React.js", "Next.js", "Node.js", "Python", "Django", "Flask", "Java", "Spring Boot",
  "C++", "C#", ".NET", "Ruby", "Ruby on Rails", "PHP", "Laravel", "Go", "Rust", "Swift", "Kotlin", "React Native", "Flutter",
  "HTML5", "CSS3", "Tailwind CSS", "SASS", "UI/UX Design", "Figma", "Adobe XD", "Sketch", "Adobe Photoshop", "Adobe Illustrator",
  "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch", "GraphQL", "REST API", "Docker", "Kubernetes",
  "AWS", "Google Cloud", "Azure", "CI/CD", "Git", "Machine Learning", "Deep Learning", "NLP", "Computer Vision",
  "TensorFlow", "PyTorch", "Data Analysis", "Data Science", "Pandas", "NumPy", "Blockchain", "Solidity", "Web3.js",
  "Smart Contracts", "Cybersecurity", "Penetration Testing", "SEO", "Digital Marketing", "Content Writing",
  "Copywriting", "Project Management", "Agile", "Scrum", "Business Analysis", "Quality Assurance", "Testing"
];

// Case-insensitive de-duplication, keeping the first spelling seen.
function merge(...lists) {
  const seen = new Set();
  const out = [];
  for (const item of lists.flat()) {
    const key = String(item).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(String(item).trim());
  }
  return out;
}

const asOptions = (list) => list.map((label) => ({ label }));

export const PROFESSIONS = merge(PROFESSIONAL_TITLES, DESIGNATION_KEYWORDS).sort((a, b) => a.localeCompare(b));
export const SKILLS = merge(SKILLS_LIST, SKILL_KEYWORDS).sort((a, b) => a.localeCompare(b));

export const SERVICES = [
  'Web Development', 'Frontend Development', 'Backend Development', 'Full-Stack Development',
  'Mobile App Development', 'E-commerce Development', 'WordPress Development', 'Shopify Development',
  'API Development & Integration', 'UI/UX Design', 'Product Design', 'Web Design', 'Design Systems',
  'Prototyping & Wireframing', 'Logo & Brand Identity', 'Graphic Design', 'Illustration',
  'Motion Graphics', 'Video Editing', '3D Modeling & Rendering', 'AI & Machine Learning',
  'AI Chatbots & Agents', 'LLM Integration', 'Data Analysis', 'Data Engineering', 'Data Visualization',
  'DevOps & Cloud', 'Cybersecurity', 'QA & Testing', 'Blockchain Development', 'Game Development',
  'Content Writing', 'Copywriting', 'Technical Writing', 'Translation', 'SEO',
  'Social Media Marketing', 'Paid Ads Management', 'Email Marketing', 'Market Research',
  'Business Consulting', 'Project Management', 'Virtual Assistance', 'Customer Support',
  'Bookkeeping & Accounting', 'Workflow Automation',
];

export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Freelance / contract', 'Internship'];

// Keep in sync with PROJECT_TYPES in src/lib/profile-content.js
export const PROJECT_TYPES = ['Client project', 'Personal project', 'Freelance / contract', 'Open source'];

export const PROFESSION_OPTIONS = asOptions(PROFESSIONS);
export const SKILL_OPTIONS = asOptions(SKILLS);
export const SERVICE_OPTIONS = asOptions(SERVICES);
