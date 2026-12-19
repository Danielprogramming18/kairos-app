import {useEffect, useRef, useState} from 'react';

import {createEntityId} from '../domain/models';
import {EMPTY_MUSIC_LIBRARY,canAddAudio,readMusic,writeMusic,type FocusTrack,type FocusMusicLibrary} from '../utils/focusMusicLibrary';

// Bundle only music for which the project has distribution permission.
const bundledTracks: FocusTrack[] = [];
const muteKey='valorost.focusMusic.muted';
export function useFocusMusic(playing: boolean) {
  const [muted,setMuted]=useState(()=>{
    try{return localStorage.getItem(muteKey)==='true';}catch{return false;}
  });
  const [library,setLibrary]=useState<FocusMusicLibrary>(EMPTY_MUSIC_LIBRARY);
  const [ready,setReady]=useState(false);
  const [storageError,setStorageError]=useState(false);
  const [error,setError]=useState(false);
  const [position,setPosition]=useState(0);
  const [duration,setDuration]=useState(0);
  const audio=useRef<HTMLAudioElement|null>(null);
  const queue=useRef(Promise.resolve());
  const canPersist=useRef(true);
  const dirty=useRef(false);
  useEffect(()=>{
    let live=true;
    readMusic().then(value=>{if(live)setLibrary(value);}).catch(()=>{if(live){canPersist.current=false;setStorageError(true);}}).finally(()=>{if(live)setReady(true);});
    return ()=>{live=false;};
  },[]);
  useEffect(()=>{
    if(!ready||!canPersist.current||!dirty.current)return;
    dirty.current=false;
    const value=library;
    queue.current=queue.current.catch(()=>{}).then(()=>writeMusic(value)).then(()=>setStorageError(false)).catch(()=>setStorageError(true));
  },[library,ready]);
  const tracks=[...bundledTracks,...library.tracks];
  const track=tracks.find(item=>item.id===library.selected);
  useEffect(()=>{
    setPosition(0);setDuration(0);setError(false);
    if(!track)return;
    const objectUrl=track.file?URL.createObjectURL(track.file):undefined;
    const player=new Audio(objectUrl??track.url);
    player.loop=true;player.preload='metadata';
    const update=()=>{setPosition(player.currentTime||0);setDuration(Number.isFinite(player.duration)?player.duration:0);};
    const failed=()=>setError(true);
    player.addEventListener('loadedmetadata',update);player.addEventListener('timeupdate',update);player.addEventListener('error',failed);
    audio.current=player;
    return ()=>{
      player.pause();player.removeEventListener('loadedmetadata',update);player.removeEventListener('timeupdate',update);player.removeEventListener('error',failed);
      player.removeAttribute('src');player.load();if(objectUrl)URL.revokeObjectURL(objectUrl);audio.current=null;
    };
  },[track]);
  // Apply the preference before playback, including when a new track replaces the player.
  useEffect(()=>{
    if(audio.current)audio.current.muted=muted;
  },[track,muted]);
  useEffect(()=>{
    const player=audio.current;
    if(!player)return;
    let active=true;
    if(playing)void player.play().then(()=>{if(active&&audio.current===player)setError(false);}).catch(()=>{if(active&&audio.current===player)setError(true);});
    else player.pause();
    return ()=>{active=false;};
  },[track,playing]);
  return {tracks, selected:track?.id, ready,error,storageError,position,duration,muted,
    toggleMute(){
      setMuted(!muted);
      try{localStorage.setItem(muteKey,String(!muted));}catch{/* Keep the in-session setting. */}
    },
    add(files:FileList|null) {
      if(!files||!ready)return;
      const incoming=Array.from(files);
      setError(false);
      if(!canAddAudio(incoming,library)){setError(true);return;}
      const added=incoming.map(file=>({id:createEntityId('music'),name:file.name,file}));
      if(added.length){dirty.current=true;setLibrary(prev=>({tracks:[...prev.tracks,...added],selected:added[0].id}));}
    },
    select(id:string){if(tracks.some(t=>t.id===id)&&library.selected!==id){dirty.current=true;setLibrary(prev=>({...prev,selected:id}));}},
    remove(id:string){dirty.current=true;setLibrary(prev=>({tracks:prev.tracks.filter(t=>t.id!==id),selected:prev.selected===id?null:prev.selected}));},
    seek(seconds:number){const player=audio.current;if(player&&Number.isFinite(player.duration)){player.currentTime=Math.max(0,Math.min(seconds,player.duration));setPosition(player.currentTime);}},
  };
}
