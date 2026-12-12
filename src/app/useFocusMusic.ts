import {useEffect, useRef, useState} from 'react';

const scores = {
  dawn: [60, 67, 72, 76, 69, 64, 67, 74, 65, 72, 76, 79, 74, 71, 67, 62],
  river: [50, 57, 62, 65, 69, 65, 62, 57, 46, 53, 58, 62, 65, 62, 58, 53],
  night: [57, 64, 71, 72, 76, 71, 64, 60, 53, 60, 67, 69, 72, 67, 60, 55],
};
type Track = keyof typeof scores | 'off';

function readChoice(): Track {
  try {
    const saved = localStorage.getItem('valorost.music');
    if (saved && Object.hasOwn(scores, saved)) return saved as Track;
  } catch { /* The preference can also live in memory. */ }
  return 'off';
}

export function useFocusMusic(playing: boolean) {
  const [track, setTrack] = useState<Track>(readChoice);
  const [volume, setVolume] = useState(30);
  const [error, setError] = useState(false);
  const output = useRef<GainNode | null>(null);
  const context = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (track === 'off') return;
    // Unlock Web Audio during a gesture, including starts from the mini timer.
    function enable() {
      try {
        const audio = context.current ??= new AudioContext();
        void audio.resume().then(() => setError(false)).catch(() => setError(true));
      } catch { setError(true); }
    }
    document.addEventListener('click', enable, true);
    document.addEventListener('keydown', enable, true);
    return () => {
      document.removeEventListener('click', enable, true);
      document.removeEventListener('keydown', enable, true);
    };
  }, [track]);

  useEffect(() => () => { void context.current?.close(); context.current = null; }, []);
  useEffect(() => {
    if (!playing || track === 'off') return;
    let audio: AudioContext;
    try {
      audio = context.current ??= new AudioContext();
    } catch {
      setError(true);
      return;
    }
    const gain = audio.createGain();
    output.current = gain;
    gain.gain.value = 0;
    gain.connect(audio.destination);
    const notes = scores[track];
    const beat = track === 'night' ? 2.4 : track === 'river' ? 1.15 : 1.7;
    // A looping, locally synthesized score stays in time when the browser throttles timers.
    const sampleRate = 22050;
    const length = Math.round(sampleRate * beat * notes.length);
    const buffer = audio.createBuffer(1, length, sampleRate);
    const samples = buffer.getChannelData(0);
    notes.forEach((midi, step) => {
      const start = Math.round(step * beat * sampleRate);
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      const attack = track === 'night' ? 0.6 : 0.08;
      for (let i = 0; i < sampleRate * 6; i++) {
        const t = i / sampleRate;
        const phase = 2 * Math.PI * frequency * t;
        const envelope = Math.min(1, t / attack, 6 - t) * Math.exp(-t * 0.8);
        const tone = Math.sin(phase) + 0.12 * Math.sin(2 * phase) + (step % 4 === 0 ? 0.5 * Math.sin(phase / 2) : 0);
        samples[(start + i) % length] += tone * envelope * 0.25;
      }
    });
    const loop = audio.createBufferSource();
    loop.buffer = buffer;
    loop.loop = true;
    loop.connect(gain);
    loop.start();
    void audio.resume().catch(() => setError(true));
    return () => {
      loop.stop();
      loop.disconnect();
      gain.disconnect();
      output.current = null;
    };
  }, [playing, track]);
  useEffect(() => {
    const node = output.current;
    if (node) node.gain.setTargetAtTime(volume / 100, node.context.currentTime, 0.03);
  }, [volume, playing, track]);
  return {track, volume, setVolume, error, choose(value: string) {
    if (value !== 'off' && !Object.hasOwn(scores, value)) return;
    setTrack(value as Track);
    setError(false);
    try { localStorage.setItem('valorost.music', value); } catch { /* In-memory only. */ }
  }};
}
