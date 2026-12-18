import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {readMusic,writeMusic,canAddAudio,EMPTY_MUSIC_LIBRARY,MAX_MUSIC_BYTES} from './focusMusicLibrary';

test('local audio files and chosen track survive a database reopen; deletion persists',async()=>{
 const factory=new IDBFactory(),file=new Blob(['audio bytes'],{type:'audio/wav'});
 assert.deepEqual(await readMusic(factory),EMPTY_MUSIC_LIBRARY);
 await writeMusic({tracks:[{id:'one',name:'focus.wav',file}],selected:'one'},factory);
 const restored=await readMusic(factory);
 assert.equal(restored.selected,'one');
 assert.equal(restored.tracks[0].name,'focus.wav');
 assert.equal(await restored.tracks[0].file?.text(),'audio bytes');
 await writeMusic(EMPTY_MUSIC_LIBRARY,factory);
 assert.deepEqual(await readMusic(factory),EMPTY_MUSIC_LIBRARY);
});
test('audio picker allows known audio files and enforces the full library limit',()=>{
 assert.ok(canAddAudio([{name:'rain.mp3',type:'',size:1024}],EMPTY_MUSIC_LIBRARY));
 assert.ok(!canAddAudio([{name:'document.txt',type:'text/plain',size:1024}],EMPTY_MUSIC_LIBRARY));
 assert.ok(!canAddAudio([{name:'invalid.wav',type:'audio/wav',size:0}],EMPTY_MUSIC_LIBRARY));
 assert.ok(!canAddAudio([{name:'large.wav',type:'audio/wav',size:MAX_MUSIC_BYTES+1}],EMPTY_MUSIC_LIBRARY));
 assert.ok(!canAddAudio([{name:'large.wav',type:'audio/wav',size:MAX_MUSIC_BYTES}],{tracks:[{id:'a',name:'a.wav',file:new Blob(['x'])}],selected:'a'}));
});
