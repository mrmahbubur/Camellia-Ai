export type ModelProvider = 'gemini' | 'anthropic' | 'openrouter';
export type ModelPricingTier = 'free' | 'paid' | 'unverified';
export type ModelReviewStatus = 'approved' | 'needs_review' | 'disabled' | 'retired';

export type AssistantMode =
  | 'general'
  | 'coder'
  | 'writer'
  | 'researcher'
  | 'tutor'
  | 'translator'
  | 'analyst';

export type ModelPreset = 'auto' | 'fast' | 'smart' | 'coding';

export interface AssistantModeOption {
  id: AssistantMode;
  label: string;
  shortDesc: string;
}

export const ASSISTANT_MODES: AssistantModeOption[] = [
  { id: 'general', label: 'General', shortDesc: 'Helpful, accurate, concise by default' },
  { id: 'coder', label: 'Coder', shortDesc: 'Complete code, bug fixes & test ideas' },
  { id: 'writer', label: 'Writer', shortDesc: 'Emails, essays, rewriting & tone control' },
  { id: 'researcher', label: 'Researcher', shortDesc: 'Structured synthesis with grounded sources' },
  { id: 'tutor', label: 'Tutor', shortDesc: 'Step-by-step teaching with a quick quiz' },
  { id: 'translator', label: 'Translator', shortDesc: 'Auto-detect language, preserve tone' },
  { id: 'analyst', label: 'Data Analyst', shortDesc: 'Tables, formulas, Excel, SQL & Python' },
];

export interface ModelPresetOption {
  id: ModelPreset;
  label: string;
  description: string;
}

export const MODEL_PRESETS: ModelPresetOption[] = [
  { id: 'auto', label: 'Auto', description: 'Balanced default with automatic free failover' },
  { id: 'fast', label: 'Fast', description: 'Ultra-low latency for quick replies' },
  { id: 'smart', label: 'Smart', description: 'Deeper reasoning & multimodal synthesis' },
  { id: 'coding', label: 'Coding', description: 'Optimized for code, debugging & architecture' },
];

export interface ModelCatalogItem {
  id: string;
  provider: ModelProvider;
  name: string;
  tag: string;
  description: string;
  pricingTier: ModelPricingTier;
  pricingNote: string;
  status?: ModelReviewStatus;
  capabilities: {
    streaming: boolean;
    searchGrounding?: boolean;
    thinking?: boolean;
    multimodal?: boolean;
  };
  isDefault?: boolean;
  providerConfigured: boolean;
}

export interface ModelCatalogResponse {
  defaultModelId: string;
  enforceFreeModelsOnly?: boolean;
  freeOnlyApplied?: boolean;
  lastRefreshedAt?: string;
  models: ModelCatalogItem[];
}

export interface AdminCatalogueEntry extends Omit<ModelCatalogItem, 'isDefault' | 'providerConfigured'> {
  status: ModelReviewStatus;
  discoveredAt?: string;
}

export interface AdminCatalogueStore {
  defaultModelId: string;
  fallbackModelId: string | null;
  enforceFreeModelsOnly: boolean;
  maxOutputTokens: number;
  dailySpendCapUsd: number;
  estimatedSpendTodayUsd: number;
  spendDate: string;
  lastRefreshedAt: string;
  models: AdminCatalogueEntry[];
}

export interface MessageAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  data: string; // Base64 data URL (empty string for text-extracted large docs when binary unnecessary)
  textContent?: string; // Extracted text for PDF/DOCX/CSV/TXT/code
}

export interface GroundedSource {
  index: number;
  title: string;
  uri: string;
  domain: string;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  attachments?: MessageAttachment[];
  sources?: GroundedSource[];
  searchQueries?: string[];
  modelUsed?: string;
  modelIdUsed?: string;
  providerUsed?: ModelProvider;
  switchedFrom?: string;
  feedback?: 'up' | 'down' | null;
  isStreaming?: boolean;
  error?: boolean;
  errorText?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
  model?: string;
  pinned?: boolean;
}

export interface UserSettings {
  model: string;
  modelPreset: ModelPreset;
  mode: AssistantMode;
  freeModelsOnly: boolean;
  thinkingLevel: 'low' | 'medium' | 'high';
  webSearchEnabled: boolean;
  systemInstruction: string;
  language: 'auto' | 'en' | 'bn';
  theme: 'dark' | 'light';
  themePreferenceSet?: boolean;
  threeDView: boolean;
}

export const AVAILABLE_MODEL_IDS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'openrouter/free',
] as const;

export function getSystemTheme(): 'dark' | 'light' {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

export function normalizeModelId(
  requested?: string,
  availableIds: readonly string[] = AVAILABLE_MODEL_IDS,
  defaultId = 'gemini-4-hydrogen'
): string {
  if (requested && availableIds.includes(requested)) {
    return requested;
  }
  if (defaultId && availableIds.includes(defaultId)) {
    return defaultId;
  }
  return availableIds[0] || defaultId || 'gemini-4-hydrogen';
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  model: 'gemini-4-hydrogen',
  modelPreset: 'auto',
  mode: 'general',
  freeModelsOnly: false,
  thinkingLevel: 'medium',
  webSearchEnabled: true,
  systemInstruction: '',
  language: 'auto',
  theme: getSystemTheme(),
  themePreferenceSet: false,
  threeDView: false,
};
