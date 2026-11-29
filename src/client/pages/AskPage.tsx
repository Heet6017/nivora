import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import type { ChatMessage } from '../../shared/schemas';
import { useShell } from '../components/AppShell';
import { api, streamChat } from '../lib/api';
import { usePageMeta } from '../lib/seo';

const MAX_LENGTH = 1000;

function suggestionsFor(
  h: ReturnType<typeof useShell>['data']['household'],
  hasWindow: boolean,
): string[] {
  const s: string[] = [];
  if (h.children > 0) s.push('Can the children play outside today, and for how long?');
  if (h.conditions.asthma || h.conditions.copd)
    s.push('What should we do if the asthma gets worse tonight?');
  if (h.commuteMode !== 'none') s.push('Is my commute worth changing this week?');
  if (!h.hasPurifier) s.push('How do I build a box-fan air filter at home?');
  if (hasWindow) s.push('What is the best time for a walk tomorrow?');
  s.push('Which mask should I buy, and how do I check the fit?');
  return s.slice(0, 4);
}

export function AskPage() {
  usePageMeta({
    title: 'Ask Nivora',
    description: 'Ask questions about your air, your home and your family.',
    path: '/app/ask',
    noindex: true,
  });
  const { data } = useShell();
  const inputId = useId();
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [aiAvailable, setAiAvailable] = useState(data.aiAvailable);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    api
      .chatHistory()
      .then((r) => {
        setMessages(r.messages);
        setAiAvailable(r.aiAvailable);
      })
      .catch(() => setMessages([]));
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages]);

  async function ask(text: string) {
    const question = text.trim().slice(0, MAX_LENGTH);
    if (!question || busy || !messages) return;
    const before = messages;
    const withQuestion: ChatMessage[] = [...messages, { role: 'user', text: question }];
    setMessages([...withQuestion, { role: 'model', text: '' }]);
    setDraft('');
    setError('');
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const show = (reply: string) => setMessages([...withQuestion, { role: 'model', text: reply }]);
    try {
      const reply = await streamChat(question, show, controller.signal);
      show(reply.trim() || 'No answer came back. Try asking another way.');
    } catch (err) {
      if (controller.signal.aborted) return;
      setMessages(before);
      setDraft(question);
      setError(err instanceof Error ? err.message : 'The assistant is unavailable.');
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    await api.clearChat().catch(() => undefined);
    setMessages([]);
  }

  function onSubmit(e: SubmitEvent) {
    e.preventDefault();
    void ask(draft);
  }

  if (!aiAvailable) {
    return (
      <div className="page">
        <div className="page-head">
          <h1>Ask Nivora</h1>
        </div>
        <p className="note">
          The assistant needs a Gemini API key on the server. Your plan, tips and health guidance
          all work without it.
        </p>
      </div>
    );
  }

  const suggestions = suggestionsFor(data.household, data.plan.cleanestWindow !== null);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Ask Nivora</h1>
          <p>
            Answers use live air for {data.household.location.name} and what you told us about your
            home.
          </p>
        </div>
        {messages && messages.length > 0 && (
          <button type="button" className="button button--line" onClick={() => void clear()}>
            New conversation
          </button>
        )}
      </div>

      <div className="chat">
        <div>
          {messages && messages.length === 0 && (
            <ul className="suggestions" aria-label="Suggested questions">
              {suggestions.map((s) => (
                <li key={s}>
                  <button type="button" onClick={() => void ask(s)}>
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ol className="chat__log" role="log" aria-live="polite" aria-busy={busy}>
            {(messages ?? []).map((m, i) => (
              <li key={i} className={`bubble bubble--${m.role}`}>
                <span className="bubble__who">{m.role === 'user' ? 'You' : 'Nivora'}</span>
                {m.text ? (
                  <span lang={m.role === 'model' ? data.household.language : undefined}>
                    {m.text}
                  </span>
                ) : (
                  <span className="typing" aria-label="Nivora is writing">
                    <span />
                    <span />
                    <span />
                  </span>
                )}
              </li>
            ))}
            <li ref={endRef} aria-hidden="true" />
          </ol>
        </div>

        <form className="chat__composer" onSubmit={onSubmit}>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <label htmlFor={inputId} className="field-label">
            Your question
          </label>
          <div className="chat__row">
            <textarea
              id={inputId}
              value={draft}
              rows={2}
              maxLength={MAX_LENGTH}
              placeholder="e.g. Should I send my son to cricket practice at 5 PM?"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void ask(draft);
                }
              }}
            />
            <button type="submit" className="button" disabled={busy || !draft.trim()}>
              {busy ? 'Answering' : 'Ask'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
