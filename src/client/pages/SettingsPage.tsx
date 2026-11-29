import { useState } from 'react';
import { useNavigate } from 'react-router';
import { HouseholdSchema } from '../../shared/schemas';
import { useShell } from '../components/AppShell';
import {
  HomeSection,
  PeopleSection,
  PlaceSection,
  PreferencesSection,
  RoutineSection,
  type Draft,
} from '../components/HouseholdFields';
import { api } from '../lib/api';
import { usePageMeta } from '../lib/seo';
import { useSession } from '../lib/session';

export function SettingsPage() {
  usePageMeta({
    title: 'Settings | Nivora',
    description: 'Update your household, routine and alerts.',
    path: '/app/settings',
    noindex: true,
  });
  const { data, reload } = useShell();
  const { signOut } = useSession();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(data.household);
  const [name, setName] = useState(data.name);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  async function save() {
    const parsed = HouseholdSchema.safeParse(draft);
    if (!parsed.success || !name.trim()) {
      setStatus('Some answers are missing. Check your city and name.');
      return;
    }
    setSaving(true);
    setStatus('Saving');
    try {
      await api.saveProfile(parsed.data, name.trim());
      await reload();
      setStatus('Saved. Your plan has been updated.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteAccount() {
    await api.deleteAccount();
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Changes update your plan, tips and alerts straight away.</p>
        </div>
      </div>

      <div className="settings">
        <section aria-labelledby="you-title">
          <div className="section-title">
            <h2 id="you-title">You</h2>
          </div>
          <label className="field">
            <span>Your name</span>
            <input
              type="text"
              value={name}
              maxLength={60}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        </section>
        <section aria-labelledby="place-title">
          <div className="section-title">
            <h2 id="place-title">Home city</h2>
          </div>
          <PlaceSection draft={draft} set={set} />
        </section>
        <section aria-labelledby="people-title">
          <div className="section-title">
            <h2 id="people-title">Household</h2>
          </div>
          <PeopleSection draft={draft} set={set} />
        </section>
        <section aria-labelledby="routine-title">
          <div className="section-title">
            <h2 id="routine-title">Routine</h2>
          </div>
          <RoutineSection draft={draft} set={set} />
        </section>
        <section aria-labelledby="home-title">
          <div className="section-title">
            <h2 id="home-title">Home</h2>
          </div>
          <HomeSection draft={draft} set={set} />
        </section>
        <section aria-labelledby="prefs-title">
          <div className="section-title">
            <h2 id="prefs-title">Language and alerts</h2>
          </div>
          <PreferencesSection draft={draft} set={set} />
        </section>

        <div>
          <button type="button" className="button" onClick={() => void save()} disabled={saving}>
            Save changes
          </button>
          <p className="status" role="status">
            {status}
          </p>
        </div>

        <section className="danger-zone" aria-labelledby="danger-title">
          <h2 id="danger-title">Delete account</h2>
          <p>
            This removes your account, household answers, plan history, chats and notifications. It
            cannot be undone.
          </p>
          {confirmDelete ? (
            <div className="landing-hero__actions">
              <button
                type="button"
                className="button button--danger"
                onClick={() => void deleteAccount()}
              >
                Delete everything
              </button>
              <button
                type="button"
                className="button button--line"
                onClick={() => setConfirmDelete(false)}
              >
                Keep my account
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="button button--line"
              onClick={() => setConfirmDelete(true)}
            >
              Delete account
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
