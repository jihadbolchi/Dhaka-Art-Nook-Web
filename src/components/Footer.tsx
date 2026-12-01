import { Instagram, MapPin, Phone } from 'lucide-react';
import type { AppView, StorefrontSettings } from '../types';
import { SafeImage } from './SafeImage';

interface FooterProps {
  settings: StorefrontSettings;
  onNavigate: (view: AppView) => void;
  onOpenAdminModal: () => void;
}

export function Footer({ settings, onNavigate, onOpenAdminModal }: FooterProps) {
  return (
    <footer className="relative z-10 bg-[#0F172A] text-slate-300 mt-16 pb-16 md:pb-0 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {/* Brand Summary */}
          <div className="space-y-4">
            {settings.logoUrl ? (
              <div className="inline-flex items-center gap-2.5 rounded-xl bg-white/95 px-3 py-1.5 shadow-xs">
                <SafeImage
                  src={settings.logoUrl}
                  alt="Dhaka Art Nook Logo"
                  className="aspect-square w-9 h-9 object-contain rounded-full shrink-0"
                  fallbackLabel="DAN"
                />
                <span className="font-display font-extrabold text-sm tracking-tight">
                  <span className="text-[#0B6E68]">DHAKA ART </span>
                  <span className="text-[#E06D2B]">NOOK</span>
                </span>
              </div>
            ) : (
              <div>
                <div className="font-display font-bold text-lg text-white tracking-tight">
                  DHAKA ART <span className="text-[#E06D2B]">NOOK</span>
                </div>
                <div className="text-xs text-slate-400">Art &amp; Craft Supplies</div>
              </div>
            )}
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Resin, Gypsum, Candle, Soap making, Block Print, Colors, Brushes,
              Canvas &amp; all Art &amp; Craft supplies in one place.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Quick Links</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-[#E06D2B] transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="hover:text-[#E06D2B] transition-colors"
                >
                  Shop All Supplies
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('track-order')}
                  className="hover:text-[#E06D2B] transition-colors"
                >
                  Track Order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-[#E06D2B] transition-colors"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-[#E06D2B] transition-colors"
                >
                  Contact Us
                </button>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Store Contact</h3>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#E06D2B] shrink-0 mt-0.5" />
                <span>{settings.storeAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#E06D2B] shrink-0" />
                <span>Phone &amp; WhatsApp: {settings.storePhone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Instagram className="w-4 h-4 text-[#E06D2B] shrink-0" />
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors"
                >
                  instagram.com/dhaka_art_nook
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            &copy; {new Date().getFullYear()} {settings.storeName || 'Dhaka Art Nook'}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="hover:text-slate-300 transition-colors"
            >
              Home
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="hover:text-slate-300 transition-colors"
            >
              Shop
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('track-order')}
              className="hover:text-slate-300 transition-colors"
            >
              Track Order
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenAdminModal}
              className="hover:text-slate-300 transition-colors"
            >
              Admin
            </button>
          </div>
          <p>
            Inside Dhaka ৳ {settings.deliveryChargeInsideDhaka} · Outside Dhaka ৳{' '}
            {settings.deliveryChargeOutsideDhaka}
          </p>
        </div>
      </div>
    </footer>
  );
}
