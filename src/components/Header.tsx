import { useState } from 'react';
import {
  Menu,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { AppView, StorefrontSettings } from '../types';
import { BRAND_LOGO_ASSET } from '../seedData';
import { SafeImage } from './SafeImage';

interface HeaderProps {
  settings: StorefrontSettings;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  searchQuery: string;
  onSearchSubmit: (query: string) => void;
}

export function Header({
  settings,
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  searchQuery,
  onSearchSubmit,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [draftSearch, setDraftSearch] = useState(searchQuery);

  const navItems: { label: string; view: AppView }[] = [
    { label: 'Home', view: 'home' },
    { label: 'Shop', view: 'shop' },
    { label: 'Track Order', view: 'track-order' },
    { label: 'About Us', view: 'about' },
    { label: 'Contact Us', view: 'contact' },
  ];

  const handleNav = (view: AppView) => {
    setMenuOpen(false);
    onNavigate(view);
  };

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(draftSearch);
    setSearchOpen(false);
  };

  return (
    <header className="sticky top-2 z-40 bg-white/65 backdrop-blur-md border border-white/80 shadow-sm rounded-2xl mx-3 mt-2 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Circular 1:1 Brand Logo + Brand Title */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2 sm:gap-2.5 text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E68] rounded-xl py-1"
          aria-label="Dhaka Art Nook Home"
        >
          <SafeImage
            src={settings.logoUrl || BRAND_LOGO_ASSET}
            alt="Dhaka Art Nook Logo"
            className="aspect-square w-10 h-10 object-contain rounded-full shrink-0 bg-white/95 border border-white shadow-xs p-0.5"
            fallbackLabel="DAN"
            priority
          />
          <span className="font-display font-extrabold text-[15px] sm:text-lg tracking-tight whitespace-nowrap shrink-0">
            <span className="text-[#0B6E68]">DHAKA ART </span>
            <span className="text-[#E06D2B]">NOOK</span>
          </span>
        </button>

        {/* Zone 2: Clean Desktop Navigation Links */}
        <nav
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]"
          aria-label="Primary Navigation"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#0B6E68] border-[#0B6E68] font-semibold'
                    : 'border-transparent hover:text-[#0B6E68]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search, Cart & Mobile Menu Actions (No Public Login/Signup) */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#0F172A] hover:bg-white/75 hover:text-[#0B6E68] transition-colors"
            aria-label="Search products"
            aria-expanded={searchOpen}
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative w-10 h-10 rounded-xl flex items-center justify-center text-[#0F172A] hover:bg-white/75 hover:text-[#0B6E68] transition-colors"
            aria-label={`Open shopping cart with ${cartCount} items`}
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#E06D2B] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="md:hidden relative w-10 h-10 rounded-xl flex items-center justify-center text-[#0F172A] hover:bg-white/75 hover:text-[#0B6E68] transition-colors"
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Inline Search Bar */}
      {searchOpen && (
        <div className="border-t border-white/70 bg-white/55 backdrop-blur-md px-4 py-3 rounded-b-2xl">
          <form
            onSubmit={handleSearchFormSubmit}
            className="max-w-3xl mx-auto flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
                placeholder="Search epoxy resin, gypsum powder, soy wax, acrylics, canvas..."
                aria-label="Search art and craft supplies"
                autoFocus
                className="w-full h-11 pl-10 pr-4 bg-white/85 border border-white/90 rounded-xl text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#0B6E68]"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 bg-[#0B6E68] text-white text-sm font-semibold rounded-xl hover:bg-[#085550] transition-colors whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Clean Mobile Drawer Navigation Menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-white/70 bg-white/75 backdrop-blur-md rounded-b-2xl">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {navItems.map((item) => (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    activeView === item.view
                      ? 'bg-[#0B6E68]/12 text-[#0B6E68] font-semibold'
                      : 'text-[#0F172A] hover:bg-white/80'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
