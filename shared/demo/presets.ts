import {
  DEFAULT_HACK2SKILL_RUBRIC,
  type ProjectBrief,
} from '../schemas.js';

export interface SampleBriefPreset {
  id: string;
  label: string;
  category: string;
  brief: ProjectBrief;
}

export const SAMPLE_BRIEF_PRESETS: SampleBriefPreset[] = [
  {
    id: 'clinical-triage-agent',
    label: 'Rural Clinic Discharge Follow-Up Agent',
    category: 'Healthcare Operations',
    brief: {
      title: 'CareBridge Discharge Follow-Up Planner',
      problemStatement:
        'District hospitals discharge chronic-care patients with paper instructions, leading to high 30-day readmissions because community nurses lack a structured workflow to verify medication changes, flag red-flag symptoms, and coordinate follow-up visits under strict privacy constraints.',
      track: 'Build an AI Agent That Gets Things Done',
      domain: 'Healthcare Operations & Community Nursing',
      targetUsers: 'Discharge coordinators, community health nurses, and hospital quality leads',
      timeBudgetHours: 48,
      teamSize: 3,
      teamSkills: 'React, TypeScript, Node.js, Firebase, Gemini API, healthcare UX',
      requiredTech: 'Gemini 4 Flash, Cloud Firestore, Cloud Run, Firebase Authentication',
      prohibitedTech: 'Unverified third-party patient data brokers or plaintext PHI logging',
      deploymentConstraints:
        'Single Cloud Run container, HTTPS only, strict user-scoped access, offline-capable test suite',
      rubricScaleLabel: 'Qualitative Readiness (Unweighted)',
      rubricSourceNote:
        'Default team quality parameters — official event weights are not assumed unless entered by the user.',
      rubricCriteria: [...DEFAULT_HACK2SKILL_RUBRIC],
    },
  },
  {
    id: 'supply-disruption-agent',
    label: 'Cold-Chain Disruption Response Agent',
    category: 'Logistics & AgriTech',
    brief: {
      title: 'ColdRoute Disruption Playbook Agent',
      problemStatement:
        'Regional agricultural cooperatives lose perishable produce when weather closures or refrigeration faults hit transit corridors. Dispatchers need an AI agent that synthesizes live corridor alerts, evaluates cold-storage fallback capacity, and produces an actionable rerouting and QA checklist in minutes.',
      track: 'Build an AI Agent That Gets Things Done',
      domain: 'Agricultural Cold-Chain Logistics',
      targetUsers: 'Regional cold-chain dispatchers and cooperative operations managers',
      timeBudgetHours: 36,
      teamSize: 4,
      teamSkills: 'TypeScript, React, Express, Cloud Run, GIS data modeling, QA automation',
      requiredTech: 'Gemini with Google Search grounding, Firebase Auth, Cloud Run',
      prohibitedTech: 'Paid enterprise ERP connectors unavailable during hackathon',
      deploymentConstraints: 'Low-latency mobile-friendly web workspace under 10 MB repository size',
      rubricScaleLabel: 'Qualitative Readiness (Unweighted)',
      rubricSourceNote:
        'Default team quality parameters — official event weights are not assumed unless entered by the user.',
      rubricCriteria: [...DEFAULT_HACK2SKILL_RUBRIC],
    },
  },
  {
    id: 'civic-accessibility-auditor',
    label: 'Municipal Digital Accessibility Remediation Agent',
    category: 'Civic Tech & Accessibility',
    brief: {
      title: 'CivicA11y Remediation Engineering Planner',
      problemStatement:
        'Small municipal web teams must comply with WCAG 2.2 AA across dozens of public-service forms and portals, yet lack specialized accessibility engineers to translate audit reports into prioritized component fixes, automated test assertions, and compliance documentation.',
      track: 'Build an AI Agent That Gets Things Done',
      domain: 'Public-Sector Digital Accessibility',
      targetUsers: 'Municipal web engineers, QA leads, and digital compliance officers',
      timeBudgetHours: 48,
      teamSize: 2,
      teamSkills: 'TypeScript, React, WCAG 2.2 AA, Vitest, Cloud Run',
      requiredTech: 'Gemini API with Search grounding, Cloud Firestore, React',
      prohibitedTech: 'Automated scraping of private citizen portals without authorization',
      deploymentConstraints: 'WCAG AA compliant UI, keyboard-first navigation, reduced-motion support',
      rubricScaleLabel: 'Qualitative Readiness (Unweighted)',
      rubricSourceNote:
        'Default team quality parameters — official event weights are not assumed unless entered by the user.',
      rubricCriteria: [...DEFAULT_HACK2SKILL_RUBRIC],
    },
  },
];
