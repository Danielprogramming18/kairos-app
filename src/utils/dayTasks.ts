import type {Task} from '../types';
import {getTaskEffectiveCompletionDateKey} from './analyticsCalculator';

export function tasksForToday(tasks: Task[], today: string) {
  return tasks.filter(task => !task.deletedAt && task.status !== 'archived' &&
    (task.completed ? getTaskEffectiveCompletionDateKey(task) === today : !!task.targetDate && task.targetDate <= today));
}
