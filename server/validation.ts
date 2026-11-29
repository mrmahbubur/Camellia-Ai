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
  passcode: z.string().min(6, 'Admin passcode must be at least 6 characters.').max(128).optional(),
});

export const syncDataSchema = z.object({
  notes: z.string().max(10_000).optional(),
  themePreference: z.enum(['dark', 'light']).optional(),
  chatSessionCount: z.number().int().nonnegative().max(10_000).optional(),
  savedChats: z.array(z.any()).max(30).optional(),
  savedData: z
    .object({
      notes: z.string().max(10_000).optional(),
      themePreference: z.enum(['dark', 'light']).optional(),
      chatSessionCount: z.number().int().nonnegative().max(10_000).optional(),
      savedChats: z.array(z.any()).max(30).optional(),
    })
    .optional(),
});

export const adminUpdateModelSchema = z.object({
  status: z.enum(['approved', 'needs_review', 'disabled', 'retired']).optional(),
  pricingTier: z.enum(['free', 'paid', 'unverified']).optional(),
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
