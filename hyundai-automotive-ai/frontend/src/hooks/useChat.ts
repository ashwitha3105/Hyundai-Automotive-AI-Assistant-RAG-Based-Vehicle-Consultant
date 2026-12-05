import { useCallback, useEffect, useState } from 'react';
import { chatService } from '../services/chatService';
import type { ChatMessageItem, ChatSession } from '../types/chat';
import { extractErrorMessage } from '../utils/formatResponse';

export function useChat() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const list = await chatService.listSessions();
      setSessions(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load chat sessions.'));
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const selectSession = useCallback(async (sessionId: number) => {
    setActiveSessionId(sessionId);
    setLoadingMessages(true);
    setError(null);
    try {
      const data = await chatService.getSessionMessages(sessionId);
      setMessages(data.messages);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load conversation history.'));
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const startNewChat = useCallback(() => {
    setActiveSessionId(null);
    setMessages([]);
    setError(null);
  }, []);

  const sendMessage = useCallback(
    async (text: string, vehicleModel?: string) => {
      const trimmed = text.trim();
      if (!trimmed || sending) return;

      setSending(true);
      setError(null);

      const optimisticUserMsg: ChatMessageItem = {
        id: -Date.now(),
        session_id: activeSessionId || 0,
        role: 'user',
        content: trimmed,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);

      try {
        const res = await chatService.sendMessage({
          message: trimmed,
          session_id: activeSessionId,
          vehicle_model: vehicleModel && vehicleModel !== 'All' ? vehicleModel : undefined,
        });

        setActiveSessionId(res.session_id);
        setMessages((prev) => {
          const withoutOptimistic = prev.filter((m) => m.id !== optimisticUserMsg.id);
          return [
            ...withoutOptimistic,
            { ...optimisticUserMsg, id: res.user_message_id, session_id: res.session_id },
            res.assistant_message,
          ];
        });
        await loadSessions();
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
        setError(extractErrorMessage(err, 'Failed to generate response.'));
      } finally {
        setSending(false);
      }
    },
    [activeSessionId, sending, loadSessions]
  );

  const renameSession = useCallback(async (sessionId: number, title: string) => {
    const updated = await chatService.renameSession(sessionId, title);
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, title: updated.title } : s)));
  }, []);

  const deleteSession = useCallback(
    async (sessionId: number) => {
      await chatService.deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
    },
    [activeSessionId]
  );

  const clearConversation = useCallback(async () => {
    if (!activeSessionId) {
      setMessages([]);
      setError(null);
      return;
    }
    try {
      await chatService.clearSessionMessages(activeSessionId);
      setMessages([]);
      setError(null);
      await loadSessions();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to clear conversation messages.'));
    }
  }, [activeSessionId, loadSessions]);

  return {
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
    clearConversation,
  };
}
