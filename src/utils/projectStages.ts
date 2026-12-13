import type {Project} from '../domain/planning';
import type {Task} from '../types';

export function taskProgress(tasks: readonly Task[]) {
  let total = 0;
  let completed = 0;
  for (const task of tasks) {
    if (task.deletedAt || task.status === 'archived') continue;
    total++;
    if (task.completed) completed++;
  }
  if (!total) return {completed, total, fraction: 0, percent: null};

  // Draw from the exact ratio. For labels, keep at least enough precision
  // to distinguish individual tasks, even in projects over 10,000 tasks.
  const scale = 10 ** Math.max(2, Math.ceil(Math.log10(total)) - 2);
  const percent = Math.round(completed * 100 * scale / total) / scale;
  return {completed, total, fraction: completed / total, percent};
}
export function projectStageGroups(project:Project,tasks:Task[]) {
  const own=tasks.filter(t=>!t.deletedAt&&t.projectId===project.id);
  const ids=new Set(project.stages.map(s=>s.id));
  return [...project.stages.map(s=>({...s,tasks:own.filter(t=>t.planning?.stageId===s.id)})),{id:'__none',title:'بدون مرحله',tasks:own.filter(t=>!t.planning?.stageId||!ids.has(t.planning.stageId))}];
}
