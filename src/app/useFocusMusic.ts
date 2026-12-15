import {useEffect, useRef, useState} from 'react';

// Music stays on the device. Never synthesize approximations of real music.
export function useFocusMusic(playing: boolean) {
  const [file, setFile] = useState<File | null>(null);
  const [volume, setVolume] = useState(30);
  const [error, setError] = useState(false);
  const [preview, setPreview] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const player = new Audio(url);
    player.loop = true;
    player.preload = 'metadata';
    player.addEventListener('error', () => setError(true));
    audio.current = player;
    return () => {
      player.pause();
      player.removeAttribute('src');
      player.load();
      URL.revokeObjectURL(url);
      audio.current = null;
    };
  }, [file]);
  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    player.volume = Math.max(0, Math.min(1, volume / 100));
    if (playing || preview) void player.play().then(() => setError(false)).catch(() => setError(true));
    else player.pause();
  }, [file, playing, preview, volume]);
  useEffect(() => { if (playing) setPreview(false); }, [playing]);
  return {file, volume, setVolume, error, preview,
    select(next: File | null) {
      setError(false);
      setPreview(false);
      if (next && (next.size > 200 * 1024 * 1024 || (next.type && !next.type.startsWith('audio/')))) {
        setError(true); return;
      }
      setFile(next);
    },
    togglePreview() {
      if(!preview&&audio.current){void audio.current.play().then(()=>setError(false)).catch(()=>setError(true));}
      setPreview(value => !value);
    },
    stopPreview() { setPreview(false); },
  };
}
