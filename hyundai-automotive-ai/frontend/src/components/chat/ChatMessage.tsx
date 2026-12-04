import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, ThumbsDown, ThumbsUp } from 'lucide-react';
import { chatService } from '../../services/chatService';
import type { ChatMessageItem } from '../../types/chat';
import { formatDate } from '../../utils/formatDate';
import { formatIntentLabel } from '../../utils/formatResponse';
import { SourceReference } from './SourceReference';

export function ChatMessage({ message }: { message: ChatMessageItem }) {
  const [copied, setCopied] = useState(false);
  const [feedbackGiven, setFeedbackGiven] = useState<1 | -1 | null>(null);

  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleFeedback = async (rating: 1 | -1) => {
    if (message.id <= 0) return;
    try {
      await chatService.submitFeedback(message.id, rating);
      setFeedbackGiven(rating);
    } catch {
      // Ignore transient feedback failure
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-2xl rounded-xl bg-[#002C5F] text-white px-4 py-3 text-sm leading-relaxed">
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-3xl rounded-xl bg-white border border-slate-200 px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#002C5F]">Hyundai AI Assistant</span>
            {message.intent && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatIntentLabel(message.intent)}</span>
              </>
            )}
            {message.provider_used && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {message.provider_used === 'retrieval_only'
                    ? 'Retrieval-Grounded Synthesis'
                    : message.provider_used}
                </span>
              </>
            )}
          </div>
          <span className="tabular-nums">{formatDate(message.created_at)}</span>
        </div>

        {message.notice && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {message.notice}
          </p>
        )}

        <div className="markdown-prose text-sm">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>

        {message.sources && message.sources.length > 0 && (
          <SourceReference sources={message.sources} />
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy response"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {message.id > 0 && (
            <>
              <button
                type="button"
                onClick={() => handleFeedback(1)}
                aria-label="Mark response helpful"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  feedbackGiven === 1
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleFeedback(-1)}
                aria-label="Mark response not helpful"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  feedbackGiven === -1
                    ? 'bg-red-50 text-red-700'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
