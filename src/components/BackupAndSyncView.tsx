import {AppearanceSettings} from './AppearanceSettings';
import type {Appearance} from '../utils/appearance';
import {ChevronLeft,Settings2,BookOpen,Info,Palette,Share2} from 'lucide-react';
import {detectHostCapabilities} from '../utils/hostCapabilities';
import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Trash2,
  Lock,
  RotateCcw,
  FileCheck2,
  History,
  Volume2,
  VolumeX,
  Bell,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import {
  Habit,
  Task,
  Idea,
  FocusSession,
  UsefulInfoItem,
} from '../types';
import { BackupEnvelopeV2 } from '../domain/models';
import { usePlatform } from '../app/PlatformContext';
import { usePlanning } from '../app/PlanningContext';
import {hasPlanningContent} from '../infrastructure/planningRecords';
import { displayNumber } from '../utils/persianDate';
import {
  createEncryptedBackupEnvelope,
  validExportPassphrase, MAX_BACKUP_BYTES, PASSPHRASE_HINT,
  decryptBackupEnvelope,
  validateAndPreviewBackupPayload,
  BackupPreviewSummary,
} from '../utils/backupCrypto';
import {
  getResolvedThemeLabelFa,
  getThemePreferenceLabelFa,
  ResolvedTheme,
  THEME_PREFERENCE_OPTIONS,
  ThemePreference,
} from '../utils/themeManager';

export interface DeletedTrashItem {
  id: string;
  type: 'task' | 'habit' | 'idea' | 'useful_info';
  title: string;
  deletedAt: string;
  payload: any;
}

interface BackupAndSyncViewProps {
  appearance:Appearance;onAppearance:(a:Appearance)=>void;motion:boolean;onMotion:(a:boolean)=>void;onCustomize:()=>void;
  habits: Habit[];
  tasks: Task[];
  ideas: Idea[];
  focusSessions: FocusSession[];
  usefulInfos: UsefulInfoItem[];
  onRestoreData: (data: {
    habits: Habit[];
    tasks: Task[];
    ideas: Idea[];
    focusSessions: FocusSession[];
    usefulInfos: UsefulInfoItem[];
  }) => void;
  onRestoreEnvelope?: (
    envelope: BackupEnvelopeV2,
    strategy: 'replace' | 'merge'
  ) => Promise<void>;
  onRollbackLastRestore?: () => Promise<void>;
  deletedTrashItems?: DeletedTrashItem[];
  onRestoreTrashItem?: (item: DeletedTrashItem) => void;
  onPermanentDeleteTrashItem?: (id: string) => void;
  onEmptyTrash?: () => void;
  // Appearance, Sound & Notification Preferences
  themePreference?: ThemePreference;
  resolvedTheme?: ResolvedTheme;
  onChangeThemePreference?: (pref: ThemePreference) => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  notificationPermission?: NotificationPermission;
  nativeReminderHost?:boolean;
  alertTone?:'chime'|'soft'|'silent';
  onAlertTone?:(tone:'chime'|'soft'|'silent')=>void;
  onRequestNotificationPermission?: () => void;
  onTriggerTestNotification?: () => void;

}

