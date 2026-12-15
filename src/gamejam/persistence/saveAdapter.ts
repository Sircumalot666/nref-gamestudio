// Persistenz-Adapter: localStorage v1 mit Backup-Key und Migration-Stubs.
// @req NJ-ISOLATION — headless-sicher (Probe), Memory-Fallback erlaubt.

import type { JamSave, SavedStar, JamTask } from '../engine/simTypes.ts';
import { SAVE_KEY, SAVE_BACKUP_KEY } from '../config/jamParameters.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Kopfloser Sicherheitsprobe: null, wenn Storage fehlt/verweigert (Privatmodus). */
export function probeStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = '__gw_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

function reviveTask(raw: unknown): JamTask | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<JamTask>;
  if (typeof r.id !== 'string' || typeof r.label !== 'string' || typeof r.createdAt !== 'number') {
    return null;
  }
  const task: JamTask = { id: r.id, label: r.label, createdAt: r.createdAt };
  if (typeof r.doneAt === 'number') task.doneAt = r.doneAt;
  if (typeof r.dueTs === 'number') task.dueTs = r.dueTs;
  if (typeof r.groupId === 'string') task.groupId = r.groupId;
  return task;
}

function reviveSave(raw: unknown): JamSave | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<JamSave>;
  if (r.v !== 1) return null;
  if (typeof r.photons !== 'number' || typeof r.sparks !== 'number') return null;
  const tasks = Array.isArray(r.tasks) ? r.tasks.map(reviveTask).filter((t): t is JamTask => t !== null) : [];
  const starsRaw = Array.isArray(r.stars) ? r.stars : [];
  const stars: SavedStar[] = [];
  for (const s of starsRaw) {
    if (typeof s !== 'object' || s === null) continue;
    const sv = s as Partial<SavedStar>;
    if (typeof sv.id !== 'string' || typeof sv.taskId !== 'string' || typeof sv.litAt !== 'number') continue;
    stars.push({
      id: sv.id,
      taskId: sv.taskId,
      label: typeof sv.label === 'string' ? sv.label : '',
      azDeg: typeof sv.azDeg === 'number' ? sv.azDeg : 0,
      alt01: typeof sv.alt01 === 'number' ? sv.alt01 : 0.5,
      litAt: sv.litAt,
      hueShift: typeof sv.hueShift === 'number' ? sv.hueShift : 0,
    });
  }
  const up = (r.upgrades ?? {}) as Partial<JamSave['upgrades']>;
  const save: JamSave = {
    v: 1,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    lastSeenAt: typeof r.lastSeenAt === 'number' ? r.lastSeenAt : Date.now(),
    photons: r.photons,
    sparks: r.sparks,
    lifetimePhotons: typeof r.lifetimePhotons === 'number' ? r.lifetimePhotons : r.photons,
    tasksDoneCount: typeof r.tasksDoneCount === 'number' ? r.tasksDoneCount : 0,
    tasks,
    stars,
    upgrades: {
      eggs: typeof up.eggs === 'number' ? up.eggs : 0,
      tether: typeof up.tether === 'number' ? up.tether : 0,
      mirror: typeof up.mirror === 'number' ? up.mirror : 0,
    },
    ignitionStage: typeof r.ignitionStage === 'number' ? r.ignitionStage : 0,
    focus: (() => {
      const focusRaw = r.focus as { taskId?: unknown; startedAtEpoch?: unknown } | null | undefined;
      if (focusRaw && typeof focusRaw.taskId === 'string') {
        return {
          taskId: focusRaw.taskId,
          startedAtEpoch: typeof focusRaw.startedAtEpoch === 'number' ? focusRaw.startedAtEpoch : Date.now(),
        };
      }
      return null;
    })(),
    onboardingBeat: typeof r.onboardingBeat === 'number' ? r.onboardingBeat : 1,
    settings:
      r.settings && typeof r.settings === 'object'
        ? {
            ...(typeof (r.settings as JamSave['settings']).sense === 'string'
              ? { sense: (r.settings as JamSave['settings']).sense as JamSave['settings']['sense'] }
              : {}),
            ...(typeof (r.settings as JamSave['settings']).muted === 'boolean'
              ? { muted: (r.settings as JamSave['settings']).muted as boolean }
              : {}),
          }
        : {},
    reserved: { otherGuardiansOnline: 0 },
  };
  return save;
}

/**
 * Laedt den Save. Strategie: Hauptkey → bei Korruption vorherigen Stand ins
 * Backup sichern und Backup lesen → sonst null (Werkneu, ohne Schuldspruch).
 */
export function loadSave(storage: StorageLike | null): JamSave | null {
  if (!storage) return null;
  let mainRaw: string | null = null;
  try {
    mainRaw = storage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  if (mainRaw !== null) {
    try {
      const parsed = reviveSave(JSON.parse(mainRaw) as unknown);
      if (parsed) return parsed;
    } catch {
      /* Korruption — unten Backup versuchen */
    }
    try {
      storage.setItem(SAVE_BACKUP_KEY, mainRaw);
    } catch {
      /* Backup misslungen — weiter mit Backup-Lesung */
    }
  }
  try {
    const bakRaw = storage.getItem(SAVE_BACKUP_KEY);
    if (bakRaw !== null) {
      const parsed = reviveSave(JSON.parse(bakRaw) as unknown);
      if (parsed) return parsed;
    }
  } catch {
    /* auch Backup unbrauchbar */
  }
  return null;
}

export function saveSave(storage: StorageLike | null, save: JamSave): boolean {
  if (!storage) return false;
  try {
    const prev = storage.getItem(SAVE_KEY);
    if (prev !== null) storage.setItem(SAVE_BACKUP_KEY, prev);
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
