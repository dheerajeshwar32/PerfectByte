import { Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import CommandOrbIcon from './components/CommandOrbIcon';
import { useDocumentTitle } from './useDocumentTitle';

const ARCHITECTURE_METRICS = [
  { value: '0 Bytes', label: 'Cloud Telemetry', monoValue: true },
  { value: '100%', label: 'In-Browser WASM', monoValue: true },
  { value: 'TLS 1.3', label: 'Transport Security', monoValue: true },
  { value: 'IndexedDB', label: 'Local-Only Storage', monoValue: false },
] as const;

export default function Privacy() {
  useDocumentTitle('Privacy & Security Policy');

  return (
    <div className="min-h-screen w-full bg-[#F7F8FC] dark:bg-[#080A12] pt-14 md:pt-16 flex flex-col font-sans antialiased transition-colors duration-300">
      <Navbar />

      <main className="w-full max-w-[780px] mx-auto px-[28px] pt-[56px] pb-[80px] flex-1">
        {/* Editorial Header Block */}
        <header>
          <div className="inline-flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] dark:bg-[#30D158] shrink-0" />
            <span
              className="text-[11px] font-semibold tracking-[0.12em] uppercase"
              style={{ color: 'var(--ink-tertiary)' }}
            >
              ZERO-KNOWLEDGE ARCHITECTURE
            </span>
          </div>

          <h1
            className="text-[clamp(32px,4vw,44px)] font-bold tracking-[-0.035em] leading-[1.08] mt-[14px] mb-[16px]"
            style={{ color: 'var(--ink-primary)' }}
          >
            Privacy &amp; Security
          </h1>

          <p
            className="text-[16px] leading-[1.65] max-w-[58ch]"
            style={{ color: 'var(--ink-secondary)' }}
          >
            PerfectByte is engineered on a strict client-side architecture. By eliminating backend
            file ingestion, your sensitive documents and media never leave your hardware perimeter.
          </p>
        </header>

        {/* 4-Column Architectural Telemetry Strip */}
        <section
          aria-label="Security Telemetry"
          className="grid grid-cols-2 md:grid-cols-4 gap-y-5 md:gap-y-0"
          style={{
            margin: '40px 0 16px',
            padding: '22px 0',
            borderTop: '1px solid var(--hairline-subtle)',
            borderBottom: '1px solid var(--hairline-subtle)',
          }}
        >
          {ARCHITECTURE_METRICS.map((metric, idx) => (
            <div
              key={metric.label}
              className={`flex flex-col justify-center ${
                idx > 0 ? 'md:pl-6 md:border-l' : ''
              } ${idx < 3 ? 'md:pr-6' : ''} ${
                idx % 2 === 1 ? 'pl-5 border-l md:pl-6' : 'pr-5 md:pr-6'
              }`}
              style={{ borderColor: 'var(--hairline-subtle)' }}
            >
              <div
                className={`text-[20px] font-bold tracking-[-0.02em] leading-tight ${
                  metric.monoValue ? 'font-mono tabular-nums' : 'font-sans'
                }`}
                style={{ color: 'var(--ink-primary)' }}
              >
                {metric.value}
              </div>
              <div
                className="text-[12px] mt-1 font-normal"
                style={{ color: 'var(--ink-tertiary)' }}
              >
                {metric.label}
              </div>
            </div>
          ))}
        </section>

        {/* 3 Numbered Architectural Chapters (Swiss Two-Column Index — Zero Boxes) */}
        <div aria-label="Security Architecture Chapters">
          {/* Chapter 01 */}
          <section
            className="grid grid-cols-1 sm:grid-cols-[96px_minmax(0,1fr)] gap-4 sm:gap-6 py-[36px]"
            style={{ borderBottom: '1px solid var(--hairline-subtle)' }}
          >
            <div className="flex items-center sm:items-start gap-3 pt-0.5">
              <span
                className="text-[12.5px] font-mono tabular-nums"
                style={{ color: 'var(--ink-tertiary)' }}
              >
                01
              </span>
              <Lock
                strokeWidth={1.5}
                className="w-[18px] h-[18px] shrink-0"
                style={{ color: 'var(--ink-primary)' }}
                aria-hidden="true"
              />
            </div>

            <div>
              <h2
                className="text-[17.5px] font-semibold tracking-[-0.02em] leading-snug mb-2"
                style={{ color: 'var(--ink-primary)' }}
              >
                Client-Side Sandboxing &amp; Zero Server Ingestion
              </h2>
              <p
                className="text-[14.5px] leading-[1.72] max-w-[58ch]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                All file parsing, image compression, format conversion, and cryptographic PDF
                operations execute 100% locally inside your browser runtime utilizing WebAssembly
                and hardware acceleration. We operate zero file-storage servers, ensuring absolute
                data sovereignty.
              </p>
            </div>
          </section>

          {/* Chapter 02 */}
          <section
            className="grid grid-cols-1 sm:grid-cols-[96px_minmax(0,1fr)] gap-4 sm:gap-6 py-[36px]"
            style={{ borderBottom: '1px solid var(--hairline-subtle)' }}
          >
            <div className="flex items-center sm:items-start gap-3 pt-0.5">
              <span
                className="text-[12.5px] font-mono tabular-nums"
                style={{ color: 'var(--ink-tertiary)' }}
              >
                02
              </span>
              <CommandOrbIcon
                className="w-[18px] h-[18px] shrink-0"
                style={{ color: 'var(--ink-primary)' }}
              />
            </div>

            <div>
              <h2
                className="text-[17.5px] font-semibold tracking-[-0.02em] leading-snug mb-2"
                style={{ color: 'var(--ink-primary)' }}
              >
                Zero-Knowledge AI Assistant Routing
              </h2>
              <p
                className="text-[14.5px] leading-[1.72] max-w-[58ch]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                When executing operations via the AI Command Center, only your abstract text intent
                and non-sensitive file parameters (such as container format and byte length) are
                transmitted for parsing.{' '}
                <strong className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  Your raw file contents and binary payloads are never routed to any LLM model or
                  external endpoint.
                </strong>
              </p>
            </div>
          </section>

          {/* Chapter 03 */}
          <section
            className="grid grid-cols-1 sm:grid-cols-[96px_minmax(0,1fr)] gap-4 sm:gap-6 py-[36px]"
            style={{ borderBottom: '1px solid var(--hairline-subtle)' }}
          >
            <div className="flex items-center sm:items-start gap-3 pt-0.5">
              <span
                className="text-[12.5px] font-mono tabular-nums"
                style={{ color: 'var(--ink-tertiary)' }}
              >
                03
              </span>
              <ShieldCheck
                strokeWidth={1.5}
                className="w-[18px] h-[18px] shrink-0"
                style={{ color: 'var(--ink-primary)' }}
                aria-hidden="true"
              />
            </div>

            <div>
              <h2
                className="text-[17.5px] font-semibold tracking-[-0.02em] leading-snug mb-2"
                style={{ color: 'var(--ink-primary)' }}
              >
                Deterministic Metadata Scrubbing &amp; Local Persistence
              </h2>
              <p
                className="text-[14.5px] leading-[1.72] max-w-[58ch]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                To safeguard your digital footprint, processing routines automatically purge
                embedded EXIF telemetry, geolocation tags, and device identifiers. Activity
                histories and audit ledgers persist exclusively within your browser&apos;s private
                indexed storage and can be purged instantly.
              </p>
              <Link
                to="/history"
                className="mt-3.5 inline-flex items-center gap-1.5 text-[13px] font-medium border-b transition-colors pb-0.5 border-[var(--hairline-subtle)] hover:border-[var(--ink-primary)]"
                style={{ color: 'var(--ink-primary)' }}
              >
                <span>Manage or purge local history →</span>
              </Link>
            </div>
          </section>
        </div>

        {/* Minimal Verification Footer */}
        <footer
          className="pt-[28px] flex justify-between flex-wrap gap-[12px] text-[12px]"
          style={{ color: 'var(--ink-tertiary)' }}
        >
          <span>GDPR &amp; SOC-2 Aligned Architecture</span>
          <span>Client-Side Sandbox · Zero File Retention</span>
        </footer>
      </main>

      <Footer />
    </div>
  );
}
