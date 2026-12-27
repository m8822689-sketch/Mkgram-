import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ReportReason, ReportTargetType } from '../types';

export interface ReportTarget {
  type: ReportTargetType;
  id: string;
  label: string;
}

interface ReportModalProps {
  target: ReportTarget | null;
  reporterUid: string;
  reporterUsername: string;
  onClose: () => void;
  onSubmitted: (msg: string) => void;
}

const REASONS: Array<{ id: ReportReason; label: string; desc: string }> = [
  { id: 'spam', label: 'Spam or misleading', desc: 'Unwanted promos, fake links, or bots' },
  { id: 'harassment', label: 'Harassment or bullying', desc: 'Threats, abuse, or unwanted contact' },
  { id: 'nudity', label: 'Nudity or sexual content', desc: 'Inappropriate explicit media' },
  { id: 'hate', label: 'Hate speech or violence', desc: 'Abusive language or violent threats' },
  { id: 'scam', label: 'Scam or fraud', desc: 'Fake payment requests or impersonation' },
  { id: 'copyright', label: 'Copyright / stolen content', desc: 'Reposted without permission' },
  { id: 'other', label: 'Something else', desc: 'Other policy violation' },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  target,
  reporterUid,
  reporterUsername,
  onClose,
  onSubmitted,
}) => {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await addDoc(collection(db, 'reports'), {
        reporterId: reporterUid,
        reporterUsername: reporterUsername.slice(0, 40),
        targetType: target.type,
        targetId: target.id.slice(0, 128),
        targetLabel: target.label.slice(0, 80),
        reason,
        details: details.trim().slice(0, 500),
        status: 'open',
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'reports'));

      setDone(true);
      onSubmitted('Report submitted. The Mkgram Owner will review it.');
      window.setTimeout(() => {
        setDone(false);
        setDetails('');
        setReason('spam');
        onClose();
      }, 900);
    } catch {
      setError('Could not submit report right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 space-y-4 animate-slide-up"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-red-500/12 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-neutral-950 dark:text-white truncate">
                Report {target.type}
              </h3>
              <p className="text-xs text-neutral-500 truncate">{target.label}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {done ? (
          <div className="py-8 text-center space-y-2">
            <span className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6" />
            </span>
            <p className="text-sm font-bold text-neutral-950 dark:text-white">Report Received</p>
            <p className="text-xs text-neutral-500">Thank you for keeping Mkgram safe.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {REASONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReason(r.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors ${
                    reason === r.id
                      ? 'border-red-500 bg-red-500/8'
                      : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                  }`}
                >
                  <p className="text-xs font-bold text-neutral-950 dark:text-white">{r.label}</p>
                  <p className="text-[11px] text-neutral-500">{r.desc}</p>
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Optional details for the reviewer..."
              className="w-full p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-950 dark:text-white resize-none focus:outline-none focus:border-red-500"
            />

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold text-neutral-800 dark:text-neutral-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
