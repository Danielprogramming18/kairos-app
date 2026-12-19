import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyPlanning,validatePlanning} from '../domain/planning';
import {joinPlanningRecords,splitPlanningRecords,hasPlanningContent} from '../infrastructure/planningRecords';
import type {Task} from '../types';
import {groupTasks,taskListId,taskMatchesList} from './taskLists';
import {tasksForToday} from './dayTasks';
import {taskEditorDraft,restoreTaskEditorDraft,validateTaskEditor} from './taskEditor';
import {nextRepeatedTask} from './repeatingTasks';
import {createPlainBackupEnvelope,validateAndPreviewBackupPayload} from './backupCrypto';
import {normalizeAppearance,SCENES} from './appearance';

const date='2026-12-17',next='2026-12-18';
const list={id:'list-study',title:'یادگیری',color:'#298276',icon:'book'};
const task:Task={id:'task',title:'مطالعه',priority:2,duration:25,targetDate:'',completed:false,planning:{listId:list.id}};

test('personal list metadata round trips through planning records and is not discarded as empty',()=>{
 const planning={...emptyPlanning(),taskLists:[list]};
 const restored=joinPlanningRecords(splitPlanningRecords(planning));
 assert.deepEqual(restored.taskLists,[list]);assert.equal(hasPlanningContent(restored),true);
 assert.throws(()=>validatePlanning({...planning,taskLists:[{...list,color:'invalid'}]}));
});
test('deleting a list preserves its tasks in the inbox; project scopes are separate',()=>{
 assert.equal(taskListId(task,[list]),list.id);
 assert.equal(taskMatchesList(task,'all',[list]),true);
 assert.equal(taskMatchesList(task,'inbox',[list]),false);
 assert.equal(taskListId(task,[]),'inbox');
 assert.equal(taskListId({...task,projectId:'p'},[list]),'projects');
});
test('undated tasks stay out of today and overdue while remaining in the task list',()=>{
 const dated=[{...task,id:'overdue',targetDate:'2026-12-16'},{...task,id:'today',targetDate:date}];
 assert.deepEqual(groupTasks([...dated,task],date,next).map(g=>g.id),['overdue','today','undated']);
 assert.equal(tasksForToday([...dated,task],date).length,2);
});
test('undated tasks survive draft recovery, drop time-dependent reminders and retain list membership',()=>{
 const draft=taskEditorDraft(null,'');draft.title='مطالعه';
 draft.planning={listId:list.id,repeat:'daily'};draft.reminderTime='invalid';
 const restored=restoreTaskEditorDraft(JSON.parse(JSON.stringify(draft)),date)!;
 const result=validateTaskEditor(restored,date);
 assert.deepEqual(result.errors,{});assert.equal(result.data?.targetDate,'');
 assert.equal(result.data?.planning?.listId,list.id);assert.equal(result.data?.planning?.repeat,undefined);
 assert.equal(result.data?.reminderTime,undefined);
});
test('repeat generation retains list id and backup validates undated tasks',()=>{
 const repeated=nextRepeatedTask({...task,targetDate:date,planning:{listId:list.id,repeat:'daily'}},date,'next');
 assert.equal(repeated.targetDate,next);assert.equal(repeated.planning?.listId,list.id);
 const env=createPlainBackupEnvelope({tasks:[task],habits:[],ideas:[],usefulInfos:[],focusSessions:[]});
 env.payload.planning={...emptyPlanning(),taskLists:[list]};
 const preview=validateAndPreviewBackupPayload(JSON.stringify(createPlainBackupEnvelope(env)));
 assert.equal(preview.valid,true,preview.error);
 assert.equal(preview.envelope?.payload.tasks[0].targetDate,'');
 assert.deepEqual(preview.envelope?.payload.planning?.taskLists,[list]);
 assert.equal(preview.envelope?.payload.tasks[0].planning?.listId,list.id);
});
test('nature settings reject removed desert/cactus themes and retain valid user preferences',()=>{
 assert.equal(normalizeAppearance({scene:'desert'}).scene,'mountain');
 assert.equal(normalizeAppearance({scene:'cactus'}).scene,'mountain');
 assert.ok(SCENES.some(s=>s.id==='forest'));
 assert.ok(SCENES.some(s=>s.id==='ocean'));
 assert.deepEqual(normalizeAppearance({scene:'forest',accent:'teal',oled:true,marker:'dot',density:'comfortable',text:'large'}),{motion:'auto',scene:'forest',accent:'teal',oled:true,marker:'dot',density:'comfortable',text:'large'});
});
