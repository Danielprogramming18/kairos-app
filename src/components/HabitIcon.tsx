import { ShowerHead, BookOpen, Laptop, Target, Brush, Droplets, Palette, Wallet, Music, Pencil, Smile, Smartphone, Dumbbell, Brain, Coffee, Sparkles, type LucideIcon } from 'lucide-react';

// Keep stored identifiers compatible with existing habits and backups.
export const HABIT_SYMBOLS: { value: string; label: string; Icon: LucideIcon }[] = [
  { value: '🚿', label: 'بهداشت', Icon: ShowerHead },
  { value: '📚', label: 'مطالعه', Icon: BookOpen },
  { value: '💻', label: 'کار', Icon: Laptop },
  { value: '🎯', label: 'هدف', Icon: Target },
  { value: '🧹', label: 'نظافت', Icon: Brush },
  { value: '💧', label: 'نوشیدن آب', Icon: Droplets },
  { value: '🎨', label: 'هنر', Icon: Palette },
  { value: '💰', label: 'پس‌انداز', Icon: Wallet },
  { value: '🎸', label: 'موسیقی', Icon: Music },
  { value: '✍️', label: 'نوشتن', Icon: Pencil },
  { value: '🦷', label: 'مراقبت شخصی', Icon: Smile },
  { value: '📵', label: 'فاصله از گوشی', Icon: Smartphone },
  { value: '🏋️‍♂️', label: 'ورزش', Icon: Dumbbell },
  { value: '🧠', label: 'یادگیری', Icon: Brain },
  { value: '🍵', label: 'استراحت', Icon: Coffee },
  { value: '✨', label: 'عادت شخصی', Icon: Sparkles },
];

export function HabitIcon({ value, className = 'w-5 h-5' }: { value: string; className?: string }) {
  const Icon = HABIT_SYMBOLS.find(symbol => symbol.value === value)?.Icon ?? Target;
  return <Icon className={className} aria-hidden="true" />;
}
