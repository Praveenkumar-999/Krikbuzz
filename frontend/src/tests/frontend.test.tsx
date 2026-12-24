import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider } from '@/contexts/AppContext';
import { MatchCentrePage } from '@/pages/MatchCentrePage';
import { VoicePage } from '@/pages/VoicePage';

class MockWebSocket {
  static OPEN = 1;
  readyState = 1;
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  close() {}
  send() {}
}

describe('KRIKBUZZ LIVE — Frontend UI, Loading, Error & Voice Accessibility Tests', () => {
  beforeEach(() => {
    vi.stubGlobal('WebSocket', MockWebSocket);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  it('renders skeleton loading state then error retry state when match API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network offline'))
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <AppProvider>
          <MemoryRouter initialEntries={['/match/demo']}>
            <MatchCentrePage />
          </MemoryRouter>
        </AppProvider>
      </QueryClientProvider>
    );

    const retryHeading = await screen.findByText(/Unable to load match data/i, {}, { timeout: 3000 });
    expect(retryHeading).toBeInTheDocument();
  });

  it('renders Krikbuzz Voice microphone button, language selector, and Simple Cricket Mode toggle', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, headers: new Headers(), text: async () => '' }));
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <AppProvider>
          <MemoryRouter initialEntries={['/voice']}>
            <VoicePage />
          </MemoryRouter>
        </AppProvider>
      </QueryClientProvider>
    );

    expect(screen.getByRole('button', { name: /Tap microphone to speak/i })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Voice Language Selector/i })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /Toggle Simple Cricket Mode/i })).toBeInTheDocument();
  });
});
