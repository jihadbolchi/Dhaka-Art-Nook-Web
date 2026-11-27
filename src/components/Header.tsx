import { useState } from 'react';
import {
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppView, StorefrontSettings } from '../types';
import { SafeImage } from './SafeImage';

interface HeaderProps {
  settings: StorefrontSettings;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  searchQuery: string;
  onSearchSubmit: (query: string) => void;
  currentUser: User | null;
  isAdmin: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function Header({
  settings,
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  searchQuery,
  onSearchSubmit,
  currentUser,
  isAdmin,
  onOpenAuth,
  onSignOut,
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
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Logo + Name */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00685B] rounded-lg py-1"
          aria-label="Dhaka Art Nook Home"
        >
          <div className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 bg-white shrink-0">
            <SafeImage
              src={settings.logoUrl}
              alt="Dhaka Art Nook Logo"
              className="w-full h-full object-contain"
              fallbackLabel="DAN"
              priority
            />
          </div>
          <span className="font-display font-extrabold text-base sm:text-lg tracking-tight whitespace-nowrap shrink-0">
            <span className="text-[#00685B]">DHAKA ART </span>
            <span className="text-[#FF7A00]">NOOK</span>
          </span>
        </button>

        {/* Zone 2: Clean Desktop Navigation Links */}
        <nav
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#64748B]"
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
                    ? 'text-[#00685B] border-[#00685B] font-semibold'
                    : 'border-transparent hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search, Cart & Menu Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
            aria-label="Search products"
            aria-expanded={searchOpen}
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative w-10 h-10 rounded-lg flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
            aria-label={`Open shopping cart with ${cartCount} items`}
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#FF7A00] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="relative w-10 h-10 rounded-lg flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            {currentUser && !menuOpen && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#00685B] ring-2 ring-white"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Inline Search Bar */}
      {searchOpen && (
        <div className="border-t border-slate-200 bg-[#F8FAFC] px-4 py-3">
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
                className="w-full h-11 pl-10 pr-4 bg-white border border-slate-200 rounded-lg text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#00685B]"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 bg-[#00685B] text-white text-sm font-semibold rounded-lg hover:bg-[#005248] transition-colors whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Clean Slide-Down / Drawer Navigation Menu */}
      {menuOpen && (
        <div className="border-t border-slate-200 bg-white shadow-lg">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 md:hidden">
              {navItems.map((item) => (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    activeView === item.view
                      ? 'bg-[#00685B]/10 text-[#00685B] font-semibold'
                      : 'text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="border-t border-slate-100 md:border-t-0 pt-3 md:pt-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              {currentUser ? (
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <div className="text-sm text-[#64748B] mr-2">
                    Signed in as{' '}
                    <span className="font-semibold text-[#0F172A]">
                      {currentUser.displayName || currentUser.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNav('my-orders')}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-[#0F172A] bg-[#F8FAFC] border border-slate-200 hover:border-[#00685B] transition-colors whitespace-nowrap"
                  >
                    <Package className="w-4 h-4 text-[#00685B]" />
                    My Account / Order History
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleNav('admin')}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold text-white bg-[#00685B] hover:bg-[#005248] transition-colors whitespace-nowrap"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Admin Dashboard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-start sm:justify-end w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuth();
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#00685B] hover:bg-[#005248] transition-colors whitespace-nowrap shrink-0"
                  >
                    <UserIcon className="w-4 h-4" />
                    Sign In / Sign Up
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
