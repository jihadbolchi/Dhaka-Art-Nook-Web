import { useState } from 'react';
import { Palette } from 'lucide-react';
import { safeImageUrl } from '../utils/commerce';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  priority?: boolean;
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  priority = false,
}: SafeImageProps) {
  const cleanUrl = safeImageUrl(src);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const isBroken = !cleanUrl || failedUrl === cleanUrl;

  if (isBroken) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#FDFBF7] via-[#F5EFE6] to-[#E6F2F0] text-[#0B6E68] p-4 text-center select-none"
        role="img"
        aria-label={alt}
      >
        <div className="w-10 h-10 rounded-full bg-white/80 flex items-center justify-center mb-2 border border-[#0B6E68]/15">
          <Palette className="w-5 h-5 text-[#0B6E68]" />
        </div>
        <span className="text-xs font-medium text-[#64748B] line-clamp-2 max-w-[140px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      key={cleanUrl}
      src={cleanUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => setFailedUrl(cleanUrl)}
      className={className}
    />
  );
}
