import { api } from './api';
import type { ChatMessageItem, ChatResponse, ChatSession } from '../types/chat';

export const chatService = {
  async listSessions(): Promise<ChatSession[]> {
    const { data } = await api.get<ChatSession[]>('/chat/sessions');
    return data;
  },

  async getSessionMessages(sessionId: number): Promise<{ session: ChatSession; messages: ChatMessageItem[] }> {
    const { data } = await api.get<{ session: ChatSession; messages: ChatMessageItem[] }>(
      `/chat/sessions/${sessionId}`
    );
    return data;
  },

  async sendMessage(payload: {
    message: string;
    session_id?: number | null;
    vehicle_model?: string;
  }): Promise<ChatResponse> {
    const { data } = await api.post<ChatResponse>('/chat', payload);
    return data;
  },

  async renameSession(sessionId: number, title: string): Promise<ChatSession> {
    const { data } = await api.patch<ChatSession>(`/chat/sessions/${sessionId}`, { title });
    return data;
  },

  async deleteSession(sessionId: number): Promise<void> {
    await api.delete(`/chat/sessions/${sessionId}`);
  },

  async clearSessionMessages(sessionId: number): Promise<void> {
    await api.delete(`/chat/sessions/${sessionId}/messages`);
  },

  async submitFeedback(messageId: number, rating: 1 | -1, comment?: string): Promise<void> {
    await api.post('/chat/feedback', { message_id: messageId, rating, comment });
  },
};
