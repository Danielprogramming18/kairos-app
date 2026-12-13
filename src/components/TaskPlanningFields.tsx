import {usePlanning} from '../app/PlanningContext';
import type {TaskPlanning} from '../domain/planning';
import {Field} from './PlanningShared';

export function TaskPlanningFields({projectId, onProject, planning, onChange}: {
  projectId: string;
  onProject: (id: string) => void;
  planning: TaskPlanning;
  onChange: (p: TaskPlanning) => void;
}) {
  const {state} = usePlanning();
  const project = state.projects.find(p => p.id === projectId);
  const rootProjectId = project?.parentProjectId ?? project?.id ?? '';
  const subprojects = rootProjectId ? state.projects.filter(p => p.parentProjectId === rootProjectId) : [];
  const selectProject = (id: string) => {
    onProject(id);
    onChange({ ...planning, stageId: undefined });
  };
  return <div className="kp">
      <div className="kp-grid">
        <Field label="پروژه">
          <select value={rootProjectId} onChange={event => selectProject(event.target.value)}>
            <option value="">بدون پروژه</option>
            {state.projects.filter(p => !p.parentProjectId).map(p => (
              <option key={p.id} value={p.id}>{p.title}{p.archived ? ' (بایگانی)' : ''}</option>
            ))}
          </select>
        </Field>
        {subprojects.length > 0 && <Field label="زیرپروژه (اختیاری)">
          <select value={project?.parentProjectId ? project.id : ''} onChange={event => selectProject(event.target.value || rootProjectId)}>
            <option value="">بدون زیرپروژه</option>
            {subprojects.map(p => (
              <option key={p.id} value={p.id}>{p.title}{p.archived ? ' (بایگانی)' : ''}</option>
            ))}
          </select>
        </Field>}
        {project && <Field label="مرحله">
          <select value={planning.stageId ?? ''} onChange={event => onChange({ ...planning, stageId: event.target.value || undefined })}>
            <option value="">بدون مرحله</option>
            {project.stages.map(stage => <option key={stage.id} value={stage.id}>{stage.title}</option>)}
          </select>
        </Field>}
      </div>
  </div>;
}
