'use client';

export const CATEGORIES = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'sound_en', label: 'sound en' },
  { key: 'lighting', label: 'lighting' },
  { key: 'sound_cue', label: 'sound cue' },
  { key: 'av_cue', label: 'av cue' },
  { key: 'singer', label: 'นักร้อง' },
  { key: 'drummer', label: 'มือกลอง' },
  { key: 'guitarist', label: 'มือกีตาร์' },
  { key: 'bassist', label: 'มือเบส' },
  { key: 'keyboardist', label: 'มือคีย์บอร์ด' },
  { key: 'other', label: 'อื่นๆ' },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]['key'];
export type CrewCategoryKey = Exclude<CategoryKey, 'all'>;

interface CategoryFilterProps {
  selected: CategoryKey;
  onSelect: (category: CategoryKey) => void;
}

export function CategoryFilter({ selected, onSelect }: CategoryFilterProps) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
      {CATEGORIES.map((category) => {
        const isActive = selected === category.key;
        return (
          <button
            key={category.key}
            type="button"
            onClick={() => onSelect(category.key)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              isActive
                ? 'ruby-neon-btn text-white'
                : 'border border-rose-500/25 bg-[#14090F] text-rose-100/80 hover:border-rose-400/60 hover:text-white'
            }`}
          >
            {category.label}
          </button>
        );
      })}
    </div>
  );
}
