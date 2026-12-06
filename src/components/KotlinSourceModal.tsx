import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { KOTLIN_DELIVERABLES } from '../data/kotlinSourceExport';

interface KotlinSourceModalProps {
  onClose: () => void;
}

export const KotlinSourceModal: React.FC<KotlinSourceModalProps> = ({
  onClose,
}) => {
  const [activePath, setActivePath] = useState<string>(
    KOTLIN_DELIVERABLES[0].path,
  );
  const [copied, setCopied] = useState<boolean>(false);

  const activeFile =
    KOTLIN_DELIVERABLES.find((f) => f.path === activePath) ??
    KOTLIN_DELIVERABLES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Android Kotlin Jetpack Compose Source Blueprint"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6"
    >
      <div className="flex h-[85vh] w-full max-w-[1120px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0B1021] text-slate-100">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#111830] px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Android Kotlin &amp; Jetpack Compose Source
            </h2>
            <p className="text-xs text-slate-400">
              Material 3 · kotlinx.serialization · Google Nearby Connections (Strategy.P2P_STAR)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source viewer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0B1021] text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden flex-col md:flex-row">
          {/* File Tree */}
          <nav className="w-full md:w-72 shrink-0 overflow-y-auto border-b md:border-b-0 md:border-r border-white/10 bg-[#111830]/60 p-3 space-y-1">
            {KOTLIN_DELIVERABLES.map((file) => {
              const selected = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setActivePath(file.path)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'bg-[#16203D] text-[#00E5FF] font-semibold'
                      : 'text-slate-300 hover:bg-[#16203D]/60 hover:text-white'
                  }`}
                >
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    {file.category}
                  </div>
                  <div className="truncate font-mono">{file.path.split('/').pop()}</div>
                </button>
              );
            })}
          </nav>

          {/* Code Pane */}
          <div className="flex flex-1 flex-col overflow-hidden bg-[#0B1021]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-2.5">
              <span className="truncate font-mono text-xs text-slate-400">
                {activeFile.path}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#111830] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#D4AF37]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Copy File</span>
                  </>
                )}
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
