import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Award, Check, Copy, ThumbsDown, ThumbsUp } from 'lucide-react';
import { chatService } from '../../services/chatService';
import type { ChatMessageItem } from '../../types/chat';
import { formatDate } from '../../utils/formatDate';
import { formatIntentLabel } from '../../utils/formatResponse';
import { ComparisonTable } from './ComparisonTable';
import { SourceReference } from './SourceReference';

function getFollowUpPrompts(message: ChatMessageItem): string[] {
  if (!message.sources || message.sources.length === 0) return [];
  const models = Array.from(new Set(message.sources.map((s) => s.vehicleModel))).filter(Boolean);
  const primary = models[0];
  const prompts: string[] = [];

  if (primary && message.intent !== 'variant_comparison') {
    prompts.push(`Compare the different ${primary} variants.`);
  }
  if (primary && message.intent !== 'safety_query') {
    prompts.push(`What safety features does ${primary} offer?`);
  }
  if (models.length === 1 && primary !== 'Hyundai Creta') {
    prompts.push(`Compare ${primary} and Hyundai Creta.`);
  } else if (models.length >= 2) {
    prompts.push(`Which is better for a family, ${models[0]} or ${models[1]}?`);
  }
  return prompts.slice(0, 3);
}

export function ChatMessage({
  message,
  isLatestAssistant = false,
  onFollowUp,
}: {
  message: ChatMessageItem;
  isLatestAssistant?: boolean;
  onFollowUp?: (question: string) => void;
}) {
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

  const comparison = message.comparison_data;
  const recommendation = message.recommendation_data;

  const displayMarkdown =
    comparison && comparison.rows.length > 0
      ? message.content.replace(/^\|.*\|(?:\r?\n|$)/gm, '').trim()
      : message.content;

  const followUps = isLatestAssistant && onFollowUp ? getFollowUpPrompts(message) : [];

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-3xl rounded-xl bg-white border border-slate-200 px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#002C5F]">Hyundai Advisor</span>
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
                    ? 'Brochure Match'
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
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{displayMarkdown}</ReactMarkdown>
        </div>

        {comparison && comparison.rows.length > 0 && (
          <div className="pt-1 space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              Structured Specification Matrix — {comparison.vehicleA} vs {comparison.vehicleB}
            </p>
            <ComparisonTable
              vehicleA={comparison.vehicleA}
              vehicleB={comparison.vehicleB}
              rows={comparison.rows}
            />
          </div>
        )}

        {recommendation && recommendation.candidates.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[#002C5F]" />
                <span>Brochure Match Ranking</span>
              </p>
              {recommendation.recommendedModel && (
                <span className="text-xs font-semibold text-[#002C5F]">
                  Best Match: {recommendation.recommendedModel}
                </span>
              )}
            </div>
            <div className="divide-y divide-slate-100 rounded-lg bg-slate-50/70 overflow-hidden">
              {recommendation.candidates.slice(0, 3).map((candidate, idx) => (
                <div
                  key={candidate.vehicleModel}
                  className={`p-3 space-y-1.5 ${
                    idx === 0 && candidate.vehicleModel === recommendation.recommendedModel
                      ? 'bg-blue-50/50'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      {idx + 1}. {candidate.vehicleModel}
                    </span>
                    <span className="font-mono-num tabular-nums text-slate-600">
                      Match Score: {candidate.score}
                    </span>
                  </div>
                  {candidate.matchedReasons.length > 0 && (
                    <p className="text-xs text-slate-700">
                      <span className="font-medium text-emerald-700">Match:</span>{' '}
                      {candidate.matchedReasons[0]}
                    </p>
                  )}
                  {candidate.tradeOffs.length > 0 && (
                    <p className="text-xs text-slate-600">
                      <span className="font-medium text-amber-700">Trade-off:</span>{' '}
                      {candidate.tradeOffs[0]}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {message.sources && message.sources.length > 0 && (
          <SourceReference sources={message.sources} />
        )}

        {followUps.length > 0 && onFollowUp && (
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <p className="text-xs font-medium text-slate-500">Suggested next questions</p>
            <div className="flex flex-wrap gap-2">
              {followUps.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onFollowUp(prompt)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-[#0057B8] text-xs font-medium text-slate-700 transition-colors text-left cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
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
