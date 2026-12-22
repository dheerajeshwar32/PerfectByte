import { useState, type PointerEvent } from 'react';
import { MoveHorizontal, Search } from 'lucide-react';

interface Props {
  originalUrl: string;
  compressedUrl: string;
  outputLabel?: string;
}

export default function ImageComparison({ originalUrl, compressedUrl, outputLabel = 'Compressed' }: Props) {
  const [backdrop, setBackdrop] = useState('Grid');
  const background = backdrop === 'Grid' ? 'bg-checkerboard' : backdrop === 'White' ? 'bg-white' : 'bg-[#101321]';
  const [position, setPosition] = useState(50);
  const [loupe, setLoupe] = useState(false);
  const [point, setPoint] = useState({ x: 50, y: 50 });
  const [pixels, setPixels] = useState(false);
  const [original, setOriginal] = useState(false);
  const origin = point.x + '% ' + point.y + '%';

  function inspect(event: PointerEvent<HTMLDivElement>) {
    if (!loupe) return;
    const el = event.currentTarget;
    const box = el.getBoundingClientRect();
    const percent = (value: number) => Math.min(100, Math.max(0, value * 100));
    setPoint({
      x: percent((event.clientX - box.left - el.clientLeft) / el.clientWidth),
      y: percent((event.clientY - box.top - el.clientTop) / el.clientHeight),
    });
  }

  return (
    <div className="space-y-3">
      <div className="pb-compare-tools" role="group" aria-label="View image">
        <button aria-pressed={!pixels} onClick={() => setPixels(false)}>Compare</button>
        <button aria-pressed={pixels} onClick={() => setPixels(true)}>1:1 pixels</button>
        {!pixels && (
          <button aria-label="Toggle Magnifier Loupe" aria-pressed={loupe}
            onClick={() => { setLoupe(!loupe); setPoint({ x: 50, y: 50 }); }}>
            <Search size={14} /> 2.5× Loupe
          </button>
        )}
      </div>
      {pixels ? (
        <>
          <div className={'pb-pixels ' + background} tabIndex={0} role="region" aria-label="Scroll to inspect actual pixels">
            <img className="max-w-none m-auto" draggable={false} src={original ? originalUrl : compressedUrl}
              alt={original ? 'Original at actual size' : outputLabel + ' at actual size'} />
          </div>
          <div className="pb-segmented" role="group" aria-label="Pixel view source">
            <button aria-pressed={original} onClick={() => setOriginal(true)}>Original</button>
            <button aria-pressed={!original} onClick={() => setOriginal(false)}>{outputLabel}</button>
          </div>
        </>
      ) : (
        <div onPointerMove={inspect} onPointerDown={inspect}
          className={'pb-comparison relative w-full aspect-[4/3] max-h-[52dvh] overflow-hidden rounded-2xl border border-[var(--hairline-indigo)] select-none ' + background}>
          {/* Clip both images to prevent the export from showing through transparent source pixels. */}
          <img src={compressedUrl} alt={outputLabel + ' output'} draggable={false}
            style={{ clipPath: 'inset(0 0 0 ' + position + '%)' }} />
          <img src={originalUrl} alt="Original input" draggable={false}
            style={{ clipPath: 'inset(0 ' + (100 - position) + '% 0 0)' }} />
          <div className="absolute inset-y-0 w-0.5 bg-gradient-to-b from-[#00E5FF] via-white to-[#FF2E93] shadow-[0_0_12px_#5668ffaa]" style={{ left: position + '%' }}>
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-md grid place-items-center text-[#394dde]">
              <MoveHorizontal size={17} />
            </div>
          </div>
          {loupe && (
            <>
              {/* Scale a copy of the entire preview around the pointer, including its letterbox. */}
              <div className={'absolute inset-0 ' + background} style={{ clipPath: 'circle(62px at ' + origin + ')' }}>
                <img src={point.x > position ? compressedUrl : originalUrl} alt="Magnified loupe" draggable={false}
                  style={{ transformOrigin: origin, transform: 'scale(2.5)' }} />
              </div>
              <div className="absolute w-32 h-32 rounded-full border-2 border-white -translate-x-1/2 -translate-y-1/2 ring-2 ring-[#5668FF]"
                style={{ left: point.x + '%', top: point.y + '%' }} />
            </>
          )}
          <span className="left-3">Original</span>
          <span className="right-3">{outputLabel}</span>
          <input type="range" min={0} max={100} value={position}
            onChange={event => setPosition(Number(event.target.value))}
            aria-label="Before and after comparison slider" aria-valuetext={position + '% original'}
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize touch-pan-y" />
        </div>
      )}
      <div className="pb-backdrops" role="group" aria-label="Preview background">
        <span>Preview background</span>
        {['Grid', 'White', 'Dark'].map(name => (
          <button key={name} type="button" aria-pressed={backdrop === name}
            onClick={() => setBackdrop(name)} aria-label={name + ' preview background'} title={name}>
            <span className={name === 'Grid' ? 'bg-checkerboard' : name === 'White' ? 'bg-white' : 'bg-[#101321]'} />
          </button>
        ))}
      </div>
    </div>
  );
}
