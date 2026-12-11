import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sdaHymnalCover } from '../assets/mediaAssets';
import {
  extractCloudBlobId,
  loadCloudMediaBlobUrl,
  normalizeMediaImageUrl
} from '../services/videoStorage';

interface ArtworkImageProps {
  src?: string | null;
  backdropSrc?: string | null;
  coverStoragePath?: string | null;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fallback?: string;
}

/**
 * Displays admin-uploaded album cover artwork from Firebase Storage / Firestore / server URLs.
 * Automatically hydrates persistent Firestore `media_blobs` if an `/api/images/view/...?cloudBlob=...`
 * endpoint is temporarily unreachable, and falls back to `sdaHymnalCover` only when no artwork exists.
 */
export const ArtworkImage: React.FC<ArtworkImageProps> = ({
  src,
  backdropSrc,
  coverStoragePath,
  alt,
  className = '',
  loading = 'lazy',
  fallback = sdaHymnalCover
}) => {
  const candidates = useMemo(() => {
    const rawList = [
      normalizeMediaImageUrl(src),
      normalizeMediaImageUrl(coverStoragePath),
      normalizeMediaImageUrl(backdropSrc)
    ].filter((u): u is string => Boolean(u && u !== fallback));

    return Array.from(new Set(rawList));
  }, [src, coverStoragePath, backdropSrc, fallback]);

  const cloudBlobId = useMemo(() => {
    return (
      extractCloudBlobId(src) ||
      extractCloudBlobId(coverStoragePath) ||
      extractCloudBlobId(backdropSrc) ||
      null
    );
  }, [src, coverStoragePath, backdropSrc]);

  const [currentSrc, setCurrentSrc] = useState<string>(() => candidates[0] || fallback);
  const candidateIndexRef = useRef(0);
  const triedCloudBlobRef = useRef(false);

  useEffect(() => {
    candidateIndexRef.current = 0;
    triedCloudBlobRef.current = false;
    setCurrentSrc(candidates[0] || fallback);
  }, [candidates, fallback]);

  const handleError = () => {
    const nextIdx = candidateIndexRef.current + 1;
    if (nextIdx < candidates.length) {
      candidateIndexRef.current = nextIdx;
      setCurrentSrc(candidates[nextIdx]);
      return;
    }

    if (cloudBlobId && !triedCloudBlobRef.current) {
      triedCloudBlobRef.current = true;
      loadCloudMediaBlobUrl(cloudBlobId)
        .then((blobUrl) => {
          if (blobUrl) {
            setCurrentSrc(blobUrl);
          } else {
            setCurrentSrc(fallback);
          }
        })
        .catch(() => {
          setCurrentSrc(fallback);
        });
      return;
    }

    if (currentSrc !== fallback) {
      setCurrentSrc(fallback);
    }
  };

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={className}
    />
  );
};
