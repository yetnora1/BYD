import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import rawFilms from './films.json';
import { withBase } from './assets.js';

const films = withBase(rawFilms);
import { useLang } from './i18n.js';

// BYD's section title, unless it only repeats the chapter name ("Interior", "CHARGE")
const useful = (c) => c.title && c.title.toLowerCase() !== c.label.toLowerCase() && !/^[A-Z\s]{1,10}$/.test(c.title);
const time = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// Real BYD footage of the model, exactly as BYD published it (compressed for the web, nothing else).
export default function Films({ model }) {
  const { t, tx } = useLang();
  const clips = films[model.id]?.byd ?? [];
  const reel = clips.map((c, i) => {
    const twin = clips.filter((x) => x.label === c.label).length > 1;
    const label = t.chapters[c.label] ?? c.label;
    return { ...c, name: twin ? `${label} ${clips.slice(0, i + 1).filter((x) => x.label === c.label).length}` : label, caption: useful(c) ? tx(c.title) : t.filmedByByd };
  });
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const section = useRef(null), video = useRef(null), inView = useRef(false);
  const clip = reel[Math.min(active, reel.length - 1)];
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => { setActive(0); }, [model.id]);

  // play while the films are on screen, pause when you scroll away (never autoplays with reduced motion)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      inView.current = e.isIntersecting;
      const v = video.current;
      if (!v) return;
      if (e.isIntersecting && !still) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.45 });
    if (section.current) io.observe(section.current);
    return () => io.disconnect();
  }, [still, reel.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // a newly chosen film starts from the beginning if the films are in view
  useEffect(() => {
    const v = video.current;
    setProgress(0);
    if (v && inView.current && !still) v.play().catch(() => {});
  }, [clip?.src, still]);

  if (!clip) return null; // no real footage published for this model
  const toggle = () => { const v = video.current; if (!v) return; if (v.paused) v.play().catch(() => {}); else v.pause(); };

  return (
    <section ref={section} className="films" aria-labelledby="films-title">
      <div className="films-head">
        <h2 id="films-title">{t.onFilm(model.name)}</h2>
        <p>{clip.caption}</p>
      </div>

      <div className="player">
        <video
          key={clip.src}
          ref={video}
          src={clip.src}
          poster={clip.poster}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
          onClick={toggle}
          aria-label={`${model.name}: ${clip.name}. ${clip.caption}`}
        />
        <div className="player-bar">
          <button type="button" className="player-btn" onClick={toggle} aria-label={playing ? t.pauseFilm : t.playFilm}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <span className="player-track" aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></span>
          <button type="button" className="player-btn" onClick={() => setMuted((m) => !m)} aria-label={muted ? t.soundOn : t.soundOff}>
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </div>

      {reel.length > 1 && (
        <div className="reel" role="radiogroup" aria-label={t.films}>
          {reel.map((c, i) => (
            <button key={c.src} type="button" role="radio" aria-checked={c === clip} className="reel-item" onClick={() => setActive(i)}>
              <span className="reel-thumb">
                <img src={c.poster} alt="" loading="lazy" />
                <span className="reel-time">{time(c.duration)}</span>
              </span>
              <span className="reel-label">{c.name}</span>
            </button>
          ))}
        </div>
      )}
      <p className="films-note">{t.filmNote}</p>
    </section>
  );
}
