/**
 * @jest-environment jsdom
 */
import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import enUS from '@/i18n/locales/en-US.json';
import { I18nProvider } from '@/i18n/providers/i18n-provider';
import type { LocaleId, Messages } from '@/i18n/types';

import type { ApiKey, ApiKeyList, CreatedApiKey } from '../domain/api-key.types';
import { createApiKeyAction, revokeApiKeyAction } from '../infrastructure/api-keys.actions';
import { ApiKeysPageClient } from './api-keys-page-client';

jest.mock('../infrastructure/api-keys.actions', () => ({
  createApiKeyAction: jest.fn(),
  revokeApiKeyAction: jest.fn(),
}));

type DialogProps = { open: boolean; children: ReactNode; labelledBy?: string };

jest.mock('@/shared/presentation', () => {
  const Dialog = ({ open, children, labelledBy }: DialogProps) =>
    open ? (
      <div role="dialog" aria-labelledby={labelledBy}>
        {children}
      </div>
    ) : null;
  return {
    AppModal: Dialog,
    ModalShell: Dialog,
    AppModalCloseButton: ({ onClose, ariaLabel }: { onClose: () => void; ariaLabel?: string }) => (
      <button type="button" aria-label={ariaLabel} onClick={onClose} />
    ),
  };
});

const createMock = createApiKeyAction as jest.MockedFunction<typeof createApiKeyAction>;
const revokeMock = revokeApiKeyAction as jest.MockedFunction<typeof revokeApiKeyAction>;

const EXISTING: ApiKey = {
  keyId: 'a1b2c3d4e5f6',
  preview: 'opin_sk_a1b2c3d4e5f6…65qa',
  label: 'Site',
  createdAt: '2026-12-01T10:00:00.000Z',
};

const CREATED: CreatedApiKey = {
  keyId: 'f6e5d4c3b2a1',
  preview: 'opin_sk_f6e5d4c3b2a1…9999',
  label: 'Bot',
  createdAt: '2026-12-01T11:00:00.000Z',
  key: `opin_sk_f6e5d4c3b2a1_${'9'.repeat(64)}`,
};

function renderPage(keys: ApiKeyList) {
  render(
    <I18nProvider locale={'en-US' as LocaleId} messages={enUS as Messages}>
      <ApiKeysPageClient
        initialKeys={keys}
        status={{ tier: 'standard', limits: { perMinute: 300, perDay: 50000 }, usage: { minute: 2, day: 40 } }}
      />
    </I18nProvider>,
  );
}

describe('ApiKeysPageClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists keys by name and masked key (start and end), with the shared quota', () => {
    renderPage({ items: [EXISTING], maxActive: 5 });

    expect(screen.getByText('Site')).toBeInTheDocument();
    expect(screen.getByText('opin_sk_a1b2c3d4e5f6…65qa')).toBeInTheDocument();
    expect(screen.getByText('Active keys: 1 of 5')).toBeInTheDocument();
    expect(screen.getByText('This minute: 2 of 300')).toBeInTheDocument();
  });

  it('creates a key and shows the full key once', async () => {
    createMock.mockResolvedValue({ ok: true, value: CREATED });
    renderPage({ items: [EXISTING], maxActive: 5 });

    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText('Name'), { target: { value: 'Bot' } });
    await act(async () => {
      fireEvent.click(within(createDialog).getByRole('button', { name: 'Create key' }));
    });

    expect(createMock).toHaveBeenCalledWith('Bot');
    expect(screen.getByText(CREATED.key)).toBeInTheDocument();
    expect(screen.getByText('Active keys: 2 of 5')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByText(CREATED.key)).not.toBeInTheDocument();
    expect(screen.getByText('opin_sk_f6e5d4c3b2a1…9999')).toBeInTheDocument();
  });

  it('shows the limit message when the backend refuses a new key', async () => {
    createMock.mockResolvedValue({ ok: false, error: { code: 'limit_reached' } });
    renderPage({ items: [EXISTING], maxActive: 5 });

    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'One more' } });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Create key' }));
    });

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'You have the maximum number of keys.',
    );
  });

  it('disables creating at the active-keys limit', () => {
    renderPage({ items: [EXISTING], maxActive: 1 });

    expect(screen.getByRole('button', { name: 'Create key' })).toBeDisabled();
  });

  it('revokes a key after confirmation', async () => {
    revokeMock.mockResolvedValue({ ok: true, value: null });
    renderPage({ items: [EXISTING], maxActive: 5 });

    fireEvent.click(screen.getByRole('button', { name: 'Revoke: Site' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('opin_sk_a1b2c3d4e5f6…65qa');
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Revoke' }));
    });

    expect(revokeMock).toHaveBeenCalledWith('a1b2c3d4e5f6');
    await waitFor(() => expect(screen.queryByText('Site')).not.toBeInTheDocument());
    expect(screen.getByText('You have no API keys yet.')).toBeInTheDocument();
  });
});
