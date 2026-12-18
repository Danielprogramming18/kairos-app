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

  // The label is a whole number. Reserve the endpoints for actual start
  // and completion, even when one task represents less than half a percent.
  const percent = completed === 0 ? 0 : completed === total ? 100
    : Math.max(1, Math.min(99, Math.round(completed * 100 / total)));
  return {completed, total, fraction: completed / total, percent};
}
export function projectStageGroups(project:Project,tasks:Task[]) {
  const own=tasks.filter(t=>!t.deletedAt&&t.projectId===project.id);
  const ids=new Set(project.stages.map(s=>s.id));
  return [...project.stages.map(s=>({...s,tasks:own.filter(t=>t.planning?.stageId===s.id)})),{id:'__none',title:'بدون مرحله',tasks:own.filter(t=>!t.planning?.stageId||!ids.has(t.planning.stageId))}];
}

// Removing a project never owns the lifetime of its tasks, events or children.
export function removeProject(state:import('../domain/planning').PlanningState,id:string) {
  if(!state.projects.some(p=>p.id===id)) throw Error('پروژه پیدا نشد.');
  state.projects=state.projects.filter(p=>p.id!==id);
  for(const p of state.projects) if(p.parentProjectId===id) delete p.parentProjectId;
  for(const e of [...state.events,...(state.deletedEvents??[]),...state.metrics]) {
    if(e.projectId===id) delete e.projectId;
  }
}
export function unlinkProjectTask(t:import('../domain/models').TaskEntity) {
  const planning=t.planning?{...t.planning}:undefined;
  if(planning) delete planning.stageId;
  return {...t,projectId:null,planning};
}
