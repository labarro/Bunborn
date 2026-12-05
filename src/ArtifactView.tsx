import { useEffect, useRef, useState } from 'react';
import type { Artifact } from '../shared/domain';
import { PaintingView } from './Painting';
import { closeAudio } from './habitat/audio';
export function ArtifactView({ artifact }: { artifact: Artifact }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (artifact.format !== 'pixels' || !canvas.current) return;
    const ctx = canvas.current.getContext('2d')!;
    artifact.pixels.forEach((row, y) =>
      row.forEach((p, x) => {
        ctx.fillStyle = artifact.palette[p];
        ctx.fillRect(x, y, 1, 1);
      }),
    );
  }, [artifact]);
  if (artifact.format === 'texto') return <p className="artifact-text">{artifact.content}</p>;
  if (artifact.format === 'pixels')
    return (
      <canvas
        aria-label="Pixel art criada pela criatura"
        role="img"
        ref={canvas}
        width={artifact.pixels[0].length}
        height={artifact.pixels.length}
        className="pixel-art"
      />
    );
  if (artifact.format === 'pintura') return <PaintingView artifact={artifact} />;
  if (artifact.format === 'objeto')
    return (
      <svg className="object-art" viewBox="0 0 100 100" role="img" aria-label={artifact.shape}>
        <path
          fill={artifact.color}
          d={
            artifact.shape === 'vaso'
              ? 'M30 20 H70 L65 35 Q85 85 50 85 Q15 85 35 35 Z'
              : artifact.shape === 'quadro'
                ? 'M15 15 H85 V85 H15 Z'
                : 'M50 10 L85 75 L50 90 L15 75 Z'
          }
        />
      </svg>
    );
  return <MusicView artifact={artifact} />;
}

const NOTE_NAMES = ['dó', 'dó#', 'ré', 'ré#', 'mi', 'fá', 'fá#', 'sol', 'sol#', 'lá', 'lá#', 'si'];
const noteName = (p: number) => NOTE_NAMES[p % 12] + (Math.floor(p / 12) - 1);
/**
 * Her composition drawn from its own notes (04/12): a piano roll (time × pitch), its real duration,
 * range and rhythm, and a playhead that follows the sound. Each piece looks like itself, no longer the
 * same decorative bars for every composition.
 */
export function MusicView({ artifact }: { artifact: Extract<Artifact, { format: 'musica' }> }) {
  const audio = useRef<AudioContext | null>(null);
  const started = useRef(0);
  const frame = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(-1);
  const notes = artifact.notes;
  const spb = 60 / artifact.tempo;
  let at = 0;
  const placed = notes.map((n) => { const x = at; at += n.beats; return { ...n, at: x }; });
  const total = at;
  const lo = Math.min(...notes.map((n) => n.pitch)), hi = Math.max(...notes.map((n) => n.pitch));
  const rows = Math.max(6, hi - lo + 3);
  const rhythms = new Set(notes.map((n) => n.beats)).size;
  const stop = () => { cancelAnimationFrame(frame.current); closeAudio(audio.current); audio.current = null; setPlaying(false); setBeat(-1); };
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function play() {
    if (playing) return stop();
    const ctx = new AudioContext();
    audio.current = ctx;
    await ctx.resume();
    const t0 = ctx.currentTime + 0.05;
    started.current = t0;
    for (const n of placed) {
      const t = t0 + n.at * spb, d = n.beats * spb;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 440 * 2 ** ((n.pitch - 69) / 12);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + d);
    }
    setPlaying(true);
    const tickFrame = () => {
      if (audio.current !== ctx) return;
      const b = (ctx.currentTime - started.current) / spb;
      if (b >= total) return stop();
      setBeat(b);
      frame.current = requestAnimationFrame(tickFrame);
    };
    frame.current = requestAnimationFrame(tickFrame);
  }
  const W = 320, H = 96;
  const x = (b: number) => (b / total) * W;
  const y = (p: number) => H - ((p - lo + 1.5) / rows) * H;
  return (
    <div className="music-art">
      <svg className="piano-roll" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Partitura em rolo: ${notes.length} notas de ${noteName(lo)} a ${noteName(hi)}`} preserveAspectRatio="none">
        {Array.from({ length: Math.ceil(total) + 1 }, (_, i) => <line key={i} x1={x(i)} x2={x(i)} y1={0} y2={H} className={i % 4 === 0 ? 'bar' : 'beat'} />)}
        {placed.map((n, i) => <rect key={i} x={x(n.at) + 0.5} y={y(n.pitch) - H / rows / 2} width={Math.max(1.5, x(n.beats) - 1)} height={Math.max(2, H / rows - 1)} rx={1.5} className={beat >= n.at && beat < n.at + n.beats ? 'on' : ''} />)}
        {beat >= 0 && <line x1={x(beat)} x2={x(beat)} y1={0} y2={H} className="head" />}
      </svg>
      <p>
        {notes.length} notas · {artifact.tempo} bpm · {Math.round(total * spb)} s · {noteName(lo)}–{noteName(hi)} · {rhythms} {rhythms === 1 ? 'duração' : 'durações'} diferentes
      </p>
      <button onClick={() => void play()}>{playing ? 'Parar' : 'Ouvir composição'}</button>
    </div>
  );
}
