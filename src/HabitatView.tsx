import { useEffect, useRef, useState } from 'react';
import { Crosshair, EyeOff, Home, Maximize2, Minus, Plus, Volume2, VolumeX } from 'lucide-react';
import { createHabitat, type CameraMode, type Work } from './habitat';
import type { HabitatObject, State } from '../shared/domain';
import { expressionFor } from '../shared/expression';
import { rooms } from '../shared/house';
import { regions, type RegionId } from '../shared/regions';
import { drawRegion } from './world/regionArt';
import { drawMap } from './world/mapArt';
import { useMemo } from 'react';
import { conditionLabel, feltTemperature, periodLabel, periodOf, seasonLabel, seasonOf, weatherAt } from '../shared/world';
import { AmbientAudio, loadVolumes, type Volumes } from './habitat/audio';

const vmOf = (s: State | null) => (s ? (s.paused ? s.virtualMinutes : s.virtualMinutes + ((Date.now() - s.updatedAt) / 60000) * s.multiplier) : 9 * 60);

export default function HabitatView({
  state,
  works = {},
  onSelect,
  onRabbit,
  onWorld,
}: {
  state: State | null;
  works?: Record<string, Work>;
  onSelect: (o: HabitatObject) => void;
  onRabbit?: () => void;
  onWorld?: () => void;
}) {
  const shell = useRef<HTMLDivElement>(null);
  const parent = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof createHabitat> | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const rabbit = useRef(onRabbit);
  rabbit.current = onRabbit;
  const audio = useRef<AmbientAudio | null>(null);
  const [mode, setMode] = useState<CameraMode>('geral');
  const [sound, setSound] = useState(false);
  const [soundPanel, setSoundPanel] = useState(false);
  const [volumes, setVolumes] = useState<Volumes>(loadVolumes);
  const [immersive, setImmersive] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [clock, setClock] = useState(() => vmOf(state));
  useEffect(() => {
    if (!parent.current) return;
    const instance = createHabitat(parent.current, { onSelect: (o) => select.current(o), onRabbit: () => rabbit.current?.(), onMode: setMode });
    engine.current = instance;
    return () => {
      engine.current = null;
      instance.game.destroy(true);
      audio.current?.close();
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    engine.current?.scene.apply(state, works);
  }, [state, works]);
  // On a phone the whole house is tiny: start by following her (the observer can switch to the house view).
  const followed = useRef(false);
  useEffect(() => {
    if (followed.current || !state || !engine.current || window.innerWidth > 640) return;
    followed.current = true;
    setTimeout(() => engine.current?.scene.setMode('acompanhar'), 600);
  }, [state]);
  useEffect(() => {
    const t = setInterval(() => setClock(vmOf(state)), 10000);
    setClock(vmOf(state));
    return () => clearInterval(t);
  }, [state]);
  // Her own composition sounds when she plays it (and only if sound is on).
  const played = useRef('');
  useEffect(() => {
    if (!state || state.activity.kind !== 'tocar' || state.activity.until <= state.virtualMinutes || !audio.current) return;
    const key = state.activity.target + state.activity.until;
    const music = Object.values(works).find((w) => w.artifact.format === 'musica');
    if (played.current === key || !music || music.artifact.format !== 'musica') return;
    played.current = key;
    audio.current.playMusic(music.artifact.notes, music.artifact.tempo);
  }, [state, works]);
  // Immersive mode: fullscreen, controls hide until the pointer moves.
  useEffect(() => {
    if (!immersive) { setChrome(true); return; }
    let t = window.setTimeout(() => setChrome(false), 2500);
    const wake = () => { setChrome(true); clearTimeout(t); t = window.setTimeout(() => setChrome(false), 2500); };
    window.addEventListener('pointermove', wake);
    const exit = () => { if (!document.fullscreenElement) setImmersive(false); };
    document.addEventListener('fullscreenchange', exit);
    return () => { clearTimeout(t); window.removeEventListener('pointermove', wake); document.removeEventListener('fullscreenchange', exit); };
  }, [immersive]);
  async function toggleSound() {
    if (sound) { audio.current?.close(); audio.current = null; setSound(false); if (engine.current) engine.current.scene.audio = undefined; return; }
    const a = new AmbientAudio(volumes);
    await a.resume();
    audio.current = a;
    if (engine.current) engine.current.scene.audio = a;
    setSound(true);
    setSoundPanel(true);
  }
  function setVolume(k: keyof Volumes, v: number) {
    const next = { ...volumes, [k]: v };
    setVolumes(next);
    audio.current?.setVolumes(next);
  }
  async function fullscreen(imm = false) {
    if (document.fullscreenElement) { await document.exitFullscreen(); setImmersive(false); return; }
    await shell.current?.requestFullscreen?.().catch(() => undefined);
    setImmersive(imm);
  }
  const w = weatherAt(clock);
  const caption = `${periodLabel[periodOf(clock)]} · ${seasonLabel[seasonOf(clock)]} · ${conditionLabel[w.condition]} · ${feltTemperature(w.temp)}`;
  const scene = engine.current?.scene;
  // Away from home (01/12): the house is shown empty, with where she is.
  const traveling = !!state && state.activity.kind === 'viajar' && state.activity.until > clock && !!state.world?.travel;
  const region = (state?.world?.region as RegionId | undefined) ?? 'casa';
  const awayMode = !!state && (traveling || region !== 'casa');
  const name = state?.identity.name ?? 'Ela';
  const awayLabel = !state ? '' : traveling ? `${name} está a caminho de ${regions[state.world!.travel!.to as RegionId].label}` : `${name} está em ${regions[region].label}`;
  const fur = state?.identity.traits.aparencia?.value?.match(/^#[0-9a-fA-F]{6}$/) ? state.identity.traits.aparencia.value : '#ece4f1';
  const spot = state && state.activity.target.startsWith(region + ':') ? state.activity.target.split(':')[1] : null;
  // Where she is, drawn in place of the empty house (the observer can still look at the house).
  const awayArt = useMemo(() => {
    if (!state || !awayMode) return null;
    if (traveling && state.world?.travel) return drawMap(state.world, clock, (clock - state.world.travel.departed) / Math.max(1, state.world.travel.arrives - state.world.travel.departed));
    return drawRegion(region, { vm: clock, rabbitAt: spot ?? regions[region].features[0]?.id, fur, sleeping: state.activity.kind === 'dormir', structures: (state.world?.structures ?? []).filter((x) => x.regiao === region && x.status !== 'abandonada').map((x) => ({ ...x, total: 3 })) }).canvas;
  }, [awayMode, traveling, region, spot, fur, Math.floor(clock / 5), state?.activity.kind]);
  const [showHouse, setShowHouse] = useState(false);
  useEffect(() => { if (!awayMode) setShowHouse(false); }, [awayMode]);
  const awayRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = awayRef.current;
    if (!c || !awayArt) return;
    c.width = awayArt.width; c.height = awayArt.height;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(awayArt, 0, 0);
  }, [awayArt, showHouse]);
  return (
    <div className={`habitat-shell${immersive ? ' immersive' : ''}${chrome ? '' : ' chrome-hidden'}`} ref={shell}>
      <div
        className="phaser-host"
        ref={parent}
        role="img"
        aria-label={
          state
            ? `Casa do coelho ${state.identity.name ?? 'sem nome'}. Atividade registrada: ${state.activity.kind}. Expressão: ${expressionFor(state).label.toLowerCase()} (${expressionFor(state).reason}). Lá fora: ${caption}.`
            : 'Casa isométrica vazia, preparada para o nascimento.'
        }
      />
      <div className="habitat-caption" aria-live="polite">{caption}</div>
      {awayMode && !showHouse ? (
        <div className="habitat-away-stage" role="img" aria-label={awayLabel}>
          <canvas ref={awayRef} />
        </div>
      ) : null}
      {awayMode ? (
        <div className="habitat-away-bar" role="status">
          <span>{awayLabel}</span>
          <button onClick={() => setShowHouse((v) => !v)}>{showHouse ? 'Ver onde ela está' : 'Ver a casa'}</button>
          {onWorld ? <button onClick={onWorld}>Mundo</button> : null}
        </div>
      ) : null}
      <div className="habitat-tools" role="toolbar" aria-label="Câmera e som">
        <button className={mode === 'geral' ? 'on' : ''} onClick={() => scene?.setMode('geral')} title="Ver a casa inteira" aria-label="Ver a casa inteira"><Home size={15} /></button>
        <button className={mode === 'acompanhar' ? 'on' : ''} onClick={() => scene?.setMode('acompanhar')} title="Acompanhar a criatura" aria-label="Acompanhar a criatura" disabled={!state}><Crosshair size={15} /></button>
        <button onClick={() => scene?.zoomBy(1.25)} title="Aproximar" aria-label="Aproximar"><Plus size={15} /></button>
        <button onClick={() => scene?.zoomBy(0.8)} title="Afastar" aria-label="Afastar"><Minus size={15} /></button>
        <select className="wide-only" aria-label="Ir para um cômodo" value="" onChange={(e) => { if (e.target.value) scene?.focusRoom(e.target.value); }}>
          <option value="">Cômodos</option>
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        <button onClick={() => void fullscreen(false)} title="Tela cheia" aria-label="Tela cheia"><Maximize2 size={15} /></button>
        <button className="wide-only" onClick={() => void fullscreen(true)} title="Observação imersiva (sem interface)" aria-label="Observação imersiva"><EyeOff size={15} /></button>
        <button className={sound ? 'on' : ''} onClick={() => void toggleSound()} title={sound ? 'Desligar som' : 'Ligar som ambiente'} aria-label={sound ? 'Desligar som' : 'Ligar som ambiente'}>{sound ? <Volume2 size={15} /> : <VolumeX size={15} />}</button>
      </div>
      {sound && soundPanel ? (
        <div className="sound-panel" role="group" aria-label="Volumes">
          {([['master', 'Geral'], ['ambience', 'Ambiente'], ['sfx', 'Efeitos'], ['music', 'Música']] as [keyof Volumes, string][]).map(([k, label]) => (
            <label key={k}>{label}<input type="range" min={0} max={1} step={0.05} value={volumes[k]} onChange={(e) => setVolume(k, Number(e.target.value))} /></label>
          ))}
          <button className="text-button" onClick={() => setSoundPanel(false)}>Fechar</button>
        </div>
      ) : null}
    </div>
  );
}
