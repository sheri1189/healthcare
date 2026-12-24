import {
  ageInYears,
  emptyFormValues,
  parseDate,
  parseList,
  profileFormSchema,
  toFormValues,
  toPayload,
  type Profile,
} from '../schema';

const valid = { ...emptyFormValues, name: 'Fictional Parent' };

const issues = (values: Record<string, unknown>): string[] => {
  const result = profileFormSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('profile schema', () => {
  it('parses real dates only', () => {
    expect(parseDate('2000-02-29')).not.toBeNull();
    expect(parseDate('2001-02-29')).toBeNull();
    expect(parseDate('2000-13-01')).toBeNull();
    expect(parseDate('01-01-2000')).toBeNull();
  });

  it('computes age with birthdays', () => {
    const now = new Date(Date.UTC(2026, 5, 15));
    expect(ageInYears('2008-06-15', now)).toBe(18);
    expect(ageInYears('2008-06-16', now)).toBe(17);
    expect(ageInYears('nope', now)).toBeNull();
  });

  it('splits lists, removes blanks and duplicates', () => {
    expect(parseList('Dust, dust,, Penicillin;Pollen\nMilk،Egg')).toEqual([
      'Dust',
      'Penicillin',
      'Pollen',
      'Milk',
      'Egg',
    ]);
    expect(parseList('  ')).toEqual([]);
  });

  it('accepts a minimal valid form', () => {
    expect(issues(valid)).toEqual([]);
  });

  it('requires a name', () => {
    expect(issues({ ...valid, name: '  ' })).toContain('profiles.errors.nameRequired');
  });

  it('rejects malformed and future birth dates', () => {
    expect(issues({ ...valid, birthDate: '12/05/1990' })).toContain('profiles.errors.birthInvalid');
    expect(issues({ ...valid, birthDate: '2999-01-01' })).toContain('profiles.errors.birthFuture');
  });

  it('requires adults for the own profile only', () => {
    expect(issues({ ...valid, relation: 'self', birthDate: '2020-01-01' })).toContain(
      'profiles.errors.underage',
    );
    expect(issues({ ...valid, relation: 'child', birthDate: '2020-01-01' })).toEqual([]);
  });

  it('requires both parts of an emergency contact', () => {
    expect(issues({ ...valid, contactName: 'Fictional Child' })).toContain(
      'profiles.errors.contactIncomplete',
    );
    expect(issues({ ...valid, contactPhone: '03001234567' })).toContain(
      'profiles.errors.contactIncomplete',
    );
    expect(issues({ ...valid, contactName: 'A', contactPhone: 'abc' })).toContain(
      'profiles.errors.phoneInvalid',
    );
    expect(issues({ ...valid, contactName: 'A', contactPhone: '0300 1234567' })).toEqual([]);
  });

  it('limits list size', () => {
    const many = Array.from({ length: 21 }, (_, index) => `item${index}`).join(',');
    expect(issues({ ...valid, allergies: many })).toContain('profiles.errors.tooMany');
  });

  it('round trips a profile through the form and payload', () => {
    const profile: Profile = {
      id: '1',
      name: 'Fictional Parent',
      relation: 'parent',
      birth_date: '1958-04-02',
      sex: 'female',
      blood_group: 'O+',
      allergies: ['Dust'],
      conditions: [],
      emergency_contacts: [
        { name: 'Fictional Child', phone: '03001234567' },
        { name: 'Neighbour', phone: '03111234567' },
      ],
    };
    const payload = toPayload(toFormValues(profile), profile.emergency_contacts);
    expect(payload).toEqual({
      name: 'Fictional Parent',
      relation: 'parent',
      birth_date: '1958-04-02',
      sex: 'female',
      blood_group: 'O+',
      allergies: ['Dust'],
      conditions: [],
      emergency_contacts: profile.emergency_contacts,
    });
  });

  it('omits the relation for the own profile and nulls empty fields', () => {
    const payload = toPayload({ ...valid, relation: 'self' });
    expect(payload).not.toHaveProperty('relation');
    expect(payload.birth_date).toBeNull();
    expect(payload.sex).toBeNull();
    expect(payload.blood_group).toBeNull();
    expect(payload.emergency_contacts).toEqual([]);
  });
});
