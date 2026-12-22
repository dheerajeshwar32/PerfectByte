import { Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import PerfectByteAiIcon from './components/PerfectByteAiIcon';
import { useDocumentTitle } from './useDocumentTitle';

const ARCHITECTURE_METRICS = [
  { value: 'Local', label: 'File processing', monoValue: false },
  { value: 'Gemini', label: 'AI planning', monoValue: false },
  { value: '50 files', label: 'History limit', monoValue: true },
  { value: 'Browser', label: 'History storage', monoValue: false },
] as const;

export default function Privacy() {
  useDocumentTitle('Privacy & Security Policy');

  return (
    <div className="min-h-screen w-full bg-[#F7F8FC] dark:bg-[#080A12] flex flex-col font-sans antialiased transition-colors duration-300">
      <Navbar />

      <main className="w-full max-w-[780px] mx-auto px-6 sm:px-7 pt-6 sm:pt-12 pb-16 flex-1">
        {/* Editorial Header Block */}
        <header>
          <div className="inline-flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] dark:bg-[#30D158] shrink-0" />
            <span
              className="text-[11px] font-semibold tracking-[0.12em] uppercase"
              style={{ color: 'var(--ink-tertiary)' }}
            >
              WHAT STAYS ON YOUR DEVICE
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
            PerfectByte processes files on your device. AI Command uses a remote service to
            plan tasks. Here’s what each part of the app can see.
          </p>
        </header>

        {/* 4-Column Architectural Telemetry Strip */}
        <section
          aria-label="Processing and storage"
          className="grid grid-cols-2 md:grid-cols-4 gap-y-5 md:gap-y-0"
          style={{
            margin: '40px 0 16px',
            padding: '22px 0',
            borderTop: '1px solid var(--hairline-indigo)',
            borderBottom: '1px solid var(--hairline-indigo)',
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
              style={{ borderColor: 'var(--hairline-indigo)' }}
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
            style={{ borderBottom: '1px solid var(--hairline-indigo)' }}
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
                Local tools and website analytics
              </h2>
              <p
                className="text-[14.5px] leading-[1.72] max-w-[58ch]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Image and PDF tools process your files in the browser. The installed app caches
                code, fonts and codecs for offline use. A file shared with the app can be cached
                locally until it opens. Outside local preview, Vercel Analytics collects site usage data.
              </p>
            </div>
          </section>

          {/* Chapter 02 */}
          <section
            className="grid grid-cols-1 sm:grid-cols-[96px_minmax(0,1fr)] gap-4 sm:gap-6 py-[36px]"
            style={{ borderBottom: '1px solid var(--hairline-indigo)' }}
          >
            <div className="flex items-center sm:items-start gap-3 pt-0.5">
              <span
                className="text-[12.5px] font-mono tabular-nums"
                style={{ color: 'var(--ink-tertiary)' }}
              >
                02
              </span>
              <PerfectByteAiIcon size={18} />
            </div>

            <div>
              <h2
                className="text-[17.5px] font-semibold tracking-[-0.02em] leading-snug mb-2"
                style={{ color: 'var(--ink-primary)' }}
              >
                What AI Command sends
              </h2>
              <p
                className="text-[14.5px] leading-[1.72] max-w-[58ch]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                When you run a command, our API sends the text to Google Gemini with file numbers,
                types, sizes and available page counts or dimensions. The app leaves out original
                filenames and file contents. Avoid entering sensitive details in the command itself.
                The API may use your IP address with Upstash to limit requests.
              </p>
            </div>
          </section>

          {/* Chapter 03 */}
          <section
            className="grid grid-cols-1 sm:grid-cols-[96px_minmax(0,1fr)] gap-4 sm:gap-6 py-[36px]"
            style={{ borderBottom: '1px solid var(--hairline-indigo)' }}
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
                Metadata and recent activity
              </h2>
              <p
                className="text-[14.5px] leading-[1.72] max-w-[58ch]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Unchanged files retain their metadata. The PDF metadata option removes document
                information and XMP references. Comments, embedded files and image metadata may
                remain. Check sensitive documents before sharing. The browser’s localStorage
                keeps up to 50 recent records including filenames, sizes, dates and tool names.
                Your theme, favorite file limit and saved workflow settings also stay in this browser.
                An active image workflow holds its files in memory in this tab. Replacing the image,
                clearing history, ending the workflow or reloading the page releases those files.
              </p>
              <Link
                to="/history"
                className="min-h-7 mt-3.5 inline-flex items-center gap-1.5 text-[13px] font-medium border-b transition-colors pb-0.5 border-[rgba(75,94,255,0.28)] hover:border-[var(--brand-sapphire)]"
                style={{ color: 'var(--brand-sapphire)' }}
              >
                <span>Manage recent activity →</span>
              </Link>
            </div>
          </section>
        </div>

      </main>

      <Footer />
    </div>
  );
}
