import React from 'react';

// Khung xem trước file đính kèm dùng chung cho bài đăng và bài kiểm tra.
export default function Attachments({ attachments = [] }) {
  if (!Array.isArray(attachments) || attachments.length === 0) return null;

  return (
    <div className="space-y-4">
      {attachments.map((att, idx) => (
        <div
          key={idx}
          className="bg-slate-50 dark:bg-slate-950/70 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden p-3 shadow-inner"
        >
          {att.type?.startsWith('image/') && (
            <div className="space-y-1.5">
              <a href={att.url} target="_blank" rel="noreferrer" className="block cursor-zoom-in">
                <img
                  src={att.url}
                  alt={att.name}
                  className="w-full h-auto max-h-[500px] object-contain rounded-lg bg-slate-200 dark:bg-black/50 border border-slate-300 dark:border-slate-800"
                />
              </a>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate font-medium">
                🖼️ {att.name} (Bấm vào ảnh để phóng to)
              </span>
            </div>
          )}

          {att.type?.startsWith('video/') && (
            <div className="space-y-1.5">
              <video controls src={att.url} className="w-full max-h-[450px] rounded-lg bg-black shadow-sm" />
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate font-medium">
                🎬 {att.name}
              </span>
            </div>
          )}

          {att.type === 'application/pdf' && (
            <div className="space-y-2">
              <div className="flex justify-between items-center bg-blue-50 dark:bg-blue-950/40 p-2.5 rounded-lg border border-blue-200 dark:border-blue-900/50">
                <span className="text-xs font-bold text-blue-800 dark:text-blue-300 truncate">
                  📄 {att.name}
                </span>
                <a
                  href={att.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition flex items-center gap-1 shadow-sm"
                >
                  Mở tab mới ↗
                </a>
              </div>
              <div className="w-full h-[450px] bg-slate-200 dark:bg-slate-900 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800">
                <iframe src={`${att.url}#toolbar=1`} title={att.name} className="w-full h-full" />
              </div>
            </div>
          )}

          {!att.type?.startsWith('image/') && !att.type?.startsWith('video/') && att.type !== 'application/pdf' && (
            <a
              href={att.url}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 underline"
            >
              📎 {att.name}
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
