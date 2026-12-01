import { ArrowRight, MapPin, Phone } from 'lucide-react';
import type { StorefrontSettings } from '../types';
import { SafeImage } from './SafeImage';

interface AboutPageProps {
  settings: StorefrontSettings;
  onBrowseShop: () => void;
  onContactUs: () => void;
}

export function AboutPage({
  settings,
  onBrowseShop,
  onContactUs,
}: AboutPageProps) {
  const paragraphs = settings.aboutBody
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
          <p className="text-xs font-semibold text-[#0B6E68]">
            About Dhaka Art Nook
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] leading-tight text-balance">
            {settings.aboutTitle}
          </h1>
          <div className="space-y-4 text-sm sm:text-base text-[#475569] leading-relaxed">
            {paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onBrowseShop}
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#E06D2B] hover:bg-[#C85B1E] text-white text-sm font-semibold rounded-xl transition-colors"
            >
              <span>Explore Supplies</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onContactUs}
              className="inline-flex items-center gap-2 px-5 py-3 bg-white/65 backdrop-blur-md border border-white/80 hover:border-[#0B6E68]/50 text-[#0F172A] text-sm font-semibold rounded-xl shadow-xs transition-colors"
            >
              Contact Store
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="aspect-[4/3] lg:h-full rounded-2xl overflow-hidden bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-2">
            <div className="w-full h-full rounded-xl overflow-hidden bg-white/70">
              <SafeImage
                src={settings.heroImageUrl}
                alt="Dhaka Art Nook Studio Supplies"
                className="w-full h-full object-cover"
                fallbackLabel="Dhaka Art Nook"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white/60 backdrop-blur-md border border-white/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-6">
        <div className="flex items-start gap-3">
          <MapPin className="w-5 h-5 text-[#0B6E68] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display font-bold text-sm text-[#0F172A]">
              Visit Our Dhaka Location
            </h2>
            <p className="text-sm text-[#475569] mt-0.5">
              {settings.storeAddress}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Phone className="w-5 h-5 text-[#E06D2B] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display font-bold text-sm text-[#0F172A]">
              Phone &amp; WhatsApp Support
            </h2>
            <p className="text-sm text-[#475569] mt-0.5 tabular-nums">
              {settings.storePhone}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
