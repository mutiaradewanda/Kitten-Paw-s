import { useEffect, useState } from 'react';
import { getWibNowParts } from '../api.js';

/**
 * Real-time analog + digital WIB (Asia/Jakarta) wall clock.
 */
export function WibWallClock() {
  const [wibNow, setWibNow] = useState(() => getWibNowParts());

  useEffect(() => {
    const id = setInterval(() => {
      setWibNow(getWibNowParts());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const secDeg = wibNow.second * 6;
  const minDeg = wibNow.minute * 6 + wibNow.second * 0.1;
  const hourDeg = ((wibNow.hour % 12) * 30) + wibNow.minute * 0.5;

  return (
    <div className="wall-clock-wrap" aria-label={`Jam dinding WIB sekarang ${wibNow.wibTime}`}>
      <svg className="wall-clock-svg" viewBox="0 0 88 88" aria-hidden="true">
        <circle cx="44" cy="44" r="39" fill="#FFF8F4" stroke="#7A4B37" strokeWidth="4.5" />
        <circle cx="44" cy="44" r="34" fill="none" stroke="#EED6C9" strokeWidth="1.2" />

        {/* 12 hour markers */}
        {Array.from({ length: 12 }, (_, i) => {
          const angle = (i * 30 * Math.PI) / 180;
          const r1 = i % 3 === 0 ? 27 : 29.5;
          const r2 = 32.5;
          return (
            <line
              key={i}
              x1={44 + r1 * Math.sin(angle)}
              y1={44 - r1 * Math.cos(angle)}
              x2={44 + r2 * Math.sin(angle)}
              y2={44 - r2 * Math.cos(angle)}
              stroke="#6A402E"
              strokeWidth={i % 3 === 0 ? '2' : '1.2'}
              strokeLinecap="round"
            />
          );
        })}

        {/* Hour hand */}
        <g transform={`rotate(${hourDeg} 44 44)`}>
          <line x1="44" y1="44" x2="44" y2="25" stroke="#3D261C" strokeWidth="3.2" strokeLinecap="round" />
        </g>

        {/* Minute hand */}
        <g transform={`rotate(${minDeg} 44 44)`}>
          <line x1="44" y1="44" x2="44" y2="17" stroke="#5C3826" strokeWidth="2.3" strokeLinecap="round" />
        </g>

        {/* Second hand */}
        <g transform={`rotate(${secDeg} 44 44)`}>
          <line x1="44" y1="49" x2="44" y2="14" stroke="#C93B2B" strokeWidth="1.3" strokeLinecap="round" />
        </g>

        <circle cx="44" cy="44" r="3.2" fill="#9A6633" />
      </svg>
      <span className="wall-clock-label">{wibNow.wibTime.slice(0, 5)}</span>
    </div>
  );
}
