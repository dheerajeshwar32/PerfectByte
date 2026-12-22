import { Link } from 'react-router-dom';

export default function Logo() {
  return (
    <Link to="/" aria-label="PerfectByte home" className="pb-logo flex items-center gap-4 select-none w-fit hover:opacity-80 transition-opacity">
      {/* Glitch Monogram - font-semibold for a bolder, more solid fill */}
      <span 
        className="text-[46px] font-semibold text-[#5668FF] dark:text-[#818EFF] leading-none"
        style={{
          fontFamily: "'Montserrat', sans-serif",
          textShadow: '-1px 0px 0px #00FFFF, 1px 0px 0px #FF00FF'
        }}
      >
        PB
      </span>
      {/* Wordmark */}
      <span 
        className="text-[14px] font-medium text-[#5668FF] dark:text-[#9CA6C4] tracking-[0.45em] uppercase mt-1"
        style={{ fontFamily: "'Montserrat', sans-serif" }}
      >
        PERFECTBYTE
      </span>
    </Link>
  );
}
