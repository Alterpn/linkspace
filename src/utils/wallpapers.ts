export interface PresetWallpaper {
  id: string;
  name: string;
  description: string;
  preview: string;
  cssBackground: string;
}

function svgDataUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}")`;
}

export const PRESET_WALLPAPERS: PresetWallpaper[] = [
  {
    id: 'midnight-space',
    name: 'Midnight Space',
    description: 'Deep cosmic indigo with subtle starlight',
    preview: 'linear-gradient(135deg, #050814 0%, #1e1b4b 55%, #0f172a 100%)',
    cssBackground: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
        <defs>
          <radialGradient id="g1" cx="20%" cy="20%" r="60%">
            <stop offset="0%" stop-color="#4f46e5" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#050814" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="g2" cx="80%" cy="80%" r="55%">
            <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#050814" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="#050814"/>
        <rect width="1600" height="900" fill="url(#g1)"/>
        <rect width="1600" height="900" fill="url(#g2)"/>
        <circle cx="240" cy="180" r="1.5" fill="#fff" opacity="0.7"/>
        <circle cx="520" cy="95" r="1" fill="#fff" opacity="0.5"/>
        <circle cx="880" cy="210" r="1.8" fill="#c7d2fe" opacity="0.8"/>
        <circle cx="1220" cy="140" r="1.2" fill="#fff" opacity="0.6"/>
        <circle cx="1410" cy="360" r="1.5" fill="#bae6fd" opacity="0.7"/>
        <circle cx="340" cy="640" r="1.2" fill="#fff" opacity="0.5"/>
        <circle cx="740" cy="720" r="1.6" fill="#fff" opacity="0.6"/>
        <circle cx="1150" cy="680" r="1.3" fill="#e0e7ff" opacity="0.7"/>
      </svg>
    `),
  },
  {
    id: 'aurora',
    name: 'Aurora',
    description: 'Emerald and teal northern lights',
    preview: 'linear-gradient(135deg, #041014 0%, #064e3b 50%, #0f172a 100%)',
    cssBackground: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
        <defs>
          <radialGradient id="a1" cx="25%" cy="30%" r="65%">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#041014" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="a2" cx="75%" cy="25%" r="55%">
            <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="#041014" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="a3" cx="55%" cy="80%" r="50%">
            <stop offset="0%" stop-color="#6366f1" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#041014" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="#041014"/>
        <rect width="1600" height="900" fill="url(#a1)"/>
        <rect width="1600" height="900" fill="url(#a2)"/>
        <rect width="1600" height="900" fill="url(#a3)"/>
      </svg>
    `),
  },
  {
    id: 'deep-ocean',
    name: 'Deep Ocean',
    description: 'Abyssal blue with cyan currents',
    preview: 'linear-gradient(135deg, #020817 0%, #0c4a6e 55%, #082f49 100%)',
    cssBackground: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
        <defs>
          <radialGradient id="o1" cx="30%" cy="70%" r="65%">
            <stop offset="0%" stop-color="#0284c7" stop-opacity="0.4"/>
            <stop offset="100%" stop-color="#020817" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="o2" cx="80%" cy="20%" r="55%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="#020817" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="#020817"/>
        <rect width="1600" height="900" fill="url(#o1)"/>
        <rect width="1600" height="900" fill="url(#o2)"/>
      </svg>
    `),
  },
  {
    id: 'purple-nebula',
    name: 'Purple Nebula',
    description: 'Violet and magenta cosmic dust',
    preview: 'linear-gradient(135deg, #0c0618 0%, #4c1d95 50%, #701a75 100%)',
    cssBackground: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
        <defs>
          <radialGradient id="n1" cx="35%" cy="35%" r="60%">
            <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.42"/>
            <stop offset="100%" stop-color="#0c0618" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="n2" cx="75%" cy="70%" r="55%">
            <stop offset="0%" stop-color="#d946ef" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#0c0618" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="#0c0618"/>
        <rect width="1600" height="900" fill="url(#n1)"/>
        <rect width="1600" height="900" fill="url(#n2)"/>
      </svg>
    `),
  },
  {
    id: 'minimal-dark',
    name: 'Minimal Dark',
    description: 'Clean slate charcoal with subtle vignette',
    preview: 'linear-gradient(135deg, #090b10 0%, #111827 100%)',
    cssBackground: 'radial-gradient(circle at 50% 0%, #1e293b 0%, #090b10 70%)',
  },
  {
    id: 'abstract-gradient',
    name: 'Abstract Gradient',
    description: 'Warm amber, rose, and indigo mesh',
    preview: 'linear-gradient(135deg, #0f172a 0%, #be185d 45%, #4338ca 100%)',
    cssBackground: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900">
        <defs>
          <radialGradient id="ag1" cx="15%" cy="25%" r="55%">
            <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#0b0f19" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="ag2" cx="85%" cy="30%" r="55%">
            <stop offset="0%" stop-color="#6366f1" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#0b0f19" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="ag3" cx="50%" cy="85%" r="55%">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.2"/>
            <stop offset="100%" stop-color="#0b0f19" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="#0b0f19"/>
        <rect width="1600" height="900" fill="url(#ag1)"/>
        <rect width="1600" height="900" fill="url(#ag2)"/>
        <rect width="1600" height="900" fill="url(#ag3)"/>
      </svg>
    `),
  },
];

export const GRADIENT_PRESETS: { id: string; name: string; value: string }[] = [
  { id: 'indigo-night', name: 'Indigo Night', value: 'linear-gradient(135deg, #080B14 0%, #1e1b4b 50%, #0f172a 100%)' },
  { id: 'emerald-abyss', name: 'Emerald Abyss', value: 'linear-gradient(135deg, #041014 0%, #064e3b 50%, #0f172a 100%)' },
  { id: 'crimson-dusk', name: 'Crimson Dusk', value: 'linear-gradient(135deg, #0f0714 0%, #4c0519 50%, #1e1b4b 100%)' },
  { id: 'oceanic-depth', name: 'Oceanic Depth', value: 'linear-gradient(135deg, #020617 0%, #0c4a6e 50%, #1e293b 100%)' },
  { id: 'violet-mist', name: 'Violet Mist', value: 'linear-gradient(135deg, #0c0618 0%, #3b0764 50%, #172554 100%)' },
];
