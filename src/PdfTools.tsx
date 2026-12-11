import React, { useState, useRef, useEffect } from 'react';
import ToolShell from './ToolShell';
import StudioDropzone from './components/StudioDropzone';
import { useDocumentTitle } from './useDocumentTitle';
import { formatBytes } from './utils';
import { toast } from './toast';
import { mergePDFs, splitPDF, getPdfPageCount, parsePageRange } from './pdfUtils';
import { haptic } from './usePWA';
import { FileText, Scissors, SlidersHorizontal, Check, ArrowUp, ArrowDown, X } from 'lucide-react';

export default function PdfTools() {
  useDocumentTitle('PDF Studio');

  const [activeTab, setActiveTab] = useState<'merge' | 'split'>('merge');

  // Merge State
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [isMerging, setIsMerging] = useState(false);
  const [mergedPdfUrl, setMergedPdfUrl] = useState<string>('');
  const [mergedSize, setMergedSize] = useState(0);
  const [isMergeDragging, setIsMergeDragging] = useState(false);
  const mergeFileInputRef = useRef<HTMLInputElement>(null);

  // Split State
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitTotalPages, setSplitTotalPages] = useState(0);
  const [pageRange, setPageRange] = useState('');
  const [isSplitting, setIsSplitting] = useState(false);
  const [splitPdfUrl, setSplitPdfUrl] = useState<string>('');
  const [splitSize, setSplitSize] = useState(0);
  const [splitFinalPages, setSplitFinalPages] = useState(0);
  const [isSplitDragging, setIsSplitDragging] = useState(false);
  const splitFileInputRef = useRef<HTMLInputElement>(null);

  // Document Options State (wired into pdfUtils.mergePDFs & splitPDF)
  const [stripMetadata, setStripMetadata] = useState(true);
  const [linearize, setLinearize] = useState(true);
  const [preserveVectors, setPreserveVectors] = useState(true);

  const mergedUrlRef = useRef<string>('');
  const splitUrlRef = useRef<string>('');

  const updateMergedUrl = (next: string) => {
    if (mergedUrlRef.current && mergedUrlRef.current !== next) {
      URL.revokeObjectURL(mergedUrlRef.current);
    }
    mergedUrlRef.current = next;
    setMergedPdfUrl(next);
  };

  const updateSplitUrl = (next: string) => {
    if (splitUrlRef.current && splitUrlRef.current !== next) {
      URL.revokeObjectURL(splitUrlRef.current);
    }
    splitUrlRef.current = next;
    setSplitPdfUrl(next);
  };

  useEffect(() => {
    return () => {
      if (mergedUrlRef.current) URL.revokeObjectURL(mergedUrlRef.current);
      if (splitUrlRef.current) URL.revokeObjectURL(splitUrlRef.current);
    };
  }, []);

  // ─── Merge Handlers ───
  const addMergeFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    const newFiles = list.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (newFiles.length !== list.length) {
      toast.error('Only PDF documents are allowed');
    }
    if (newFiles.length > 0) {
      setMergeFiles((prev) => [...prev, ...newFiles]);
      updateMergedUrl('');
      haptic(10);
    }
  };

  const handleMergeFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addMergeFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleMergeDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsMergeDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addMergeFiles(e.dataTransfer.files);
    }
  };

  const moveMergeFile = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index > 0) {
      const next = [...mergeFiles];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      setMergeFiles(next);
      haptic(8);
    } else if (direction === 'down' && index < mergeFiles.length - 1) {
      const next = [...mergeFiles];
      [next[index + 1], next[index]] = [next[index], next[index + 1]];
      setMergeFiles(next);
      haptic(8);
    }
  };

  const removeMergeFile = (index: number) => {
    setMergeFiles((prev) => prev.filter((_, i) => i !== index));
    haptic(8);
  };

  const mergePdfs = async () => {
    if (mergeFiles.length < 2) {
      toast.error('Queue at least 2 PDF documents to merge');
      return;
    }
    setIsMerging(true);
    try {
      const pdfBytes = await mergePDFs(mergeFiles, {
        stripMetadata,
        linearize,
        preserveVectors,
      });
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
      setMergedSize(blob.size);
      updateMergedUrl(URL.createObjectURL(blob));
      haptic([12, 40, 20]);
      toast.success(`Merged ${mergeFiles.length} PDF documents (${formatBytes(blob.size)})`);
    } catch (err: unknown) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Unable to merge PDF documents');
    } finally {
      setIsMerging(false);
    }
  };

  // ─── Split Handlers ───
  const processSplitFile = async (file: File) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Select a valid PDF document');
      return;
    }
    setSplitFile(file);
    updateSplitUrl('');
    setPageRange('');

    try {
      const pageCount = await getPdfPageCount(file);
      setSplitTotalPages(pageCount);
      setPageRange(`1-${Math.min(5, pageCount)}`);
      haptic(10);
    } catch (err: unknown) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Unable to read PDF document');
      setSplitFile(null);
    }
  };

  const handleSplitFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processSplitFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  const handleSplitDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsSplitDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processSplitFile(e.dataTransfer.files[0]);
    }
  };

  const splitPdf = async () => {
    if (!splitFile || !pageRange) return;
    setIsSplitting(true);

    try {
      const indicesToCopy = parsePageRange(pageRange, splitTotalPages);
      if (indicesToCopy.length === 0) {
        throw new Error('No valid pages specified for extraction');
      }

      const pdfBytes = await splitPDF(splitFile, indicesToCopy, {
        stripMetadata,
        linearize,
        preserveVectors,
      });
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });

      setSplitSize(blob.size);
      setSplitFinalPages(indicesToCopy.length);
      updateSplitUrl(URL.createObjectURL(blob));
      haptic([12, 40, 20]);
      toast.success(`Extracted ${indicesToCopy.length} page${indicesToCopy.length === 1 ? '' : 's'} (${formatBytes(blob.size)})`);
    } catch (err: unknown) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Error extracting pages from PDF');
    } finally {
      setIsSplitting(false);
    }
  };

  const totalMergeBytes = mergeFiles.reduce((acc, f) => acc + f.size, 0);

  // ─── 7-Column Left Interactive Stage ───
  const canvasContent = (
    <div className="w-full h-full flex flex-col justify-center">
      {activeTab === 'merge' ? (
        mergeFiles.length === 0 ? (
          <StudioDropzone
            isDragging={isMergeDragging}
            onDragOver={(e) => {
              e.preventDefault();
              setIsMergeDragging(true);
            }}
            onDragLeave={() => setIsMergeDragging(false)}
            onDrop={handleMergeDrop}
            onClick={() => mergeFileInputRef.current?.click()}
            title="Drop PDF files here to combine them"
            subtitle="Select two or more PDFs to merge them into a single clean document."
            formats={['PDF']}
            footerRightText="Instant • Lossless Vector Copy"
            iconColor="text-[#5268FF]"
            fileInput={
              <input
                ref={mergeFileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                onChange={handleMergeFileInput}
                aria-label="Upload PDF files to merge"
                className="hidden"
              />
            }
          />
        ) : mergedPdfUrl ? (
          <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white/95 dark:bg-[#131726] backdrop-blur-xl p-8 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-20 h-20 rounded-2xl bg-[#00E5FF]/10 dark:bg-[#00E5FF]/15 text-[#5668FF] dark:text-[#00E5FF] border border-[#00E5FF]/25 flex items-center justify-center mb-5 shadow-[0_10px_30px_-5px_rgba(0,229,255,0.22)]">
              <Check className="w-10 h-10" />
            </div>
            <h3 className="text-2xl font-bold text-[#2D325A] dark:text-[#F8FAFC] tracking-tight mb-2">
              Assembly Complete
            </h3>
            <p className="text-sm text-[#5A628A] dark:text-slate-400 max-w-sm mb-6">
              {mergeFiles.length} documents compiled cleanly into a single{' '}
              {preserveVectors ? 'lossless vector PDF' : 'flattened raster PDF'}.
            </p>

            <div className="inline-flex items-center gap-4 px-4 py-2 rounded-xl bg-[#F4F6FA] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] mb-8 font-mono text-xs text-[#5A628A] dark:text-slate-300">
              <span>Source: <strong className="text-[#2D325A] dark:text-white">{formatBytes(totalMergeBytes)}</strong></span>
              <span>•</span>
              <span>Compiled: <strong className="text-[#5668FF] dark:text-[#00E5FF]">{formatBytes(mergedSize)}</strong></span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md">
              <a
                href={mergedPdfUrl}
                download="perfectbyte_assembled.pdf"
                className="w-full py-3.5 px-6 rounded-xl font-bold text-sm text-center transition-all pb-prism-btn"
              >
                Download Assembled PDF
              </a>
              <button
                type="button"
                onClick={() => {
                  setMergeFiles([]);
                  updateMergedUrl('');
                }}
                className="w-full sm:w-auto py-3 px-5 rounded-xl text-xs font-mono font-semibold pb-btn-secondary cursor-pointer"
              >
                Start Over
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white dark:bg-[#131726] backdrop-blur-xl p-5 sm:p-6 flex flex-col justify-between shadow-sm">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#E4E7F2] dark:border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-500 flex items-center justify-center font-mono text-xs font-bold border border-orange-500/20">
                    PDF
                  </div>
                  <div>
                    <h3 className="text-sm font-sans font-bold text-[#2D325A] dark:text-[#F8FAFC]">Assembly Queue</h3>
                    <p className="text-xs font-sans text-[#5A628A] dark:text-slate-400">
                      Drag or shift files to adjust final page sequence
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={mergeFileInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    onChange={handleMergeFileInput}
                    aria-label="Upload additional PDF files"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => mergeFileInputRef.current?.click()}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold pb-btn-secondary flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>+ Add More</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMergeFiles([]);
                      updateMergedUrl('');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold pb-btn-danger cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {mergeFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="group flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#191E32] hover:bg-white dark:hover:bg-[#212842] border border-[#E4E7F2] dark:border-white/[0.08] transition-all shadow-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <span className="w-6 h-6 rounded-md bg-white dark:bg-[#131726] text-[#2D325A] dark:text-[#818EFF] text-xs font-mono font-bold flex items-center justify-center shrink-0 border border-[#E4E7F2] dark:border-white/[0.08]">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#2D325A] dark:text-[#F8FAFC] truncate">
                          {file.name}
                        </p>
                        <p className="text-[10px] font-mono text-[#5A628A] dark:text-slate-400">
                          {formatBytes(file.size)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveMergeFile(idx, 'up')}
                        disabled={idx === 0}
                        aria-label={`Move ${file.name} up`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center pb-chip-idle disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMergeFile(idx, 'down')}
                        disabled={idx === mergeFiles.length - 1}
                        aria-label={`Move ${file.name} down`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center pb-chip-idle disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeMergeFile(idx)}
                        aria-label={`Remove ${file.name}`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center pb-btn-danger ml-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5 font-sans">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{preserveVectors ? '100% Lossless Vector Stream' : 'Flattened Raster Stream'}</span>
              </span>
              <span className="font-mono tabular-nums">{mergeFiles.length} file{mergeFiles.length > 1 ? 's' : ''} queued • {formatBytes(totalMergeBytes)}</span>
            </div>
          </div>
        )
      ) : (
        !splitFile ? (
          <StudioDropzone
            isDragging={isSplitDragging}
            onDragOver={(e) => {
              e.preventDefault();
              setIsSplitDragging(true);
            }}
            onDragLeave={() => setIsSplitDragging(false)}
            onDrop={handleSplitDrop}
            onClick={() => splitFileInputRef.current?.click()}
            title="Drop a PDF to extract pages"
            subtitle="Choose page numbers to create a new, separate PDF file."
            formats={['PDF']}
            footerRightText="Instant • Lossless Vector Copy"
            iconColor="text-[#5268FF]"
            fileInput={
              <input
                ref={splitFileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleSplitFileInput}
                aria-label="Upload PDF file to split"
                className="hidden"
              />
            }
          />
        ) : splitPdfUrl ? (
          <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white/95 dark:bg-[#131726] backdrop-blur-xl p-8 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-20 h-20 rounded-2xl bg-[#00E5FF]/10 dark:bg-[#00E5FF]/15 text-[#5668FF] dark:text-[#00E5FF] border border-[#00E5FF]/25 flex items-center justify-center mb-5 shadow-[0_10px_30px_-5px_rgba(0,229,255,0.22)]">
              <Check className="w-10 h-10" />
            </div>
            <h3 className="text-2xl font-bold text-[#2D325A] dark:text-[#F8FAFC] tracking-tight mb-2">
              Extracted {splitFinalPages} Page{splitFinalPages > 1 ? 's' : ''}
            </h3>
            <p className="text-sm text-[#5A628A] dark:text-slate-400 max-w-sm mb-6">
              {preserveVectors
                ? 'Specified page ranges carved losslessly without re-encoding fonts or vectors.'
                : 'Specified page ranges flattened cleanly into a rasterized PDF.'}
            </p>

            <div className="inline-flex items-center gap-4 px-4 py-2 rounded-xl bg-[#F4F6FA] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] mb-8 font-mono text-xs text-[#5A628A] dark:text-slate-300">
              <span>Source: <strong className="text-[#2D325A] dark:text-white">{splitTotalPages} pgs ({formatBytes(splitFile.size)})</strong></span>
              <span>•</span>
              <span>Extracted: <strong className="text-[#5668FF] dark:text-[#00E5FF]">{formatBytes(splitSize)}</strong></span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md">
              <a
                href={splitPdfUrl}
                download={`extracted_${splitFile.name}`}
                className="w-full py-3.5 px-6 rounded-xl font-bold text-sm text-center transition-all pb-prism-btn"
              >
                Download Extracted PDF
              </a>
              <button
                type="button"
                onClick={() => {
                  setSplitFile(null);
                  updateSplitUrl('');
                  setPageRange('');
                }}
                className="w-full sm:w-auto py-3 px-5 rounded-xl text-xs font-mono font-semibold pb-btn-secondary cursor-pointer"
              >
                Split Another
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full flex-1 min-h-[460px] rounded-2xl border border-[#E4E7F2] dark:border-white/[0.08] bg-white/95 dark:bg-[#131726] backdrop-blur-xl p-6 sm:p-8 flex flex-col justify-between shadow-sm">
            <div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-orange-500/10 text-orange-500 flex items-center justify-center font-bold shrink-0 border border-orange-500/20">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-[#2D325A] dark:text-[#F8FAFC] truncate">
                      {splitFile.name}
                    </h4>
                    <p className="text-xs font-mono text-[#5A628A] dark:text-slate-400">
                      {splitTotalPages} total pages • {formatBytes(splitFile.size)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSplitFile(null);
                    updateSplitUrl('');
                    setPageRange('');
                  }}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold pb-btn-secondary cursor-pointer"
                >
                  Change File
                </button>
              </div>

              <div className="mt-8 space-y-4">
                <div>
                  <label className="text-xs font-mono uppercase tracking-wider text-[#5A628A] dark:text-slate-400 block mb-2 font-semibold">
                    Page Selection Range
                  </label>
                  <input
                    type="text"
                    value={pageRange}
                    onChange={(e) => setPageRange(e.target.value)}
                    placeholder="e.g. 1-3, 5, 7-10"
                    aria-label="Pages to extract (comma-separated or ranges)"
                    className="w-full px-4 py-3 rounded-xl text-base font-mono bg-white dark:bg-[#191E32] text-[#2D325A] dark:text-[#F8FAFC] border border-[#E4E7F2] dark:border-white/[0.08] focus:border-[#5668FF] focus:ring-2 focus:ring-[#5668FF]/20 outline-none transition-all shadow-inner"
                  />
                  <p className="text-xs font-sans text-[#848DB3] dark:text-slate-400 mt-1.5">
                    Enter individual page numbers or ranges separated by commas (valid 1 to{' '}
                    <span className="font-mono tabular-nums">{splitTotalPages}</span>).
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-mono text-[#848DB3] dark:text-slate-400 block mb-2 font-semibold">
                    QUICK PRESETS
                  </span>
                  <div className="flex gap-2 flex-wrap">
                    {[
                      { label: 'First Page Only', val: '1' },
                      { label: `Pages 1-${Math.min(5, splitTotalPages)}`, val: `1-${Math.min(5, splitTotalPages)}` },
                      { label: 'All Pages', val: `1-${splitTotalPages}` },
                    ].map((r) => (
                      <button
                        key={r.label}
                        type="button"
                        onClick={() => {
                          setPageRange(r.val);
                          haptic(8);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer ${
                          pageRange === r.val ? 'pb-chip-active font-bold' : 'pb-chip-idle'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 mt-6 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5 font-sans">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
                <span>{preserveVectors ? 'Lossless Vector Carving' : 'Flattened Raster Carving'}</span>
              </span>
              <span className="font-mono tabular-nums">Max Bounds: Page 1 - {splitTotalPages}</span>
            </div>
          </div>
        )
      )}
    </div>
  );

  // ─── 5-Column Right Inspector Console ───
  const inspectorContent = (
    <div className="space-y-4">
      <div className="p-1 rounded-xl bg-[#F4F6FA] dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] grid grid-cols-2 gap-1 shadow-inner">
        <button
          type="button"
          onClick={() => {
            setActiveTab('merge');
            haptic(10);
          }}
          className={`min-h-[40px] py-2 px-3 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'merge'
              ? 'pb-chip-active font-bold'
              : 'text-[#5A628A] dark:text-slate-300 hover:text-[#2D325A] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.05]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Merge Studio</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('split');
            haptic(10);
          }}
          className={`min-h-[40px] py-2 px-3 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'split'
              ? 'pb-chip-active font-bold'
              : 'text-[#5A628A] dark:text-slate-300 hover:text-[#2D325A] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.05]'
          }`}
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Split &amp; Extract</span>
        </button>
      </div>

      {/* Signature Dusk Navy Jewel PDF Summary Card */}
      <div className="relative overflow-hidden p-5 rounded-2xl pb-jewel-card text-white space-y-3">
        <div className="absolute -top-10 -left-10 w-28 h-28 rounded-full bg-[#00E5FF]/14 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -right-10 w-28 h-28 rounded-full bg-[#FF2E93]/14 blur-2xl pointer-events-none" />

        <span className="relative z-10 text-[10px] font-mono uppercase tracking-wider text-[#C7D4FF] block font-bold">
          SUMMARY
        </span>

        {activeTab === 'merge' ? (
          <div className="relative z-10 space-y-2 text-xs">
            <div className="flex justify-between items-center text-[#94A3B8]">
              <span className="font-sans">Files Selected</span>
              <span className="font-mono tabular-nums font-bold text-white">{mergeFiles.length} files</span>
            </div>
            <div className="flex justify-between items-center text-[#94A3B8]">
              <span className="font-sans">Total Size</span>
              <span className="font-mono tabular-nums font-bold text-[#00E5FF]">{formatBytes(totalMergeBytes)}</span>
            </div>
          </div>
        ) : (
          <div className="relative z-10 space-y-2 text-xs">
            <div className="flex justify-between items-center text-[#94A3B8]">
              <span className="font-sans">Active Document</span>
              <span className="font-mono font-semibold text-white truncate max-w-[140px]">
                {splitFile ? splitFile.name : 'None selected'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#94A3B8]">
              <span className="font-sans">Total Pages</span>
              <span className="font-mono tabular-nums font-semibold text-white">
                {splitFile ? `${splitTotalPages} pages` : '—'}
              </span>
            </div>
            <div className="flex justify-between items-center text-[#94A3B8]">
              <span className="font-sans">Pages to Keep</span>
              <span className="font-mono tabular-nums font-bold text-[#00E5FF]">
                {pageRange || '—'}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-[#131726] border border-[#E4E7F2] dark:border-white/[0.08] space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#2D325A] dark:text-[#F8FAFC] font-bold block">
            DOCUMENT OPTIONS
          </span>
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#5A628A] dark:text-slate-400" />
        </div>

        <div className="space-y-2 text-xs font-sans">
          <button
            type="button"
            onClick={() => { setStripMetadata(!stripMetadata); haptic(8); }}
            className="w-full min-h-[52px] flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] hover:bg-[#F1F4FA] dark:hover:bg-[#212842] transition-colors cursor-pointer"
          >
            <div className="text-left">
              <div className="font-bold text-[#2D325A] dark:text-[#F8FAFC]">Remove Hidden Data</div>
              <div className="text-[11px] text-[#848DB3] dark:text-slate-400">Clears document info &amp; XMP metadata</div>
            </div>
            <span className={`w-8 h-4 rounded-full transition-colors flex items-center p-0.5 shrink-0 ${stripMetadata ? 'pb-prism-bar justify-end' : 'bg-slate-300 dark:bg-white/15 justify-start'}`}>
              <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setLinearize(!linearize); haptic(8); }}
            className="w-full min-h-[52px] flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] hover:bg-[#F1F4FA] dark:hover:bg-[#212842] transition-colors cursor-pointer"
          >
            <div className="text-left">
              <div className="font-bold text-[#2D325A] dark:text-[#F8FAFC]">Compact Object Streams</div>
              <div className="text-[11px] text-[#848DB3] dark:text-slate-400">Compact object streams for faster web opening</div>
            </div>
            <span className={`w-8 h-4 rounded-full transition-colors flex items-center p-0.5 shrink-0 ${linearize ? 'pb-prism-bar justify-end' : 'bg-slate-300 dark:bg-white/15 justify-start'}`}>
              <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setPreserveVectors(!preserveVectors); haptic(8); }}
            className="w-full min-h-[52px] flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#191E32] border border-[#E4E7F2] dark:border-white/[0.08] hover:bg-[#F1F4FA] dark:hover:bg-[#212842] transition-colors cursor-pointer"
          >
            <div className="text-left">
              <div className="font-bold text-[#2D325A] dark:text-[#F8FAFC]">Keep Sharp Text &amp; Fonts</div>
              <div className="text-[11px] text-[#848DB3] dark:text-slate-400">
                {preserveVectors ? 'Vector copy preserves crisp fonts' : 'Flattens & rasterizes pages to JPEG'}
              </div>
            </div>
            <span className={`w-8 h-4 rounded-full transition-colors flex items-center p-0.5 shrink-0 ${preserveVectors ? 'pb-prism-bar justify-end' : 'bg-slate-300 dark:bg-white/15 justify-start'}`}>
              <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
            </span>
          </button>
        </div>
      </div>

      <div className="space-y-2 pt-1">
        {activeTab === 'merge' ? (
          mergedPdfUrl ? (
            <>
              <a
                href={mergedPdfUrl}
                download="perfectbyte_assembled.pdf"
                className="w-full h-12 md:h-11 rounded-xl font-bold text-sm text-center flex items-center justify-center transition-all pb-prism-btn"
              >
                Download Combined PDF
              </a>
              <button
                type="button"
                onClick={() => {
                  setMergeFiles([]);
                  updateMergedUrl('');
                }}
                className="w-full h-11 md:h-10 text-xs font-mono font-semibold rounded-xl pb-btn-secondary text-center cursor-pointer flex items-center justify-center"
              >
                ← Combine More Files
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void mergePdfs()}
              disabled={isMerging || mergeFiles.length < 2}
              className="w-full h-12 md:h-11 rounded-xl font-bold text-sm transition-all pb-prism-btn active:scale-[0.98] disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {isMerging ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  <span>Combining PDFs...</span>
                </>
              ) : (
                <span>Combine {mergeFiles.length > 0 ? `${mergeFiles.length} PDFs` : 'PDFs'}</span>
              )}
            </button>
          )
        ) : splitPdfUrl ? (
          <>
            <a
              href={splitPdfUrl}
              download={`extracted_${splitFile?.name || 'document'}`}
              className="w-full py-4 rounded-xl font-bold text-sm text-center block transition-all pb-prism-btn"
            >
              Download Extracted PDF
            </a>
            <button
              type="button"
              onClick={() => {
                setSplitFile(null);
                updateSplitUrl('');
                setPageRange('');
              }}
              className="w-full h-11 md:h-10 text-xs font-mono font-semibold rounded-xl pb-btn-secondary text-center cursor-pointer flex items-center justify-center"
            >
              ← Split Another PDF
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void splitPdf()}
            disabled={isSplitting || !splitFile || !pageRange}
            className="w-full h-12 md:h-11 rounded-xl font-bold text-sm transition-all pb-prism-btn active:scale-[0.98] disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSplitting ? (
              <>
                <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                <span>Extracting Pages...</span>
              </>
            ) : (
              <span>Extract Pages</span>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <ToolShell
      title="PDF Studio"
      accentColor="bg-[#5268FF]"
      badgeText="Lossless PDF tools"
      canvas={canvasContent}
      inspector={inspectorContent}
    />
  );
}
