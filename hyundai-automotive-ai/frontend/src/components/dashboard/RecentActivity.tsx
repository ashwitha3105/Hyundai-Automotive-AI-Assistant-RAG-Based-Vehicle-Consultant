import { Link } from 'react-router-dom';
import { FileText, MessageSquare } from 'lucide-react';
import type { DashboardStats } from '../../types/vehicle';
import { formatDate, formatFileSize } from '../../utils/formatDate';

interface RecentActivityProps {
  recentUploads: DashboardStats['recent_uploads'];
  recentChats: DashboardStats['recent_chats'];
}

export function RecentActivity({ recentUploads, recentChats }: RecentActivityProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Recent Brochure Uploads</h2>
          <Link to="/documents" className="text-xs font-medium text-[#0057B8] hover:underline">
            View all
          </Link>
        </div>
        {recentUploads.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500 text-center">
            No brochures uploaded yet. Upload a Hyundai PDF brochure to begin indexing.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentUploads.map((doc) => (
              <li key={doc.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{doc.filename}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {doc.vehicle_model} · {formatFileSize(doc.file_size)} · {doc.chunk_count} chunks
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-700 shrink-0">
                  {doc.processing_status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Recent Consultations</h2>
          <Link to="/chat" className="text-xs font-medium text-[#0057B8] hover:underline">
            Open chat
          </Link>
        </div>
        {recentChats.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500 text-center">
            No chat sessions yet. Start an automotive consultation in the AI Assistant.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentChats.map((chat) => (
              <li key={chat.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <MessageSquare className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="min-w-0">
                    <Link
                      to={`/chat?session=${chat.id}`}
                      className="text-sm font-medium text-slate-900 hover:text-[#0057B8] truncate block"
                    >
                      {chat.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {chat.message_count} messages · {formatDate(chat.updated_at)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
