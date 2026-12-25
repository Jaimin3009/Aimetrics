import { useState } from 'react';
import type { MusicTrack } from '../../state/useMusicStore';

export interface TrackCoverProps {
  readonly track: MusicTrack | null;
  readonly size?: 'xs' | 'sm' | 'lg';
}

export function TrackCover({ track, size = 'sm' }: TrackCoverProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src =
    track?.source === 'youtube' && track.youtubeId
      ? `https://i.ytimg.com/vi/${track.youtubeId}/mqdefault.jpg`
      : null;

  const showImage = src !== null && failedSrc !== src;
  const label = track ? `${track.title} by ${track.artist} cover art` : 'No track cover art';

  return (
    <div className={`ncs-cover ncs-cover--${size}`} aria-hidden={!showImage}>
      {showImage ? (
        <img
          src={src}
          alt={label}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="ncs-cover-fallback" data-testid="track-cover-fallback">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-1/2 w-1/2"
          >
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </span>
      )}
    </div>
  );
}
