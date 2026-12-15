import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MousePointer2, MoveHorizontal } from 'lucide-react';
import rawCatalog from './catalog.json';
import { withBase } from './assets.js';
import zones from './cabinZones.json';
import Films from './Films.jsx';
import Order from './Order.jsx';
import fx from './fx.json';
import { LangContext, UI, translator } from './i18n.js';

const catalog = withBase(rawCatalog);
const CabinViewer = lazy(() => import('./CabinViewer.jsx'));

// BYD doesn't sell cars in the US: dollar prices are BYD UK's prices converted at the ECB rate (scripts/fx_rate.py)
const pounds = (n) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(n);
const dollars = (gbp) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Math.round((gbp * fx.rate) / 10) * 10);
const birrAmount = (gbp) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round((gbp * fx.etb) / 1000) * 1000);
const longDate = (iso, locale) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
const LANGS = [['en', 'English'], ['am', 'አማርኛ']];
const startLang = () => { try { return localStorage.getItem('byd-lang') || (navigator.language?.startsWith('am') ? 'am' : 'en'); } catch { return 'en'; } };
const RING = ['Front', 'Front ¾', 'Side', 'Rear']; // walking around the car
const FILTERS = ['all', 'electric', 'hybrid'];
// the cabin walk-through runs front to back (zone names live in i18n.js)
const zoneOf = (src) => zones[src.replace(/^.*?\/cars\//, '').replace(/\.webp$/, '')] ?? 3;
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Paint colour drives the whole showroom; keep text readable on any paint.
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const mix = (hex, to, t) => '#' + rgb(hex).map((c) => Math.round(c + (to - c) * t).toString(16).padStart(2, '0')).join('');
function paintTheme(hex = '#8a9196') {
  const L = luminance(hex);
  const field = L > 0.12 && L <= 0.2 ? mix(hex, 0, 0.2) : L > 0.2 && L < 0.32 ? mix(hex, 255, 0.22) : hex;
  return luminance(field) > 0.2 ? { '--paint': field, '--on': '#15232E', '--on-soft': 'rgba(21,35,46,.68)', '--veil': 'rgba(255,255,255,.34)', '--rule': 'rgba(21,35,46,.16)' }
    : { '--paint': field, '--on': '#F6F7F7', '--on-soft': 'rgba(246,247,247,.72)', '--veil': 'rgba(255,255,255,.1)', '--rule': 'rgba(246,247,247,.2)' };
}

function Swatch({ image, hex, label, selected, onSelect, sub }) {
  return (
    <button type="button" role="radio" aria-checked={selected} className="swatch" onClick={onSelect} title={label}>
      <span className="swatch-chip" style={{ backgroundColor: hex, backgroundImage: image ? `url(${image})` : undefined }} />
      <span className="sr-only">{label}{sub ? `, ${sub}` : ''}</span>
    </button>
  );
}

export default function App() {
  const models = catalog.models;
  const [lang, setLang] = useState(startLang);
  const t = UI[lang], tx = translator(lang);
  const usd = (gbp) => (gbp == null ? t.priceOnRequest : dollars(gbp));
  const birr = (gbp) => (gbp == null ? '' : t.etb(birrAmount(gbp)));
  const fxDate = longDate(fx.date, t.locale);
  const [filter, setFilter] = useState('all');
  const [modelId, setModelId] = useState(models.some((m) => m.id === 'sealion-7') ? 'sealion-7' : models[0].id);
  const [trimIdx, setTrimIdx] = useState(0);
  const [colorName, setColorName] = useState(null);
  const [interiorIdx, setInteriorIdx] = useState(0);
  const [mode, setMode] = useState('outside');
  const [angle, setAngle] = useState('Front ¾');
  const [shot, setShot] = useState(0);
  const [cabinGo, setCabinGo] = useState({ i: 0, n: 0 }); // explicit jumps: dots, arrows, keys
  const goStop = (i) => setCabinGo((g) => ({ i, n: g.n + 1 }));
  const [turned, setTurned] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const drag = useRef(null);
  const showroom = useRef(null);

  const model = models.find((m) => m.id === modelId);
  const trim = model.trims[Math.min(trimIdx, model.trims.length - 1)];
  const color = trim.colors.find((c) => c.name === colorName) ?? trim.colors[0];
  const interior = trim.interiors[Math.min(interiorIdx, trim.interiors.length - 1)];
  // cabin stops: the interior trim's photos, then BYD's close-ups of named features
  const stops = [...(interior?.shots ?? []).map((src) => ({ src, zone: zoneOf(src), caption: t.zoneCaption(t.zones[zoneOf(src)], tx(interior.name)) })),
    ...model.details.map((d) => ({ src: d.image, zone: zoneOf(d.image), caption: tx(d.title) }))]
    .filter((x) => x.zone > 0)
    .sort((a, b) => a.zone - b.zone); // stable: keeps BYD's order within each part of the cabin
  const ring = [...RING.filter((l) => color.labels.includes(l)), ...color.labels.filter((l) => !RING.includes(l))];
  const current = ring.includes(angle) ? angle : ring[0];
  const total = trim.price == null ? null : trim.price + (color.premium || 0);
  const shown = models.filter((m) => filter === 'all' || m.powertrain === filter);

  useEffect(() => { document.title = t.title(model.name); }, [model.name, t]);
  useEffect(() => {
    document.documentElement.lang = lang === 'am' ? 'am' : 'en-GB';
    try { localStorage.setItem('byd-lang', lang); } catch { /* private mode: still switches, just not remembered */ }
  }, [lang]);

  const choose = (id) => {
    setModelId(id); setTrimIdx(0); setColorName(null); setInteriorIdx(0); setMode('outside'); setAngle('Front ¾'); setShot(0);
    showroom.current?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  };
  const step = (d) => {
    if (mode === 'inside') goStop(Math.max(0, Math.min(stops.length - 1, shot + d))); // no wrap: the walk has a start and an end
    else setAngle(ring[(ring.indexOf(current) + d + ring.length) % ring.length]);
    setTurned(true);
  };
  const stage = {
    onPointerDown: (e) => {
      if (mode === 'inside' || e.target.closest('button')) return; // the 3D cabin handles its own looking around
      drag.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e) => {
      if (drag.current == null) return;
      const dx = e.clientX - drag.current;
      if (Math.abs(dx) > 56) { step(dx < 0 ? 1 : -1); drag.current = e.clientX; }
    },
    onPointerUp: () => { drag.current = null; },
    onPointerCancel: () => { drag.current = null; },
    onKeyDown: (e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); },
  };

  return (
    <LangContext.Provider value={{ lang, t, tx }}>
    <div className="page">
      <header className="masthead">
        <a className="wordmark" href="#showroom" aria-label={t.home}>BYD<span>{t.showroom}</span></a>
        <div className="filters" role="radiogroup" aria-label={t.filterModels}>
          {FILTERS.map((key) => (
            <button key={key} type="button" role="radio" aria-checked={filter === key} className="filter" onClick={() => setFilter(key)}>{t.filters[key]}</button>
          ))}
        </div>
        <div className="lang" role="radiogroup" aria-label={t.language}>
          {LANGS.map(([code, name]) => (
            <button key={code} type="button" role="radio" lang={code} aria-checked={lang === code} className="lang-option" onClick={() => setLang(code)}>{name}</button>
          ))}
        </div>
      </header>

      <nav className="rail" aria-label={t.chooseModel}>
        {shown.map((m) => (
          <button key={m.id} type="button" className="rail-car" aria-current={m.id === model.id} onClick={() => choose(m.id)}>
            <span className="rail-plate"><img src={m.trims[0].colors[0].views[0]} alt="" loading="lazy" /></span>
            <span className="rail-name">{m.name}</span>
            <span className="rail-price">{t.from(usd(m.priceFrom))}</span>
            <span className="rail-birr">{birr(m.priceFrom)}</span>
          </button>
        ))}
      </nav>

      <main id="showroom" ref={showroom} className="showroom" style={paintTheme(color.hex)}>
        <div className="showroom-grid">
          <section className="stage-wrap" aria-label={t.photos(model.name)}>
            <div className={`stage ${mode}`} tabIndex={0} aria-roledescription="turntable"
              aria-label={mode === 'inside' ? t.stageInside(model.name, shot + 1, stops.length, stops[shot]?.caption) : t.stageOutside(model.name, tx(color.name), t.views[current] ?? current)}
              {...stage}>
              {mode === 'outside'
                ? color.views.map((src, i) => (
                  <img key={src} src={src} className={color.labels[i] === current ? 'frame on' : 'frame'} alt={color.labels[i] === current ? t.photoAlt(model.name, tx(color.name), t.views[current] ?? current) : ''} draggable="false" />
                ))
                : (
                  <Suspense fallback={<img src={stops[shot]?.src} className="frame cabin on" alt="" />}>
                    <CabinViewer stops={stops} go={cabinGo} onIndex={(i) => { setShot(i); setTurned(true); }} />
                  </Suspense>
                )}
              {mode === 'inside' && (
                <div className="cabin-ui">
                  <p className="cabin-caption">{stops[shot]?.caption}</p>
                  <div className="cabin-dots" role="radiogroup" aria-label={t.cabinStops}>
                    {stops.map((x, i) => (
                      <button key={x.src} type="button" role="radio" aria-checked={i === shot} aria-label={t.stop(i + 1, x.caption)} className="cabin-dot" onClick={() => goStop(i)} />
                    ))}
                  </div>
                </div>
              )}
              {!turned && (mode === 'inside'
                ? <span className="drag-hint" aria-hidden="true"><MousePointer2 size={15} /> {t.cabinHint}</span>
                : <span className="drag-hint" aria-hidden="true"><MoveHorizontal size={16} /> {t.dragToTurn}</span>)}
              <button type="button" className="nudge prev" aria-label={t.previousView} onClick={() => step(-1)}><ChevronLeft size={20} /></button>
              <button type="button" className="nudge next" aria-label={t.nextView} onClick={() => step(1)}><ChevronRight size={20} /></button>
            </div>
            <div className="angles" role="radiogroup" aria-label={t.view}>
              {ring.map((l) => (
                <button key={l} type="button" role="radio" aria-checked={mode === 'outside' && current === l} className="angle" onClick={() => { setMode('outside'); setAngle(l); }}>{t.views[l] ?? l}</button>
              ))}
              {stops.length > 0 && (
                <button type="button" role="radio" aria-checked={mode === 'inside'} className="angle" onClick={() => { setMode('inside'); setShot(0); goStop(0); }}>{t.inside}</button>
              )}
            </div>
          </section>

          <aside className="panel" aria-label={t.configure}>
            <p className={`powertrain ${model.powertrain}`}>{t.powertrain[model.powertrain]}</p>
            <h1 className="model-name">{model.name}</h1>
            {model.tagline && <p className="tagline">{tx(model.tagline)}</p>}

            <fieldset className="group">
              <legend>{t.version}</legend>
              <div className="versions" role="radiogroup" aria-label={t.version}>
                {model.trims.map((t, i) => (
                  <button key={t.name} type="button" role="radio" aria-checked={t === trim} className="version" onClick={() => setTrimIdx(i)}>
                    <span>{t.name}</span><span className="version-price">{usd(t.price)}<small>{birr(t.price)}</small></span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="group">
              <legend>{t.paint} <span className="picked">{tx(color.name)}{color.premium ? `, +${usd(color.premium)} (+${birr(color.premium)})` : `, ${t.included}`}</span></legend>
              <div className="swatches" role="radiogroup" aria-label={t.paint}>
                {trim.colors.map((c) => (
                  <Swatch key={c.name} image={c.swatch} hex={c.hex} label={tx(c.name)} sub={c.premium ? `+${usd(c.premium)}` : t.included} selected={c === color} onSelect={() => setColorName(c.name)} />
                ))}
              </div>
            </fieldset>

            {trim.interiors.length > 0 && (
              <fieldset className="group">
                <legend>{t.interior} <span className="picked">{tx(interior.name)}</span></legend>
                <div className="swatches" role="radiogroup" aria-label={t.interior}>
                  {trim.interiors.map((it, i) => (
                    <Swatch key={it.name} image={it.swatch} hex="#5b5f63" label={tx(it.name)} selected={it === interior}
                      onSelect={() => { setInteriorIdx(i); setMode('inside'); setShot(0); goStop(0); }} />
                  ))}
                </div>
              </fieldset>
            )}

            <div className="total">
              <p>{t.yours(model.name)}</p>
              <p className="total-price">{usd(total)}</p>
              <p className="total-birr">{birr(total)}</p>
              <p className="fine">{t.converted(pounds(total), fx.rate, fx.etb, fxDate)}</p>
            </div>
            <button type="button" className="order-cta" onClick={() => setOrdering(true)}>{t.order.cta}</button>
          </aside>
        </div>

        <section className="plate" aria-label={t.priceAndSpec(model.name)}>
          <div className="plate-head">
            <p className="plate-brand">BYD</p>
            <p className="plate-name">{model.name}</p>
            <p className="plate-price"><span>{t.plateFrom}</span> {usd(model.priceFrom)}</p>
            <p className="plate-birr">{birr(model.priceFrom)}</p>
            <p className="plate-sub">{t.plateUk(pounds(model.priceFrom))}</p>
          </div>
          <dl className="specs">
            {model.stats.map((s) => (
              <div key={s.label + s.value} className="spec">
                <dt>{tx(s.label)}</dt>
                <dd>{[tx(s.prefix), s.value].filter(Boolean).join(' ')}{s.unit ? (s.unit === '"' ? '"' : ` ${tx(s.unit)}`) : ''}</dd>
              </div>
            ))}
          </dl>
          {trim.highlights.length > 0 && (
            <div className="highlights">
              <p className="highlights-title">{t.inTrim(trim.name)}</p>
              <ul>{trim.highlights.map((h) => <li key={h}>{tx(h)}</li>)}</ul>
            </div>
          )}
        </section>
      </main>

      <Films model={model} />

      <Order open={ordering} onClose={() => setOrdering(false)} model={model} trim={trim} color={color} interior={interior}
        total={total} usd={usd} birr={birr} pounds={pounds} photo={color.views[0]} />

      {model.details.length > 0 && (
        <section className="inside" aria-labelledby="inside-title">
          <div className="inside-head">
            <h2 id="inside-title">{t.insideTitle(model.name)}</h2>
            {model.story.interior?.text && <p>{tx(model.story.interior.text)}</p>}
          </div>
          <div className={model.details.length === 1 ? 'details solo' : 'details'}>
            {model.details.map((d) => (
              <article key={d.image} className="detail">
                <img src={d.image} alt="" loading="lazy" />
                <h3>{tx(d.title)}</h3>
                {d.text && <p>{tx(d.text)}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

    </div>
    </LangContext.Provider>
  );
}
