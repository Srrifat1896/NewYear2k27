import { cn } from '../lib/cn';

interface Star {
  left: number;
  top: number;
  size: number;
  delay: number;
  duration: number;
  bright: boolean;
}

interface Building {
  x: number;
  width: number;
  height: number;
}

interface WindowLight {
  x: number;
  y: number;
  opacity: number;
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createStars(): Star[] {
  const random = createSeededRandom(20270101);
  return Array.from({ length: 88 }, (_, index) => {
    const bright = index % 11 === 0;
    return {
      left: random() * 100,
      top: random() * 78,
      size: bright ? 3 : random() > 0.82 ? 2 : 1,
      delay: random() * 9,
      duration: 3.4 + random() * 6,
      bright,
    };
  });
}

function createSkyline(): { buildings: Building[]; windows: WindowLight[] } {
  const random = createSeededRandom(27012026);
  const buildings: Building[] = [];
  const windows: WindowLight[] = [];
  let cursor = -8;

  while (cursor < 1448) {
    const width = 24 + Math.round(random() * 46);
    const tower = random() > 0.84;
    const height = tower ? 132 + Math.round(random() * 82) : 38 + Math.round(random() * 104);
    buildings.push({ x: cursor, width, height });

    if (width > 30) {
      const columns = Math.max(1, Math.floor((width - 10) / 11));
      const rows = Math.max(1, Math.floor((height - 18) / 17));
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          if (random() > 0.7) {
            windows.push({
              x: cursor + 7 + column * 11,
              y: 260 - height + 12 + row * 17,
              opacity: 0.14 + random() * 0.36,
            });
          }
        }
      }
    }

    cursor += width + 3 + Math.round(random() * 7);
  }

  return { buildings, windows };
}

const STARS = createStars();
const SKYLINE = createSkyline();

export function Backdrop() {
  return (
    <div className="site-backdrop" aria-hidden="true">
      <div className="backdrop-base" />
      <div className="aurora aurora--rose" />
      <div className="aurora aurora--violet" />
      <div className="aurora aurora--cyan" />

      <div className="backdrop-stars">
        {STARS.map((star, index) => (
          <span
            key={index}
            className={cn('star', star.bright && 'star--bright')}
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              animationDelay: `-${star.delay}s`,
              animationDuration: `${star.duration}s`,
            }}
          />
        ))}
      </div>

      <svg className="backdrop-moon" viewBox="0 0 120 120" focusable="false">
        <defs>
          <radialGradient id="moon-surface" cx="35%" cy="28%" r="78%">
            <stop offset="0" stopColor="#fff9e5" />
            <stop offset="0.72" stopColor="#ffe7ad" />
            <stop offset="1" stopColor="#f4bd79" />
          </radialGradient>
        </defs>
        <path d="M 88 12 A 46 46 0 1 0 108 91 A 38 38 0 0 1 88 12 Z" fill="url(#moon-surface)" />
        <circle cx="42" cy="42" r="3" fill="#e4bc82" opacity=".55" />
        <circle cx="32" cy="68" r="2" fill="#e4bc82" opacity=".45" />
        <circle cx="51" cy="82" r="2.5" fill="#e4bc82" opacity=".4" />
      </svg>

      <div className="backdrop-horizon" />

      <svg
        className="backdrop-skyline"
        viewBox="0 0 1440 260"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id="skyline-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0c0926" />
            <stop offset="0.62" stopColor="#070516" />
            <stop offset="1" stopColor="#04030d" />
          </linearGradient>
        </defs>
        <g fill="url(#skyline-fill)">
          {SKYLINE.buildings.map((building, index) => (
            <g key={index}>
              <rect
                x={building.x}
                y={260 - building.height}
                width={building.width}
                height={building.height}
                rx="1.5"
              />
              {building.height > 150 ? (
                <rect
                  x={building.x + building.width / 2 - 1}
                  y={260 - building.height - 18}
                  width="2"
                  height="18"
                />
              ) : null}
            </g>
          ))}
          <rect x="-10" y="252" width="1460" height="20" />
        </g>
        <g fill="#ffd98a">
          {SKYLINE.windows.map((light, index) => (
            <rect
              key={index}
              x={light.x}
              y={light.y}
              width="3.2"
              height="5.4"
              rx="0.8"
              opacity={light.opacity}
            />
          ))}
        </g>
      </svg>

      <div className="backdrop-grid" />
      <div className="backdrop-noise" />
    </div>
  );
}
