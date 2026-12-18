import test from 'node:test';
import assert from 'node:assert/strict';
import {taskQuadrant,QUADRANT_COLORS} from './taskQuadrants';
import {normalizeAppearance,DEFAULT_APPEARANCE,ACCENTS} from './appearance';
import {priorityColor} from './taskLists';
import type {Task} from '../types';
const today='2026-12-18';
const task=(priority:number,targetDate:string,quadrant?:number)=>({priority,targetDate,planning:quadrant?{quadrant}:undefined} as Task);
test('matrix explicit assignment wins over due date and priority',()=>{
 for(let q=1;q<=4;q++)assert.equal(taskQuadrant(task(1,today,q),today),q);
 assert.equal(taskQuadrant(task(1,today,9),today),1);
});
test('matrix groups due, future and undated tasks by urgency and importance',()=>{
 assert.equal(taskQuadrant(task(1,'2026-12-17'),today),1);
 assert.equal(taskQuadrant(task(2,''),today),2);
 assert.equal(taskQuadrant(task(3,today),today),3);
 assert.equal(taskQuadrant(task(4,'2026-12-19'),today),4);
 assert.equal(priorityColor(1,4),QUADRANT_COLORS[3]);
});
test('existing appearance preferences and defaults remain unchanged',()=>{
 assert.equal(DEFAULT_APPEARANCE.accent,'violet');
 assert.equal(normalizeAppearance({accent:'violet',scene:'forest',oled:true}).accent,'violet');
 assert.equal(normalizeAppearance({accent:'blue'}).accent,'blue');
 assert.ok(ACCENTS.some(a=>a.id==='teal'));
});
