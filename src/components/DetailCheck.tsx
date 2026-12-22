import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bookmark, BookmarkCheck, ChevronDown, Download, ScanSearch } from 'lucide-react';
import { compareLimits, detailArea, readDetails, suggestedSample, threshold, type ComparisonInput, type DetailArea, type Sample } from '../detailSamples';
import { favoriteLimit, saveLimit } from '../preferences';
import { formatBytes } from '../utils';
import { toast } from '../toast';

function Preview({ pixels, reference, label }: {
  pixels: ImageData; reference?: ImageData; label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    if (!reference) {
      ctx.putImageData(pixels, 0, 0);
      return;
    }
    const diff = ctx.createImageData(pixels.width, pixels.height);
    for (let i = 0; i < diff.data.length; i += 4) {
      let distance = 0;
      for (let c = i; c < i + 3; c++) distance = Math.max(distance, Math.abs(reference.data[c] - pixels.data[c]));
      const heat = distance === 0 ? 0 : Math.min(1, Math.pow(distance / 18, 0.62));
      diff.data[i] = Math.round(18 + heat * 237);
      diff.data[i+1] = Math.round(23 + heat * 179);
      diff.data[i+2] = Math.round(48 + heat * 22);
      diff.data[i+3] = 255;
    }
    ctx.putImageData(diff, 0, 0);
  }, [pixels, reference]);
  return <canvas ref={canvas} aria-label={label} width={pixels.width} height={pixels.height}
    style={{ width: pixels.width * 2, height: pixels.height * 2 }} />;
}

type Props = ComparisonInput & {
  activeBytes: number;
  activeUrl: string;
  onSelect: (sample: Sample) => void;
  children: ReactNode;
};

const points = [{ x: .5, y: .5 }, { x: .25, y: .35 }, { x: .7, y: .42 }, { x: .6, y: .76 }];
type Versions = Awaited<ReturnType<typeof compareLimits>>;

