import { z } from 'zod';

const BLOCKED_ATTACHMENT_MIME_PREFIXES = [
  'application/x-msdownload',
  'application/x-executable',
  'application/x-sh',
  'application/x-bat',
  'application/x-csh',
  'application/vnd.microsoft.portable-executable',
];

const BLOCKED_ATTACHMENT_EXTENSIONS = /\.(exe|dll|bat|cmd|msi|vbs|ps1|scr|com|pif|jar|apk|deb|rpm)$/i;

export const attachmentSchema = z.object({
  id: z.string().max(128).optional(),
  name: z
    .string()
    .trim()
    .min(1, 'Attachment name is required.')
    .max(255, 'Attachment filename is too long.')
    .refine((val) => !BLOCKED_ATTACHMENT_EXTENSIONS.test(val), {
      message: 'Executable attachment file types are not permitted.',
    }),
  type: z
    .string()
    .trim()
    .max(128)
    .refine(
      (mime) => {
        const lower = mime.toLowerCase();
        return !BLOCKED_ATTACHMENT_MIME_PREFIXES.some((blocked) => lower.startsWith(blocked));
      },
      { message: 'Unsupported executable attachment MIME type.' }
    ),
  data: z.string().max(14_000_000, 'Attachment binary payload exceeds maximum limit.').optional(),
  textContent: z.string().max(250_000, 'Extracted document text exceeds maximum limit.').optional(),
  size: z.number().int().nonnegative().max(15 * 1024 * 1024).optional(),
});

export const historyTurnSchema = z.object({
  role: z.enum(['user', 'assistant', 'model']),
  content: z.string().max(64_000).optional(),
  text: z.string().max(64_000).optional(),
  attachments: z.array(attachmentSchema).max(4).optional(),
});

export const chatRequestSchema = z.object({
  message: z.string().max(64_000, 'Message exceeds the 64,000 character limit.').optional(),
  history: z.array(historyTurnSchema).max(100).optional().default([]),
  attachments: z.array(attachmentSchema).max(8, 'Up to 8 attachments allowed per turn.').optional().default([]),
  model: z.string().trim().max(160).optional(),
  mode: z.enum(['general', 'coder', 'writer', 'researcher', 'tutor', 'translator', 'analyst']).optional().default('general'),
  freeOnly: z.boolean().optional().default(false),
  confirmPaidModel: z.boolean().optional().default(false),
  thinkingLevel: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  webSearchEnabled: z.boolean().optional().default(true),
  systemInstruction: z.string().max(4000).optional(),
  replyLanguage: z.string().trim().max(32).optional().default('auto'),
  language: z.string().trim().max(32).optional(),
});

export const signupSchema = z.object({
  usernameOrEmail: z
    .string()
    .trim()
    .min(3, 'Username or email must be at least 3 characters.')
    .max(120, 'Username or email is too long.')
    .refine((val) => !/\s/.test(val), 'Username or email cannot contain spaces.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters long.')
    .max(256, 'Password is too long.'),
  passwordConfirm: z.string().max(256).optional(),
});

export const loginSchema = z.object({
  usernameOrEmail: z.string().trim().min(1, 'Username or email is required.').max(120),
  password: z.string().min(1, 'Password is required.').max(256),
});

export const claimAdminSchema = z.object({
  passcode: z.string().trim().min(6, 'Admin passcode must be at least 6 characters.').max(128).optional(),
});

export const adminStatusResponseSchema = z.object({
  success: z.literal(true),
  hasAdmin: z.boolean(),
  passcodeConfigured: z.boolean(),
  adminEmailRestricted: z.boolean(),
  eligible: z.boolean(),
});

export const adminModelIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, 'Model identifier is required.')
    .max(200, 'Model identifier is too long.')
    .transform((val) => {
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    })
    .refine((val) => val.length > 0 && val.length <= 200, 'Invalid model identifier.'),
});

export const logoutSchema = z
  .object({
    token: z.string().trim().min(1).max(256).optional(),
  })
  .optional()
  .default({});

export const modelsQuerySchema = z.object({
  freeOnly: z.enum(['1', 'true', '0', 'false']).optional(),
});

function isSafeHttpUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const safeIsoTimestampSchema = z
  .string()
  .trim()
  .min(1, 'Timestamp is required.')
  .max(64)
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid ISO timestamp.');

