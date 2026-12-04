import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { Button } from '../common/Button';

interface ChatInputProps {
  onSend: (text: string, vehicleModel?: string) => void;
  sending: boolean;
  availableModels: string[];
  selectedModel: string;
  onModelChange: (model: string) => void;
}

export function ChatInput({
  onSend,
  sending,
  availableModels,
  selectedModel,
  onModelChange,
}: ChatInputProps) {
  const [text, setText] = useState('');

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!text.trim() || sending) return;
    const msg = text;
    setText('');
    onSend(msg, selectedModel);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border-t border-slate-200 p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor="chat-model-filter" className="text-xs font-medium text-slate-600">
            Brochure Scope:
          </label>
          <select
            id="chat-model-filter"
            value={selectedModel}
            onChange={(e) => onModelChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:border-[#0057B8]"
          >
            <option value="All">All Indexed Brochures</option>
            {availableModels.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </div>
        <span className="text-[11px] text-slate-400">
          Enter to send · Shift + Enter for new line
        </span>
      </div>

      <div className="flex items-end gap-3">
        <label htmlFor="chat-prompt-input" className="sr-only">
          Ask about Hyundai vehicles
        </label>
        <textarea
          id="chat-prompt-input"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about Hyundai Alcazar features, Creta comparison, variants, or family recommendations..."
          className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0057B8]/25 focus:border-[#0057B8]"
        />
        <Button type="submit" variant="primary" loading={sending} disabled={!text.trim()}>
          <Send className="w-4 h-4" />
          <span>Send</span>
        </Button>
      </div>
    </form>
  );
}