function Analysis({ file, output, targetBytes, format, activeBytes, activeUrl, onSelect, data, setData }:
  Props & { data?: Versions; setData: (value: Versions) => void }) {
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(false);
  const [favorite, setFavorite] = useState<number | undefined>(favoriteLimit);
  const [map, setMap] = useState(false);
  const [point, setPoint] = useState(points[0]);
  const [width, setWidth] = useState(72);
  const tile = useRef<HTMLSpanElement>(null);
  const [detail, setDetail] = useState<{ area: DetailArea; regions: ImageData[] }>();
  const area = useMemo(() => data && detailArea(point, data.width, data.height, width), [data, point, width]);
  const regions = detail?.regions;
  const updating = detail?.area !== area;

  useEffect(() => {
    if (!tile.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(1, Math.floor(entry.contentRect.width / 2))));
    observer.observe(tile.current);
    return () => observer.disconnect();
  }, [data]);

  useEffect(() => {
    if (!area || !data) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      readDetails(file, data, area, controller.signal)
        .then(regions => { if (!controller.signal.aborted) setDetail({ area, regions }); })
        .catch(() => { if (!controller.signal.aborted) setError(true); });
    }, 80);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [file, data, area]);
  useEffect(() => {
    if (data) return;
    const controller = new AbortController();
    const { signal } = controller;
    compareLimits({ file, output, targetBytes, format }, signal, setProgress)
      .then(result => { if (!signal.aborted) setData(result); })
      .catch(() => { if (!signal.aborted) setError(true); });
    return () => controller.abort();
  }, [file, output, targetBytes, format, data, setData]);
  const pick = data && suggestedSample(data.samples);
  const current = data?.samples.find(s => s.kb * 1000 === activeBytes);
  if (error) return <p role="alert">Couldn’t compare the previews. Your current export is still available.</p>;
  if (!data || !area) return <div className="pb-analysis">
    <div className="pb-focus-stage"><img src={activeUrl} alt="Current export" /></div>
    <p className="pb-analysis-status" role="status">
      {progress ? 'Checking ' + progress + ' KB…' : 'Reading the original…'} Close to cancel.
    </p>
  </div>;
  const pinned = favorite === current?.kb;

  return <div className="pb-analysis">
    <div className="pb-focus-stage">
      <button type="button" className="pb-focus" aria-label="Choose detail on image" aria-describedby="focus-help"
        onClick={event => {
          if (!event.detail) { setPoint(points[0]); return; }
          const box = event.currentTarget.getBoundingClientRect();
          setPoint({ x: (event.clientX - box.x) / box.width, y: (event.clientY - box.y) / box.height });
        }}
        onKeyDown={event => {
          const step = event.shiftKey ? .1 : .02;
          const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
          const dy = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0;
          if (!dx && !dy) return;
          event.preventDefault();
          setPoint({ x: Math.min(1, Math.max(0, point.x + dx)), y: Math.min(1, Math.max(0, point.y + dy)) });
        }}>
        <img src={activeUrl} alt="" draggable={false} />
        <span style={{ left: area.x / data.width * 100 + '%', top: area.y / data.height * 100 + '%',
          width: area.width / data.width * 100 + '%', height: area.height / data.height * 100 + '%' }} />
      </button>
    </div>
    <div className="pb-between">
      <span id="focus-help">2× · Tap image<span className="pb-hint-extra"> or use arrow keys</span></span>
      <button type="button" onClick={() => setPoint(points[(points.indexOf(point) + 1) % points.length])}>Next detail</button>
      <button type="button" aria-pressed={map} onClick={() => setMap(!map)}>Changes</button>
    </div>
    <div className="pb-versions" role="group" aria-label="Compare size limits" aria-busy={updating}>
      {data.samples.map((s, i) =>
        <button type="button" key={s.kb} aria-pressed={s === current} onClick={() => onSelect(s)}>
          <strong>{s.kb} KB</strong>
          <span className="pb-region" ref={i === 0 ? tile : undefined}>
            {regions && <Preview pixels={regions[i+1]} reference={map ? regions[0] : undefined}
              label={map && s === current ? 'Changes' : s.kb + ' KB ' + (map ? 'changes' : 'detail')} />}
          </span>
          <b>{formatBytes(s.file.size)}</b>
          <span>{s.file.size > s.kb * 1000 ? 'Over limit' : !Number.isFinite(s.score) ? 'Match' : s.score.toFixed(1) + ' dB'}</span>
        </button>)}
    </div>
    <p role="status">{map ? 'Gold highlights larger color changes. ' : ''}
      {pick ? <><strong>{pick.kb} KB</strong> gives the smallest file meeting the {threshold} dB guide and its limit.</>
        : <>No version meets both its limit and the {threshold} dB guide.</>}
      {' '}PSNR uses previews up to 640 px on white.</p>
    {current ? (
      <div className="pb-detail-actions">
        <button type="button" className="pb-work-link" aria-pressed={pinned} onClick={() => {
          const value = pinned ? undefined : current.kb;
          if (!saveLimit(value)) { toast.error('Unable to save a default in this browser.'); return; }
          setFavorite(value);
          toast.success(value ? 'Default limit saved for Home and Target Size' : 'Default limit removed');
        }}>{pinned ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}{pinned ? 'Default limit' : 'Set as default'}</button>
        <a className="pb-work-link" href={activeUrl} download={current.file.name}><Download size={15} /> Save {current.kb} KB version</a>
      </div>
    ) : <p>Choose a preview to switch from your {activeBytes / 1000} KB export.</p>}
  </div>;
}

export default function DetailCheck(props: Props) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Versions>();
  return <>
    {!open && props.children}
    <section className="pb-detail">
      <button type="button" className="pb-detail-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ScanSearch size={17} /> Detail check <span>25–200 KB</span><ChevronDown size={16} />
      </button>
      {open && <Analysis {...props} data={data} setData={setData} />}
    </section>
  </>;
}
