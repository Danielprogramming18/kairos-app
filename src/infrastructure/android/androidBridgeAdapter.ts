/**
 * Android Sketchware WebView Native Bridge Adapter
 * Communicates with `window.KairosAndroidBridge` via versioned async JSON messages (`1.0.0`).
 * Never silently falls back to browser storage when configured for native Android mode.
 */

import {
  BRIDGE_CONTRACT_VERSION,
  BridgeOperation,
  BridgeProtocolError,
  BridgeResponseEnvelope,
  createBridgeRequest,
  DEFAULT_BRIDGE_TIMEOUT_MS,
  MAX_BRIDGE_PAYLOAD_BYTES,
} from '../bridge/protocol';
import {
  ActiveTimerState,
  BackupEnvelopeV2,
  EntityId,
  FocusSessionEntity,
  HabitEntity,
  HabitEntryEntity,
  LocalDateKey,
  MigrationReport,
  NoteEntity,
  NoteKind,
  TaskEntity,
  UserSettingsEntity,
} from '../../domain/models';
import {
  AppLifecycleService,
  BackupService,
  BackupValidationResult,
  FocusRepository,
  HabitRepository,
  NoteRepository,
  NotificationService,
  ReminderHost,
  PlatformContainer,
  SettingsRepository,
  TaskFilter,
  TaskRepository,
} from '../../application/repositories';
import {
  validateAndPreviewBackupPayload,
  computeBackupChecksum,
  validateBackupEnvelopeObject,
} from '../../utils/backupCrypto';
import { createPlanningBridgeRepository } from '../bridge/planningBridgeRepository';
import { hasPlanningContent, upgradeLegacyPlanningLayout, splitPlanningRecords } from '../planningRecords';
import type { PlanningRepository } from '../../application/repositories';

export interface SketchwareAndroidJavascriptInterface {
  onmessage?: ((event: MessageEvent<string>) => void) | null;
  postMessage(rawRequestJson: string): string | void;
}

declare global {
  interface Window {
    KairosAndroidBridge?: SketchwareAndroidJavascriptInterface;
    __onKairosNativeBridgeResponse?: (rawResponseJson: string) => void;
  }
}

export class AndroidSketchwareBridgeTransport {
  private pending = new Map<
    string,
    {
      resolve: (data: any) => void;
      reject: (err: BridgeProtocolError) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();

  constructor() {
    if (typeof window !== 'undefined') {
      if (window.KairosAndroidBridge) {
        window.KairosAndroidBridge.onmessage = event => this.handleIncomingResponse(event.data);
      }
      window.__onKairosNativeBridgeResponse = (rawResponseJson: string) => {
        this.handleIncomingResponse(rawResponseJson);
      };
    }
  }

  public isAvailable(): boolean {
    return Boolean(
      typeof window !== 'undefined' &&
        window.KairosAndroidBridge &&
        typeof window.KairosAndroidBridge.postMessage === 'function'
    );
  }

  private handleIncomingResponse(rawResponseJson: string) {
    if (typeof rawResponseJson !== 'string' || rawResponseJson.length > MAX_BRIDGE_PAYLOAD_BYTES) return;
    let parsed: BridgeResponseEnvelope;
    try {
      parsed = JSON.parse(rawResponseJson);
    } catch {
      return;
    }
    if (!parsed || typeof parsed.requestId !== 'string') return;
    const entry = this.pending.get(parsed.requestId);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pending.delete(parsed.requestId);
    if(new TextEncoder().encode(rawResponseJson).byteLength>MAX_BRIDGE_PAYLOAD_BYTES){entry.reject(new BridgeProtocolError('PAYLOAD_TOO_LARGE','پاسخ میزبان از محدودیت ۵ میبی‌بایت بیشتر است؛ عملیات تأیید نشد.'));return;}

    if (parsed.version && parsed.version !== BRIDGE_CONTRACT_VERSION) {
      entry.reject(
        new BridgeProtocolError(
          'VERSION_MISMATCH',
          `عدم تطابق نسخهٔ پل اندروید: ${parsed.version} !== ${BRIDGE_CONTRACT_VERSION}`
        )
      );
      return;
    }

    if (!parsed.ok) {
      entry.reject(
        new BridgeProtocolError(
          parsed.error?.code || 'STORAGE_ERROR',
          parsed.error?.message || 'خطا در اجرای دستور روی دیتابیس SQLite اندروید.'
        )
      );
      return;
    }

    entry.resolve(parsed.data);
  }

  public async invoke<TPayload, TResult>(
    operation: BridgeOperation,
    payload: TPayload,
    timeoutMs = DEFAULT_BRIDGE_TIMEOUT_MS
  ): Promise<TResult> {
    if (!this.isAvailable()) {
      throw new BridgeProtocolError(
        'BRIDGE_UNAVAILABLE',
        'پل ارتباطی بومی اندروید (window.KairosAndroidBridge) در دسترس نیست. ذخیره‌سازی متوقف شد تا از از دست رفتن خاموش داده جلوگیری شود.'
      );
    }

    const req = createBridgeRequest(operation, payload);

    return new Promise<TResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(req.requestId);
        reject(
          new BridgeProtocolError(
            'TIMEOUT',
            `پاسخی از میزبان اندروید برای عملیات ${operation} پس از ${timeoutMs} میلی‌ثانیه دریافت نشد.`
          )
        );
      }, timeoutMs);

