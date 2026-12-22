import { HABIT_SYMBOLS, HabitIcon } from './HabitIcon';
import React, { useState, useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';
import { Habit, HabitCategory } from '../types';
import { useModalFocusTrap } from '../utils/useModalFocusTrap';
import { getTodayKey } from '../utils/persianDate';

export const EMOJIS = HABIT_SYMBOLS.map(symbol => symbol.value);

export const COLORS = [
  { name: 'indigo', label: 'نیلی', hex: '#6366f1' },
  { name: 'emerald', label: 'زمردی', hex: '#10b981' },
  { name: 'rose', label: 'سرخ', hex: '#f43f5e' },
  { name: 'amber', label: 'کهربایی', hex: '#f59e0b' },
  { name: 'sky', label: 'آسمانی', hex: '#0ea5e9' },
  { name: 'violet', label: 'بنفش', hex: '#8b5cf6' },
  { name: 'pink', label: 'صورتی', hex: '#ec4899' },
  { name: 'teal', label: 'سبزآبی', hex: '#14b8a6' },
];

interface HabitModalProps {
  isOpen: boolean;
  stale?: boolean;
  habitToEdit: Habit | null;
  onClose: () => void;
  onSave: (habitData: {
    id?: string;
    title: string;
    category: HabitCategory;
    weeklyGoal: number;
    emoji: string;
    color: string;
    startDate?: string;
  }) => Promise<boolean> | boolean | void;
}

export const HabitModal: React.FC<HabitModalProps> = ({
  isOpen,
  habitToEdit,
  stale,
  onClose,
  onSave,
}) => {
  const todayKey = getTodayKey();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('health');
  const [weeklyGoal, setWeeklyGoal] = useState<number>(7);
  const [selectedEmoji, setSelectedEmoji] = useState<string>(EMOJIS[0]);
  const [selectedColor, setSelectedColor] = useState<string>(COLORS[0].hex);
  const [startDate, setStartDate] = useState<string>(todayKey);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setIsSaving(false);
    if (habitToEdit) {
      setTitle(habitToEdit.title);
      setCategory(habitToEdit.category);
      setWeeklyGoal(habitToEdit.weeklyGoal || 7);
      setSelectedEmoji(habitToEdit.emoji || EMOJIS[0]);
      setSelectedColor(habitToEdit.color || COLORS[0].hex);
      setStartDate(habitToEdit.startDate || todayKey);
    } else {
      setTitle('');
      setCategory('health');
      setWeeklyGoal(7);
      setSelectedEmoji(EMOJIS[0]);
      setSelectedColor(COLORS[0].hex);
      setStartDate(todayKey);
    }
  }, [habitToEdit, isOpen, todayKey]);

  const modalRef = useModalFocusTrap<HTMLDivElement>(
    isOpen,
    onClose,
    '#habit-modal-title-input'
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSaving) return;
    setIsSaving(true);
    try {
      const ok = await onSave({
        id: habitToEdit?.id,
        title: title.trim(),
        category,
        weeklyGoal,
        emoji: selectedEmoji,
        color: selectedColor,
        startDate: /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : todayKey,
      });
      if (ok !== false) {
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 kairos-modal-backdrop animate-fade-in"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="kairos-modal-panel vr-habit-panel max-w-md w-full p-6 space-y-5 relative"
      >
        <div className="flex items-center justify-between border-b border-token-subtle pb-4">
          <h3
            id="habit-modal-title"
            className="text-lg font-black text-token-primary flex items-center gap-2"
          >
            <Sparkles className="w-5 h-5 text-indigo-500" />
            <span>{habitToEdit ? 'ویرایش عادت' : 'ایجاد عادت جدید'}</span>
          </h3>
          <button
            type="button"
            aria-label="بستن پنجره"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-xl bg-surface-2 text-token-secondary hover:text-token-primary cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="habit-modal-title-input"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              عنوان عادت *
            </label>
            <input
              id="habit-modal-title-input"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: مطالعهٔ ۲۰ صفحه کتاب"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                دسته‌بندی
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as HabitCategory)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
              >
                <option value="health">سلامتی و بهداشت</option>
                <option value="learning">مطالعه و یادگیری</option>
                <option value="work">کار و بهره‌وری</option>
                <option value="mindfulness">ذهن‌آگاهی و نظم</option>
                <option value="finance">مدیریت مالی</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                هدف در هفته
              </label>
              <select
                value={weeklyGoal}
                onChange={(e) => setWeeklyGoal(parseInt(e.target.value, 10))}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
              >
                <option value={7}>هر روز (۷ روز)</option>
                <option value={6}>۶ روز در هفته</option>
                <option value={5}>۵ روز در هفته</option>
                <option value={4}>۴ روز در هفته</option>
                <option value={3}>۳ روز در هفته</option>
                <option value={2}>۲ روز در هفته</option>
                <option value={1}>۱ روز در هفته</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              انتخاب نماد
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setSelectedEmoji(emoji)}
                  aria-label={HABIT_SYMBOLS.find(symbol => symbol.value === emoji)?.label}
                  aria-pressed={selectedEmoji === emoji}
                  className={`h-11 rounded-lg flex items-center justify-center text-lg transition cursor-pointer ${
                    selectedEmoji === emoji
                      ? 'bg-indigo-600/15 ring-2 ring-indigo-500 scale-105'
                      : 'hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                >
                  <HabitIcon value={emoji} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              رنگ شاخص
            </label>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {COLORS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  aria-label={c.label}
                  aria-pressed={selectedColor === c.hex}
                  onClick={() => setSelectedColor(c.hex)}
                  className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                    selectedColor === c.hex
                      ? 'scale-125 ring-2 ring-offset-2 ring-slate-400 dark:ring-offset-slate-900'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                >{selectedColor === c.hex && <span aria-hidden="true">✓</span>}</button>
              ))}
            </div>
          </div>

          {stale && <p role="alert">این مورد در جای دیگری تغییر کرده یا حذف شده است. تغییراتت ذخیره نشد. قبل از بستن فرم، متن موردنیازت را کپی کن و آخرین نسخه را دوباره باز کن.</p>}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-sm transition cursor-pointer"
            >
              {isSaving ? 'در حال ذخیره...' : 'ذخیرهٔ عادت'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
