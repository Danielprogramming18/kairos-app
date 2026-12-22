import {deviceQuality} from './utils/sceneMotion';
import {applyAppearance,readAppearance,saveAppearance} from './utils/appearance';
import {nextRepeatedTask, delayReminder} from './utils/repeatingTasks';
import {foregroundOccurrence, resolveReminder, taskReminderTiming} from './domain/reminders';
import {useKeyboardViewport} from './utils/useKeyboardViewport';
import {ChoiceMenu} from './components/ChoiceMenu';
import {useFocusMusic} from './app/useFocusMusic';
import {usePlanning} from './app/PlanningContext';
import {useReminders} from './app/useReminders';
import {reminderId, type ReminderTarget} from './domain/reminders';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { BellRing, X, Check, AlertTriangle, RefreshCw, Download, Database } from 'lucide-react';
import { ValorostScene, useBrowserTint } from './components/ValorostScene';
import { ValorostHome } from './components/ValorostHome';
import { Header, ThemeToggle } from './components/Header';
import { Navigation, NavTabId } from './components/Navigation';
import { DashboardView } from './components/DashboardView';
import { CalendarView } from './components/CalendarView';
import { HabitsView } from './components/HabitsView';
import { WorkspaceView } from './components/WorkspaceView';
import { UsefulInfoView } from './components/UsefulInfoView';

import { FocusTimerView } from './components/FocusTimerView';
import { AnalyticsView } from './components/AnalyticsView';
import { BackupAndSyncView, DeletedTrashItem } from './components/BackupAndSyncView';
import { GlobalMiniTimer } from './components/GlobalMiniTimer';
import { useGlobalPomodoro } from './app/useGlobalPomodoro';
import { HabitModal } from './components/HabitModal';
import { TaskModal } from './components/TaskModal';
import { ProjectsView, EventsView } from './components/PlanningViews';
import { CustomizeView, MoreFeaturesView, ShortcutPicker } from './components/MoreFeaturesView';
import { ScheduleBoard } from './components/ScheduleBoard';
import { DeleteModal } from './components/DeleteModal';
import {
  Habit,
  Task,
  Idea,
  FocusSession,
  HabitCategory,
  UsefulInfoItem,
} from './types';
import {
  getInitialHabits,
  getInitialTasks,
  getInitialIdeas,
  getInitialUsefulInfos,
} from './utils/initialData';
import { soundManager } from './utils/soundEffects';
import { getTodayKey, getTomorrowKey, displayNumber } from './utils/persianDate';
import {
  usePlatform,
  domainEntityToTask,
  taskToDomainEntity,
  domainEntityToHabit,
  habitToDomainEntity,
  ideaToDomainNote,
  domainNoteToIdea,
  usefulInfoToDomainNote,
  domainNoteToUsefulInfo,
  focusSessionToDomainEntity,
  domainEntityToFocusSession,
} from './app/PlatformContext';
import { BackupEnvelopeV2, createEntityId, nowIso, StorageConflictError } from './domain/models';
import { CROSS_TAB_SYNC_CHANNEL } from './infrastructure/web/dexieAdapter';
import { createPlainBackupEnvelope } from './utils/backupCrypto';
import {
  applyThemeToDocument,
  getThemePreferenceLabelFa,
  migrateLegacyThemeSettings,
  persistThemePreferenceToStorage,
  readStoredThemePreference,
  registerGlobalHostThemeBridge,
  resolveDeviceTheme,
  ResolvedTheme,
  subscribeToDeviceThemeChanges,
  ThemePreference,
} from './utils/themeManager';

const HASH_TO_TAB: Record<string, NavTabId> = {
  '#/more': 'more',
  '#/projects': 'projects', '#/events': 'events', '#/tracking': 'tracking', '#/capacity': 'capacity', '#/customize': 'customize',
  '#/today': 'dashboard',
  '#/dashboard': 'dashboard',
  '#/tasks': 'workspace',
  '#/workspace': 'workspace',
  '#/calendar': 'calendar',
  '#/habits': 'habits',
  '#/focus': 'pomodoro',
  '#/deep_focus': 'pomodoro',
  '#/pomodoro': 'pomodoro',
  '#/notes': 'useful_info',
  '#/useful_info': 'useful_info',
  '#/ideas': 'ideas',
  '#/planner': 'planner',
  '#/insights': 'analytics',
  '#/analytics': 'analytics',
  '#/settings': 'sync',
  '#/sync': 'sync',
  '#/trash': 'sync',
};

const TAB_TO_HASH: Record<NavTabId, string> = {
  more: '#/more',
  projects: '#/projects', events: '#/events', tracking: '#/tracking', capacity: '#/capacity', customize: '#/customize',
  dashboard: '#/today',
  workspace: '#/tasks',
  calendar: '#/calendar',
  habits: '#/habits',
  deep_focus: '#/focus',
  pomodoro: '#/focus',
  useful_info: '#/notes',
  ideas: '#/ideas',
  planner: '#/planner',
  analytics: '#/insights',
  sync: '#/settings',
};

function parseHashRoute(rawHash: string): { tab: NavTabId; dateParam: string | null; projectId: string } {
  const [baseHash, queryPart] = rawHash.split('?');
  const mapped = baseHash === '#/planner' || baseHash === '#/capacity' || baseHash === '#/tracking' ? 'more' : (HASH_TO_TAB[baseHash] || 'dashboard');
  const params = new URLSearchParams(queryPart);
  const date = params.get('date');
  return {
    tab: mapped,
    dateParam: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    projectId: mapped === 'projects' ? params.get('project') ?? '' : '',
  };
}

export type StorageLifecycleStatus = 'initializing' | 'ready' | 'saving' | 'saved' | 'error';