export const BackupAndSyncView: React.FC<BackupAndSyncViewProps> = ({
  appearance,onAppearance,motion,onMotion,onCustomize,
  habits,
  tasks,
  ideas,
  focusSessions,
  usefulInfos,
  onRestoreData,
  onRestoreEnvelope,
  onRollbackLastRestore,
  deletedTrashItems = [],
  onRestoreTrashItem,
  onPermanentDeleteTrashItem,
  onEmptyTrash,
  themePreference = 'system',
  resolvedTheme = 'light',
  onChangeThemePreference,
  soundEnabled = true,
  onToggleSound,
  notificationPermission = 'default',
  nativeReminderHost=false, alertTone='chime',onAlertTone,
  onRequestNotificationPermission,
  onTriggerTestNotification,
}) => {
  const { container } = usePlatform();
  const readSection=()=>{const v=new URLSearchParams(location.hash.split('?')[1]).get('section');return ['appearance','sound','backup','trash','help','about'].includes(v??'')?v!:'';};
  const [section,setSection]=useState(readSection);
  useEffect(()=>{const sync=()=>setSection(readSection());window.addEventListener('popstate',sync);window.addEventListener('hashchange',sync);return()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync);};},[]);
  const navigate=(id:string)=>{setSection(id);history.pushState(null,'','#/settings'+(id?'?section='+id:''));window.scrollTo({top:0,behavior:'instant'});};

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importErrorDetails, setImportErrorDetails] = useState<string[]>([]);

  // Encrypted backup state
  const [exportPassword, setExportPassword] = useState('');
  const [isExportingPlain, setIsExportingPlain] = useState(false);
  const [isExportingEncrypted, setIsExportingEncrypted] = useState(false);

  // Import preview, strategy & decryption state
  const [pendingRawFile, setPendingRawFile] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<BackupPreviewSummary | null>(null);
  const [restoreStrategy, setRestoreStrategy] = useState<'replace' | 'merge'>('replace');
  const { state: planningState } = usePlanning();
  const importPlanning=importPreview?.envelope?.payload.planning??importPreview?.envelope?.payload.settings?.planning;
  const planningMergeUnsupported = hasPlanningContent(planningState) || Boolean(importPlanning&&hasPlanningContent(importPlanning));
  useEffect(() => {
    if (planningMergeUnsupported) setRestoreStrategy('replace');
  }, [planningMergeUnsupported]);
  const [isRestoring, setIsRestoring] = useState(false);
  const [decryptPassword, setDecryptPassword] = useState('');

  const importGeneration = useRef(0);
  const [decrypting, setDecrypting] = useState(false);
  useEffect(() => () => { importGeneration.current++; }, []);

  // Pre-restore snapshot rollback state
  const [preRestoreSnapshot, setPreRestoreSnapshot] = useState<{
    exists: boolean;
    createdAt?: string;
  }>({ exists: false });

  const hostCaps = detectHostCapabilities();
  const refreshPreRestoreSnapshotState = async () => {
    try {
      if (container.backup.hasPreRestoreSnapshot) {
        const info = await container.backup.hasPreRestoreSnapshot();
        setPreRestoreSnapshot(info);
      }
    } catch {
      // Ignore check error
    }
  };

  useEffect(() => {
    refreshPreRestoreSnapshotState();
  }, [container]);

  // 1. Export Canonical Plain JSON Backup (BackupEnvelopeV2)
  const handleExportPlainBackup = async () => {
    setImportError(null);
    setImportErrorDetails([]);
    setIsExportingPlain(true);
    try {
      const backupEnvelope = await container.backup.exportBackup();

      const blob = new Blob([JSON.stringify(backupEnvelope)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `kairos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setImportStatus(
        'فایل پشتیبان استاندارد نسخهٔ ۲ (شامل کارها، عادت‌ها، یادداشت‌ها، جلسات تمرکز و تنظیمات) دانلود شد.'
      );
    } catch (err: any) {
      setImportError(err?.message || 'خطا در تهیهٔ خروجی پشتیبان');
    } finally {
      setIsExportingPlain(false);
    }
  };

  // 2. Export Encrypted Backup (AES-256-GCM + PBKDF2)
  const handleExportEncryptedBackup = async () => {
    setImportError(null);
    setImportErrorDetails([]);
    if (!validExportPassphrase(exportPassword)) {
      setImportError(PASSPHRASE_HINT);
      return;
    }
    setIsExportingEncrypted(true);
    try {
      const canonicalEnvelope = await container.backup.exportBackup();

      const encryptedEnvelope = await createEncryptedBackupEnvelope(
        canonicalEnvelope,
        exportPassword
      );
      const blob = new Blob([JSON.stringify(encryptedEnvelope)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `kairos-encrypted-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setExportPassword('');
      setImportStatus('فایل پشتیبان رمزگذاری‌شده (AES-256-GCM) با موفقیت دانلود شد.');
    } catch (err: any) {
      setImportError(err?.message || 'خطا در رمزگذاری فایل پشتیبان');
    } finally {
      setIsExportingEncrypted(false);
    }
  };

  // 3. Select & Validate File for Preview before Restore
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportStatus(null);
    setImportError(null);
    setImportErrorDetails([]);
    setImportPreview(null);
    setPendingRawFile(null);

    const generation = ++importGeneration.current;
    setDecryptPassword('');
    if (file.size > MAX_BACKUP_BYTES) {
      setImportError('حجم فایل پشتیبان بیش از ۳۲ میبی‌بایت است.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      if (generation !== importGeneration.current) return;
      const raw = String(event.target?.result || '');
      const preview = validateAndPreviewBackupPayload(raw, { verifyChecksum: true });
      if (preview.encrypted) {
        setPendingRawFile(raw);
        setImportPreview(preview);
      } else if (!preview.valid) {
        setImportError(preview.error || 'فایل انتخاب‌شده معتبر نیست.');
        setImportErrorDetails(preview.errors.slice(0, 5));
      } else {
        setImportPreview(preview);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDecryptPendingFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRawFile || !decryptPassword || decrypting) return;
    const generation = importGeneration.current;
    setDecrypting(true);
    const preview = await decryptBackupEnvelope(pendingRawFile, decryptPassword);
    setDecrypting(false);
    if (generation !== importGeneration.current) return;
    if (!preview.valid) {
      setImportError(preview.error || 'گذرواژه اشتباه است.');
      setImportErrorDetails(preview.errors.slice(0, 5));
    } else {
      setImportError(null);
      setImportErrorDetails([]);
      setImportPreview(preview);
      setDecryptPassword('');
    }
  };

  const handleConfirmRestorePreview = async () => {
    if (!importPreview || !importPreview.valid || !importPreview.envelope) return;

    setIsRestoring(true);
    setImportError(null);
    setImportErrorDetails([]);
    try {
      if (onRestoreEnvelope) {
        await onRestoreEnvelope(importPreview.envelope, restoreStrategy);
      } else if (importPreview.data) {
        onRestoreData(importPreview.data);
      }
      await refreshPreRestoreSnapshotState();
      setImportPreview(null);
      setPendingRawFile(null);
      setImportStatus(
        restoreStrategy === 'replace'
          ? 'اطلاعات فایل پشتیبان پس از ثبت اسنپ‌شات امنیتی با موفقیت جایگزین شد.'
          : 'اطلاعات فایل پشتیبان با موفقیت با داده‌های فعلی ادغام شد.'
      );
    } catch (err: any) {
      setImportError(err?.message || 'خطا در بازیابی فایل پشتیبان؛ داده‌های قبلی حفظ شدند.');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleTriggerRollback = async () => {
    if (!onRollbackLastRestore) return;
    setIsRestoring(true);
    setImportError(null);
    try {
      await onRollbackLastRestore();
      await refreshPreRestoreSnapshotState();
      setImportStatus('داده‌ها با موفقیت به وضعیت پیش از آخرین بازیابی بازگردانده شدند.');
    } catch (err: any) {
      setImportError(err?.message || 'خطا در بازگردانی اسنپ‌شات قبلی');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 vr-settings">
      {!section&&<div className="vr-settings-menu">
       {[[{id:'appearance',title:'ظاهر و تم‌ها',Icon:Palette},{id:'navigation',title:'شخصی‌سازی نوار پیمایش',Icon:Settings2},{id:'sound',title:'صدا و اعلان‌ها',Icon:Bell}],[{id:'backup',title:'پشتیبان‌گیری و بازیابی',Icon:ShieldCheck},{id:'trash',title:'سطل زباله',Icon:Trash2}],[{id:'help',title:'راهنما و پشتیبانی',Icon:BookOpen},{id:'about',title:'درباره والوروست',Icon:Info}]].map((group,i)=><div className="vr-menu-list" key={i}>{group.map(({id,title,Icon})=><button type="button" className="vr-menu-row" key={id} onClick={()=>id==='navigation'?onCustomize():navigate(id)}><span className="vr-menu-icon"><Icon size={20}/></span><strong className="vr-menu-copy">{title}</strong><ChevronLeft size={17}/></button>)}</div>)}
      </div>}
      {section&&<button className="vr-settings-back" type="button" onClick={()=>navigate('')}>‹ همه تنظیمات</button>}
      {section==='help'&&<section className="vr-setting-panel"><h3>راهنما و پشتیبانی</h3><p>راهنمای هر صفحه با دکمهٔ «راهنما» در همان بخش در دسترس است.</p><a href="https://github.com/danielprogramming18/kairos-app/issues" target="_blank" rel="noopener noreferrer">ثبت پیشنهاد یا گزارش مشکل در گیت‌هاب</a></section>}
      {section==='about'&&<section className="vr-setting-panel"><h3>VALOROST</h3><p>برنامه‌ریز شخصی و آفلاین برای مدیریت کارها، تمرکز و اهداف.</p><p>اطلاعات روی دستگاه ذخیره می‌شود. از فایل پشتیبان در جای امن نگهداری کن.</p><button className="vr-primary" onClick={async()=>{try{if(navigator.share)await navigator.share({title:'Valorost',url:'https://danielprogramming18.github.io/kairos-app/'});else await navigator.clipboard.writeText('https://danielprogramming18.github.io/kairos-app/');}catch{}}}><Share2 size={16}/>اشتراک‌گذاری برنامه</button></section>}
      {/* 0. Appearance (ظاهر) & Sound Preferences */}
      <section hidden={section!=='appearance'} className="bg-surface-1 p-5 sm:p-6 rounded-[18px] border border-token-subtle space-y-5">
        <h3>حالت نمایش</h3>
        <div role="radiogroup" aria-label="انتخاب تم" data-testid="settings-theme-radiogroup" className="valorost-work-tabs">
          {THEME_PREFERENCE_OPTIONS.map(opt=><button type="button" key={opt.value} role="radio" aria-checked={themePreference===opt.value} aria-pressed={themePreference===opt.value} data-testid={'settings-theme-option-'+opt.value} onClick={()=>onChangeThemePreference?.(opt.value)}>{opt.labelFa}</button>)}
        </div><span className="sr-only" data-testid="settings-selected-theme-mode">{getThemePreferenceLabelFa(themePreference)}</span><span className="sr-only" data-testid="settings-displayed-theme">{getResolvedThemeLabelFa(resolvedTheme)}</span>
        <AppearanceSettings value={appearance} onChange={onAppearance} motion={motion} onMotion={onMotion}/>
      </section>
      <section hidden={section!=='sound'} className="vr-setting-panel space-y-4"><h3>صدا و اعلان‌ها</h3>
        {onAlertTone&&<label className="vr-alert-tone">صدای یادآور داخل برنامه<select aria-label="صدای یادآور داخل برنامه" value={alertTone} onChange={event=>onAlertTone(event.target.value as typeof alertTone)}><option value="chime">دو زنگ ملایم</option><option value="soft">تک‌زنگ ملایم</option><option value="silent">بی‌صدا</option></select><small>صدای اعلان بومی از تنظیمات اعلان گوشی کنترل می‌شود.</small></label>}
        {/* Sound & Reminder Controls */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            صدا و اعلان یادآورها
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4 text-indigo-500" />
                    <span>صدای برنامه: فعال</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4 text-slate-400" />
                    <span>صدای برنامه: بی‌صدا</span>
                  </>
                )}
              </button>
            )}

            {onRequestNotificationPermission && (nativeReminderHost || notificationPermission !== 'granted') && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="px-3.5 py-2 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{nativeReminderHost?'فعال‌سازی مجوز اعلان اندروید':'فعال‌سازی اعلان مرورگر'}</span>
              </button>
            )}

            {onTriggerTestNotification && (
              <button
                type="button"
                onClick={onTriggerTestNotification}
                className="px-3.5 py-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-amber-500" />
                <span>آزمایش زنگ یادآور</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 1. Primary Offline Local Backup & Restore */}
      <section hidden={section!=='backup'} className="bg-surface-1 p-4 sm:p-6 rounded-[18px] border border-token-subtle space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-token-subtle pb-4">
          <div>
            <h3 className="text-base font-black text-slate-800 dark:text-white flex items-center gap-2">
              <Download className="w-5 h-5 text-indigo-500" />
              <span>پشتیبان‌گیری و بازیابی آفلاین</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              داده‌های شما روی همین دستگاه ذخیره می‌شوند: {displayNumber(tasks.length)} کار،{' '}
              {displayNumber(habits.length)} عادت، {displayNumber(ideas.length)} ایده،{' '}
              {displayNumber(usefulInfos.length)} یادداشت و {displayNumber(focusSessions.length)} جلسهٔ تمرکز.
            </p>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 self-start sm:self-center">
            فرمت استاندارد نسخهٔ ۲
          </span>
        </div>

        {/* Plain & Encrypted Export Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-xs sm:text-sm font-black text-slate-800 dark:text-white">
                ۱. خروجی استاندارد JSON
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                شامل تمام کارها، عادت‌ها، یادداشت‌ها، جلسات تمرکز، سطل زباله و تنظیمات همراه با کد کنترلی (Checksum) برای تشخیص خرابی تصادفی فایل هنگام انتقال.
              </p>
            </div>
            <button
              type="button"
              disabled={isExportingPlain}
              onClick={handleExportPlainBackup}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>دانلود فایل پشتیبان (JSON)</span>
            </button>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <h4 className="text-xs sm:text-sm font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-500" />
                <span>۲. خروجی رمزگذاری‌شده (AES-256-GCM)</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                فایل خروجی را با گذرواژهٔ شما (PBKDF2-SHA256) رمزنگاری می‌کند تا در صورت نگهداری فایل در فضای ابری یا فلش امن باشد. {PASSPHRASE_HINT} این رمز فقط برای فایل خروجی است. آن را برای بازیابی نگه دار.
              </p>
            </div>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="password"
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
                placeholder="عبارت عبور (حداقل ۱۵ نویسه)" autoComplete="new-password"
                aria-label="گذرواژه رمزگذاری پشتیبان"
                className="min-w-0 min-h-11 w-full sm:flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                disabled={isExportingEncrypted || !hostCaps.hasWebCryptoSubtle}
                onClick={handleExportEncryptedBackup}
                className="min-h-11 justify-center py-2 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>دانلود امن</span>
              </button>
            </div>
            {!hostCaps.hasWebCryptoSubtle && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                رابط رمزنگاری WebCrypto در این محیط غیرفعال است؛ از خروجی استاندارد JSON استفاده کنید.
              </p>
            )}
          </div>
        </div>

        {/* File Import with Validation & Preview */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-xs sm:text-sm font-black text-slate-800 dark:text-white">
                بارگذاری و پیش‌نمایش فایل پشتیبان
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                فایل انتخابی پیش از اعمال بررسی می‌شود و ابتدا یک نسخهٔ پشتیبان موقت از داده‌های فعلی شما در مرورگر ثبت می‌گردد.
              </p>
            </div>
            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".json"
                aria-label="انتخاب فایل پشتیبان JSON"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-bold text-xs flex items-center gap-2 transition cursor-pointer"
              >
                <Upload className="w-4 h-4 text-emerald-500" />
                <span>انتخاب فایل پشتیبان (.json)</span>
              </button>
            </div>
          </div>

          {/* Password Prompt for Encrypted File */}
          {importPreview && importPreview.encrypted && !importPreview.valid && (
            <form
              onSubmit={handleDecryptPendingFile}
              className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                <Lock className="w-4 h-4 shrink-0" />
                <span>این فایل پشتیبان رمزگذاری شده است. برای رمزگشایی و پیش‌نمایش، گذرواژهٔ آن را وارد کنید:</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={decryptPassword}
                  onChange={(e) => setDecryptPassword(e.target.value)}
                  placeholder="گذرواژهٔ فایل پشتیبان..."
                  aria-label="گذرواژه رمزگشایی فایل پشتیبان"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-500/30 text-xs text-slate-800 dark:text-white"
                />
                <button
                  type="submit" disabled={decrypting}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  {decrypting ? 'در حال رمزگشایی…' : 'رمزگشایی و بررسی'}
                </button>
                <button
                  type="button"
                  disabled={decrypting}
                  onClick={() => {
                    setImportPreview(null);
                    importGeneration.current++;
                    setDecryptPassword('');
                    setPendingRawFile(null);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </form>
          )}

          {/* Validated Preview Card before Commit */}
          {importPreview && importPreview.valid && importPreview.counts && (
            <div className="p-5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-indigo-700 dark:text-indigo-300">
                  <FileCheck2 className="w-5 h-5 text-indigo-500" />
                  <span>پیش‌نمایش فایل پشتیبان معتبر</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap text-[11px]">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold">
                    نسخهٔ ساختار: {displayNumber(importPreview.schemaVersion || 2)}
                    {importPreview.migratedFromLegacy ? ' (مهاجرت از نسخهٔ ۱)' : ''}
                  </span>
                  {importPreview.exportedAt && (
                    <span className="text-slate-500 dark:text-slate-400">
                      تاریخ خروجی: {importPreview.exportedAt.slice(0, 10)}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-sm font-black text-slate-800 dark:text-white tabular-nums">
                    {displayNumber(importPreview.counts.tasks)}
                  </div>
                  <div className="text-[11px] text-slate-500">کار فعال</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-sm font-black text-slate-800 dark:text-white tabular-nums">
                    {displayNumber(importPreview.counts.habits)}
                  </div>
                  <div className="text-[11px] text-slate-500">عادت ({displayNumber(importPreview.counts.habitEntries)} ثبت)</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-sm font-black text-slate-800 dark:text-white tabular-nums">
                    {displayNumber(importPreview.counts.ideas)}
                  </div>
                  <div className="text-[11px] text-slate-500">ایده</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-sm font-black text-slate-800 dark:text-white tabular-nums">
                    {displayNumber(importPreview.counts.usefulInfos)}
                  </div>
                  <div className="text-[11px] text-slate-500">یادداشت</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-sm font-black text-slate-800 dark:text-white tabular-nums">
                    {displayNumber(importPreview.counts.focusSessions)}
                  </div>
                  <div className="text-[11px] text-slate-500">جلسهٔ تمرکز</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-sm font-black text-slate-800 dark:text-white tabular-nums">
                    {displayNumber(importPreview.counts.trashedItems)}
                  </div>
                  <div className="text-[11px] text-slate-500">در سطل زباله</div>
                </div>
              </div>

              {importPlanning && <p className="text-xs text-token-secondary">
                این فایل همچنین شامل {displayNumber(importPlanning.projects.length)} پروژه، {displayNumber(importPlanning.events.length)} رویداد و {displayNumber(importPlanning.metrics.length)} شاخص است.
              </p>}
              {planningMergeUnsupported && <p className="text-xs text-token-secondary">برای پشتیبان دارای پروژه و برنامه‌ریزی، فعلاً بازیابی با جایگزینی کامل انجام می‌شود. نسخهٔ پیش از بازیابی برای بازگرداندن نگهداری می‌شود.</p>}
              {/* Restore Strategy Selection */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  روش بازیابی اطلاعات:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRestoreStrategy('replace')}
                    className={`p-3 rounded-xl border text-right transition cursor-pointer ${
                      restoreStrategy === 'replace'
                        ? 'bg-indigo-600/15 border-indigo-500 text-indigo-800 dark:text-indigo-200'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-black">۱. جایگزینی کامل</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      ثبت نسخهٔ پشتیبان از وضعیت فعلی و جایگزینی کامل داده‌ها با محتوای این فایل
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={planningMergeUnsupported}
                    onClick={() => setRestoreStrategy('merge')}
                    className={`p-3 rounded-xl border text-right transition cursor-pointer ${
                      restoreStrategy === 'merge'
                        ? 'bg-indigo-600/15 border-indigo-500 text-indigo-800 dark:text-indigo-200'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-black">۲. ادغام با داده‌های فعلی</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      حفظ رکوردهای فعلی و ادغام رکوردهای فایل پشتیبان بر پایهٔ آخرین ویرایش
                    </div>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isRestoring || decrypting}
                  onClick={() => {
                    setImportPreview(null);
                    importGeneration.current++;
                    setDecryptPassword('');
                    setPendingRawFile(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  disabled={isRestoring}
                  onClick={handleConfirmRestorePreview}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {restoreStrategy === 'replace'
                    ? 'تأیید و جایگزینی کامل داده‌ها'
                    : 'تأیید و ادغام با داده‌های فعلی'}
                </button>
              </div>
            </div>
          )}

          {importError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs space-y-1.5"
            >
              <div className="font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{importError}</span>
              </div>
              {importErrorDetails.length > 1 && (
                <ul className="list-disc list-inside pr-4 text-[11px] space-y-0.5">
                  {importErrorDetails.map((detail, idx) => (
                    <li key={idx}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {importStatus && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-500/30 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{importStatus}</span>
            </div>
          )}

          {/* Pre-Restore Verified Snapshot Rollback Banner */}
          {preRestoreSnapshot.exists && onRollbackLastRestore && (
            <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <History className="w-4 h-4 text-indigo-500 shrink-0" />
                <div className="text-xs">
                  <span className="font-bold text-slate-800 dark:text-white">
                    نسخهٔ پشتیبان پیش از آخرین بازیابی موجود است
                  </span>
                  {preRestoreSnapshot.createdAt && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-2">
                      ({preRestoreSnapshot.createdAt.slice(0, 19).replace('T', ' ')})
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={isRestoring}
                onClick={handleTriggerRollback}
                className="px-3.5 py-2 rounded-xl bg-indigo-600/15 hover:bg-indigo-600/25 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>بازگردانی به وضعیت پیش از بازیابی</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 2. Recycle Bin / Soft-Deleted Items Recovery (سطل زباله) */}
      <section hidden={section!=='trash'} className="bg-surface-1 p-4 sm:p-6 rounded-[18px] border border-token-subtle space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-slate-800 dark:text-white flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-rose-500" />
              <span>سطل زباله و بازیابی موارد حذف‌شده</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold tabular-nums">
                {displayNumber(deletedTrashItems.length)} مورد
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              موارد حذف‌شده در سطل زباله نگه‌داری می‌شوند تا در صورت نیاز بتوانید آن‌ها را بازیابی یا برای همیشه پاک کنید.
            </p>
          </div>

          {deletedTrashItems.length > 0 && onEmptyTrash && (
            <button
              type="button"
              onClick={onEmptyTrash}
              className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold transition cursor-pointer"
            >
              تخلیهٔ کامل سطل زباله
            </button>
          )}
        </div>

        {deletedTrashItems.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/60 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            سطل زباله خالی است.
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {deletedTrashItems.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {item.type === 'task'
                        ? 'کار'
                        : item.type === 'habit'
                        ? 'عادت'
                        : item.type === 'idea'
                        ? 'ایده'
                        : 'یادداشت'}
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-white truncate">
                      {item.title}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onRestoreTrashItem && (
                    <button
                      type="button"
                      onClick={() => onRestoreTrashItem(item)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>بازیابی</span>
                    </button>
                  )}
                  {onPermanentDeleteTrashItem && (
                    <button
                      type="button"
                      onClick={() => onPermanentDeleteTrashItem(item.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold transition cursor-pointer"
                      title="حذف دائمی"
                    >
                      حذف دائمی
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
};
