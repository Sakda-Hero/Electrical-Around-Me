import {getDb, save, nowIso} from './store';

export function logAutopilot(level: 'info' | 'warn' | 'error', text: string) {
  const st = getDb().autopilotState;
  st.log.unshift({at: nowIso(), level, text});
  st.log = st.log.slice(0, 300);
  save();
  console.log(`[autopilot] ${level === 'info' ? '' : level.toUpperCase() + ' '}${text}`);
}
