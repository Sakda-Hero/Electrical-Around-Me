import {getDb, save, nowIso} from './store';
import {listClipIds, readClipFile, videoInfo, thumbnail, estDuration} from './repo';
import {activeJobFor} from './jobs';
import type {ClipMeta, ClipStatus} from './types';

// Clips already in the repo but new to the dashboard get a card: "review" when a video exists.
export function syncClipsFromRepo() {
  const db = getDb();
  let changed = false;
  for (const id of listClipIds()) {
    if (db.clips[id]) continue;
    const file = readClipFile(id);
    const now = nowIso();
    db.clips[id] = {
      id,
      title: file?.title ?? id,
      status: videoInfo(id) ? 'review' : 'picked',
      createdAt: now,
      updatedAt: now,
      comments: [],
      publications: [],
    };
    changed = true;
  }
  if (changed) save();
}

export function clipView(meta: ClipMeta, full = false) {
  const file = readClipFile(meta.id);
  const job = activeJobFor(meta.id);
  const status: ClipStatus = job && job.kind !== 'script' ? 'producing' : meta.status;
  return {
    ...meta,
    status,
    hasScript: Boolean(file),
    style: file?.style,
    sceneCount: file?.scenes.length,
    duration: estDuration(file),
    video: meta.sample ? null : videoInfo(meta.id),
    thumb: thumbnail(file),
    missingFootage: file?.scenes.filter((s) => s.type === 'media' && !s.src).map((s) => ({need: s.need, real: s.real})) ?? [],
    activeJob: job ? {id: job.id, kind: job.kind, status: job.status, step: job.steps[job.currentStep]?.label} : null,
    ...(full && file
      ? {
          scenes: file.scenes.map((s) => ({type: s.type, narration: s.narration, duration: s.duration, need: s.need, real: s.real, src: s.src})),
          factChecks: file.factChecks,
          caption: file.caption,
          hashtags: file.hashtags,
          safetyNote: file.safetyNote,
        }
      : {}),
  };
}
