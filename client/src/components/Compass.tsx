import React from 'react';

interface CompassProps {
  /** Heading in degrees [0..360), where 0 = True North */
  heading: number;
}

const LABELS: Record<number, { text: string; kind: 'north' | 'cardinal' | 'minor' }> = {
  0: { text: 'N', kind: 'north' },
  45: { text: 'NO', kind: 'minor' },
  90: { text: 'O', kind: 'cardinal' },
  135: { text: 'SO', kind: 'minor' },
  180: { text: 'S', kind: 'cardinal' },
  225: { text: 'SW', kind: 'minor' },
  270: { text: 'W', kind: 'cardinal' },
  315: { text: 'NW', kind: 'minor' },
};

// Build 3 repeated cycles (-360..720) in 15-degree steps for seamless wrapping
const TICKS: Array<{ deg: number; label: string; kind: 'north' | 'cardinal' | 'minor' | 'dot' }> = [];
for (let cycle = -1; cycle <= 1; cycle++) {
  for (let d = 0; d < 360; d += 15) {
    const info = LABELS[d];
    TICKS.push({
      deg: cycle * 360 + d,
      label: info ? info.text : '·',
      kind: info ? info.kind : 'dot',
    });
  }
}

export const Compass: React.FC<CompassProps> = ({ heading }) => {
  const norm = ((heading % 360) + 360) % 360;
  // Each 15° tick is 30px wide => 2px per degree
  const pxPerDeg = 2;
  // Cycle 0 starts at index 24 (24 * 30 = 720px)
  const offset = 720 + norm * pxPerDeg;

  return (
    <div className="compass-wrap" aria-label={`Kompass ${Math.round(norm)} Grad`}>
      <div className="compass-center-mark" />
      <div
        className="compass-strip"
        style={{
          left: '50%',
          transform: `translateX(${-offset - 15}px)`,
        }}
      >
        {TICKS.map((t) => (
          <div
            key={t.deg}
            className={`compass-tick ${t.kind === 'north' ? 'north' : t.kind === 'cardinal' ? 'cardinal' : ''}`}
          >
            {t.label}
          </div>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 2,
          right: 8,
          fontSize: '0.64rem',
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-muted)',
        }}
      >
        {Math.round(norm)}°
      </div>
    </div>
  );
};
