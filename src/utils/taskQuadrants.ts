import type {Task} from '../types';
export const QUADRANT_COLORS=['#e26c76','#d8a52d','#6798e5','#5ba98c'] as const;
export function taskQuadrant(task:Task,today:string):number {
 const explicit=task.planning?.quadrant;
 if(explicit&&Number.isInteger(explicit)&&explicit>=1&&explicit<=4)return explicit;
 const urgent=!!task.targetDate&&task.targetDate<=today,important=task.priority<=2;
 return important?(urgent?1:2):(urgent?3:4);
}