const savedAttachmentMetadataSchema = z
  .object({
    id: z.string().max(128).optional(),
    name: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .refine((val) => !BLOCKED_ATTACHMENT_EXTENSIONS.test(val), {
        message: 'Executable attachment file types are not permitted.',
      }),
    type: z
      .string()
      .trim()
      .max(128)
      .refine(
        (mime) => !BLOCKED_ATTACHMENT_MIME_PREFIXES.some((blocked) => mime.toLowerCase().startsWith(blocked)),
        { message: 'Unsupported executable attachment MIME type.' }
      ),
    size: z.number().int().nonnegative().max(15 * 1024 * 1024).optional(),
  })
  .strict();

const savedSourceSchema = z
  .object({
    index: z.number().int().nonnegative().max(100),
    title: z.string().trim().max(300),
    uri: z
      .string()
      .trim()
      .max(2048)
      .refine(isSafeHttpUrl, 'Source URI must be a valid HTTP or HTTPS URL.'),
    domain: z.string().trim().max(255),
    snippet: z.string().trim().max(1000).optional(),
  })
  .strict();

const savedMessageSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    role: z.enum(['user', 'assistant']),
    text: z.string().max(64_000),
    timestamp: safeIsoTimestampSchema,
    attachments: z.array(savedAttachmentMetadataSchema).max(8).optional(),
    sources: z.array(savedSourceSchema).max(30).optional(),
    searchQueries: z.array(z.string().trim().max(300)).max(20).optional(),
    modelUsed: z.string().trim().max(160).optional(),
    modelIdUsed: z.string().trim().max(160).optional(),
    providerUsed: z.enum(['gemini', 'anthropic', 'openrouter']).optional(),
    switchedFrom: z.string().trim().max(160).optional(),
    feedback: z.enum(['up', 'down']).nullable().optional(),
    error: z.boolean().optional(),
    errorText: z.string().trim().max(1000).optional(),
  })
  .strict();

const savedChatSessionSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    title: z.string().trim().max(200),
    messages: z.array(savedMessageSchema).max(150),
    createdAt: safeIsoTimestampSchema,
    updatedAt: safeIsoTimestampSchema,
    model: z.string().trim().max(160).optional(),
    pinned: z.boolean().optional(),
  })
  .strict();

const syncPayloadFieldsSchema = z
  .object({
    notes: z.string().max(10_000).optional(),
    themePreference: z.enum(['dark', 'light']).optional(),
    chatSessionCount: z.number().int().nonnegative().max(10_000).optional(),
    savedChats: z.array(savedChatSessionSchema).max(30).optional(),
  })
  .strict();

export const syncDataSchema = z
  .object({
    notes: z.string().max(10_000).optional(),
    themePreference: z.enum(['dark', 'light']).optional(),
    chatSessionCount: z.number().int().nonnegative().max(10_000).optional(),
    savedChats: z.array(savedChatSessionSchema).max(30).optional(),
    savedData: syncPayloadFieldsSchema.optional(),
  })
  .strict();

export const modelReviewStatusSchema = z.enum(['approved', 'needs_review', 'disabled', 'retired']);
export const modelPricingTierSchema = z.enum(['free', 'paid', 'unverified']);

export const adminUpdateModelSchema = z.object({
  status: modelReviewStatusSchema.optional(),
  pricingTier: modelPricingTierSchema.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  pricingNote: z.string().trim().min(1).max(200).optional(),
});

export const adminUpdateSettingsSchema = z.object({
  defaultModelId: z.string().trim().min(1).max(160).optional(),
  fallbackModelId: z.union([z.string().trim().max(160), z.null()]).optional(),
  enforceFreeModelsOnly: z.boolean().optional(),
  maxOutputTokens: z.number().int().min(256).max(16384).optional(),
  dailySpendCapUsd: z.number().min(0).max(500).optional(),
});

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ClaimAdminInput = z.infer<typeof claimAdminSchema>;
export type AdminStatusResponse = z.infer<typeof adminStatusResponseSchema>;
export type AdminModelIdParamInput = z.infer<typeof adminModelIdParamSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
export type ModelsQueryInput = z.infer<typeof modelsQuerySchema>;
export type SyncDataInput = z.infer<typeof syncDataSchema>;
export type AdminUpdateModelInput = z.infer<typeof adminUpdateModelSchema>;
export type AdminUpdateSettingsInput = z.infer<typeof adminUpdateSettingsSchema>;
