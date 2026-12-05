import { useEffect, useRef } from 'react';
import { CarFront } from 'lucide-react';
import type { ChatMessageItem } from '../../types/chat';
import { ErrorMessage } from '../common/ErrorMessage';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { ChatMessage } from './ChatMessage';
import { SuggestedQuestions } from './SuggestedQuestions';

interface ChatWindowProps {
  messages: ChatMessageItem[];
  loadingMessages: boolean;
  sending: boolean;
  error: string | null;
  onDismissError: () => void;
  onSelectSuggestion: (q: string) => void;
}

export function ChatWindow({
  messages,
  loadingMessages,
  sending,
  error,
  onDismissError,
  onSelectSuggestion,
}: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
      {error && <ErrorMessage message={error} onDismiss={onDismissError} />}

      {loadingMessages ? (
        <LoadingSpinner label="Loading conversation..." />
      ) : messages.length === 0 ? (
        <div className="max-w-3xl mx-auto py-8 space-y-8">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-[#002C5F] text-white flex items-center justify-center mx-auto">
              <CarFront className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Hyundai Brochure Advisor
            </h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">
              Ask about features, trims, model comparisons, or family recommendations. Every answer links back to the exact pages in your uploaded brochures.
            </p>
          </div>
          <SuggestedQuestions onSelect={onSelectSuggestion} disabled={sending} />
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((msg, idx) => {
            const isLatestAssistant =
              msg.role === 'assistant' && idx === messages.length - 1 && !sending;
            return (
              <ChatMessage
                key={msg.id}
                message={msg}
                isLatestAssistant={isLatestAssistant}
                onFollowUp={onSelectSuggestion}
              />
            );
          })}
          {sending && (
            <div className="flex justify-start">
              <div className="rounded-xl bg-white border border-slate-200 px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
                <span className="h-3.5 w-3.5 border-2 border-[#0057B8] border-t-transparent rounded-full animate-spin" />
                <span>Checking uploaded brochures...</span>
              </div>
            </div>
          )}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
