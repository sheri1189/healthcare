import { MAX_UPLOAD_BYTES, checkPicked, extensionFor, normalizeMime } from '../schema';

const file = (overrides: Partial<Parameters<typeof checkPicked>[0]>) => ({
  uri: 'file:///scan.jpg',
  name: 'scan.jpg',
  mimeType: 'image/jpeg',
  size: 1000,
  ...overrides,
});

describe('document picking rules', () => {
  it('accepts jpg, png and pdf within the size limit', () => {
    expect(checkPicked(file({}))).toBeNull();
    expect(checkPicked(file({ mimeType: 'image/png' }))).toBeNull();
    expect(checkPicked(file({ mimeType: 'application/pdf' }))).toBeNull();
    expect(checkPicked(file({ size: null }))).toBeNull();
  });

  it('rejects other types and oversized files', () => {
    expect(checkPicked(file({ mimeType: 'image/gif' }))).toBe('unsupported');
    expect(checkPicked(file({ mimeType: 'text/plain' }))).toBe('unsupported');
    expect(checkPicked(file({ size: MAX_UPLOAD_BYTES + 1 }))).toBe('tooLarge');
    expect(checkPicked(file({ size: MAX_UPLOAD_BYTES }))).toBeNull();
  });

  it('normalizes mime types', () => {
    expect(normalizeMime('image/jpg', 'a.jpg')).toBe('image/jpeg');
    expect(normalizeMime('image', 'a.png')).toBe('image/png');
    expect(normalizeMime(undefined, 'a.PDF')).toBe('application/pdf');
    expect(normalizeMime(null, 'a.heic')).toBe('image/jpeg');
    expect(normalizeMime('application/pdf', 'a')).toBe('application/pdf');
  });

  it('maps mime types to extensions', () => {
    expect(extensionFor('image/png')).toBe('png');
    expect(extensionFor('application/pdf')).toBe('pdf');
    expect(extensionFor('image/jpeg')).toBe('jpg');
  });
});
