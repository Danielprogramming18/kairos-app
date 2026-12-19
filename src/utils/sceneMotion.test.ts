import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAppearance } from './appearance';
import { ScenePerformance, motionBudget, photoRect, sceneTime, surfRate } from './sceneMotion';

test('motion preferences default safely for existing users',()=>{
  const migrated=normalizeAppearance({scene:'moon',accent:'rose',motion:'dynamic'});
  assert.equal(migrated.scene,'mountain');
  assert.equal(migrated.accent,'rose');
  assert.equal(migrated.motion,'dynamic');
  assert.equal(normalizeAppearance({}).motion,'auto');
  assert.equal(normalizeAppearance({motion:'invalid'}).motion,'auto');
  for(const motion of ['auto','dynamic','still'])assert.equal(normalizeAppearance({motion}).motion,motion);
});

test('motion budgets cap work independently of the underlying photo',()=>{
  const home=motionBudget('home','full');
  assert.ok(home.fps < motionBudget('home','full','dynamic').fps);
  assert.ok(home.fps > motionBudget('focus','full').fps);
  assert.ok(home.pixels > motionBudget('home','lite').pixels);
  assert.ok(home.pixels > motionBudget('preview','full').pixels);
  assert.equal(motionBudget('home','still').fps,0);
});

test('isolated hiccups recover and only sustained pressure lowers quality',()=>{
  const quality=new ScenePerformance();
  const window=(ms:number,cost:number)=>{
    let slow=false;
    for(let i=0;i<1600/ms;i++)slow=quality.sample(ms,cost,24);
    return slow;
  };
  assert.equal(window(100,1),false);
  assert.equal(window(40,1),false);
  assert.equal(window(100,1),false);
  assert.equal(window(100,1),true);
  const second=new ScenePerformance();
  for(let i=0;i<79;i++)assert.equal(second.sample(40,10,24),false);
  assert.equal(second.sample(40,10,24),true);
});

test('the overlay follows the same cover crop in portrait, landscape and focus',()=>{
  for(const scene of ['forest','mountain','ocean'] as const){
    for(const night of [true,false]){
      for(const [w,h] of [[320,215],[428,696],[1440,320]]){
        const rect=photoRect(w,h,scene,night,.58,.34);
        assert.ok(rect.w>=w && rect.h>=h);
        assert.ok(Math.abs(rect.w-w)<.01 || Math.abs(rect.h-h)<.01);
        assert.ok(Math.abs(rect.x+rect.w*.58-w*.58)<.001);
        assert.ok(Math.abs(rect.y+rect.h*.34-h*.34)<.001);
      }
    }
  }
});

test('automatic motion stays forward and gentler than dynamic, especially during focus',()=>{
  let last=0;
  for(let i=1;i<=600;i++){
    const t=i/10;
    const home=sceneTime(t,'home',false);
    assert.ok(home>last && home-last<.1);
    assert.ok(sceneTime(t,'focus',false)<home && home<sceneTime(t,'home',true));
    last=home;
  }
  assert.ok(motionBudget('home','full').detail<motionBudget('home','full','dynamic').detail);
  assert.ok(surfRate('focus',false)<surfRate('home',false));
  assert.ok(surfRate('home',false)<surfRate('home',true));
});
