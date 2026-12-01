import { Grid2X2, Home, PackageSearch, Search, ShoppingBag } from 'lucide-react';
import type { AppView } from '../types';

interface MobileBottomNavProps {
  activeView: AppView;
  cartCount: number;
  searchActive: boolean;
  onNavigate: (view: AppView) => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
}

export function MobileBottomNav({
  activeView,
  cartCount,
  searchActive,
  onNavigate,
  onOpenSearch,
  onOpenCart,
}: MobileBottomNavProps) {
  const tabClass = (active: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 min-h-[44px] w-full text-[11px] font-medium transition-colors ${
      active ? 'text-[#0B6E68] font-semibold' : 'text-[#64748B] hover:text-[#0F172A]'
    }`;

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 no-print"
    >
      <div className="grid grid-cols-5 items-center h-14 px-1">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={tabClass(activeView === 'home' && !searchActive)}
        >
          <Home className="w-5 h-5" />
          <span className="truncate">Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('shop')}
          className={tabClass(activeView === 'shop' && !searchActive)}
        >
          <Grid2X2 className="w-5 h-5" />
          <span className="truncate">Categories</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className={tabClass(searchActive)}
        >
          <Search className="w-5 h-5" />
          <span className="truncate">Search</span>
        </button>

        <button
          type="button"
          onClick={onOpenCart}
          aria-label={`Open cart with ${cartCount} items`}
          className={tabClass(false)}
        >
          <span className="relative inline-flex items-center justify-center">
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E06D2B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </span>
          <span className="truncate">Cart</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('track-order')}
          className={tabClass(activeView === 'track-order' && !searchActive)}
        >
          <PackageSearch className="w-5 h-5" />
          <span className="truncate">Track Order</span>
        </button>
      </div>
    </nav>
  );
}
