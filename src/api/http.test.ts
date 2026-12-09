import { ApiError } from './errors';
import { readEnvelope } from './http';

function response(status: number, body: unknown): Response {
  return { status, ok: status >= 200 && status < 300, text: async () => (body === undefined ? '' : JSON.stringify(body)) } as Response;
}

describe('readEnvelope', () => {
  it('unwraps a success envelope', async () => {
    await expect(readEnvelope(response(200, { success: true, data: { id: 1 } }))).resolves.toEqual({ id: 1 });
  });
  it('throws ApiError with the error payload', async () => {
    await expect(readEnvelope(response(400, { success: false, error: { email: ['x'] } }))).rejects.toEqual(
      new ApiError(400, { email: ['x'] }),
    );
  });
  it('accepts a bare (non-envelope) JSON body', async () => {
    await expect(readEnvelope(response(200, [1, 2]))).resolves.toEqual([1, 2]);
  });
  it('returns undefined for 204', async () => {
    await expect(readEnvelope(response(204, undefined))).resolves.toBeUndefined();
  });
});
