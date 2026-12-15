import rulesJson from "@/content/rules.json";

export interface RuleMeta {
  id: string;
  title: string;
  severity: "breaking" | "deprecation" | "behavior";
  category: "api" | "types" | "behavior" | "ssr" | "testing" | "compat";
  confidence: "high" | "medium" | "low";
  effortMinutes: number;
  autofixable: boolean;
  docsUrl: string;
  package: string;
  summary: string;
  language?: string;
}

interface RulesFile {
  tool: { name: string; version: string };
  fileRules: RuleMeta[];
  projectRules: RuleMeta[];
  languageRules?: RuleMeta[];
}

const library = rulesJson as RulesFile;

export const fileRules = library.fileRules;
export const projectRules = library.projectRules;
export const languageRules = library.languageRules ?? [];
export const allRules: RuleMeta[] = [...library.fileRules, ...library.projectRules, ...languageRules];
export const ruleCount = allRules.length;
export const languageRuleCount = languageRules.length;

export const languageLabels: Record<string, string> = {
  javascript: "JavaScript",
  python: "Python",
  go: "Go",
  rust: "Rust",
  php: "PHP",
  ruby: "Ruby",
  java: "Java",
};

export function getRule(id: string): RuleMeta | undefined {
  return allRules.find((rule) => rule.id === id);
}

export function rulesBySeverity(severity: RuleMeta["severity"]): RuleMeta[] {
  return allRules.filter((rule) => rule.severity === severity);
}

export const categoryLabels: Record<RuleMeta["category"], string> = {
  api: "API",
  types: "Types",
  behavior: "Behavior",
  ssr: "Server rendering",
  testing: "Testing",
  compat: "Package compatibility",
};
