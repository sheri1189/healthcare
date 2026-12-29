import en from '@/i18n/locales/en.json';

import {
  alertSearchState,
  donorReportReason,
  parseScannedCode,
  reviewsChartData,
  buildReviewPayload,
  changedReviewItems,
  filterAid,
  sortQueueOldest,
  visiblePhone,
  type AidProgram,
  type BloodRequest,
} from '../schema';

describe('network logic', () => {
  it('no alert wording never claims genuine', () => {
    expect(alertSearchState(false, [])).toBe('idle');
    expect(alertSearchState(true, [])).toBe('noAlert');
    expect(en.network.noAlertTitle).toBe('No alert found');
    expect(en.network.noAlertMessage).toContain('does not prove');
    expect(en.network.noAlertTitle.toLowerCase()).not.toContain('genuine');
  });

  it('phone hidden until accepted', () => {
    const base = { id: '1', blood_group: 'O+', city: 'Lahore', donor_phone: '0300' } as BloodRequest;
    expect(visiblePhone({ ...base, status: 'pending' })).toBeNull();
    expect(visiblePhone({ ...base, status: 'declined' })).toBeNull();
    expect(visiblePhone({ ...base, status: 'accepted' })).toBe('0300');
  });

  it('review payload carries corrections only for correct', () => {
    const changes = [{ item_id: 'i1', strength: '10 mg' }];
    expect(buildReviewPayload('p1', 'approve', changes, '')).toEqual({
      prescription_id: 'p1',
      decision: 'approve',
      changes: undefined,
      note: undefined,
    });
    expect(buildReviewPayload('p1', 'unreadable', changes, '')).toEqual({
      prescription_id: 'p1',
      decision: 'unreadable',
      changes: undefined,
      note: undefined,
    });
    const correct = buildReviewPayload('p1', 'correct', changes, ' fixed ');
    expect(correct.changes).toEqual(changes);
    expect(correct.note).toBe('fixed');
  });

  it('correct payload includes only changed items and changed fields', () => {
    const original = [
      { id: 'i1', name: 'Sample', strength: '5 mg', frequency: 'daily', timing: 'morning' },
      { id: 'i2', name: 'Other', strength: '2 mg', frequency: 'weekly', timing: null },
      { id: 'i3', name: 'Third', strength: null, frequency: 'daily', timing: 'night' },
    ];
    const edited = [
      { id: 'i1', name: 'Sample', strength: ' 10 mg ', frequency: 'daily', timing: 'morning' },
      { id: 'i2', name: 'Other', strength: '2 mg', frequency: 'weekly', timing: '' },
      { id: 'i3', name: 'Third', strength: '', frequency: 'twice daily', timing: '' },
    ];
    expect(changedReviewItems(original, edited)).toEqual([
      { item_id: 'i1', strength: '10 mg' },
      { item_id: 'i3', frequency: 'twice daily', timing: null },
    ]);
  });

  it('no edits means no changes, so correct stays disabled', () => {
    const original = [{ id: 'i1', name: 'Sample', strength: '5 mg', frequency: 'daily', timing: null }];
    expect(changedReviewItems(original, [{ ...original[0], timing: '' }])).toEqual([]);
    expect(changedReviewItems(original, [])).toEqual([]);
    expect(changedReviewItems([], [{ name: 'Sample' }])).toEqual([]);
  });

  it('queue oldest first and aid filter', () => {
    const sorted = sortQueueOldest([
      { submitted_at: '2026-12-29T10:00:00Z' },
      { submitted_at: '2026-12-29T08:00:00Z' },
    ]);
    expect(sorted[0].submitted_at).toContain('08:00');
    const programs = [
      { name: 'Zakat Fund', city: 'Lahore', eligibility: 'Low income' },
      { name: 'Health Card', city: 'Karachi', eligibility: 'All' },
    ] as AidProgram[];
    expect(filterAid(programs, 'zakat', '')).toHaveLength(1);
    expect(filterAid(programs, '', 'kara')).toHaveLength(1);
    expect(filterAid(programs, 'zakat', 'karachi')).toHaveLength(0);
  });
});

describe('phase 4 audit helpers', () => {
  it('builds sorted reviews chart data', () => {
    expect(reviewsChartData([{ day: '2026-12-29', count: 2 }, { day: '2026-12-28', count: 1 }])).toEqual([
      { label: '12-28', count: 1 },
      { label: '12-29', count: 2 },
    ]);
  });
  it('fills batch from barcode and product from text', () => {
    expect(parseScannedCode('8901234567890')).toEqual({ batch: '8901234567890' });
    expect(parseScannedCode('Paracetamol Tablets')).toEqual({ product: 'Paracetamol Tablets' });
    expect(parseScannedCode('Paracetamol|B123')).toEqual({ product: 'Paracetamol', batch: 'B123' });
  });
  it('requires a real donor report reason', () => {
    expect(donorReportReason('  ')).toBeNull();
    expect(donorReportReason(' asked for money ')).toBe('asked for money');
  });
});
