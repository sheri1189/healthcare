import { z } from 'zod';

export const CARD_FIELDS = [
  'name',
  'bloodGroup',
  'allergies',
  'conditions',
  'contactName',
  'contactPhone',
  'notes',
] as const;
export type CardField = (typeof CARD_FIELDS)[number];

export const QR_LABELS: Record<CardField, string> = {
  name: 'Name',
  bloodGroup: 'Blood group',
  allergies: 'Allergies',
  conditions: 'Conditions',
  contactName: 'Contact',
  contactPhone: 'Phone',
  notes: 'Notes',
};

export const QR_TITLE = 'Emergency card';
export const MAX_FIELD_LENGTH = 120;
export const MAX_NOTES_LENGTH = 200;
export const MAX_QR_LENGTH = 900;
const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{4,22}$/;

const fieldRecord = <T extends z.ZodType>(schema: T) =>
  z.object({
    name: schema,
    bloodGroup: schema,
    allergies: schema,
    conditions: schema,
    contactName: schema,
    contactPhone: schema,
    notes: schema,
  });

export const cardSchema = z.object({
  values: fieldRecord(z.string()),
  included: fieldRecord(z.boolean()),
});

export type EmergencyCard = z.infer<typeof cardSchema>;

export const emptyCard: EmergencyCard = {
  values: {
    name: '',
    bloodGroup: '',
    allergies: '',
    conditions: '',
    contactName: '',
    contactPhone: '',
    notes: '',
  },
  included: {
    name: true,
    bloodGroup: true,
    allergies: true,
    conditions: false,
    contactName: true,
    contactPhone: true,
    notes: false,
  },
};

export const cardFormSchema = cardSchema.superRefine((card, ctx) => {
  for (const field of CARD_FIELDS) {
    const limit = field === 'notes' ? MAX_NOTES_LENGTH : MAX_FIELD_LENGTH;
    if (card.values[field].trim().length > limit) {
      ctx.addIssue({ code: 'custom', path: ['values', field], message: 'emergencyCard.errors.tooLong' });
    }
  }
  const phone = card.values.contactPhone.trim();
  if (phone !== '' && !PHONE_PATTERN.test(phone)) {
    ctx.addIssue({
      code: 'custom',
      path: ['values', 'contactPhone'],
      message: 'emergencyCard.errors.phoneInvalid',
    });
  }
  if (buildQrText(card).length > MAX_QR_LENGTH) {
    ctx.addIssue({ code: 'custom', path: ['values', 'notes'], message: 'emergencyCard.errors.qrTooLong' });
  }
  if (!hasContent(card)) {
    ctx.addIssue({ code: 'custom', path: ['values', 'name'], message: 'emergencyCard.errors.empty' });
  }
});

export const shownFields = (card: EmergencyCard): CardField[] =>
  CARD_FIELDS.filter((field) => card.included[field] && card.values[field].trim() !== '');

export const hasContent = (card: EmergencyCard): boolean => shownFields(card).length > 0;

export const buildQrText = (card: EmergencyCard): string =>
  [
    QR_TITLE,
    ...shownFields(card).map((field) => `${QR_LABELS[field]}: ${card.values[field].trim()}`),
  ].join('\n');
