import { z } from 'zod';

export const RELATIONS = ['self', 'spouse', 'child', 'parent', 'sibling', 'other'] as const;
export const CREATABLE_RELATIONS = ['spouse', 'child', 'parent', 'sibling', 'other'] as const;
export const SEXES = ['female', 'male', 'other'] as const;
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export const MINIMUM_SELF_AGE = 18;
export const MAX_LIST_ITEMS = 20;
export const MAX_ITEM_LENGTH = 80;

export type Relation = (typeof RELATIONS)[number];
export type CreatableRelation = (typeof CREATABLE_RELATIONS)[number];
export type Sex = (typeof SEXES)[number];
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

const contactSchema = z.object({ name: z.string(), phone: z.string() });

export const profileSchema = z.object({
  id: z.string(),
  name: z.string(),
  relation: z.enum(RELATIONS),
  birth_date: z.string().nullable(),
  sex: z.enum(SEXES).nullable(),
  blood_group: z.enum(BLOOD_GROUPS).nullable(),
  allergies: z.array(z.string()),
  conditions: z.array(z.string()),
  emergency_contacts: z.array(contactSchema),
});

export const profilePageSchema = z.object({
  items: z.array(profileSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export type Profile = z.infer<typeof profileSchema>;
export type EmergencyContact = z.infer<typeof contactSchema>;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{4,22}$/;

export const parseDate = (value: string): Date | null => {
  if (!DATE_PATTERN.test(value)) {
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
};

export const ageInYears = (birthDate: string, now: Date = new Date()): number | null => {
  const born = parseDate(birthDate);
  if (!born) {
    return null;
  }
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < born.getUTCMonth() ||
    (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate());
  if (beforeBirthday) {
    age -= 1;
  }
  return age;
};

export const parseList = (text: string): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of text.split(/[,\n;،]/)) {
    const item = part.trim();
    const key = item.toLowerCase();
    if (item && !seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
};

export type ProfileFormValues = {
  name: string;
  relation: Relation;
  birthDate: string;
  sex: Sex | '';
  bloodGroup: BloodGroup | '';
  allergies: string;
  conditions: string;
  contactName: string;
  contactPhone: string;
};

const listIssues = (
  text: string,
  path: 'allergies' | 'conditions',
  ctx: z.RefinementCtx,
): void => {
  const items = parseList(text);
  if (items.length > MAX_LIST_ITEMS || items.some((item) => item.length > MAX_ITEM_LENGTH)) {
    ctx.addIssue({ code: 'custom', path: [path], message: 'profiles.errors.tooMany' });
  }
};

export const profileFormSchema = z
  .object({
    name: z.string().trim().min(1, 'profiles.errors.nameRequired').max(120, 'profiles.errors.nameRequired'),
    relation: z.enum(RELATIONS, 'profiles.errors.relationRequired'),
    birthDate: z.string().trim(),
    sex: z.enum([...SEXES, '']),
    bloodGroup: z.enum([...BLOOD_GROUPS, '']),
    allergies: z.string(),
    conditions: z.string(),
    contactName: z.string().trim().max(120),
    contactPhone: z.string().trim(),
  })
  .superRefine((value, ctx) => {
    if (value.birthDate) {
      const born = parseDate(value.birthDate);
      if (!born) {
        ctx.addIssue({ code: 'custom', path: ['birthDate'], message: 'profiles.errors.birthInvalid' });
      } else if (born.getTime() > Date.now()) {
        ctx.addIssue({ code: 'custom', path: ['birthDate'], message: 'profiles.errors.birthFuture' });
      } else if (value.relation === 'self') {
        const age = ageInYears(value.birthDate);
        if (age !== null && age < MINIMUM_SELF_AGE) {
          ctx.addIssue({ code: 'custom', path: ['birthDate'], message: 'profiles.errors.underage' });
        }
      }
    }
    listIssues(value.allergies, 'allergies', ctx);
    listIssues(value.conditions, 'conditions', ctx);
    if (value.contactName || value.contactPhone) {
      if (!value.contactName) {
        ctx.addIssue({ code: 'custom', path: ['contactName'], message: 'profiles.errors.contactIncomplete' });
      }
      if (!value.contactPhone) {
        ctx.addIssue({ code: 'custom', path: ['contactPhone'], message: 'profiles.errors.contactIncomplete' });
      } else if (!PHONE_PATTERN.test(value.contactPhone)) {
        ctx.addIssue({ code: 'custom', path: ['contactPhone'], message: 'profiles.errors.phoneInvalid' });
      }
    }
  });

export const emptyFormValues: ProfileFormValues = {
  name: '',
  relation: 'parent',
  birthDate: '',
  sex: '',
  bloodGroup: '',
  allergies: '',
  conditions: '',
  contactName: '',
  contactPhone: '',
};

export const toFormValues = (profile: Profile): ProfileFormValues => {
  const contact = profile.emergency_contacts[0];
  return {
    name: profile.name,
    relation: profile.relation,
    birthDate: profile.birth_date ?? '',
    sex: profile.sex ?? '',
    bloodGroup: profile.blood_group ?? '',
    allergies: profile.allergies.join(', '),
    conditions: profile.conditions.join(', '),
    contactName: contact?.name ?? '',
    contactPhone: contact?.phone ?? '',
  };
};

export type ProfilePayload = {
  name: string;
  relation?: CreatableRelation;
  birth_date: string | null;
  sex: Sex | null;
  blood_group: BloodGroup | null;
  allergies: string[];
  conditions: string[];
  emergency_contacts: EmergencyContact[];
};

export const toPayload = (
  values: ProfileFormValues,
  existingContacts: EmergencyContact[] = [],
): ProfilePayload => {
  const rest = existingContacts.slice(1);
  const first =
    values.contactName && values.contactPhone
      ? [{ name: values.contactName.trim(), phone: values.contactPhone.trim() }]
      : [];
  return {
    name: values.name.trim(),
    ...(values.relation === 'self' ? {} : { relation: values.relation }),
    birth_date: values.birthDate || null,
    sex: values.sex || null,
    blood_group: values.bloodGroup || null,
    allergies: parseList(values.allergies),
    conditions: parseList(values.conditions),
    emergency_contacts: [...first, ...rest],
  };
};
