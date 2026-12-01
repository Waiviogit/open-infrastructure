import {
  classifyOwnCredentialStatus,
  reportOwnCredentialStatus,
  type ExternalApiAlerts,
} from './external-api-alerts.port';

describe('reportOwnCredentialStatus', () => {
  const alerts = (): jest.Mocked<ExternalApiAlerts> => ({
    credentialRejected: jest.fn(),
    rateLimited: jest.fn(),
  });
  const failure = (status: number) => ({
    api: 'openai',
    status,
    credential: 'OPENAI_API_KEY',
  });

  it.each([401, 402, 403])('reports %i as a rejected credential', (status) => {
    const port = alerts();
    reportOwnCredentialStatus(port, failure(status));
    expect(port.credentialRejected).toHaveBeenCalledWith(failure(status));
    expect(port.rateLimited).not.toHaveBeenCalled();
  });

  it('reports 429 as rate limited', () => {
    const port = alerts();
    reportOwnCredentialStatus(port, failure(429));
    expect(port.rateLimited).toHaveBeenCalledWith(failure(429));
  });

  it.each([400, 404, 500, 503])('ignores %i', (status) => {
    const port = alerts();
    reportOwnCredentialStatus(port, failure(status));
    expect(port.credentialRejected).not.toHaveBeenCalled();
    expect(port.rateLimited).not.toHaveBeenCalled();
    expect(classifyOwnCredentialStatus(status)).toBe('other');
  });

  it('is a no-op without a port', () => {
    expect(() => reportOwnCredentialStatus(null, failure(401))).not.toThrow();
  });
});
