import { z } from 'zod';

export const DOCUMENT_TYPES = ['prescription', 'lab', 'radiograph', 'other'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'application/pdf'] as const;

export const documentSchema = z.object({
  id: z.string(),
  profile_id: z.string(),
  type: z.enum(DOCUMENT_TYPES),
  mime: z.string(),
  size: z.number(),
  taken_on: z.string().nullable(),
  is_sample: z.boolean(),
  created_at: z.string(),
});

export const documentDetailSchema = documentSchema.extend({
  url: z.string(),
  url_expires_in: z.number(),
});

export const documentPageSchema = z.object({
  items: z.array(documentSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export type AppDocument = z.infer<typeof documentSchema>;
export type AppDocumentDetail = z.infer<typeof documentDetailSchema>;

export type PickedFile = {
  uri: string;
  name: string;
  mimeType: string;
  size: number | null;
};

export type PickProblem = 'tooLarge' | 'unsupported';

export const checkPicked = (file: PickedFile): PickProblem | null => {
  if (!(ALLOWED_MIME as readonly string[]).includes(file.mimeType)) {
    return 'unsupported';
  }
  if (file.size !== null && file.size > MAX_UPLOAD_BYTES) {
    return 'tooLarge';
  }
  return null;
};

export const normalizeMime = (mime: string | undefined | null, uri: string): string => {
  if (mime && mime !== 'image') {
    return mime === 'image/jpg' ? 'image/jpeg' : mime;
  }
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) {
    return 'image/png';
  }
  if (lower.endsWith('.pdf')) {
    return 'application/pdf';
  }
  return 'image/jpeg';
};

export const extensionFor = (mime: string): string =>
  mime === 'image/png' ? 'png' : mime === 'application/pdf' ? 'pdf' : 'jpg';