      this.pending.set(req.requestId, { resolve, reject, timer });

      try {
        const syncReturn = window.KairosAndroidBridge!.postMessage(JSON.stringify(req));
        if (typeof syncReturn === 'string' && syncReturn.trim()) {
          this.handleIncomingResponse(syncReturn);
        }
      } catch (err: any) {
        clearTimeout(timer);
        this.pending.delete(req.requestId);
        reject(
          new BridgeProtocolError(
            'STORAGE_ERROR',
            err?.message || 'خطا در ارسال پیام به JavascriptInterface اندروید.'
          )
        );
      }
    });
  }
}

export class AndroidBridgePlatformAdapter implements PlatformContainer {
  private readonly transport: AndroidSketchwareBridgeTransport;
  public readonly tasks: TaskRepository;
  public readonly habits: HabitRepository;
  public readonly notes: NoteRepository;
  public readonly focus: FocusRepository;
  public readonly settings: SettingsRepository;
  public readonly planning: PlanningRepository;
  public readonly backup: BackupService;
  public readonly notifications: NotificationService;
  public readonly reminders: ReminderHost;
  public readonly lifecycle: AppLifecycleService;

  constructor(transport = new AndroidSketchwareBridgeTransport()) {
    this.transport = transport;
    this.planning = createPlanningBridgeRepository((operation,payload)=>this.transport.invoke(operation,payload));

    this.tasks = {
      listTasks: (filter?: TaskFilter) =>
        this.transport.invoke<TaskFilter | undefined, TaskEntity[]>('tasks.list', filter),
      getTaskById: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, TaskEntity | null>('tasks.getById', { id }),
      upsertTask: (task: TaskEntity, options?: { expectedRevision?: number }) =>
        this.transport.invoke<{ task: TaskEntity; expectedRevision?: number }, TaskEntity>(
          'tasks.upsert',
          { task, expectedRevision: options?.expectedRevision }
        ),
      upsertTasksBatch: (tasks: TaskEntity[], expectedRevisions?: Record<string,number>) =>
        this.transport.invoke<{ tasks: TaskEntity[]; expectedRevisions?: Record<string,number> }, TaskEntity[]>('tasks.upsertBatch', {
          tasks, expectedRevisions,
        }),
      softDeleteTask: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, void>('tasks.softDelete', { id }),
      restoreTask: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, TaskEntity | null>('tasks.restore', { id }),
      hardDeleteTask: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, void>('tasks.hardDelete', { id }),
    };

    this.habits = {
      listHabits: (includeDeleted = false) =>
        this.transport.invoke<{ includeDeleted: boolean }, HabitEntity[]>('habits.list', {
          includeDeleted,
        }),
      getHabitById: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, HabitEntity | null>('habits.getById', { id }),
      upsertHabit: (habit: HabitEntity, options?: { expectedRevision?: number }) =>
        this.transport.invoke<{ habit: HabitEntity; expectedRevision?: number }, HabitEntity>(
          'habits.upsert',
          { habit, expectedRevision: options?.expectedRevision }
        ),
      toggleHabitDate: (habitId: EntityId, dateKey: LocalDateKey) =>
        this.transport.invoke<{ habitId: EntityId; dateKey: LocalDateKey }, HabitEntity | null>(
          'habits.toggleDate',
          { habitId, dateKey }
        ),
      listHabitEntries: (habitId?: EntityId) =>
        this.transport.invoke<{ habitId?: EntityId }, HabitEntryEntity[]>('habits.listEntries', {
          habitId,
        }),
      softDeleteHabit: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, void>('habits.softDelete', { id }),
      restoreHabit: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, HabitEntity | null>('habits.restore', { id }),
      hardDeleteHabit: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, void>('habits.hardDelete', { id }),
    };

    this.notes = {
      listNotes: (kind?: NoteKind, includeDeleted = false) =>
        this.transport.invoke<{ kind?: NoteKind; includeDeleted: boolean }, NoteEntity[]>(
          'notes.list',
          { kind, includeDeleted }
        ),
      upsertNote: (note: NoteEntity, options?: { expectedRevision?: number }) =>
        this.transport.invoke<{ note: NoteEntity; expectedRevision?: number }, NoteEntity>(
          'notes.upsert',
          { note, expectedRevision: options?.expectedRevision }
        ),
      softDeleteNote: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, void>('notes.softDelete', { id }),
      restoreNote: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, NoteEntity | null>('notes.restore', { id }),
      hardDeleteNote: (id: EntityId) =>
        this.transport.invoke<{ id: EntityId }, void>('notes.hardDelete', { id }),
    };

    this.focus = {
      listFocusSessions: (includeDeleted = false) =>
        this.transport.invoke<{ includeDeleted: boolean }, FocusSessionEntity[]>(
          'focus.listSessions',
          { includeDeleted }
        ),
      logFocusSession: (session: FocusSessionEntity) =>
        this.transport.invoke<{ session: FocusSessionEntity }, FocusSessionEntity>(
          'focus.logSession',
          { session }
        ),
      getActiveTimerState: () =>
        this.transport.invoke<Record<string, never>, ActiveTimerState | null>(
          'focus.getActiveTimer',
          {}
        ),
      saveActiveTimerState: (state: ActiveTimerState | null) =>
        this.transport.invoke<{ state: ActiveTimerState | null }, void>('focus.saveActiveTimer', {
          state,
        }),
    };

    this.settings = {
      getSettings: () =>
        this.transport.invoke<Record<string, never>, UserSettingsEntity>('settings.get', {}),
      saveSettings: (settings: Partial<UserSettingsEntity>) =>
        this.transport.invoke<{ settings: Partial<UserSettingsEntity> }, UserSettingsEntity>(
          'settings.save',
          { settings }
        ),
    };

    this.backup = {
      exportBackup: async () => {
        const raw=await this.transport.invoke<Record<string, never>,any>('backup.export', {});
        const payload=raw.payload??{tasks:raw.tasks??[],habits:raw.habits??[],habitEntries:raw.habitEntries??[],notes:raw.notes??[],focusSessions:raw.focusSessions??[],settings:raw.settings,planning:raw.planning};
        if(payload.planning)payload.planning=upgradeLegacyPlanningLayout(payload.planning);
        if(payload.settings?.planning)payload.settings={...payload.settings,planning:upgradeLegacyPlanningLayout(payload.settings.planning)};
        return {...raw,appId:'kairos',app:'Kairos',formatVersion:2,schemaVersion:2,platform:'android_webview',encrypted:false,payload,checksum:computeBackupChecksum(payload)} as BackupEnvelopeV2;
      },
      validateBackupJson: async (rawJson: string): Promise<BackupValidationResult> => {
        const preview = validateAndPreviewBackupPayload(rawJson, { verifyChecksum: true });
        return {
          valid: preview.valid,
          errors: preview.errors,
          envelope: preview.envelope,
          encrypted: preview.encrypted,
          migratedFromLegacy: preview.migratedFromLegacy,
        };
      },
      restoreBackup: async (envelope: BackupEnvelopeV2, strategy: 'replace' | 'merge') => {
        const validation = validateBackupEnvelopeObject(envelope, { verifyChecksum: true });
        if (!validation.valid || !validation.envelope) {
          throw new Error(
            validation.errors.join(' | ') || 'فایل پشتیبان نامعتبر است و عملیات بازیابی لغو شد.'
          );
        }
        const importedPlanning=validation.envelope.payload.planning??validation.envelope.payload.settings?.planning;if(importedPlanning)splitPlanningRecords(importedPlanning);
        if (strategy === 'merge' && ((validation.envelope.payload.planning&&hasPlanningContent(validation.envelope.payload.planning)) || (validation.envelope.payload.settings?.planning&&hasPlanningContent(validation.envelope.payload.settings.planning)) || hasPlanningContent(await this.planning.getPlanning()))) {
          throw new Error('برای پشتیبان دارای برنامه‌ریزی، بازیابی کامل با جایگزینی را انتخاب کن؛ ادغام این اطلاعات پشتیبانی نمی‌شود.');
        }
        return this.transport.invoke<
          { envelope: BackupEnvelopeV2; strategy: 'replace' | 'merge' },
          { restoredCounts: Record<string, number>; snapshotKey?: string }
        >('backup.restore', { envelope: validation.envelope, strategy });
      },
      hasPreRestoreSnapshot: () =>
        this.transport.invoke<Record<string, never>, { exists: boolean; createdAt?: string }>(
          'backup.hasPreRestoreSnapshot',
          {}
        ),
      rollbackLastRestore: () =>
        this.transport.invoke<Record<string, never>, { restoredCounts: Record<string, number> }>(
          'backup.rollback',
          {}
        ),
    };

    this.notifications = {
      getPermissionStatus: () =>
        this.transport.invoke<
          Record<string, never>,
          'granted' | 'denied' | 'default' | 'unsupported'
        >('notifications.getPermission', {}),
      requestPermission: () =>
        this.transport.invoke<
          Record<string, never>,
          'granted' | 'denied' | 'default' | 'unsupported'
        >('notifications.requestPermission', {}),
      scheduleTaskReminder: (task: TaskEntity) =>
        this.transport.invoke<{ task: TaskEntity }, void>('notifications.scheduleReminder', {
          task,
        }),
      cancelTaskReminder: (taskId: EntityId) =>
        this.transport.invoke<{ taskId: EntityId }, void>('notifications.cancelReminder', {
          taskId,
        }),
    };

    this.reminders = {
      permission: this.notifications.getPermissionStatus,
      requestPermission: this.notifications.requestPermission,
      list: () => this.transport.invoke('notifications.listReminders', {}),
      schedule: reminder => this.transport.invoke('notifications.scheduleReminder', {reminder}),
      cancel: id => this.transport.invoke('notifications.cancelReminder', {id}),
      openTarget: () => this.transport.invoke('notifications.getOpenTarget', {}),
      acknowledge: token => this.transport.invoke('notifications.ackOpenTarget', {token}),
    };

    this.lifecycle = {
      getPlatformKind: () => 'android_webview',
      getStorageHealth: async () => {
        if (!this.transport.isAvailable()) {
          return {
            engine: 'android_sqlite_bridge',
            healthy: false,
            errorMessage: 'پل بومی اندروید (KairosAndroidBridge) متصل نیست.',
          };
        }
        try {
          await this.transport.invoke('bridge.handshake', {
            clientVersion: BRIDGE_CONTRACT_VERSION,
          });
          return {
            engine: 'android_sqlite_bridge',
            healthy: true,
          };
        } catch (err: any) {
          return {
            engine: 'android_sqlite_bridge',
            healthy: false,
            errorMessage: err?.message || 'خطا در handshake با میزبان اندروید.',
          };
        }
      },
    };
  }

  async initialize(): Promise<MigrationReport | null> {
    await this.transport.invoke('bridge.handshake', {
      clientVersion: BRIDGE_CONTRACT_VERSION,
    });
    return null;
  }
}
