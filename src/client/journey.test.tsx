// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { buildHealthTips } from '../shared/personal';
import { buildPlan } from '../shared/plan';
import { toPlanProfile, type Household } from '../shared/schemas';
import { household, snapshot } from '../test/fixtures';
import { Root } from './routes';

const air = snapshot();

/** A tiny in-memory backend that behaves like the real API. */
function fakeBackend(opts: { signedIn?: boolean; profile?: Household | null } = {}) {
  let user = opts.signedIn ? { name: 'Asha Rao', email: 'asha@example.com', google: false } : null;
  let profile = opts.profile ?? null;
  let checks: string[] = [];
  const chat: { role: string; text: string }[] = [];
  const json = (body: unknown, status = 200) => Response.json(body, { status });

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;

    if (url === '/api/health') return json({ status: 'ok', ai: true, google: false });
    if (url.startsWith('/api/air')) {
      const plan = buildPlan(toPlanProfile(household()), air);
      return json({ air, aqi: 377, category: plan.category, dominant: 'PM2.5' });
    }
    if (url === '/api/auth/signup' && method === 'POST') {
      user = { name: body.name, email: body.email, google: false };
      return json({ hasProfile: false }, 201);
    }
    if (url === '/api/auth/me') {
      return user ? json({ user, hasProfile: profile !== null }) : json({ error: 'Sign in' }, 401);
    }
    if (url === '/api/profile' && method === 'PUT') {
      profile = body.household;
      return json({ household: profile });
    }
    if (url === '/api/profile') return json({ name: user?.name, household: profile });
    if (url.startsWith('/api/places')) return json({ places: [] });
    if (url === '/api/dashboard') {
      if (!profile) return json({ error: 'setup', setup: true }, 409);
      const plan = buildPlan(toPlanProfile(profile), air);
      return json({
        name: user?.name,
        household: profile,
        day: '2026-11-29',
        air,
        plan,
        narrative: { summary: 'Go out between 2 and 4 PM today.', reasons: {} },
        aiAvailable: true,
        healthTips: buildHealthTips(profile, plan.dayCategory),
        checks,
        notifications: [
          {
            id: 1,
            day: '2026-11-29',
            kind: 'clean-window',
            title: 'Cleanest air today: 2 PM to 4 PM',
            body: 'Plan walks then.',
            read: false,
            createdAt: '2026-11-29T00:00:00Z',
          },
        ],
      });
    }
    if (url === '/api/plan/checks') {
      checks = body.done ? [...checks, body.actionId] : checks.filter((c) => c !== body.actionId);
      return json({ checks });
    }
    if (url === '/api/notifications/read') return new Response(null, { status: 204 });
    if (url === '/api/support') return json({ id: 7 }, 201);
    if (url === '/api/chat' && method === 'GET') return json({ messages: chat, aiAvailable: true });
    if (url === '/api/chat' && method === 'POST') {
      chat.push({ role: 'user', text: body.text }, { role: 'model', text: 'Yes, after lunch.' });
      return new Response('Yes, after lunch.');
    }
    return json({ error: 'Not found' }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Root />
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('public site', () => {
  it('renders an accessible landing page with live AQI', async () => {
    fakeBackend();
    const { container } = renderAt('/');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Plan your family’s day around the smog.',
    );
    expect(await screen.findByText('377')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('serves the guide with an author bio', () => {
    fakeBackend();
    renderAt('/guide/winter-smog');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'How to protect your family from winter smog',
    );
    expect(screen.getByText(/Written by/)).toBeInTheDocument();
  });

  it('shows a helpful 404', () => {
    fakeBackend();
    renderAt('/nowhere');
    expect(screen.getByRole('heading', { name: 'This page does not exist.' })).toBeInTheDocument();
  });
});

describe('signed-in journey', () => {
  it('signs up, sets up the household in five steps, and lands on the dashboard', async () => {
    fakeBackend();
    const user = userEvent.setup();
    const { container } = renderAt('/signup');

    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    await user.type(screen.getByLabelText('Your name'), 'Asha Rao');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Where is home?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose your city to continue.');
    await user.click(screen.getByRole('button', { name: /Delhi/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByRole('heading', { name: 'Who lives with you?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'More: Children under 14' }));
    await user.click(screen.getByLabelText('Asthma'));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(screen.getByLabelText('We have an air purifier'));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('heading', { name: 'Language and alerts' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Build my plan' }));

    expect(await screen.findByText(/Go out between 2 and 4 PM today/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Breathe easiest');
    expect(screen.getByText('Asthma')).toBeInTheDocument();
  });

  it('checks off steps, reads notifications, asks a question and filters tips', async () => {
    const fetchMock = fakeBackend({ signedIn: true, profile: household() });
    const user = userEvent.setup();
    const { container } = renderAt('/app/plan');

    expect(await screen.findByRole('heading', { name: 'Today’s plan' })).toBeInTheDocument();
    const first = screen.getAllByRole('button', { name: /Mark done/ })[0]!;
    await user.click(first);
    await waitFor(() => expect(first).toHaveAttribute('aria-pressed', 'true'));
    expect(fetchMock).toHaveBeenCalledWith('/api/plan/checks', expect.anything());
    expect((await axe(container)).violations).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Notifications, 1 new' }));
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toHaveTextContent(
      'Cleanest air today',
    );

    await user.click(screen.getAllByRole('link', { name: 'Ask' })[0]!);
    const suggestion = await screen.findByRole('button', { name: /Can the children play/ });
    await user.click(suggestion);
    const log = screen.getByRole('log');
    expect(await within(log).findByText('Yes, after lunch.')).toBeInTheDocument();

    await act(async () => {
      await user.click(screen.getAllByRole('link', { name: 'Tips' })[0]!);
    });
    await user.click(await screen.findByRole('button', { name: 'Kitchen' }));
    expect(screen.getByRole('heading', { name: /chimney/ })).toBeInTheDocument();
  });

  it('expands the sidebar and sends a support message from Help', async () => {
    fakeBackend({ signedIn: true, profile: household() });
    const user = userEvent.setup();
    const { container } = renderAt('/app/help');

    expect(
      await screen.findByRole('heading', { name: 'Help and support', level: 1 }),
    ).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Expand sidebar' });
    await user.click(toggle);
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(localStorage.getItem('nivora.rail.open')).toBe('true');

    await user.click(screen.getByText('How do I delete my account and data?'));
    expect(screen.getByText(/Open Settings and choose Delete account/)).toBeVisible();

    await user.type(screen.getByLabelText('Your message'), 'The bell shows no alerts today.');
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByText(/Your reference is #7/)).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('sizes a purifier on the tips page', async () => {
    fakeBackend({ signedIn: true, profile: household() });
    const user = userEvent.setup();
    renderAt('/app/tips');
    expect(await screen.findByText('100 CFM')).toBeInTheDocument();
    const length = screen.getByLabelText('Length, ft');
    await user.clear(length);
    await user.type(length, '24');
    expect(screen.getByText('200 CFM')).toBeInTheDocument();
  });

  it('offers one-tap calls, nearby care and a symptom checker on Health', async () => {
    fakeBackend({ signedIn: true, profile: household() });
    const user = userEvent.setup();
    const { container } = renderAt('/app/health');

    expect(await screen.findByRole('heading', { name: 'Health and safety' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /112/ })).toHaveAttribute('href', 'tel:112');
    expect(screen.getByRole('link', { name: /108/ })).toHaveAttribute('href', 'tel:108');
    expect(screen.getByRole('link', { name: /Hospitals/ }).getAttribute('href')).toContain(
      'hospital%20near%20Delhi',
    );

    await user.click(screen.getByRole('button', { name: 'Burning or watery eyes' }));
    expect(screen.getByRole('heading', { name: /Care at home/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Chest pain, pressure or tightness' }));
    expect(
      screen.getByRole('heading', { name: 'Get help now: dial 112 or 108' }),
    ).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('sends signed-out visitors to sign in', async () => {
    fakeBackend();
    renderAt('/app');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });
});
