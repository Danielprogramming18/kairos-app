export type FocusTrack={id:string;name:string;file?:Blob;url?:string};
export type FocusMusicLibrary={tracks:FocusTrack[];selected:string|null};
export const EMPTY_MUSIC_LIBRARY:FocusMusicLibrary={tracks:[],selected:null};
export const MAX_MUSIC_BYTES=200*1024*1024;
type FileInfo=Pick<File,'name'|'type'|'size'>;
export function canAddAudio(files:FileInfo[],library:FocusMusicLibrary) {
  return files.every(f=>f.size>0&&(f.type.startsWith('audio/')||/\.(mp3|m4a|wav|ogg|aac|flac|opus)$/i.test(f.name)))&&
    files.reduce((sum,f)=>sum+f.size,0)+library.tracks.reduce((sum,t)=>sum+(t.file?.size??0),0)<=MAX_MUSIC_BYTES;
}
function openMusicDB(factory:IDBFactory):Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const req=factory.open('valorost-focus-music',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('library');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
export async function readMusic(factory:IDBFactory=indexedDB):Promise<FocusMusicLibrary> {
  const db=await openMusicDB(factory);
  try {return await new Promise((resolve,reject)=>{
    const req=db.transaction('library').objectStore('library').get('local');
    req.onsuccess=()=>{
      const value=req.result;
      if(value===undefined){resolve(EMPTY_MUSIC_LIBRARY);return;}
      if(!value||!Array.isArray(value.tracks)||!value.tracks.every((track:FocusTrack)=>track&&typeof track.id==='string'&&typeof track.name==='string'&&track.file instanceof Blob)||(value.selected!==null&&typeof value.selected!=='string')) {
        reject(new Error('Invalid local music library'));return;
      }
      resolve(value);
    };
    req.onerror=()=>reject(req.error);
  });} finally {db.close();}
}
export async function writeMusic(value:FocusMusicLibrary,factory:IDBFactory=indexedDB) {
  const db=await openMusicDB(factory);
  try {await new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('library','readwrite');
    tx.objectStore('library').put(value,'local');
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });} finally {db.close();}
}
