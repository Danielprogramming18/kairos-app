import test from 'node:test';
import assert from 'node:assert/strict';
import {projectStageGroups,taskProgress} from './projectStages';
import type {Task} from '../types';
const task=(id:string,extra:Partial<Task>={}):Task=>({id,title:id,duration:30,priority:1,targetDate:'2026-11-18',completed:false,projectId:'p',...extra});
test('project and stage progress count main active tasks once and empty is unknown',()=>{
  assert.equal(taskProgress([]).percent,null);
  assert.deepEqual(taskProgress([task('a',{completed:true,subtasks:[{id:'sub',title:'part',completed:true}]}),task('b'),task('c',{status:'archived'}),task('d',{deletedAt:'2026-11-18T00:00:00Z'})]),{completed:1,total:2,fraction:0.5,percent:50});
});
test('the mountain uses equal shares for arbitrary project sizes without rounding the path',()=>{
  for (const total of [1,2,3,7,16,53,100,250]) {
    const tasks = Array.from({length:total},(_,i)=>task(String(i)));
    for (let done=0; done<=total; done++) {
      if (done) tasks[done-1].completed=true;
      const {fraction,percent} = taskProgress(tasks);
      assert.equal(fraction,done/total);
      assert.ok(Number.isInteger(percent));
      assert.equal(percent===100,done===total);
      assert.equal(percent===0,done===0);
    }
  }
});
test('adding, removing and reopening tasks recomputes the original shares',()=>{
  const tasks=[task('a',{completed:true}), task('b')];
  assert.equal(taskProgress(tasks).percent,50);
  tasks.push(task('c'));
  assert.equal(taskProgress(tasks).percent,33);
  tasks[2].completed=true;
  assert.equal(taskProgress(tasks).percent,67);
  tasks[2].completed=false;
  tasks.pop();
  assert.equal(taskProgress(tasks).percent,50);
  while (tasks.length<16) tasks.push(task(String(tasks.length)));
  assert.equal(taskProgress(tasks).percent,6);
});
test('a remaining task cannot round up to the summit',()=>{
  for (const total of [250,30000]) {
    const tasks=Array.from({length:total},(_,i)=>task(String(i),{completed:i>0}));
    assert.equal(taskProgress(tasks).percent,99);
    tasks[0].completed=true;
    assert.equal(taskProgress(tasks).percent,100);
  }
});
test('stage groups preserve unassigned and orphaned tasks and never mix projects',()=>{
  const p={id:'p',title:'P',description:'',archived:false,stages:[{id:'one',title:'First'}]};
  const groups=projectStageGroups(p,[task('a',{planning:{stageId:'one'}}),task('b'),task('c',{planning:{stageId:'removed'}}),task('d',{projectId:'other'})]);
  assert.deepEqual(groups.map(g=>g.tasks.map(t=>t.id)),[['a'],['b','c']]);
});
