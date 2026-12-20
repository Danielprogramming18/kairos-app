import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAppearance } from './appearance';
import { initialQuality, lowerQuality, SurfPerformance, ScenePerformance, motionBudget, photoRect, sceneTime, surfRate } from './sceneMotion';

test('motion preferences default safely for existing users',()=>{
  const migrated=normalizeAppearance({scene:'moon',accent:'rose',motion:'dynamic'});
  assert.equal(migrated.scene,'mountain');
  assert.equal(migrated.accent,'rose');
  assert.equal(migrated.motion,'dynamic');
  assert.equal(normalizeAppearance({}).motion,'auto');
  assert.equal(normalizeAppearance({motion:'invalid'}).motion,'auto');
  for(const motion of ['auto','dynamic','lite','still'])assert.equal(normalizeAppearance({motion}).motion,motion);
});

test('motion budgets cap work independently of the underlying photo',()=>{
  const home=motionBudget('home','full');
  assert.ok(home.fps < motionBudget('home','full','dynamic').fps);
  assert.ok(home.fps > motionBudget('preview','full').fps);
  for (const surface of ['home','preview'] as const) {
    const lite=motionBudget(surface,'lite'), full=motionBudget(surface,'full');
    assert.equal(lite.pixels,full.pixels);
    assert.equal(lite.scale,full.scale);
    assert.ok(lite.fps<full.fps && lite.detail<full.detail);
  }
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

test('the overlay follows the same cover crop in portrait and landscape',()=>{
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

test('automatic motion stays forward and gentler than dynamic',()=>{
  let last=0;
  for(let i=1;i<=600;i++){
    const t=i/10;
    const home=sceneTime(t,false);
    assert.ok(home>last && home-last<.1);
    assert.ok(home<sceneTime(t,true));
    last=home;
  }
  assert.ok(motionBudget('home','full').detail<motionBudget('home','full','dynamic').detail);
  assert.ok(surfRate(false,true)<surfRate(false));
  assert.equal(surfRate(true,true),surfRate(false,true));
  assert.ok(surfRate(false)<surfRate(true));
});


test('Android memory pressure beats core count and missing WebView memory is safe',()=>{
  assert.equal(initialQuality('auto',{android:true,cores:8,nativeTier:'still',memory:8}),'still');
  assert.equal(initialQuality('auto',{android:true,cores:8,memory:2}),'still');
  assert.equal(initialQuality('auto',{android:true,cores:8,memory:4}),'lite');
  assert.equal(initialQuality('auto',{android:true,cores:8}),'lite');
  assert.equal(initialQuality('auto',{android:true,cores:8,nativeTier:'lite'}),'lite');
  assert.equal(initialQuality('auto',{android:true,cores:8,nativeTier:'full'}),'full');
  assert.equal(initialQuality('auto',{android:true,cores:8,memory:8}),'full');
  assert.equal(initialQuality('auto',{cores:6}),'full');
  assert.equal(initialQuality('auto',{}),'lite');
  assert.equal(initialQuality('auto',{cores:2}),'still');
  assert.equal(initialQuality('auto',{cores:4}),'lite');
});

test('manual choices and downgrade order are independent of device hints',()=>{
  assert.equal(normalizeAppearance({motion:'lite'}).motion,'lite');
  assert.equal(initialQuality('lite',{cores:8,memory:8}),'lite');
  assert.equal(initialQuality('dynamic',{cores:2,memory:1}),'full');
  assert.equal(initialQuality('still',{cores:8}),'still');
  assert.equal(lowerQuality('full'),'lite');
  assert.equal(lowerQuality('lite'),'still');
  assert.equal(lowerQuality('still'),'still');
});

test('surf drops after sustained stalls or decoder drops, never one transient',()=>{
  const perf=new SurfPerformance();
  assert.equal(perf.sample(15,9,1600,16),false);
  assert.equal(perf.sample(26,0,1600,16),false);
  assert.equal(perf.sample(26,9,1600,16),false);
  assert.equal(perf.sample(26,9,1600,16),true);
  assert.equal(perf.sample(-1,0,1600,16),false);
  assert.equal(perf.sample(0,0,1600,16),false);
  assert.equal(perf.sample(2,0,1600,16),true);
});
