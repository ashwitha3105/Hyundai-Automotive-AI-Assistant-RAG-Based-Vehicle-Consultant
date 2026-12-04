import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Edit2, MessageSquarePlus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { ChatInput } from '../components/chat/ChatInput';
import { ChatWindow } from '../components/chat/ChatWindow';
import { useChat } from '../hooks/useChat';
import { vehicleService } from '../services/vehicleService';
import { formatDate } from '../utils/formatDate';

export default function Chat() {
  const [searchParams] = useSearchParams();
  const {
    sessions,
    activeSessionId,
    messages,
    loadingSessions,
    loadingMessages,
    sending,
    error,
    setError,
    selectSession,
    startNewChat,
    sendMessage,
    renameSession,
    deleteSession,
  } = useChat();

  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState('All');
  const [renameTarget, setRenameTarget] = useState<{ id: number; title: string } | null>(null);
  const [renameInput, setRenameInput] = useState('');

  useEffect(() => {
    const paramId = Number(searchParams.get('session'));
    if (paramId && Number.isInteger(paramId) && paramId !== activeSessionId) {
      void selectSession(paramId);
    }
  }, [searchParams, activeSessionId, selectSession]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await vehicleService.listIndexedVehicles();
        if (active) setAvailableModels(list.map((v) => v.vehicle_model));
      } catch {
        // Non-blocking if no vehicles indexed yet
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleRenameSubmit = async () => {
    if (!renameTarget || !renameInput.trim()) return;
    await renameSession(renameTarget.id, renameInput.trim());
    setRenameTarget(null);
  };

  return (
    <div className="rounded-xl bg-white border border-slate-200 overflow-hidden flex flex-col lg:flex-row h-[calc(100vh-9.5rem)] min-h-[560px]">
      <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 flex flex-col shrink-0 max-h-56 lg:max-h-none">
        <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <Button variant="primary" size="sm" className="flex-1" onClick={startNewChat}>
            <MessageSquarePlus className="w-4 h-4" />
            <span>New Chat</span>
          </Button>
          {activeSessionId && (
            <Button
              variant="outline"
              size="sm"
              onClick={startNewChat}
              title="Clear active conversation"
              aria-label="Clear conversation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingSessions ? (
            <p className="text-xs text-slate-500 p-3">Loading chat history...</p>
          ) : sessions.length === 0 ? (
            <p className="text-xs text-slate-500 p-3">
              No saved chats yet. Ask a question to start a session.
            </p>
          ) : (
            sessions.map((session) => {
              const active = session.id === activeSessionId;
              return (
                <div
                  key={session.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                    active ? 'bg-[#002C5F] text-white' : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void selectSession(session.id)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <p className="font-medium truncate text-xs">{session.title}</p>
                    <p
                      className={`text-[11px] truncate ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {formatDate(session.updated_at)}
                    </p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRenameTarget({ id: session.id, title: session.title });
                        setRenameInput(session.title);
                      }}
                      aria-label={`Rename ${session.title}`}
                      className={`p-1 rounded cursor-pointer ${
                        active ? 'hover:bg-white/15 text-white' : 'hover:bg-slate-300 text-slate-500'
                      }`}
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteSession(session.id)}
                      aria-label={`Delete ${session.title}`}
                      className={`p-1 rounded cursor-pointer ${
                        active ? 'hover:bg-white/15 text-white' : 'hover:bg-red-100 text-slate-500 hover:text-red-700'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
        <ChatWindow
          messages={messages}
          loadingMessages={loadingMessages}
          sending={sending}
          error={error}
          onDismissError={() => setError(null)}
          onSelectSuggestion={(q) => void sendMessage(q, selectedModel)}
        />
        <ChatInput
          onSend={(text, model) => void sendMessage(text, model)}
          sending={sending}
          availableModels={availableModels}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
        />
      </div>

      <Modal
        open={Boolean(renameTarget)}
        title="Rename Chat Session"
        onClose={() => setRenameTarget(null)}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="rename-session-input" className="block text-sm font-medium text-slate-700">
              Session Title
            </label>
            <input
              id="rename-session-input"
              type="text"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#0057B8]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void handleRenameSubmit()}>
              Save Title
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
