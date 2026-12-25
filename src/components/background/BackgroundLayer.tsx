import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_BACKGROUND_STUDIO } from '../../database/dexie';
import type { BackgroundStudioConfig } from '../../types';
import { PRESET_WALLPAPERS } from '../../utils/wallpapers';

interface BackgroundLayerProps {
  config?: BackgroundStudioConfig;
}

export const BackgroundLayer: React.FC<BackgroundLayerProps> = ({ config }) => {
  const studio = { ...DEFAULT_BACKGROUND_STUDIO, ...config };
  const uploadedAsset = useLiveQuery(() => db.backgroundAssets.get('custom-bg'), []);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!uploadedAsset?.blob) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(uploadedAsset.blob);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [uploadedAsset]);

  if (studio.mode === 'default') {
    return <div className="ambient-bg" />;
  }

  const filterStyle = `brightness(${studio.brightness}) blur(${studio.blur}px) saturate(${studio.saturation})`;

  let backgroundImage: string | undefined;
  let backgroundColor: string | undefined;

  if (studio.mode === 'upload' && objectUrl) {
    backgroundImage = `url("${objectUrl}")`;
  } else if (studio.mode === 'url' && studio.imageUrl.trim()) {
    backgroundImage = `url("${studio.imageUrl.trim()}")`;
  } else if (studio.mode === 'preset') {
    const preset = PRESET_WALLPAPERS.find((p) => p.id === studio.presetId) || PRESET_WALLPAPERS[0];
    backgroundImage = preset.cssBackground;
  } else if (studio.mode === 'solid') {
    backgroundColor = studio.solidColor || '#080B14';
  } else if (studio.mode === 'gradient') {
    backgroundImage = studio.gradientValue;
  }

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <div
        className="w-full h-full transition-all duration-300"
        style={{
          backgroundColor: backgroundColor || 'var(--bg-primary)',
          backgroundImage,
          backgroundPosition: studio.position,
          backgroundSize: studio.size,
          backgroundRepeat: 'no-repeat',
          backgroundAttachment: studio.attachment,
          filter: filterStyle,
          transform: `scale(${studio.scale})`,
        }}
      />
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          backgroundColor: `rgba(4, 7, 15, ${studio.overlayOpacity})`,
        }}
      />
    </div>
  );
};
