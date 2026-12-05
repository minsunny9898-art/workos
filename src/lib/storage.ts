import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  AgentRunRecord,
  MorningBriefing,
  WeeklyReportData,
  WorkOSSettings,
  WorkTask,
} from './types';
import { createInitialSeedData, DEFAULT_SETTINGS } from './agents';

interface WorkOSDB extends DBSchema {
  tasks: {
    key: string;
    value: WorkTask;
  };
  runs: {
    key: string;
    value: AgentRunRecord;
  };
  meta: {
    key: string;
    value: unknown;
  };
}

const DB_NAME = 'calm-workos-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<WorkOSDB>> | null = null;

function getDB() {
  if (typeof window === 'undefined') {
    throw new Error('IndexedDB is only available in browser context');
  }
  if (!dbPromise) {
    dbPromise = openDB<WorkOSDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('tasks')) {
          db.createObjectStore('tasks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('runs')) {
          db.createObjectStore('runs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export async function loadInitialWorkspace(): Promise<{
  tasks: WorkTask[];
  runs: AgentRunRecord[];
  briefing: MorningBriefing;
  settings: WorkOSSettings;
  weeklyReport: WeeklyReportData | null;
}> {
  const db = await getDB();
  const initialized = await db.get('meta', 'initialized-v1');

  if (!initialized) {
    const seed = createInitialSeedData();
    const tx = db.transaction(['tasks', 'runs', 'meta'], 'readwrite');
    for (const t of seed.tasks) {
      await tx.objectStore('tasks').put(t);
    }
    for (const r of seed.runs) {
      await tx.objectStore('runs').put(r);
    }
    await tx.objectStore('meta').put(seed.briefing, 'briefing');
    await tx.objectStore('meta').put(DEFAULT_SETTINGS, 'settings');
    await tx.objectStore('meta').put(true, 'initialized-v1');
    await tx.done;

    return {
      tasks: seed.tasks,
      runs: seed.runs,
      briefing: seed.briefing,
      settings: DEFAULT_SETTINGS,
      weeklyReport: null,
    };
  }

  const [tasks, runs, briefingRaw, settingsRaw, weeklyRaw] = await Promise.all([
    db.getAll('tasks'),
    db.getAll('runs'),
    db.get('meta', 'briefing'),
    db.get('meta', 'settings'),
    db.get('meta', 'weeklyReport'),
  ]);

  const sortedTasks = tasks.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const sortedRuns = runs.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const fallbackSeed = createInitialSeedData();

  return {
    tasks: sortedTasks,
    runs: sortedRuns,
    briefing: (briefingRaw as MorningBriefing) || fallbackSeed.briefing,
    settings: { ...DEFAULT_SETTINGS, ...((settingsRaw as Partial<WorkOSSettings>) || {}) },
    weeklyReport: (weeklyRaw as WeeklyReportData) || null,
  };
}

export async function saveTask(task: WorkTask): Promise<void> {
  const db = await getDB();
  await db.put('tasks', task);
}

export async function deleteTaskFromDB(taskId: string): Promise<void> {
  const db = await getDB();
  await db.delete('tasks', taskId);
}

export async function appendRunRecord(record: AgentRunRecord): Promise<void> {
  const db = await getDB();
  await db.put('runs', record);
}

export async function saveBriefing(briefing: MorningBriefing): Promise<void> {
  const db = await getDB();
  await db.put('meta', briefing, 'briefing');
}

export async function saveSettings(settings: WorkOSSettings): Promise<void> {
  const db = await getDB();
  await db.put('meta', settings, 'settings');
}

export async function saveWeeklyReport(report: WeeklyReportData): Promise<void> {
  const db = await getDB();
  await db.put('meta', report, 'weeklyReport');
}

export async function resetWorkspaceToSeed() {
  const db = await getDB();
  const tx = db.transaction(['tasks', 'runs', 'meta'], 'readwrite');
  await tx.objectStore('tasks').clear();
  await tx.objectStore('runs').clear();
  await tx.objectStore('meta').clear();
  await tx.done;
  return loadInitialWorkspace();
}
