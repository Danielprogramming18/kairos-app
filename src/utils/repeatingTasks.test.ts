import test from 'node:test';
import assert from 'node:assert/strict';
import {nextRepeatDate,nextRepeatedTask,delayReminder} from './repeatingTasks';
import {emptyPlanning,validateTaskPlanning} from '../domain/planning';
import {remainingAvailability} from './planningEngine';
import type {Task} from '../types';

test('daily/weekly repeats skip missed dates without flooding the list',()=>{
 assert.equal(nextRepeatDate('2026-12-01','daily','2026-12-16'),'2026-12-17');
 assert.equal(nextRepeatDate('2026-12-01','weekly','2026-12-16'),'2026-12-22');
 assert.equal(nextRepeatDate('2026-12-01','weekly','2026-12-01'),'2026-12-08');
});
test('monthly repeat follows Jalali dates and skips short months',()=>{
 // 1405/01/31 -> 1405/02/31
 assert.equal(nextRepeatDate('2026-04-20','monthly','2026-04-20'),'2026-05-21');
});
test('new occurrence preserves original reminder, not snooze or completion',()=>{
 const old:Task={id:'old',title:'repeat',duration:30,priority:1,targetDate:'2026-12-16',completed:true,
  dueAt:'2026-12-16T12:00:00.000Z',planning:{repeat:'daily',reminder:{mode:'day',days:0,time:'09:00'},snooze:{mode:'custom',date:'2026-12-16',time:'09:10'},actualMinutes:30,repeatNextId:'old2'},
  subtasks:[{id:'one',title:'work',completed:true}]};
 const next=nextRepeatedTask(old,'2026-12-16','next');
 assert.equal(next.targetDate,'2026-12-17');assert.equal(next.completed,false);assert.equal(next.dueAt,'2026-12-17T12:00:00.000Z');
 assert.deepEqual(next.planning?.reminder,old.planning?.reminder);assert.equal(next.planning?.snooze,undefined);assert.equal(next.subtasks?.[0].completed,false);
 assert.equal(validateTaskPlanning(next.planning).repeat,'daily');
 assert.throws(()=>validateTaskPlanning({repeat:'yearly'}));
});
test('snooze rounds up to at least ten minutes, crossing midnight',()=>{
 const r=delayReminder(+new Date('2026-12-16T23:55:30'),10);
 assert.deepEqual(r,{mode:'custom',date:'2026-12-17',time:'00:06'});
});
test('free time reflects explicit windows and subtracts overlapping commitments only once',()=>{
 const state=emptyPlanning();
 const date='2026-12-16';
 assert.equal(remainingAvailability(state,[],date,new Date(date+'T09:00:00')).configured,false);
 state.availability=[{id:'a',date,start:'08:00',end:'13:00'}];
 state.commitments=[{id:'b',date,start:'10:00',end:'11:00'},{id:'c',date,start:'10:30',end:'11:30'}];
 const result=remainingAvailability(state,[],date,new Date(date+'T09:00:00'));
 assert.equal(result.minutes,150);
});
