/** Ilustraciones ligeras en SVG: sin assets externos ni dependencias. */

import type { CSSProperties } from 'react';
import { getCityName, getSystemName } from '@/lib/site';

export function BikeIllustration({ className = 'wz-bike' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 180"
      role="img"
      aria-label={`Una bicicleta de ${getSystemName()} ilustrada pedaleando por ${getCityName()}`}
    >
      <defs>
        <linearGradient id="wz-frame" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff8a5b" />
          <stop offset="100%" stopColor="#ff3b4d" />
        </linearGradient>
      </defs>

      {/* Sombra en el suelo: ancla la bici y evita que parezca flotar. */}
      <ellipse cx="160" cy="171" rx="112" ry="6" fill="rgba(0,0,0,0.32)" />

      {/* Líneas de velocidad: comunican avance sin mover el cuadro. */}
      <g className="wz-speed" aria-hidden="true">
        <path d="M2 100h22" />
        <path d="M8 116h16" />
        <path d="M0 132h20" />
      </g>

      {/* Rueda trasera */}
      <g className="wz-wheel">
        <circle cx="76" cy="124" r="42" fill="none" stroke="rgba(255,245,236,0.55)" strokeWidth="5" />
        <circle cx="76" cy="124" r="31" fill="none" stroke="rgba(255,245,236,0.22)" strokeWidth="1.5" />
        <path
          d="M76 92v64M44 124h64M53 101l46 46M99 101l-46 46"
          stroke="rgba(255,245,236,0.16)"
          strokeWidth="1.5"
        />
        <circle cx="76" cy="124" r="4" fill="rgba(255,245,236,0.6)" />
      </g>

      {/* Rueda delantera */}
      <g className="wz-wheel">
        <circle cx="244" cy="124" r="42" fill="none" stroke="rgba(255,245,236,0.55)" strokeWidth="5" />
        <circle cx="244" cy="124" r="31" fill="none" stroke="rgba(255,245,236,0.22)" strokeWidth="1.5" />
        <path
          d="M244 92v64M212 124h64M221 101l46 46M267 101l-46 46"
          stroke="rgba(255,245,236,0.16)"
          strokeWidth="1.5"
        />
        <circle cx="244" cy="124" r="4" fill="rgba(255,245,236,0.6)" />
      </g>

      {/* Cuadro: triángulo trasero, tubo diagonal, tubo superior, pipa y horquilla. */}
      <path
        d="M76 124 L150 124 M76 124 L118 60 M150 124 L118 60 M118 60 L200 58 M150 124 L206 82 M200 58 L206 82 M206 82 L244 124"
        fill="none"
        stroke="url(#wz-frame)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Tija y sillín */}
      <path d="M118 60 L116 48" stroke="#fff5ec" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="120" cy="48" rx="19" ry="5" fill="#ffd27d" />

      {/* Potencia y manillar */}
      <path d="M200 58 L198 44" stroke="#ffd27d" strokeWidth="6" strokeLinecap="round" />
      <path d="M184 44h28" stroke="#ffd27d" strokeWidth="6" strokeLinecap="round" />
      <path d="M184 44h5M207 44h5" stroke="#ff8a5b" strokeWidth="7" strokeLinecap="round" />

      {/* Cesta delantera */}
      <path d="M210 48h20l-3 17h-14z" fill="rgba(255,138,91,0.18)" stroke="#ff8a5b" strokeWidth="2" />
      <path d="M214 50v13M222 50v13M208 57h24" stroke="rgba(255,138,91,0.5)" strokeWidth="1.5" />

      {/* Pediería */}
      <circle cx="150" cy="124" r="10" fill="none" stroke="rgba(255,210,125,0.35)" strokeWidth="1.5" strokeDasharray="3 4" />
      <circle cx="150" cy="124" r="5" fill="#ffd27d" />
      <path d="M150 124l-8 10M150 124l8-10" stroke="#ffd27d" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M138 137h9M153 111h9" stroke="#ffd27d" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

const CONFETTI = [
  { left: '8%', delay: '0s', duration: '7.5s', color: '#ff3b4d', drift: '40px' },
  { left: '17%', delay: '1.8s', duration: '9s', color: '#ffd27d', drift: '-30px' },
  { left: '29%', delay: '3.1s', duration: '8.2s', color: '#7be3c0', drift: '25px' },
  { left: '38%', delay: '0.9s', duration: '10s', color: '#ff8a5b', drift: '-45px' },
  { left: '49%', delay: '4.2s', duration: '7.8s', color: '#fff5ec', drift: '18px' },
  { left: '58%', delay: '2.4s', duration: '9.4s', color: '#ff3b4d', drift: '-22px' },
  { left: '67%', delay: '0.4s', duration: '8.6s', color: '#ffd27d', drift: '36px' },
  { left: '76%', delay: '3.6s', duration: '9.8s', color: '#ff8a5b', drift: '-38px' },
  { left: '86%', delay: '1.2s', duration: '7.2s', color: '#7be3c0', drift: '12px' },
  { left: '94%', delay: '5s', duration: '8.8s', color: '#fff5ec', drift: '-18px' },
];

export function Confetti() {
  return (
    <div className="wz-confetti" aria-hidden="true">
      {CONFETTI.map((piece, index) => (
        <i
          key={index}
          style={
            {
              left: piece.left,
              background: piece.color,
              animationDelay: piece.delay,
              animationDuration: piece.duration,
              '--wz-drift': piece.drift,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function CityGridIllustration() {
  return (
    <svg viewBox="0 0 320 190" aria-hidden="true">
      <path
        d="M-10 132C40 108 74 150 124 126S214 82 260 104s58 8 72-2"
        fill="none"
        stroke="rgba(123,227,192,0.34)"
        strokeWidth="15"
        strokeLinecap="round"
      />
      <g stroke="rgba(255,245,236,0.1)" strokeWidth="5" strokeLinecap="round">
        <path d="M18 10v170M92 0v190M170 0v190M248 0v190M302 0v190" />
        <path d="M0 34h320M0 96h320M0 158h320" />
      </g>
      <g fill="rgba(255,245,236,0.14)">
        <rect x="28" y="44" width="44" height="32" rx="4" />
        <rect x="104" y="44" width="48" height="32" rx="4" />
        <rect x="184" y="44" width="46" height="32" rx="4" />
        <rect x="28" y="106" width="44" height="38" rx="4" />
        <rect x="184" y="106" width="46" height="38" rx="4" />
        <rect x="262" y="106" width="34" height="38" rx="4" />
      </g>
    </svg>
  );
}
