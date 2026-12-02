import { Instagram, MapPin, MessageCircle } from 'lucide-react';
import type { AppView, StorefrontSettings } from '../types';
import { SafeImage } from './SafeImage';

interface FooterProps {
  settings: StorefrontSettings;
  onNavigate: (view: AppView) => void;
  onOpenAdminModal: () => void;
}

function buildWhatsAppHref(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return 'https://wa.me/8801626523338';
  const normalized = digits.startsWith('0') ? `88${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

function safeExternalUrl(rawUrl: string | undefined, fallback: string): string {
  const trimmed = (rawUrl || '').trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return fallback;
}

export function Footer({ settings, onNavigate, onOpenAdminModal }: FooterProps) {
  const displayPhone = settings.storePhone?.trim() || '01626523338';
  const whatsappHref = buildWhatsAppHref(
    settings.whatsappNumber?.trim() || displayPhone
  );
  const instagramHref = safeExternalUrl(
    settings.instagramUrl,
    'https://instagram.com/dhaka_art_nook'
  );
  const storeAddress =
    settings.storeAddress?.trim() ||
    'Dhaka New Market City Complex, Dhaka 1205';

  return (
    <footer className="relative z-10 bg-[#0F5156] text-[#F5EFE6] mt-10 sm:mt-12 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">
          {/* Compact Brand Summary */}
          <div className="md:col-span-5 space-y-2.5">
            {settings.logoUrl ? (
              <div className="inline-flex items-center gap-2 rounded-xl bg-[#FDFBF7] px-2.5 py-1.5 shadow-xs">
                <SafeImage
                  src={settings.logoUrl}
                  alt="Dhaka Art Nook Logo"
                  className="aspect-square w-7 h-7 object-contain rounded-full shrink-0"
                  fallbackLabel="DAN"
                />
                <span className="font-display font-extrabold text-xs sm:text-sm tracking-tight whitespace-nowrap">
                  <span className="text-[#0F5156]">DHAKA ART </span>
                  <span className="text-[#E06D2B]">NOOK</span>
                </span>
              </div>
            ) : (
              <div className="font-display font-bold text-base sm:text-lg text-white tracking-tight">
                DHAKA ART <span className="text-[#F4A261]">NOOK</span>
              </div>
            )}
            <p className="text-xs sm:text-sm text-[#DCEAE8] leading-relaxed max-w-sm">
              Resin, Gypsum, Candle, Soap making, Block Print, Colors, Brushes
              &amp; Studio Craft supplies delivered across Bangladesh.
            </p>
          </div>

          {/* Side-by-Side 2-Column Quick Links & Store Contact (Mobile + Desktop) */}
          <div className="md:col-span-7 grid grid-cols-2 gap-4 sm:gap-8">
            {/* Quick Links */}
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-semibold text-white mb-2.5">
                Quick Links
              </h3>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#DCEAE8]">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('home')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Home
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('shop')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Shop All Supplies
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('track-order')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Track Order
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('about')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    About Us
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('contact')}
                    className="hover:text-white transition-colors cursor-pointer text-left"
                  >
                    Contact Us
                  </button>
                </li>
              </ul>
            </div>

            {/* Store Contact */}
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-semibold text-white mb-2.5">
                Store Contact
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm text-[#DCEAE8]">
                <li className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F4A261] shrink-0 mt-0.5" />
                  <span className="leading-snug">{storeAddress}</span>
                </li>
                <li className="flex items-center gap-2">
                  <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F4A261] shrink-0" />
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white underline-offset-2 hover:underline transition-colors tabular-nums"
                  >
                    {displayPhone}
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Instagram className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F4A261] shrink-0" />
                  <a
                    href={instagramHref}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white underline-offset-2 hover:underline transition-colors break-words"
                  >
                    @dhaka_art_nook
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Clean Copyright + Discreet Admin Link */}
        <div className="mt-6 pt-4 border-t border-white/15 flex items-center justify-between gap-3 text-xs text-[#C6DCD9]">
          <p>
            &copy; {new Date().getFullYear()}{' '}
            {settings.storeName || 'Dhaka Art Nook'}. All rights reserved.
          </p>
          <button
            type="button"
            onClick={onOpenAdminModal}
            className="text-[#C6DCD9] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Admin
          </button>
        </div>
      </div>
    </footer>
  );
}
