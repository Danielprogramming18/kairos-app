import { addDays, getDateKey, toEnglishNum } from './persianDate';

export interface ParsedTaskResult {
  title: string;
  duration: number; // minutes
  priority: number;
  targetDate: string; // YYYY-MM-DD
  reminderTime?: string; // HH:MM (24-hour)
  rawInput: string;
  hasExtractedTokens: boolean;
  extractedDateDetected: boolean;
  extractedDateLabel?: 'امروز' | 'فردا' | 'پس‌فردا';
  extractedDurationDetected: boolean;
  extractedPriorityDetected: boolean;
  extractedReminderDetected: boolean;
}

/**
 * Parses natural language Persian input into structured task properties.
 * Example inputs:
 * - "فردا ساعت ۵ عصر، ۴۵ دقیقه HTML تمرین کنم"
 * - "امروز ۳۰ دقیقه مطالعه کتاب اولویت ۱"
 * - "پس‌فردا ۱ ساعت کدنویسی CRM مغازه اولویت ۲"
 */
export const parseNaturalTaskInput = (
  input: string,
  referenceDate: Date = new Date()
): ParsedTaskResult => {
  const normalized = toEnglishNum(input.trim()).replaceAll('٫', '.');
  let targetDate = getDateKey(referenceDate);
  let duration = 45; // default 45 mins (Pomodoro block)
  let priority = 1; // default priority 1
  let reminderTime: string | undefined = undefined;

  let extractedDateDetected = false;
  let extractedDateLabel: 'امروز' | 'فردا' | 'پس‌فردا' | undefined = undefined;
  let extractedDurationDetected = false;
  let extractedPriorityDetected = false;
  let extractedReminderDetected = false;

  // 1. Detect Date relative to referenceDate (BUG-23: match only standalone tokens bounded by whitespace/punctuation)
  const hasPasFarda = /(^|[\s،,؛:])(پس‌فردا|پس فردا)(?=$|[\s،,؛:])/.test(normalized);
  const hasFarda = !hasPasFarda && /(^|[\s،,؛:])فردا(?=$|[\s،,؛:])/.test(normalized);
  const hasEmrooz = /(^|[\s،,؛:])امروز(?=$|[\s،,؛:])/.test(normalized);

  if (hasPasFarda) {
    targetDate = getDateKey(addDays(referenceDate, 2));
    extractedDateDetected = true;
    extractedDateLabel = 'پس‌فردا';
  } else if (hasFarda) {
    targetDate = getDateKey(addDays(referenceDate, 1));
    extractedDateDetected = true;
    extractedDateLabel = 'فردا';
  } else if (hasEmrooz) {
    targetDate = getDateKey(referenceDate);
    extractedDateDetected = true;
    extractedDateLabel = 'امروز';
  }

  // 2. Detect Reminder Time (e.g. "ساعت 5 عصر", "ساعت 17:30", "ساعت 9 صبح")
  const timeMatch = normalized.match(
    /ساعت\s*(\d{1,2})(?::(\d{1,2}))?(?![\d:])(?:\s*(صبح|ظهر|عصر|شب|بعدازظهر|بعد از ظهر))?/
  );
  if (timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    const minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const period = timeMatch[3];

    if (period === 'شب' && hour === 12) hour = 0;
    else if (period === 'عصر' || period === 'شب' || period === 'بعدازظهر' || period === 'بعد از ظهر') {
      if (hour < 12) hour += 12;
    } else if (period === 'ظهر') {
      // In Persian usage, "ساعت ۱ ظهر" through "ساعت ۴ ظهر" means 13:00..16:00, while "ساعت ۱۲ ظهر" is 12:00
      if (hour >= 1 && hour < 12) hour += 12;
    } else if (period === 'صبح' && hour === 12) {
      hour = 0;
    }

    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      reminderTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      extractedReminderDetected = true;
    }
  }

  // 3. Detect Priority (اولویت ۱ یا اولویت ۲ یا P1 یا P2)
  const priorityMatch = normalized.match(/اولویت\s*(\d+)/i) || normalized.match(/(?:^|\s)p(\d+)(?=$|\s)/i);
  if (priorityMatch) {
    priority = Math.max(1, Math.min(20, parseInt(priorityMatch[1], 10)));
    extractedPriorityDetected = true;
  }

  // Mask recognized syntax at its original offsets so title digits survive verbatim.
  const titleChars = input.trim().split('');
  const mask = (match: RegExpMatchArray) => {
    const start = match.index ?? 0;
    titleChars.fill(' ', start, start + match[0].length);
  };
  if (timeMatch && extractedReminderDetected) mask(timeMatch);
  if (priorityMatch) mask(priorityMatch);
  const remaining = () => toEnglishNum(titleChars.join('')).replaceAll('٫', '.');
  const durationText = remaining();
  const amount = (word: string) => word === 'نیم' ? .5 : word === 'یک' ? 1 : word === 'دو' ? 2 : Number(word);
  const span = durationText.match(/(?:\d+(?:\.\d+)?|یک|دو|نیم)\s*ساعت(?:\s+و\s+(?:نیم|\d+\s*دقیقه))?|\d+\s*دقیقه/);
  if (span) {
    const [main, extra] = span[0].split(/\s+و\s+/);
    duration = main.includes('ساعت') ? amount(main.replace('ساعت', '').trim()) * 60 : parseInt(main, 10);
    if (extra) duration += extra === 'نیم' ? 30 : parseInt(extra, 10);
    duration = Math.round(duration);
    extractedDurationDetected = true;
    mask(span);
  }
  let cleanedTitle = titleChars.join('').replace(/(^|[\s،,؛:])(پس‌فردا|پس فردا|فردا|امروز)(?=$|[\s،,؛:])/g, '$1')
    .replace(/[،,]/g, ' ').replace(/\s+/g, ' ').trim();

  if (!cleanedTitle) {
    cleanedTitle = input.trim();
  }

  const hasExtractedTokens =
    extractedDateDetected ||
    extractedDurationDetected ||
    extractedPriorityDetected ||
    extractedReminderDetected;

  return {
    title: cleanedTitle,
    duration: Math.max(5, duration),
    priority,
    targetDate,
    reminderTime,
    rawInput: input,
    hasExtractedTokens,
    extractedDateDetected,
    extractedDateLabel,
    extractedDurationDetected,
    extractedPriorityDetected,
    extractedReminderDetected,
  };
};

