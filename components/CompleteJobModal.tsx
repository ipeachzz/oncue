'use client';

import { useState } from 'react';

interface CompleteJobModalProps {
  isOpen: boolean;
  jobTitle: string;
  targetName: string;
  onClose: () => void;
  onSubmit: (payload: { rating: number; review: string }) => Promise<void>;
}

const RATING_OPTIONS = [0.0, 1.0, 2.0, 3.0, 4.0, 5.0];

export function CompleteJobModal({
  isOpen,
  jobTitle,
  targetName,
  onClose,
  onSubmit,
}: CompleteJobModalProps) {
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === null || Number.isNaN(rating) || rating < 0 || rating > 5) {
      setErrorMsg('ต้องเลือกเรทดาว 0.0 - 5.0 ทุกครั้งก่อนกดจบงานครับ');
      return;
    }

    setErrorMsg('');
    setIsSaving(true);
    try {
      await onSubmit({ rating, review: review.trim() });
      setRating(null);
      setReview('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'บันทึกการจบงานไม่สำเร็จ');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="ruby-sheen-card w-full max-w-[400px] rounded-2xl border border-rose-400/50 p-4 text-white"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
              จบงานและประเมินความพึงพอใจ
            </p>
            <h3 className="mt-0.5 text-base font-extrabold text-white">{jobTitle}</h3>
            <p className="text-[11px] text-rose-100/70">คู่สัญญา: {targetName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-rose-500/30 bg-[#0A0609] px-2.5 py-1 text-xs text-rose-100/80 hover:border-rose-400"
          >
            ปิด
          </button>
        </div>

        <div className="mt-3.5">
          <label className="block text-xs font-bold text-rose-100">
            คะแนนดาว (0.0 - 5.0) <span className="text-rose-400">*บังคับกดทุกครั้ง</span>
          </label>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {RATING_OPTIONS.map((score) => {
              const selected = rating === score;
              return (
                <button
                  key={score}
                  type="button"
                  onClick={() => {
                    setRating(score);
                    setErrorMsg('');
                  }}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    selected
                      ? 'ruby-neon-btn border-rose-300 text-white'
                      : 'border-rose-500/25 bg-[#0A0609] text-rose-100/80 hover:border-rose-400/60'
                  }`}
                >
                  ★ {(Number(score ?? 0) || 0).toFixed(1)}
                </button>
              );
            })}
          </div>
          {errorMsg && (
            <p className="mt-2 rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-1.5 text-xs text-rose-200">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="mt-3.5">
          <label className="block text-xs font-bold text-rose-100">
            รีวิวจากผู้จ้าง <span className="font-normal text-rose-200/60">(พิมพ์หรือไม่พิมพ์ก็ได้)</span>
          </label>
          <textarea
            rows={3}
            value={review}
            onChange={(e) => setReview(e.target.value)}
            placeholder="พิมพ์รีวิวการทำงานหน้างาน (เว้นว่างได้)"
            className="mt-1.5 w-full rounded-xl border border-rose-500/30 bg-[#0A0609] p-2.5 text-xs text-white placeholder:text-neutral-500 focus:border-rose-400 focus:outline-none"
          />
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-xl border border-rose-500/25 bg-[#14090F] px-3.5 py-2 text-xs font-bold text-rose-100/80"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="ruby-neon-btn rounded-xl px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
          >
            {isSaving ? 'กำลังบันทึก...' : 'ยืนยันจบงาน'}
          </button>
        </div>
      </form>
    </div>
  );
}