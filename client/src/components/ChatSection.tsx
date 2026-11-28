import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import type { ChatMessage, Locale, TranslationBundle } from '@airwise/shared';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';

interface ChatSectionProps {
  t: TranslationBundle;
  locale: Locale;
  messages: ChatMessage[];
  suggestedQuestions: string[];
  isSending: boolean;
  onSendMessage: (text: string) => Promise<void>;
}

function PromptSuggestionChips({
  questions,
  isSending,
  onPick,
}: {
  questions: string[];
  isSending: boolean;
  onPick: (q: string) => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {questions.map((q) => (
        <button
          key={q}
          type="button"
          disabled={isSending}
          onClick={() => {
            onPick(q);
          }}
          className="min-h-[40px] rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-left text-xs font-semibold hover:border-[var(--accent)] disabled:opacity-50"
        >
          {q}
        </button>
      ))}
    </div>
  );
}

function ChatMessageList({
  t,
  messages,
  isSending,
}: {
  t: TranslationBundle;
  messages: ChatMessage[];
  isSending: boolean;
}) {
  return (
    <div
      aria-live="polite"
      aria-label="Conversation history"
      className="mt-4 max-h-96 space-y-3 overflow-y-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/30 p-4"
    >
      {messages.length === 0 ? (
        <p className="text-sm text-muted">{t.chatPlaceholder}</p>
      ) : (
        messages.map((msg, idx) => (
          <div
            key={`${msg.timestamp}-${String(idx)}`}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-medium'
                  : 'border border-[var(--border-color)] bg-[var(--bg-surface)]'
              }`}
            >
              {msg.role === 'assistant' && msg.source && (
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted">
                  {msg.source === 'gemini' ? t.geminiBadge : t.offlineBadge}
                </p>
              )}
              {msg.content}
            </div>
          </div>
        ))
      )}
      {isSending && (
        <p className="text-xs font-semibold text-muted animate-pulse">{t.chatThinking}</p>
      )}
    </div>
  );
}

function ChatComposerForm({
  t,
  draft,
  isSending,
  formRef,
  onDraftChange,
  onSubmit,
  onKeyDown,
}: {
  t: TranslationBundle;
  draft: string;
  isSending: boolean;
  formRef: RefObject<HTMLFormElement | null>;
  onDraftChange: (val: string) => void;
  onSubmit: (e: SyntheticEvent<HTMLFormElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const inputId = useId();
  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
    >
      <div className="flex-1">
        <label htmlFor={inputId} className="visually-hidden">
          {t.chatHeading}
        </label>
        <textarea
          id={inputId}
          name="question"
          rows={2}
          value={draft}
          onChange={(e) => {
            onDraftChange(e.target.value);
          }}
          onKeyDown={onKeyDown}
          placeholder={t.chatPlaceholder}
          maxLength={1200}
          className="min-h-[54px] w-full resize-y rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-base text-[var(--text-primary)] placeholder:text-muted"
        />
      </div>
      <button
        type="submit"
        disabled={isSending || !draft.trim()}
        className="btn-primary inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl px-5 text-sm disabled:opacity-50"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        <span>{t.chatSend}</span>
      </button>
    </form>
  );
}

/** Grounded follow-up Q&A section displaying telemetry-backed assistant replies and disclaimer. */
export function ChatSection({
  t,
  messages,
  suggestedQuestions,
  isSending,
  onSendMessage,
}: ChatSectionProps) {
  const [draft, setDraft] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  async function submitQuestion(text: string) {
    const clean = text.trim();
    if (!clean || isSending) return;
    setDraft('');
    await onSendMessage(clean);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!e.nativeEvent.isComposing) {
        formRef.current?.requestSubmit();
      }
    }
  }

  return (
    <section aria-labelledby="chat-heading" className="surface-card mt-6 p-5 sm:p-6">
      <div>
        <h2 id="chat-heading" className="flex items-center gap-2 text-xl font-extrabold">
          <MessageSquare className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <span>{t.chatHeading}</span>
        </h2>
        <p className="mt-1 text-sm text-muted">{t.chatSubtitle}</p>
      </div>

      <PromptSuggestionChips
        questions={suggestedQuestions}
        isSending={isSending}
        onPick={(q) => void submitQuestion(q)}
      />
      <ChatMessageList t={t} messages={messages} isSending={isSending} />
      <ChatComposerForm
        t={t}
        draft={draft}
        isSending={isSending}
        formRef={formRef}
        onDraftChange={setDraft}
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(draft);
        }}
        onKeyDown={handleKeyDown}
      />

      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
        <ShieldAlert
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
          aria-hidden="true"
        />
        <span>{t.medicalGuardrail}</span>
      </p>
    </section>
  );
}
