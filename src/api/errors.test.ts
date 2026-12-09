import { ApiError, apiErrorMessage, NetworkError } from './errors';

describe('apiErrorMessage', () => {
  it('reads DRF detail and field errors', () => {
    expect(apiErrorMessage(new ApiError(401, { detail: 'No English edition account found.' }), 'en')).toBe(
      'No English edition account found.',
    );
    expect(apiErrorMessage(new ApiError(400, { email: ['Enter a valid email address.'] }), 'en')).toBe(
      'email: Enter a valid email address.',
    );
    expect(apiErrorMessage(new ApiError(400, { non_field_errors: ['Bad combo.'] }), 'en')).toBe('Bad combo.');
  });
  it('has fallbacks for network and server errors', () => {
    expect(apiErrorMessage(new NetworkError(), 'en')).toBe('No connection. Please try again.');
    expect(apiErrorMessage(new ApiError(502, null), 'en')).toBe('Something went wrong on our side.');
  });
});