export default function App() {
  const { container, ready: platformReady, migrationReport, bridgeError } = usePlatform();

  // 1. UI Navigation State with Hash Route & Query Support
  const [activeTab, setActiveTabState] = useState<NavTabId>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      return parseHashRoute(window.location.hash).tab;
    }
    return 'dashboard';
  });

  React.useLayoutEffect(() => { window.scrollTo({top:0,behavior:'instant'}); }, [activeTab]);

  const [workspaceDateFilter, setWorkspaceDateFilter] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      return parseHashRoute(window.location.hash).dateParam;
    }
    return null;
  });

  const [selectedProjectId, setSelectedProjectId] = useState(() =>
    typeof window === 'undefined' ? '' : parseHashRoute(window.location.hash).projectId
  );

  const setActiveTab = useCallback((tab: NavTabId, customHash?: string) => {
    if (tab === 'planner' || tab === 'tracking' || tab === 'capacity') { tab = 'more'; customHash = '#/more'; }
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const targetHash = customHash || TAB_TO_HASH[tab] || '#/today';
      setSelectedProjectId(parseHashRoute(targetHash).projectId);
      setWorkspaceDateFilter(parseHashRoute(targetHash).dateParam);
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
        window.dispatchEvent(new Event('hashchange'));
      }
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute(window.location.hash);
      setActiveTabState(parsed.tab);
      setSelectedProjectId(parsed.projectId);
      setWorkspaceDateFilter(parsed.dateParam);
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, []);

  // Midnight rollover watcher so Today views stay accurate across day boundaries (§7.4)
  const [currentTodayKey, setCurrentTodayKey] = useState<string>(() => getTodayKey());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getTodayKey());

  useEffect(() => {
    const checkDayRollover = () => {
      const nextToday = getTodayKey();
      setCurrentTodayKey((prev) => {
        if (prev !== nextToday) {
          setSelectedDateKey((prevSelected) =>
            prevSelected === prev ? nextToday : prevSelected
          );
          return nextToday;
        }
        return prev;
      });
    };
    const interval = setInterval(checkDayRollover, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkDayRollover();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Theme Selection ('light' | 'dark' | 'system') & Live Displayed Theme ('light' | 'dark')
  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    readStoredThemePreference()
  );
  const [deviceTheme, setDeviceTheme] = useState<ResolvedTheme>(() => resolveDeviceTheme());
  const resolvedTheme: ResolvedTheme =
    themePreference === 'system' ? deviceTheme : themePreference;

  useKeyboardViewport();
  const [appearance,setAppearance]=useState(readAppearance);
  React.useLayoutEffect(()=>{applyAppearance(appearance);saveAppearance(appearance);},[appearance]);
  const quality=React.useMemo(()=>deviceQuality(appearance.motion),[appearance.motion]);
  const [motionEnabled,setMotionEnabled]=useState(()=>{try{return localStorage.getItem('valorost.climb.motion')!=='off';}catch{return true;}});
  const changeMotion=(value:boolean)=>{setMotionEnabled(value);try{localStorage.setItem('valorost.climb.motion',value?'on':'off');}catch{}};
  const [alertTone,setAlertTone]=useState<'chime'|'soft'|'silent'>(()=>{try{const tone=localStorage.getItem('valorost.alert.tone');return tone==='soft'||tone==='silent'?tone:'chime';}catch{return 'chime';}});
  useEffect(()=>{soundManager.setAlertTone(alertTone);try{localStorage.setItem('valorost.alert.tone',alertTone);}catch{}},[alertTone]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  useEffect(() => {
    registerGlobalHostThemeBridge();
    setDeviceTheme(resolveDeviceTheme());
    return subscribeToDeviceThemeChanges((nextDeviceTheme) => {
      setDeviceTheme(nextDeviceTheme);
    });
  }, []);

  React.useLayoutEffect(() => {
    persistThemePreferenceToStorage(themePreference);
    applyThemeToDocument(resolvedTheme, themePreference);
  }, [themePreference, resolvedTheme]);
  useBrowserTint(activeTab, resolvedTheme, appearance);

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });

  // Active in-app reminder banner
  type Alert = {taskId?: string; eventId?: string; title: string; time: string};
  const [alertQueue, setAlertQueue] = useState<Alert[]>([]);
  const activeReminderAlert = alertQueue[0];
  const setActiveReminderAlert = useCallback((alert: Alert | null) => {
    setAlertQueue(queue => alert ? queue.some(item => item.taskId === alert.taskId && item.eventId === alert.eventId && item.time === alert.time)
      ? queue : [...queue, alert] : queue.slice(1));
  }, []);

  // 2. Single Source of Truth State hydrated from Repository
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [storageStatus, setStorageStatus] = useState<StorageLifecycleStatus>('initializing');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [lastFailedOperation, setLastFailedOperation] = useState<{
    label: string;
    retry: () => Promise<void>;
  } | null>(null);

  const [habits, setHabits] = useState<Habit[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [usefulInfos, setUsefulInfos] = useState<UsefulInfoItem[]>([]);
  const [deletedTrashItems, setDeletedTrashItems] = useState<DeletedTrashItem[]>([]);

  // Revision maps for Optimistic Concurrency Control (expectedRevision) (§3.2, §4.4)
  const taskRevisionsRef = useRef<Map<string, number>>(new Map());
  const noteRevisionsRef = useRef<Map<string, number>>(new Map());

  // Toast notifications
  const [toasts, setToasts] = useState<
    Array<{ id: string; text: string; type: 'info' | 'success'; onUndo?: () => void }>
  >([]);
  const toastTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const showToast = useCallback(
    (text: string, type: 'info' | 'success' = 'info', onUndo?: () => void) => {
      const id = createEntityId('toast');
      setToasts((prev) => [...prev, { id, text, type, onUndo }]);
      const durationMs = onUndo ? 6000 : 3200;
      const timerId = setTimeout(() => {
        toastTimersRef.current.delete(timerId);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
      toastTimersRef.current.add(timerId);
    },
    []
  );

  // Canonical reload from Repository
  const reloadAllFromRepository = useCallback(async () => {
    const [allTaskEntities, allHabitEntities, allNoteEntities, allFocusEntities, userSettings] =
      await Promise.all([
        container.tasks.listTasks({ includeDeleted: true }),
        container.habits.listHabits(true),
        container.notes.listNotes(undefined, true),
        container.focus.listFocusSessions(false),
        container.settings.getSettings(),
      ]);

    const nextTaskRevs = new Map<string, number>();
    allTaskEntities.forEach((t) => nextTaskRevs.set(t.id, t.revision));
    taskRevisionsRef.current = nextTaskRevs;

    const nextNoteRevs = new Map<string, number>();
    allNoteEntities.forEach((n) => nextNoteRevs.set(n.id, n.revision));
    noteRevisionsRef.current = nextNoteRevs;

    const activeTasks = allTaskEntities.filter((t) => !t.deletedAt).map(domainEntityToTask);
    const activeHabits = allHabitEntities.filter((h) => !h.deletedAt).map(domainEntityToHabit);
    const activeIdeas = allNoteEntities
      .filter((n) => n.kind === 'idea' && !n.deletedAt)
      .map(domainNoteToIdea);
    const activeUsefulInfos = allNoteEntities
      .filter((n) => n.kind === 'useful_info' && !n.deletedAt)
      .map(domainNoteToUsefulInfo);
    const activeFocusSessions = allFocusEntities.map(domainEntityToFocusSession);

    const trashList: DeletedTrashItem[] = [
      ...allTaskEntities
        .filter((t) => Boolean(t.deletedAt))
        .map((t) => ({
          id: t.id,
          type: 'task' as const,
          title: t.title,
          deletedAt: t.deletedAt!,
          payload: domainEntityToTask(t),
        })),
      ...allHabitEntities
        .filter((h) => Boolean(h.deletedAt))
        .map((h) => ({
          id: h.id,
          type: 'habit' as const,
          title: h.title,
          deletedAt: h.deletedAt!,
          payload: domainEntityToHabit(h),
        })),
      ...allNoteEntities
        .filter((n) => Boolean(n.deletedAt) && (n.kind === 'idea' || n.kind === 'useful_info'))
        .map((n) => ({
          id: n.id,
          type: (n.kind === 'idea' ? 'idea' : 'useful_info') as 'idea' | 'useful_info',
          title: n.title,
          deletedAt: n.deletedAt!,
          payload: n.kind === 'idea' ? domainNoteToIdea(n) : domainNoteToUsefulInfo(n),
        })),
    ].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));

    setTasks(activeTasks);
    window.dispatchEvent(new Event('kairos-planning-refresh'));
    setHabits(activeHabits);
    setIdeas(activeIdeas);
    setUsefulInfos(activeUsefulInfos);
    setFocusSessions(activeFocusSessions);
    setDeletedTrashItems(trashList);

    // Migrate/normalize saved theme preference without losing any other settings or overwriting manual selection
    const themeMigration = migrateLegacyThemeSettings(userSettings);
    if (themeMigration.migrated) {
      container.settings
        .saveSettings({ theme: themeMigration.settings.theme })
        .catch(() => {});
    }
    setThemePreference(themeMigration.settings.theme);

    setSoundEnabled(userSettings.soundEnabled);
    soundManager.setEnabled(userSettings.soundEnabled);
  }, [container]);

  // Startup Hydration
  const hasHydratedFromRepoRef = useRef<boolean>(false);
  useEffect(() => {
    if (!platformReady) return;
    if (bridgeError) {
      setStorageStatus('error');
      setStorageError(bridgeError);
      setIsHydrated(true);
      return;
    }
    if (hasHydratedFromRepoRef.current) return;
    hasHydratedFromRepoRef.current = true;

    (async () => {
      try {
        setStorageStatus('initializing');
        await reloadAllFromRepository();
        setStorageStatus('ready');
        setStorageError(null);
      } catch (err: any) {
        const msg =
          err?.message || 'خطا در خواندن اطلاعات از پایگاه‌دادهٔ محلی (IndexedDB / Bridge).';
        setStorageStatus('error');
        setStorageError(msg);
      } finally {
        setIsHydrated(true);
      }
    })();
  }, [platformReady, bridgeError, reloadAllFromRepository]);

  // Cross-Tab Synchronization via BroadcastChannel
  useEffect(() => {
    if (!isHydrated || bridgeError || typeof BroadcastChannel === 'undefined') return;
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(CROSS_TAB_SYNC_CHANNEL);
      channel.onmessage = () => {
        reloadAllFromRepository().catch((err: any) => {
          setStorageStatus('error');
          setStorageError(err?.message || 'خطا در همگام‌سازی تب‌های موازی.');
        });
      };
    } catch {
      // BroadcastChannel unavailable
    }
    return () => {
      if (channel) channel.close();
    };
  }, [isHydrated, bridgeError, reloadAllFromRepository]);

  // Unified Transactional Storage Mutation Runner (§3.2, §4.4)
  // Distinguishes write failure from post-write read failure and handles StorageConflictError gracefully.
  const executeStorageMutation = useCallback(
    async <T,>(
      label: string,
      mutationFn: () => Promise<T>,
      onSuccess?: (result: T) => void
    ): Promise<T | null> => {
      setStorageStatus('saving');
      setStorageError(null);
      let writeResult: T;
      try {
        writeResult = await mutationFn();
      } catch (err: any) {
        const isConflict =
          err instanceof StorageConflictError || err?.code === 'CONFLICT_STALE_REVISION';
        if (isConflict) {
          await reloadAllFromRepository().catch(() => {});
          const conflictMsg =
            'این مورد در تب یا بخش دیگری تغییر کرده است؛ آخرین نسخه بارگذاری شد. لطفاً تغییرات خود را دوباره بررسی و ذخیره کنید.';
          setStorageStatus('error');
          setStorageError(conflictMsg);
          showToast(conflictMsg);
          return null;
        }
        const msg = err?.name==='QuotaExceededError' || err?.inner?.name==='QuotaExceededError'
          ? 'فضای ذخیره‌سازی پر است. تغییرات ذخیره نشد. از داده‌ها پشتیبان بگیر و پس از آزاد کردن فضا دوباره تلاش کن.'
          : err?.message || `خطا در ذخیرهٔ تغییرات (${label}).`;
        setStorageStatus('error');
        setStorageError(msg);
        setLastFailedOperation({
          label,
          retry: async () => {
            await executeStorageMutation(label, mutationFn, onSuccess);
          },
        });
        showToast(`خطا در ذخیره‌سازی: ${msg}`);
        return null;
      }

      // Write succeeded; now refresh view state
      try {
        await reloadAllFromRepository();
        setStorageStatus('saved');
        setLastFailedOperation(null);
      } catch (readErr: any) {
        const refreshMsg =
          readErr?.message || 'ذخیره انجام شد، اما بازخوانی نمای صفحه با خطا مواجه شد.';
        setStorageStatus('error');
        setStorageError(`ذخیره انجام شد، اما بازخوانی نمای صفحه با خطا مواجه شد: ${refreshMsg}`);
      }

      if (onSuccess) onSuccess(writeResult);
      return writeResult;
    },
    [reloadAllFromRepository, showToast]
  );

  // Optional Sample Data Loader
  const handleLoadSampleData = useCallback(async () => {
    await executeStorageMutation(
      'بارگذاری داده‌های نمونه آزمایشی',
      async () => {
        const sampleTasks = getInitialTasks().map(taskToDomainEntity);
        const sampleHabits = getInitialHabits().map(habitToDomainEntity);
        const sampleIdeas = getInitialIdeas().map(ideaToDomainNote);
        const sampleUseful = getInitialUsefulInfos().map(usefulInfoToDomainNote);

        await container.tasks.upsertTasksBatch(sampleTasks);
        for (const h of sampleHabits) {
          await container.habits.upsertHabit(h);
        }
        for (const n of [...sampleIdeas, ...sampleUseful]) {
          await container.notes.upsertNote(n);
        }
        return true;
      },
      () => {
        showToast('داده‌های نمونه با موفقیت بارگذاری شدند.', 'success');
      }
    );
  }, [container, executeStorageMutation, showToast]);

  // Emergency Recovery Export
  const handleDownloadEmergencyRecovery = useCallback(() => {
    const recoveryPayload = {
      exportedAt: nowIso(),
      reason: 'emergency_recovery_export',
      storageError,
      migrationReport,
      inMemoryState: {
        tasks,
        habits,
        ideas,
        usefulInfos,
        focusSessions,
        deletedTrashItems,
      },
    };
    const blob = new Blob([JSON.stringify(recoveryPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kairos-emergency-recovery-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [storageError, migrationReport, tasks, habits, ideas, usefulInfos, focusSessions, deletedTrashItems]);

  // Modal States
  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [habitToEdit, setHabitToEdit] = useState<Habit | null>(null);

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [taskModalDefaultDateKey, setTaskModalDefaultDateKey] = useState<string>(() => getTodayKey());
  const addContext = useRef<() => void>(null);
  const [taskQuadrant,setTaskQuadrant]=useState<number>();
  const [taskModalProjectId, setTaskModalProjectId] = useState('');
  const [taskModalListId,setTaskModalListId]=useState('');

  const [deleteModalState, setDeleteModalState] = useState<{
    isOpen: boolean;
    type: 'habit' | 'task' | 'idea' | 'useful_info';
    id: string;
    title: string;
  }>({
    isOpen: false,
    type: 'habit',
    id: '',
    title: '',
  });

  const [activeFocusTaskId, setActiveFocusTaskId] = useState<string | undefined>(undefined);

  const {state: planning, ready: planningReady} = usePlanning();
  const [openReminderEvent, setOpenReminderEvent] = useState<string>();
  const reminders = useReminders(container.reminders, isHydrated && planningReady && (storageStatus==='ready' || storageStatus==='saved') && !bridgeError, tasks, planning.events, (target: ReminderTarget) => {
    if (target.kind === 'task' || target.kind === 'projectTask') {
      const task = tasks.find(t => t.id === target.itemId && !t.deletedAt);
      setWorkspaceDateFilter(null);
      setActiveTab(task?.projectId ? 'projects' : 'workspace',task?.projectId?'#/projects?project='+encodeURIComponent(task.projectId):undefined);
      if (task) {
        setTaskToEdit(task);
        setTaskQuadrant(undefined);setTaskModalProjectId(task.projectId??'');setTaskModalListId(task.planning?.listId??'');
        setTaskModalDefaultDateKey(task.targetDate);
        setIsTaskModalOpen(true);
      } else setIsTaskModalOpen(false);
    } else {
      setIsTaskModalOpen(false);
      setOpenReminderEvent(target.itemId);
      setActiveTab('events');
    }
  });

  // Foreground fallback. Native scheduling is delegated to the Android host;
  // do not display a second alarm when the host already acknowledged it.
  const firedReminders=useRef(new Set<string>());
  useEffect(()=>{
    if(!isHydrated)return;
    const check=()=>{
      if(document.visibilityState==='hidden')return;
      const now=Date.now(),date=new Date(now),today=getTodayKey();
      const hhmm=String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0');
      const notify = (alert:Alert) => {
        soundManager.playBell();
        setActiveReminderAlert(alert);
        if (!container.reminders && 'Notification' in window && Notification.permission==='granted') {
          try {
            const notification=new Notification('یادآور والوروست',{body:alert.title,icon:'./icon.svg'});
            notification.onclick=()=>{
              window.focus();
              notification.close();
              if(alert.eventId){setOpenReminderEvent(alert.eventId);setActiveTab('events');}
            };
          } catch { /* The in-app alert is still available. */ }
        }
      };
      for(const task of tasks){
        if(task.completed||task.deletedAt||task.status==='archived')continue;
        const rule=task.planning?.snooze??task.planning?.reminder;
        let due:number|undefined;
        if(container.reminders && !['unsupported','permission','unconfirmed'].includes(reminders.status(reminderId('task',task.id))??reminders.fallback??''))continue;
        if(rule){
          due=resolveReminder(rule,taskReminderTiming(task.targetDate,task.dueAt),now);
        }else if(task.reminderTime&&!task.reminded&&task.targetDate===today){
          due=Date.parse(today+'T'+task.reminderTime+':00');
        }
        // Do not surface historical alerts in a batch on first launch.
        if(due===undefined||!Number.isFinite(due)||due>now||now-due>86400000)continue;
        const key='valorost.alert:'+task.id, occurrence=key+':'+due;
        if(firedReminders.current.has(occurrence))continue;
        try{if(localStorage.getItem(key)===String(due))continue;localStorage.setItem(key,String(due));}catch{}
        firedReminders.current.add(occurrence);
        if(!rule)void container.tasks.upsertTask(taskToDomainEntity({...task,reminded:true}),{expectedRevision:task.revision}).then(()=>reloadAllFromRepository()).catch(()=>{});
        notify({taskId:task.id,title:task.title,time:hhmm});
      }
      for(const event of planning.events){
        if(!event.reminder) continue;
        const id=reminderId('event',event.id);
        if(container.reminders && !['unsupported','permission','unconfirmed'].includes(reminders.status(id)??reminders.fallback??'')) continue;
        const due=foregroundOccurrence(event.reminder,event,now);
        if(due===undefined) continue;
        const key='valorost.event-alert:'+event.id;
        const occurrence=key+':'+due;
        if(firedReminders.current.has(occurrence)) continue;
        try {
          if(localStorage.getItem(key)===String(due)) continue;
          localStorage.setItem(key,String(due));
        } catch { /* In-memory deduplication remains active. */ }
        firedReminders.current.add(occurrence);
        notify({eventId:event.id,title:event.title,time:hhmm});
      }
    };
    check();
    const timer=window.setInterval(check,10000);
    window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);
    return()=>{clearInterval(timer);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check);};
  },[isHydrated,tasks,planning.events,container,reminders.summary,reminders.fallback,setActiveReminderAlert,reloadAllFromRepository]);
  const snoozeTask=async(id:string)=>{
    const task=await container.tasks.getTaskById(id);
    if(!task||task.completed||task.deletedAt)return;
    const result=await executeStorageMutation('تعویق یادآور',()=>container.tasks.upsertTask({...task,planning:{...task.planning,snooze:delayReminder(Date.now(),10)}},{expectedRevision:task.revision}));
    if(result){setActiveReminderAlert(null);showToast('یادآوری به 10 دقیقه بعد منتقل شد.','success');}
  };
  const editingMenu = activeTab === 'more' || activeTab === 'customize';

  // Global Keyboard Shortcuts (Alt+N new task, Alt+H new habit, Alt+F focus, Alt+D today)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'n') {
        if (editingMenu) return;
        e.preventDefault();
        setTaskToEdit(null);
        setTaskModalDefaultDateKey(getTodayKey());
        setTaskQuadrant(undefined);setTaskModalProjectId('');setTaskModalListId('');
        setIsTaskModalOpen(true);
      } else if (key === 'h') {
        e.preventDefault();
        setHabitToEdit(null);
        setIsHabitModalOpen(true);
      } else if (key === 'f') {
        e.preventDefault();
        setActiveTab('pomodoro');
      } else if (key === 'd') {
        e.preventDefault();
        setActiveTab('dashboard');
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [setActiveTab, editingMenu]);

  const handleRequestNotificationPermission = async () => {
    if(container.reminders){
      await reminders.request();
      try{const permission=await container.reminders.permission();showToast(permission==='granted'?'مجوز اعلان اندروید فعال است.':'مجوز اعلان هنوز تأیید نشده است.');}catch{showToast('میزبان اندروید مجوز اعلان را تأیید نکرد.');}
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('مرورگر شما از اعلان سیستمی پشتیبانی نمی‌کند، اما یادآور داخلی برنامه فعال است.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      if (perm === 'granted') {
        soundManager.playBell();
        showToast('اعلان مرورگر با موفقیت فعال شد.', 'success');
      } else {
        showToast('یادآور داخلی و صوتی برنامه فعال است.');
      }
    } catch {
      showToast('یادآور داخلی برنامه فعال شد.');
    }
  };

  const handleTriggerTestNotification = () => {
    soundManager.playBell();
    const firstPending = tasks.find((t) => !t.completed);
    const sampleTitle = firstPending
      ? firstPending.title
      : 'مرور برنامهٔ روزانه و اولویت‌های امروز';
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    setActiveReminderAlert({
      title: sampleTitle,
      time: hhmm,
    });

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('یادآور والو روست (آزمایشی)', {
          body: `زمان انجام کار: ${sampleTitle}`,
          icon: './icon.svg',
        });
      } catch {}
    }
    showToast('یادآور آزمایشی با موفقیت اجرا شد.', 'success');
  };

  const handleChangeThemePreference = useCallback(
    (nextPref: ThemePreference, quiet = false) => {
      setThemePreference(nextPref);
      persistThemePreferenceToStorage(nextPref);
      const nextResolved: ResolvedTheme =
        nextPref === 'system' ? resolveDeviceTheme() : nextPref;
      applyThemeToDocument(nextResolved, nextPref);

      container.settings
        .saveSettings({ theme: nextPref })
        .then(() => {
          if (!quiet) showToast(`تم برنامه: ${getThemePreferenceLabelFa(nextPref)}`);
        })
        .catch((err: any) => {
          setStorageStatus('error');
          setStorageError(err?.message || 'خطا در ذخیرهٔ تنظیم تم در پایگاه‌داده.');
        });
    },
    [container, showToast]
  );

  const handleToggleSound = () => {
    const nextVal = !soundEnabled;
    executeStorageMutation(
      'تغییر وضعیت صدا',
      () => container.settings.saveSettings({ soundEnabled: nextVal }),
      () => {
        try {
          localStorage.setItem('nazmyar_sound', String(nextVal));
        } catch {}
        showToast(nextVal ? 'افکت‌های صوتی فعال شدند.' : 'افکت‌های صوتی بی‌صدا شدند.');
      }
    );
  };

  // ================= HABITS ACTIONS (Repository-First + Optimistic Concurrency) =================
  const handleToggleHabitDay = (habitId: string, dateKey: string) => {
    const todayKey = getTodayKey();
    executeStorageMutation(
      'ثبت وضعیت عادت',
      () => container.habits.toggleHabitDate(habitId, dateKey),
      (updatedHabit) => {
        if (!updatedHabit) return;
        const isNowCompleted = Boolean(updatedHabit.completedDates[dateKey]);
        if (isNowCompleted) {
          soundManager.playCheck();
          const allDone =
            habits.length > 0 &&
            habits.every((h) =>
              h.id === habitId ? isNowCompleted : Boolean(h.completedDates[todayKey])
            );
          if (dateKey === todayKey && allDone) {
            confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
            showToast('تبریک! تمام عادت‌های امروز تکمیل شد.', 'success');
          }
        } else {
          soundManager.playUncheck();
        }
      }
    );
  };

  const handleOpenHabitModal = (habitId?: string) => {
    if (habitId) {
      const h = habits.find((item) => item.id === habitId);
      setHabitToEdit(h || null);
    } else {
      setHabitToEdit(null);
    }
    setIsHabitModalOpen(true);
  };

  const handleSaveHabit = async (data: {
    id?: string;
    title: string;
    category: HabitCategory;
    weeklyGoal: number;
    emoji: string;
    color: string;
    startDate?: string;
  }): Promise<boolean> => {
    const trimmedTitle = data.title.trim();
    if (!trimmedTitle) {
      showToast('عنوان عادت نمی‌تواند خالی باشد.');
      return false;
    }

    if (data.id) {
      const existing = habits.find((h) => h.id === data.id);
      // A background reload must never advance the revision of an open editor.
      const expectedRevision = habitToEdit?.revision;
      if (!existing || habitToEdit?.id !== data.id || expectedRevision === undefined || existing.revision !== expectedRevision) return false;
      const merged: Habit = {
        ...existing,
        ...data,
        title: trimmedTitle,
      };
      const res = await executeStorageMutation(
        'ویرایش عادت',
        () =>
          container.habits.upsertHabit(habitToDomainEntity(merged), {
            expectedRevision,
          }),
        () => showToast('تغییرات عادت ذخیره شد.', 'success')
      );
      return res !== null;
    } else {
      const newHabit: Habit = {
        id: createEntityId('h'),
        title: trimmedTitle,
        category: data.category,
        weeklyGoal: data.weeklyGoal,
        emoji: data.emoji,
        color: data.color,
        startDate: data.startDate || getTodayKey(),
        completedDates: {},
      };
      const res = await executeStorageMutation(
        'ایجاد عادت جدید',
        () => container.habits.upsertHabit(habitToDomainEntity(newHabit)),
        () => showToast('عادت جدید با موفقیت اضافه شد.', 'success')
      );
      return res !== null;
    }
  };

  // ================= TASKS ACTIONS (Repository-First + Optimistic Concurrency) =================
  const toggling = useRef(new Set<string>());
  const handleToggleTask = async (taskId: string, undoRevision?:number) => {
    if(toggling.current.has(taskId))return;
    toggling.current.add(taskId);
    try {
      const current = await container.tasks.getTaskById(taskId);
      if(!current||current.deletedAt||current.status==='archived')return;
      if(undoRevision!==undefined&&current.revision!==undoRevision){showToast('این کار بعد از تکمیل تغییر کرده است. وضعیت آن را در فهرست بررسی کن.');return;}
      const existing=domainEntityToTask(current);
      const nowDone=!existing.completed;
      const updatedTask:Task={...existing,completed:nowDone,status:nowDone?'done':'todo',completedAt:nowDone?nowIso():null};
      const followup=nowDone&&existing.targetDate&&existing.planning?.repeat&&!existing.projectId
        ? nextRepeatedTask(existing,getTodayKey(),createEntityId('t')):undefined;
      const linked=(!nowDone&&existing.planning?.repeatNextId)?await container.tasks.getTaskById(existing.planning.repeatNextId):null;
      if(linked&&!linked.deletedAt){
        const initial=container.lifecycle.getPlatformKind()==='web'?2:1;
        if(linked.revision!==initial||linked.completed||focusSessions.some(session=>session.taskId===linked.id)){
          showToast('نوبت بعدی تغییر کرده یا برای آن تمرکز ثبت شده است. برای واگرد ابتدا آن نوبت را بررسی کن.');return;
        }
      }
      if(followup)updatedTask.planning={...updatedTask.planning,repeatNextId:followup.id};
      else if(!nowDone&&updatedTask.planning?.repeatNextId)updatedTask.planning={...updatedTask.planning,repeatNextId:undefined};
      const saved=await executeStorageMutation('تغییر وضعیت انجام کار',async()=>{
        if(followup||linked&&!linked.deletedAt){
          const nextEntity=followup?taskToDomainEntity(followup):{...linked!,deletedAt:nowIso()};
          const batch=await container.tasks.upsertTasksBatch([taskToDomainEntity(updatedTask),nextEntity],{[taskId]:current.revision,[nextEntity.id]:followup?0:linked!.revision});
          return batch[0];
        }
        return container.tasks.upsertTask(taskToDomainEntity(updatedTask),{expectedRevision:current.revision});
      });
      if(!saved)return;
      if(nowDone){
        soundManager.playCheck();
        showToast(followup?'کار انجام شد؛ نوبت بعدی ساخته شد.':`کار «${existing.title}» انجام شد!`,'success',()=>void handleToggleTask(taskId,saved.revision));
        const todayTasks=tasks.filter(t=>!t.deletedAt&&t.status!=='archived'&&!!t.targetDate && t.targetDate <= getTodayKey());
        if(existing.targetDate&&existing.targetDate<=getTodayKey()&&todayTasks.length&&todayTasks.every(t=>t.id===taskId||t.completed)&&motionEnabled&&quality!=='still'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)confetti({particleCount:quality==='lite'?12:50,spread:60,origin:{y:0.6}});
      }else{
        soundManager.playUncheck();
        showToast('کار به وضعیت انجام‌نشده برگشت.','info');
      }
    }catch(error){showToast('تغییر وضعیت انجام نشد: '+(error as Error).message);}
    finally{toggling.current.delete(taskId);}
  };

  const handleAddTask = async (taskData: Omit<Task, 'id' | 'completed'>): Promise<boolean> => {
    const trimmedTitle = taskData.title.trim();
    if (!trimmedTitle) {
      showToast('عنوان کار نمی‌تواند خالی باشد.');
      return false;
    }
    const newTask: Task = {
      ...taskData,
      title: trimmedTitle,
      id: createEntityId('t'),
      completed: false,
      status: 'todo',
    };
    const res = await executeStorageMutation(
      'افزودن کار جدید',
      () => container.tasks.upsertTask(taskToDomainEntity(newTask)),
      () => {
        const remNote = newTask.reminderTime
          ? ` (یادآوری ساعت ${displayNumber(newTask.reminderTime)})`
          : '';
        showToast(
          `کار با «اولویت ${displayNumber(newTask.priority)}» ثبت شد${remNote}.`,
          'success'
        );
      }
    );
    return res !== null;
  };

  const handleOpenTaskModal = (taskId?: string, explicitDateKey?: string, projectId = '', quadrant?:number, listId = '') => {
    setTaskModalListId(listId);
    setTaskQuadrant(quadrant);
    setTaskModalProjectId(projectId);
    if (taskId) {
      const t = tasks.find((item) => item.id === taskId);
      setTaskToEdit(t || null);
      setTaskModalDefaultDateKey(t?.targetDate ?? getTodayKey());
    } else {
      setTaskToEdit(null);
      const fallbackDate =
        explicitDateKey ??
        (activeTab === 'calendar' ? selectedDateKey : workspaceDateFilter || getTodayKey());
      setTaskModalDefaultDateKey(fallbackDate);
    }
    setIsTaskModalOpen(true);
  };

  const handleSaveTask = async (taskData: {
    planning?: Task['planning']; projectId?: string | null; dueAt?: string | null;
    id?: string;
    title: string;
    description?: string;
    priority: number;
    duration: number;
    targetDate: string;
    category?: string;
    reminderTime?: string;
  }): Promise<boolean> => {
    const trimmedTitle = taskData.title.trim();
    if (!trimmedTitle) {
      showToast('عنوان کار نمی‌تواند خالی باشد.');
      return false;
    }

    if (taskData.id) {
      const existing = tasks.find((t) => t.id === taskData.id);
      const expectedRevision = taskToEdit?.revision;
      if (!existing || taskToEdit?.id !== taskData.id || expectedRevision === undefined || existing.revision !== expectedRevision) return false;
      const merged: Task = {
        ...existing,
        ...taskData,
        title: trimmedTitle,
        reminded: false,
      };
      const res = await executeStorageMutation(
        'ویرایش کار',
        () =>
          container.tasks.upsertTask(taskToDomainEntity(merged), {
            expectedRevision,
          }),
        () => showToast('کار ویرایش شد.', 'success')
      );
      return res !== null;
    } else {
      return handleAddTask({
        planning: taskData.planning, projectId: taskData.projectId, dueAt: taskData.dueAt,
        title: trimmedTitle,
        description: taskData.description,
        priority: taskData.priority,
        duration: taskData.duration,
        targetDate: taskData.targetDate,
        category: taskData.category || 'work',
        reminderTime: taskData.reminderTime,
      });
    }
  };

  const handleMoveTaskDay = (taskId: string, targetDay: 'today' | 'tomorrow') => {
    const existing = tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const expectedRevision = taskRevisionsRef.current.get(taskId);
    const dateKey = targetDay === 'tomorrow' ? getTomorrowKey() : getTodayKey();
    const updated: Task = { ...existing, targetDate: dateKey };
    executeStorageMutation(
      'انتقال روز کار',
      () =>
        container.tasks.upsertTask(taskToDomainEntity(updated), {
          expectedRevision,
        }),
      () =>
        showToast(
          targetDay === 'tomorrow'
            ? 'کار به برنامهٔ فردا منتقل شد.'
            : 'کار به فهرست امروز منتقل شد.'
        )
    );
  };

  const handleMoveAllPendingToTomorrow = () => {
    const todayKey = getTodayKey();
    const tomorrowKey = getTomorrowKey();
    const affected = tasks
      .filter((t) => !!t.targetDate && t.targetDate <= todayKey && !t.completed)
      .map((t) => taskToDomainEntity({ ...t, targetDate: tomorrowKey }));

    if (affected.length === 0) {
      showToast('تمام کارهای امروز تکمیل شده یا کاری برای انتقال وجود ندارد.');
      return;
    }

    executeStorageMutation(
      'انتقال کارهای ناتمام به فردا',
      () => container.tasks.upsertTasksBatch(affected),
      () =>
        showToast(
          `${displayNumber(affected.length)} کار ناتمام به برنامهٔ فردا منتقل شد.`
        )
    );
  };

  const handleApplyTomorrowToToday = () => {
    const todayKey = getTodayKey();
    const tomorrowKey = getTomorrowKey();
    const affected = tasks
      .filter((t) => t.targetDate === tomorrowKey)
      .map((t) => taskToDomainEntity({ ...t, targetDate: todayKey }));

    if (affected.length === 0) {
      showToast('کاری در برنامهٔ فردا وجود ندارد.');
      return;
    }

    executeStorageMutation(
      'انتقال کارهای فردا به امروز',
      () => container.tasks.upsertTasksBatch(affected),
      () =>
        showToast(`${displayNumber(affected.length)} کار فردا به فهرست امروز منتقل شد.`)
    );
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    const existing = tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const expectedRevision = taskRevisionsRef.current.get(taskId);
    const updatedSubtasks = (existing.subtasks || []).map((st) =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    const updated: Task = { ...existing, subtasks: updatedSubtasks };
    executeStorageMutation(
      'تغییر وضعیت زیرکار',
      () =>
        container.tasks.upsertTask(taskToDomainEntity(updated), {
          expectedRevision,
        })
    );
  };

  const handleAddSubtask = (taskId: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const existing = tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const expectedRevision = taskRevisionsRef.current.get(taskId);
    const nextSubtasks = [
      ...(existing.subtasks || []),
      { id: createEntityId('sub'), title: trimmed, completed: false },
    ];
    const updated: Task = { ...existing, subtasks: nextSubtasks };
    executeStorageMutation(
      'افزودن زیرکار',
      () =>
        container.tasks.upsertTask(taskToDomainEntity(updated), {
          expectedRevision,
        })
    );
  };

  const handleMovePriority = (taskId: string, direction: 'up' | 'down') => {
    const existing = tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const expectedRevision = taskRevisionsRef.current.get(taskId);
    const nextPriority =
      direction === 'up'
        ? Math.max(1, (existing.priority || 1) - 1)
        : Math.min(20, (existing.priority || 1) + 1);
    if (nextPriority === existing.priority) return;
    const updated: Task = { ...existing, priority: nextPriority, planning: {...existing.planning,quadrant:undefined} };
    executeStorageMutation(
      'تغییر اولویت کار',
      () =>
        container.tasks.upsertTask(taskToDomainEntity(updated), {
          expectedRevision,
        })
    );
  };

  const handleLogFocusSession = useCallback(
    (session: FocusSession) => {
      executeStorageMutation(
        'ثبت جلسه تمرکز',
        () => container.focus.logFocusSession(focusSessionToDomainEntity(session)),
        () =>
          showToast(
            `جلسهٔ تمرکز ${displayNumber(session.durationMinutes)} دقیقه‌ای ثبت شد!`,
            'success'
          )
      );
    },
    [container, executeStorageMutation, showToast]
  );

  const pomodoroController = useGlobalPomodoro({
    container,
    tasks,
    soundEnabled,
    onLogSession: handleLogFocusSession,
    onShowToast: (msg) => showToast(msg),
  });

  // §6.2: Selecting a task for focus passes its duration so a 10-minute task opens a 10-minute timer!
  const handleStartFocusOnTask = (taskId: string, taskTitle: string, duration: number) => {
    setActiveFocusTaskId(taskId);
    pomodoroController.handleStartFocusOnTask(taskId, taskTitle, duration);
    setActiveTab('pomodoro');
    showToast(`تایمر تمرکز برای «${taskTitle}» (${displayNumber(duration)} دقیقه) آماده شد.`);
  };

  // ================= USEFUL INFO / NOTES ACTIONS (Repository-First + Async Status) =================
  const handleAddUsefulInfo = async (
    data: Omit<UsefulInfoItem, 'id' | 'createdAt'>
  ): Promise<boolean> => {
    const trimmedTitle = data.title.trim();
    if (!trimmedTitle) {
      showToast('عنوان یادداشت نمی‌تواند خالی باشد.');
      return false;
    }
    const now = nowIso();
    const newItem: UsefulInfoItem = {
      ...data,
      title: trimmedTitle,
      id: createEntityId('info'),
      createdAt: new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
        month: 'short',
        day: 'numeric',
      }).format(new Date()),
      createdAtIso: now,
      updatedAt: now,
    };

    const res = await executeStorageMutation(
      'افزودن یادداشت کاربردی',
      () => container.notes.upsertNote(usefulInfoToDomainNote(newItem)),
      () => showToast('یادداشت با موفقیت ذخیره شد.', 'success')
    );
    return res !== null;
  };

  const handleUpdateUsefulInfo = async (
    id: string,
    data: Partial<UsefulInfoItem>
  ): Promise<boolean> => {
    const existing = usefulInfos.find((item) => item.id === id);
    if (!existing) return false;
    const expectedRevision = noteRevisionsRef.current.get(id);
    const merged: UsefulInfoItem = {
      ...existing,
      ...data,
      title: data.title !== undefined ? data.title.trim() || existing.title : existing.title,
      updatedAt: nowIso(),
    };

    const res = await executeStorageMutation(
      'ویرایش یادداشت کاربردی',
      () =>
        container.notes.upsertNote(usefulInfoToDomainNote(merged), {
          expectedRevision,
        }),
      () => showToast('یادداشت بروزرسانی شد.', 'success')
    );
    return res !== null;
  };

  // ================= IDEAS ACTIONS (Repository-First + Async Status) =================
  const handleAddIdea = async (data: Omit<Idea, 'id' | 'createdAt'>): Promise<boolean> => {
    const trimmedTitle = data.title.trim();
    if (!trimmedTitle) {
      showToast('عنوان ایده نمی‌تواند خالی باشد.');
      return false;
    }
    const now = nowIso();
    const newIdea: Idea = {
      ...data,
      title: trimmedTitle,
      id: createEntityId('id'),
      createdAt: new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
        month: 'short',
        day: 'numeric',
      }).format(new Date()),
      createdAtIso: now,
      updatedAt: now,
    };

    const res = await executeStorageMutation(
      'ثبت ایده جدید',
      () => container.notes.upsertNote(ideaToDomainNote(newIdea)),
      () => showToast('ایده با موفقیت ذخیره شد.', 'success')
    );
    return res !== null;
  };

  const handleUpdateIdea = async (id: string, data: Partial<Idea>): Promise<boolean> => {
    const existing = ideas.find((item) => item.id === id);
    if (!existing) return false;
    const expectedRevision = noteRevisionsRef.current.get(id);
    const merged: Idea = {
      ...existing,
      ...data,
      title: data.title !== undefined ? data.title.trim() || existing.title : existing.title,
      updatedAt: nowIso(),
    };

    const res = await executeStorageMutation(
      'ویرایش ایده',
      () =>
        container.notes.upsertNote(ideaToDomainNote(merged), {
          expectedRevision,
        }),
      () => showToast('ایده با موفقیت ویرایش شد.', 'success')
    );
    return res !== null;
  };

  const handleConvertIdeaToTask = (ideaId: string) => {
    const idea = ideas.find((i) => i.id === ideaId);
    if (!idea) return;

    const previousTask = tasks.find(task => task.sourceId === idea.id);
    if (previousTask && idea.linkedTaskId !== previousTask.id) {
      void executeStorageMutation('تکمیل پیوند ایده', () => container.notes.upsertNote(
        ideaToDomainNote({...idea,linkedTaskId:previousTask.id,updatedAt:nowIso()})
      ), () => showToast('پیوند ایده به کار بازیابی شد.'));
      return;
    }
    const alreadyExists = tasks.some(
      (t) =>
        t.sourceId === idea.id ||
        (t.title.trim() === idea.title.trim() && !t.completed)
    );
    if (alreadyExists) {
      showToast(`کار «${idea.title}» هم‌اکنون در فهرست کارهای فعال موجود است.`);
      return;
    }

    const todayKey = getTodayKey();
    const todayCount = tasks.filter((t) => t.targetDate === todayKey).length;
    const newTaskId = createEntityId('t');
    const newTask: Task = {
      id: newTaskId,
      title: idea.title.trim(),
      description: idea.note || 'منتقل‌شده از بخش ایده‌ها',
      priority: Math.min(20, todayCount + 1),
      duration: 45,
      targetDate: todayKey,
      category: 'work',
      completed: false,
      status: 'todo',
      sourceId: idea.id,
    };

    executeStorageMutation(
      'تبدیل ایده به کار',
      async () => {
        await container.tasks.upsertTask(taskToDomainEntity(newTask));
        await container.notes.upsertNote(
          ideaToDomainNote({
            ...idea,
            linkedTaskId: newTaskId,
            updatedAt: nowIso(),
          })
        );
        return true;
      },
      () =>
        showToast(
          `«${idea.title}» با اولویت ${displayNumber(newTask.priority)} به فهرست کارها اضافه شد.`,
          'success'
        )
    );
  };

  // ================= RECYCLE BIN / TRASH ACTIONS =================
  const handleRestoreTrashItem = (item: DeletedTrashItem) => {
    executeStorageMutation(
      'بازیابی از سطل زباله',
      async () => {
        if (item.type === 'task') {
          await container.tasks.restoreTask(item.id);
        } else if (item.type === 'habit') {
          await container.habits.restoreHabit(item.id);
        } else if (item.type === 'idea' || item.type === 'useful_info') {
          await container.notes.restoreNote(item.id);
        }
        return true;
      },
      () => showToast(`«${item.title}» از سطل زباله بازیابی شد.`, 'success')
    );
  };

  const handlePermanentDeleteTrashItem = (id: string) => {
    const target = deletedTrashItems.find((x) => x.id === id);
    if (!target) return;
    executeStorageMutation(
      'حذف دائمی از سطل زباله',
      async () => {
        if (target.type === 'task') {
          await container.tasks.hardDeleteTask(id);
        } else if (target.type === 'habit') {
          await container.habits.hardDeleteHabit(id);
        } else {
          await container.notes.hardDeleteNote(id);
        }
        return true;
      },
      () => showToast('مورد انتخاب‌شده برای همیشه از پایگاه‌داده پاک شد.')
    );
  };

  const handleEmptyTrash = () => {
    if (deletedTrashItems.length === 0) return;
    executeStorageMutation(
      'تخلیه کامل سطل زباله',
      async () => {
        for (const item of deletedTrashItems) {
          if (item.type === 'task') {
            await container.tasks.hardDeleteTask(item.id);
          } else if (item.type === 'habit') {
            await container.habits.hardDeleteHabit(item.id);
          } else {
            await container.notes.hardDeleteNote(item.id);
          }
        }
        return true;
      },
      () => showToast('سطل زباله به طور کامل تخلیه شد.')
    );
  };

  // ================= DELETE MODAL ACTIONS =================
  const handleOpenDeleteModal = (
    type: 'habit' | 'task' | 'idea' | 'useful_info',
    id: string,
    title: string
  ) => {
    setDeleteModalState({
      isOpen: true,
      type,
      id,
      title,
    });
  };

  const handleConfirmDelete = () => {
    const { type, id } = deleteModalState;
    setDeleteModalState((prev) => ({ ...prev, isOpen: false }));

    if (type === 'habit') {
      executeStorageMutation(
        'حذف نرم عادت',
        () => container.habits.softDeleteHabit(id),
        () => {
          showToast('عادت به سطل زباله منتقل شد.', 'info', () => {
            executeStorageMutation(
              'واگرد حذف عادت',
              () => container.habits.restoreHabit(id),
              () => showToast('عادت حذف‌شده بازیابی شد.', 'success')
            );
          });
        }
      );
    } else if (type === 'task') {
      executeStorageMutation(
        'حذف نرم کار',
        () => container.tasks.softDeleteTask(id)
      );
    } else if (type === 'idea' || type === 'useful_info') {
      const label = type === 'idea' ? 'ایده' : 'یادداشت';
      executeStorageMutation(
        `حذف نرم ${label}`,
        () => container.notes.softDeleteNote(id),
        () => {
          showToast(`${label} به سطل زباله منتقل شد.`, 'info', () => {
            executeStorageMutation(
              `واگرد حذف ${label}`,
              () => container.notes.restoreNote(id),
              () => showToast(`${label} حذف‌شده بازیابی شد.`, 'success')
            );
          });
        }
      );
    }
  };

  // ================= RESTORE / BACKUP =================
  const handleRestoreEnvelope = async (
    envelope: BackupEnvelopeV2,
    strategy: 'replace' | 'merge'
  ): Promise<void> => {
    const res = await executeStorageMutation(
      strategy === 'replace'
        ? 'بازیابی و جایگزینی کامل پایگاه‌داده از فایل پشتیبان'
        : 'ادغام فایل پشتیبان با پایگاه‌داده',
      () => container.backup.restoreBackup(envelope, strategy),
      () =>
        showToast(
          strategy === 'replace'
            ? 'اطلاعات با موفقیت در پایگاه‌داده جایگزین و بازیابی شدند.'
            : 'اطلاعات فایل پشتیبان با موفقیت با داده‌های فعلی ادغام شدند.',
          'success'
        )
    );
    if (!res) {
      throw new Error('عملیات بازیابی متوقف شد؛ داده‌های فعلی دست‌نخورده باقی ماندند.');
    }
  };

  const handleRollbackLastRestore = async (): Promise<void> => {
    if (!container.backup.rollbackLastRestore) return;
    const res = await executeStorageMutation(
      'بازگردانی به نسخهٔ پشتیبان پیش از آخرین بازیابی',
      () => container.backup.rollbackLastRestore!(),
      () =>
        showToast(
          'پایگاه‌داده با موفقیت به وضعیت پیش از آخرین بازیابی بازگردانده شد.',
          'success'
        )
    );
    if (!res) {
      throw new Error('خطا در بازگردانی اسنپ‌شات قبلی.');
    }
  };

  const handleRestoreData = (data: {
    habits: Habit[];
    tasks: Task[];
    ideas: Idea[];
    focusSessions: FocusSession[];
    usefulInfos: UsefulInfoItem[];
  }) => {
    const canonicalEnvelope = createPlainBackupEnvelope(data);
    handleRestoreEnvelope(canonicalEnvelope, 'replace').catch(() => {});
  };

  // Counts for Badges (reactive to currentTodayKey)
  const pendingTasksCount = tasks.filter(
    (t) => !!t.targetDate && t.targetDate <= currentTodayKey && !t.completed
  ).length;

  const isDatabaseCompletelyEmpty =
    isHydrated &&
    tasks.length === 0 &&
    habits.length === 0 &&
    ideas.length === 0 &&
    usefulInfos.length === 0 &&
    deletedTrashItems.length === 0;

  const openAdd = () => {
    if (addContext.current) return addContext.current();
    if (editingMenu) return;
    if (activeTab==='habits') return handleOpenHabitModal();
    handleOpenTaskModal(undefined,activeTab==='calendar' ? selectedDateKey : getTodayKey());
  };

  const PAGE_TITLES: Record<NavTabId, string> = {
    more: 'بیشتر',
    projects: 'پروژه‌ها', events: 'رویدادها', tracking: 'پیگیری‌ها', capacity: 'قبل از قول‌دادن', customize: 'شخصی‌سازی منو',
    dashboard: 'امروز',
    workspace: 'کارها',
    calendar: 'تقویم',
    habits: 'عادت‌ها',
    pomodoro: 'تمرکز',
    deep_focus: 'تمرکز',
    useful_info: 'یادداشت‌ها',
    ideas: 'یادداشت‌ها',
    planner: 'بیشتر',
    analytics: 'گزارش‌ها',
    sync: 'تنظیمات',
  };

  const currentProject=activeTab==='projects'?planning.projects.find(p=>p.id===selectedProjectId):undefined;
  const headerBack=()=>{
    if(activeTab==='sync'&&location.hash.includes('?section=')){window.scrollTo(0,0);return setActiveTab('sync');}
    if(currentProject){
      const parent=currentProject.parentProjectId;
      return setActiveTab('projects',parent?'#/projects?project='+encodeURIComponent(parent):'#/projects');
    }
    if(activeTab==='workspace'&&new URLSearchParams(location.hash.split('?')[1]).has('quadrant'))return setActiveTab('workspace','#/tasks?view=priorities');
    setActiveTab('dashboard');
  };
  const music = useFocusMusic(pomodoroController.timerState.isRunning && pomodoroController.timerState.phase === 'work');

  const showThemeToggle = ['dashboard','pomodoro','deep_focus'].includes(activeTab);
  const showHomeScene = activeTab === 'dashboard' && appearance.scene !== 'plain';
  const themeToggle = showThemeToggle && <ThemeToggle night={resolvedTheme === 'dark'}
    onToggle={() => handleChangeThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark', true)}/>;

  return (
    <div data-page={activeTab} data-quality={quality} className="valorost-app min-h-screen bg-app text-token-primary pb-24 lg:pb-16 selection:bg-indigo-500 selection:text-white transition-colors duration-200">
      {showHomeScene && <ValorostScene themeToggle={themeToggle} night={resolvedTheme==='dark'} mode={appearance.motion} scene={appearance.scene}/>}
      {/* Header */}
      <Header themeToggle={!showHomeScene && themeToggle} isHome={activeTab === 'dashboard'} plain={appearance.scene === 'plain'} onGoHome={headerBack} backLabel={currentProject||activeTab==='workspace'||activeTab==='sync'?'بازگشت':'بازگشت به خانه'}
        pageTitle={PAGE_TITLES[activeTab] || 'امروز'} storageStatus={storageStatus}/>

      {/* Storage Initialization / Error / Migration Diagnostic Banner */}
      {(bridgeError ||
        storageError ||
        (migrationReport && migrationReport.skippedInvalidRecords > 0)) && (
        <div role="alert" className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3">
          <div className="bg-rose-600 text-white rounded-2xl p-4 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm">
                {bridgeError && <p className="font-bold">{bridgeError}</p>}
                {storageError && <p className="font-bold">{storageError}</p>}
                {migrationReport && migrationReport.skippedInvalidRecords > 0 && (
                  <p className="font-medium">
                    هشدار مهاجرت داده: {displayNumber(migrationReport.skippedInvalidRecords)} رکورد
                    آسیب‌دیده در داده‌های قدیمی شناسایی شد. نسخهٔ خام اصلی در کلید{' '}
                    <code className="font-mono dir-ltr bg-black/20 px-1.5 py-0.5 rounded">
                      {migrationReport.recoverySnapshotKey}
                    </code>{' '}
                    نگهداری شده است.
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {lastFailedOperation && (
                <button
                  type="button"
                  onClick={() => lastFailedOperation.retry()}
                  className="px-3 py-1.5 rounded-xl bg-white text-rose-700 font-bold text-xs flex items-center gap-1.5 hover:bg-rose-50 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  تلاش مجدد ({lastFailedOperation.label})
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadEmergencyRecovery}
                className="px-3 py-1.5 rounded-xl bg-rose-800 hover:bg-rose-900 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                خروجی اضطراری داده‌ها
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Active Reminder Alert Banner */}
      {activeReminderAlert && (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 animate-fade-in">
          <div className="bg-indigo-600 text-white rounded-2xl p-4 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black bg-white/20 px-2 py-0.5 rounded-md tabular-nums">
                    یادآور والو روست • ساعت {displayNumber(activeReminderAlert.time)}
                  </span>
                </div>
                <p className="text-sm font-black mt-1">{activeReminderAlert.title}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center">
              {activeReminderAlert.taskId && (
                <button
                  onClick={() => {
                    if (activeReminderAlert.taskId) {
                      handleToggleTask(activeReminderAlert.taskId);
                    }
                    setActiveReminderAlert(null);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  انجام شد
                </button>
              )}
              {activeReminderAlert.taskId && <button className="px-3 py-2 rounded-xl bg-white/15 text-white text-xs" onClick={()=>void snoozeTask(activeReminderAlert.taskId!)}>10 دقیقه بعد</button>}
              <button
                onClick={() => {
                  if(activeReminderAlert.eventId){
                    setOpenReminderEvent(activeReminderAlert.eventId);
                    setActiveTab('events');
                  } else setActiveTab('pomodoro');
                  setActiveReminderAlert(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-bold transition cursor-pointer"
              >
                {activeReminderAlert.eventId ? 'مشاهدهٔ رویداد' : 'ورود به بخش تمرکز'}
              </button>
              <button
                onClick={() => setActiveReminderAlert(null)}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
                aria-label="بستن یادآور"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workspace Shell: RTL Desktop Sidebar + Main Content Canvas */}
      <div className="max-w-[1440px] mx-auto vr-shell px-3 sm:px-5 lg:px-8 pt-1 lg:pt-4 flex flex-col lg:flex-row items-start gap-6">
        <Navigation
          onAdd={openAdd}
          canAdd={isHydrated && !bridgeError}
          activeTab={activeTab}
          onSelectTab={(tab: NavTabId) => {
            if (tab === 'workspace') {
              setWorkspaceDateFilter(null);
            }
            setActiveTab(tab);
          }}
          pendingTasksCount={pendingTasksCount}
          ideasCount={ideas.length}
          usefulInfoCount={usefulInfos.length}
          trashCount={deletedTrashItems.length}
        />

        {/* Main Container */}
        <main
          className="flex-1 min-w-0 w-full"
          data-storage-status={storageStatus}
        >
          <ChoiceMenu />
          {activeTab === 'dashboard' && <ValorostHome onToggle={handleToggleTask} onFocus={handleStartFocusOnTask} tasks={tasks} controller={pomodoroController} onNavigate={tab=>{if(tab==='workspace')setWorkspaceDateFilter(null);setActiveTab(tab);}} />}
          {activeTab === 'projects' && isHydrated && !bridgeError && <ProjectsView addRef={addContext} motionEnabled={motionEnabled && quality!=='still'} lite={quality==='lite'} marker={appearance.marker} onFocus={handleStartFocusOnTask}
            tasks={tasks}
            selectedProjectId={selectedProjectId}
            onDelete={t=>handleOpenDeleteModal('task',t.id,t.title)} reloadTasks={reloadAllFromRepository}
            onSelectProject={id => setActiveTab('projects', id ? '#/projects?project=' + encodeURIComponent(id) : undefined)}
            onEdit={handleOpenTaskModal}
            onAdd={id => handleOpenTaskModal(undefined, getTodayKey(), id)}
            onToggle={handleToggleTask} onUpdateTask={async task=>{const saved=await executeStorageMutation('انتقال کار بین مرحله‌ها',()=>container.tasks.upsertTask(taskToDomainEntity(task),{expectedRevision:task.revision??taskRevisionsRef.current.get(task.id)}));return saved!==null;}} />}
          {editingMenu && <ShortcutPicker key={activeTab} addRef={addContext} />}
          {reminders.summary && (activeTab === 'sync' || activeTab === 'events' || activeTab === 'workspace' || activeTab==='projects' || reminders.needsAttention) && <div className="mb-3 text-sm vr-reminder-notice" role="status">{reminders.summary}{container.reminders && reminders.needsAttention && <button className="vr-more" onClick={()=>void reminders.request()}>بررسی مجوز اعلان</button>}</div>}
          {activeTab === 'events' && <EventsView addRef={addContext} openId={openReminderEvent} onOpenHandled={() => setOpenReminderEvent(undefined)} reminders={reminders} />}


          {activeTab === 'customize' && <CustomizeView onNavigate={setActiveTab} />}
          {activeTab === 'more' && <MoreFeaturesView onNavigate={(tab,section) => setActiveTab(tab, section === 'priorities' ? '#/tasks?view=priorities' : undefined)} />}
          {isDatabaseCompletelyEmpty && !storageError && activeTab === 'sync' && (
            <button type="button" className="vr-sample" onClick={handleLoadSampleData}>بارگذاری داده‌های نمونه (اختیاری)</button>
          )}
          {activeTab === 'dashboard' && (
            <DashboardView
              schedule={<ScheduleBoard hideWhenEmpty tasks={tasks} date="today" title="برنامهٔ تأییدشدهٔ امروز" onEdit={handleOpenTaskModal} />}
              tasks={tasks}
              habits={habits}
              ideas={ideas}
              onToggleTask={handleToggleTask}
              onToggleHabitToday={(id) => handleToggleHabitDay(id, getTodayKey())}
              onQuickAddTask={(taskData) =>
                handleAddTask({
                  title: taskData.title,
                  priority: taskData.priority,
                  duration: taskData.duration,
                  targetDate: taskData.targetDate || getTodayKey(),
                  reminderTime: taskData.reminderTime,
                  category: 'work',
                })
              }
              onNavigateTab={(tab: NavTabId) => {
                if (tab === 'workspace') setWorkspaceDateFilter(null);
                setActiveTab(tab);
              }}
              onStartFocusOnTask={handleStartFocusOnTask}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              tasks={tasks}
              habits={habits}
              selectedDateKey={selectedDateKey}
              onSelectDateKey={setSelectedDateKey}

              onToggleTask={handleToggleTask}
              onStartFocusOnTask={handleStartFocusOnTask}
              onEnterDayInTab={(dateKey: string, targetTab: NavTabId) => {
                setSelectedDateKey(dateKey);
                if (targetTab === 'workspace') {
                  setWorkspaceDateFilter(dateKey);
                  setActiveTab('workspace', `#/tasks?date=${dateKey}`);
                  showToast('فیلتر تاریخ در بخش کارها اعمال شد.');
                } else {
                  setActiveTab('pomodoro');
                  showToast('نمایش روز انتخابی در بخش تمرکز');
                }
              }}
            />
          )}

          {activeTab === 'habits' && (
            <HabitsView
              habits={habits}
              onToggleHabitDay={handleToggleHabitDay}
              onPause={h=>void executeStorageMutation(h.archived?'ازسرگیری عادت':'توقف عادت',()=>container.habits.upsertHabit(habitToDomainEntity({...h,archived:!h.archived}),{expectedRevision:h.revision}),()=>showToast(h.archived?'عادت فعال شد.':'عادت موقتاً متوقف شد.'))}
              onOpenHabitModal={handleOpenHabitModal}
              onOpenDeleteModal={(id, title) => handleOpenDeleteModal('habit', id, title)}
            />
          )}

          {activeTab === 'workspace' && (
            <WorkspaceView addRef={addContext}
              tasks={tasks}
              selectedDateKey={selectedDateKey}
              activeDateFilter={workspaceDateFilter}
              onClearDateFilter={() => {
                setWorkspaceDateFilter(null);
                setActiveTab('workspace', '#/tasks');
              }}
              onToggleTask={handleToggleTask}
              onDeleteTask={(id: string) => {
                const t = tasks.find((x) => x.id === id);
                handleOpenDeleteModal('task', id, t?.title || 'این کار');
              }}
              onEditTask={(task: Task) => handleOpenTaskModal(task.id, task.targetDate)}
              onOpenNewTaskModal={(defaultDateKey?: string, quadrant?:number, listId?:string) =>
                handleOpenTaskModal(undefined, defaultDateKey ?? workspaceDateFilter ?? getTodayKey(), '', quadrant, listId)
              }
              onStartFocusOnTask={handleStartFocusOnTask}
              onToggleSubtask={handleToggleSubtask}
              onAddSubtask={handleAddSubtask}
              onMovePriority={handleMovePriority}
            />
          )}

          {(activeTab === 'useful_info' || activeTab === 'ideas') && (
            <UsefulInfoView key={activeTab} addRef={addContext} onSwitch={setActiveTab}
              items={usefulInfos}
              onAddItem={handleAddUsefulInfo}
              onUpdateItem={handleUpdateUsefulInfo}
              onDeleteItem={(id) => {
                const u = usefulInfos.find((x) => x.id === id);
                handleOpenDeleteModal('useful_info', id, u?.title || 'این یادداشت');
              }}
              ideas={ideas}
              tasks={tasks}
              onAddIdea={handleAddIdea}
              onUpdateIdea={handleUpdateIdea}
              onConvertIdeaToTask={handleConvertIdeaToTask}
              onDeleteIdea={(id) => {
                const i = ideas.find((x) => x.id === id);
                handleOpenDeleteModal('idea', id, i?.title || 'این ایده');
              }}
              initialSubTab={activeTab === 'ideas' ? 'ideas' : 'notes'}
            />
          )}

          {(activeTab === 'pomodoro' || activeTab === 'deep_focus') && (
            <FocusTimerView
              music={music}
              tasks={tasks}
              controller={pomodoroController}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              tasks={tasks}
              habits={habits}
              focusSessions={focusSessions}
            />
          )}

          {activeTab === 'sync' && (
            <BackupAndSyncView appearance={appearance} onAppearance={setAppearance} motion={motionEnabled} onMotion={changeMotion} onCustomize={()=>setActiveTab('customize')}
              habits={habits}
              tasks={tasks}
              ideas={ideas}
              focusSessions={focusSessions}
              usefulInfos={usefulInfos}
              onRestoreData={handleRestoreData}
              onRestoreEnvelope={handleRestoreEnvelope}
              onRollbackLastRestore={handleRollbackLastRestore}
              deletedTrashItems={deletedTrashItems}
              onRestoreTrashItem={handleRestoreTrashItem}
              onPermanentDeleteTrashItem={handlePermanentDeleteTrashItem}
              onEmptyTrash={handleEmptyTrash}
              themePreference={themePreference}
              resolvedTheme={resolvedTheme}
              onChangeThemePreference={handleChangeThemePreference}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              nativeReminderHost={!!container.reminders} alertTone={alertTone} onAlertTone={setAlertTone}
              notificationPermission={notificationPermission}
              onRequestNotificationPermission={handleRequestNotificationPermission}
              onTriggerTestNotification={handleTriggerTestNotification}
            />
          )}
        </main>
      </div>

      {/* Persistent Global Mini-Timer Player across tabs */}
      <GlobalMiniTimer
        tasks={tasks}
        visible={activeTab !== 'pomodoro' && activeTab !== 'deep_focus' && activeTab !== 'dashboard'}
        activeRouteKey={activeTab}
        isModalOpen={isHabitModalOpen || isTaskModalOpen || deleteModalState.isOpen}
        hasActiveToast={toasts.length > 0}
        controller={pomodoroController}
        onOpenFullTimer={() => setActiveTab('pomodoro')}
      />

      {/* Modals */}
      <HabitModal
        isOpen={isHabitModalOpen}
        habitToEdit={habitToEdit}
        stale={!!habitToEdit && !habits.some(h=>h.id===habitToEdit.id && h.revision===habitToEdit.revision)}
        onClose={() => setIsHabitModalOpen(false)}
        onSave={handleSaveHabit}
      />

      <TaskModal
        isOpen={isTaskModalOpen}
        taskToEdit={taskToEdit}
        stale={!!taskToEdit && !tasks.some(t=>t.id===taskToEdit.id && t.revision===taskToEdit.revision)}
        defaultDateKey={taskModalDefaultDateKey}
        defaultQuadrant={taskQuadrant} defaultProjectId={taskModalProjectId} defaultListId={taskModalListId}
        onClose={() => setIsTaskModalOpen(false)}
        onSave={handleSaveTask}
        reminderNotice={taskToEdit && reminders.notice(reminderId('task',taskToEdit.id)) || undefined}
        canRequestReminder={!!taskToEdit && reminders.status(reminderId('task',taskToEdit.id)) === 'permission'}
        requestReminder={() => void reminders.request()}
      />

      <DeleteModal
        isOpen={deleteModalState.isOpen}
        title={
          deleteModalState.type === 'habit'
            ? 'حذف عادت'
            : deleteModalState.type === 'task'
            ? 'حذف کار'
            : deleteModalState.type === 'useful_info'
            ? 'حذف یادداشت'
            : 'حذف ایده'
        }
        description={`آیا از انتقال «${deleteModalState.title}» به سطل زباله اطمینان دارید؟`}
        onClose={() => setDeleteModalState((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={handleConfirmDelete}
      />

      {/* Toast Floating Notifications */}
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-5 left-4 lg:left-6 z-50 flex flex-col gap-2 max-w-[calc(100vw-9.25rem)] sm:max-w-md pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-[16px] text-xs font-bold flex items-center gap-3 pointer-events-auto transition-all duration-200 animate-fade-in border ${
              toast.type === 'success'
                ? 'bg-emerald-600/95 border-emerald-400/30 text-white shadow-lg'
                : 'kairos-glass-popover text-token-primary'
            }`}
          >
            <span>{toast.text}</span>
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  const undoFn = toast.onUndo;
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                  if (undoFn) undoFn();
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-[11px] font-black transition cursor-pointer shrink-0"
              >
                واگرد (Undo)
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
