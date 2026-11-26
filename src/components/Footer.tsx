import { Instagram, MapPin, Phone } from 'lucide-react';
import type { AppView, StorefrontSettings } from '../types';
import { SafeImage } from './SafeImage';

interface FooterProps {
  settings: StorefrontSettings;
  onNavigate: (view: AppView) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#0F172A] text-slate-300 mt-16 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {/* Brand Summary */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full overflow-hidden bg-white p-0.5 shrink-0">
                <SafeImage
                  src={settings.logoUrl}
                  alt="Dhaka Art Nook Logo"
                  className="w-full h-full object-contain"
                  fallbackLabel="DAN"
                />
              </div>
              <div>
                <div className="font-display font-bold text-lg text-white tracking-tight">
                  DHAKA ART <span className="text-[#FF7A00]">NOOK</span>
                </div>
                <div className="text-xs text-slate-400">Art &amp; Craft Supplies</div>
              </div>
            </div>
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
                  className="hover:text-[#FF7A00] transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="hover:text-[#FF7A00] transition-colors"
                >
                  Shop All Supplies
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('track-order')}
                  className="hover:text-[#FF7A00] transition-colors"
                >
                  Track Order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-[#FF7A00] transition-colors"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-[#FF7A00] transition-colors"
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
                <MapPin className="w-4 h-4 text-[#FF7A00] shrink-0 mt-0.5" />
                <span>{settings.storeAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#FF7A00] shrink-0" />
                <span>Phone &amp; WhatsApp: {settings.storePhone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Instagram className="w-4 h-4 text-[#FF7A00] shrink-0" />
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
            &copy; {new Date().getFullYear()} Dhaka Art Nook. All rights reserved.
          </p>
          <p>Inside Dhaka ৳ {settings.deliveryChargeInsideDhaka} · Outside Dhaka ৳ {settings.deliveryChargeOutsideDhaka}</p>
        </div>
      </div>
    </footer>
  );
}
