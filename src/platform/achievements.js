// 업적: Steam(Electron) 에서만 실제로 해금. 그 외 환경은 no-op.
// 해금한 id 는 storage 'spm.ach.<id>' 에 기록해 중복 호출을 막는다 (Steam 쪽도 멱등이지만 IPC 절약).
import { storage } from '../core/storage.js';

export function unlock(id) {
  const steam = globalThis.__7pmDesktop?.steam;
  if (!steam?.available) return;
  const key = `spm.ach.${id}`;
  if (storage.get(key)) return;
  storage.set(key, '1');
  steam.unlock(id);
}
