import { breakingPayload, EMPTY_DRAFT, missingFields, toRequestBody, toWritePayload } from './payload';

const draft = { ...EMPTY_DRAFT, title: ' Flood ', subheading: 'Deck', body: 'Body text', categoryId: 4 };

describe('toWritePayload', () => {
  it('writes the English fields on the English edition', () => {
    expect(toWritePayload(draft, 'en', { status: 'pending_review' })).toEqual({
      title: 'Flood',
      subheading: 'Deck',
      body: 'Body text',
      category: 4,
      scope_level: 'national',
      ward: null,
      is_banner: false,
      status: 'pending_review',
    });
  });

  it('puts the Nepali text in both fields on the Nepali edition', () => {
    const p = toWritePayload({ ...draft, title: 'बाढी', body: 'विवरण' }, 'ne');
    expect(p.title).toBe('बाढी');
    expect(p.title_np).toBe('बाढी');
    expect(p.body).toBe('विवरण');
    expect(p.body_np).toBe('विवरण');
  });

  it('adds the edition only when asked (superadmin create)', () => {
    expect(toWritePayload(draft, 'ne').edition).toBeUndefined();
    expect(toWritePayload(draft, 'ne', { includeEdition: true }).edition).toBe('ne');
  });
});

describe('breakingPayload', () => {
  it('publishes a headline with an empty body', () => {
    expect(breakingPayload({ title: 'Quake', categoryId: 2, scope: 'national', wardId: null }, 'en')).toMatchObject({
      title: 'Quake',
      body: '',
      status: 'published',
      is_breaking: true,
      edition: 'en',
    });
  });
});

describe('toRequestBody', () => {
  it('stays JSON without a new cover', () => {
    const p = toWritePayload(draft, 'en');
    expect(toRequestBody(p, null)).toBe(p);
  });

  it('switches to multipart with the cover', () => {
    const body = toRequestBody(toWritePayload(draft, 'en'), { uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg' });
    expect(body).toBeInstanceOf(FormData);
  });
});

describe('missingFields', () => {
  it('lists what the form still needs', () => {
    expect(missingFields(EMPTY_DRAFT, { needsBody: true })).toEqual(['title', 'category', 'body']);
    expect(missingFields({ ...EMPTY_DRAFT, title: 'x', categoryId: 1 }, { needsBody: false })).toEqual([]);
  });
});
