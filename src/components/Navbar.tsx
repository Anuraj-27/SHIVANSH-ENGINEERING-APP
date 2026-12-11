import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Menu, X, Layers, Cog } from 'lucide-react';
import { useRouter, Link, RoutePath } from '../router/Router';

interface ProductMenuItem {
  label: string;
  href: RoutePath;
  icon: 'layers' | 'cog';
}

const PRODUCT_MENU_ITEMS: ProductMenuItem[] = [
  { label: 'Processing Line', href: '/products/processing-line', icon: 'layers' },
  { label: 'Equipments', href: '/products/equipments', icon: 'cog' },
];

export const Navbar: React.FC = () => {
  const { currentPath, navigate } = useRouter();
  const [productsOpen, setProductsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileProductsOpen, setMobileProductsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const productsButtonRef = useRef<HTMLButtonElement>(null);

  // Close desktop dropdown on outside click or Escape
  useEffect(() => {
    if (!productsOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProductsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProductsOpen(false);
        productsButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [productsOpen]);

  // Close menus whenever route changes (including browser back/forward)
  useEffect(() => {
    setProductsOpen(false);
    setMobileProductsOpen(false);
    setMobileMenuOpen(false);
  }, [currentPath]);

  const isProcessingLineActive =
    currentPath === '/products/processing-line' ||
    currentPath.startsWith('/products/processing-line/') ||
    currentPath === '/processing-line' ||
    currentPath.startsWith('/processing-line/');
  const isEquipmentsActive =
    currentPath === '/products/equipments' || currentPath === '/equipments';
  const isProductsActive = isProcessingLineActive || isEquipmentsActive;

  const isProductItemActive = (href: RoutePath) =>
    href === '/products/processing-line' ? isProcessingLineActive : isEquipmentsActive;

  const closeAllMenus = () => {
    setProductsOpen(false);
    setMobileProductsOpen(false);
    setMobileMenuOpen(false);
  };

  const handleNav = (path: RoutePath) => {
    navigate(path);
    closeAllMenus();
  };

  return (
    <header className="sticky top-0 z-50 bg-ivory border-b border-border font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-20">
          
          {/* Top Left: Company Logo & Name */}
          <Link
            href="/"
            onClick={closeAllMenus}
            aria-label="Shivansh Engineering — Home"
            className="flex items-center gap-1.5 min-[360px]:gap-2 sm:gap-2.5 md:gap-2 lg:gap-3 xl:gap-3.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded-lg shrink"
          >
            <img
              src="/assets/aistudio/image_2ce8df1a.png"
              alt=""
              aria-hidden="true"
              width={259}
              height={148}
              className="h-7 min-[360px]:h-8 sm:h-9 md:h-8 lg:h-11 xl:h-12 w-auto object-contain mix-blend-multiply shrink-0"
            />
            <img
              src="/shivansh-wordmark.png?v=2"
              alt=""
              aria-hidden="true"
              width={1166}
              height={109}
              className="w-[175px] min-[360px]:w-[215px] sm:w-[270px] md:w-[190px] lg:w-[300px] xl:w-[345px] max-w-full h-auto object-contain shrink select-none"
            />
          </Link>

          {/* Right / Center Alignment (Navigation Menu) */}
          <nav className="hidden md:flex items-center md:gap-4 lg:gap-6 xl:gap-8 shrink-0" aria-label="Main navigation">
            {/* About us */}
            <Link
              href="/about"
              onClick={closeAllMenus}
              className={`text-sm font-medium transition-colors duration-150 py-1 relative ${
                currentPath === '/about'
                  ? 'text-ink font-semibold border-b-2 border-sage'
                  : 'text-ink/85 hover:text-ink border-b-2 border-transparent hover:border-sage'
              }`}
            >
              About us
            </Link>

            {/* Compact Two-Link Products Menu */}
            <div className="relative" ref={dropdownRef}>
              <button
                ref={productsButtonRef}
                type="button"
                onClick={() => setProductsOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 text-sm font-medium transition-colors duration-150 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded ${
                  isProductsActive
                    ? 'text-ink font-semibold border-b-2 border-sage'
                    : 'text-ink/85 hover:text-ink border-b-2 border-transparent hover:border-sage'
                }`}
                aria-expanded={productsOpen}
                aria-controls="desktop-products-menu"
              >
                <span>Products</span>
                <ChevronDown
                  className={`w-4 h-4 text-sage transition-transform duration-150 ${
                    productsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {productsOpen && (
                <div
                  id="desktop-products-menu"
                  className="absolute top-full left-0 mt-2 w-56 bg-ivory rounded-xl shadow-card-elevated border border-border-strong p-1.5 z-50 text-ink"
                >
                  <ul className="space-y-1">
                    {PRODUCT_MENU_ITEMS.map((item) => {
                      const active = isProductItemActive(item.href);
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={closeAllMenus}
                            className={`w-full px-3 py-2.5 rounded-lg text-sm transition-colors duration-150 flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                              active
                                ? 'bg-canvas text-ink font-semibold border border-border'
                                : 'text-ink font-medium hover:bg-canvas border border-transparent'
                            }`}
                          >
                            {item.icon === 'layers' ? (
                              <Layers className="w-4 h-4 text-sage shrink-0" />
                            ) : (
                              <Cog className="w-4 h-4 text-sage shrink-0" />
                            )}
                            <span>{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>

            {/* Services */}
            <Link
              href="/services"
              onClick={closeAllMenus}
              className={`text-sm font-medium transition-colors duration-150 py-1 relative ${
                currentPath === '/services'
                  ? 'text-ink font-semibold border-b-2 border-sage'
                  : 'text-ink/85 hover:text-ink border-b-2 border-transparent hover:border-sage'
              }`}
            >
              Services
            </Link>

            {/* Facilities */}
            <Link
              href="/facilities"
              onClick={closeAllMenus}
              className={`text-sm font-medium transition-colors duration-150 py-1 relative ${
                currentPath === '/facilities'
                  ? 'text-ink font-semibold border-b-2 border-sage'
                  : 'text-ink/85 hover:text-ink border-b-2 border-transparent hover:border-sage'
              }`}
            >
              Facilities
            </Link>

            {/* Gallery */}
            <Link
              href="/gallery"
              onClick={closeAllMenus}
              className={`text-sm font-medium transition-colors duration-150 py-1 relative ${
                currentPath === '/gallery'
                  ? 'text-ink font-semibold border-b-2 border-sage'
                  : 'text-ink/85 hover:text-ink border-b-2 border-transparent hover:border-sage'
              }`}
            >
              Gallery
            </Link>

            {/* Contact us (Primary solid #29434F button with #FFFCF6 ivory text) */}
            <button
              type="button"
              onClick={() => handleNav('/contact')}
              className="px-5 py-2.5 text-xs font-semibold text-ivory bg-ink hover:bg-ink-hover rounded-xl transition-colors duration-150 shadow-soft-diffused font-sans"
            >
              Contact us
            </button>
          </nav>

          {/* Mobile hamburger button */}
          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen((prev) => {
                  const next = !prev;
                  if (!next) setMobileProductsOpen(false);
                  return next;
                });
              }}
              className="p-2 text-ink hover:bg-canvas rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden bg-ivory border-b border-border px-4 pt-3 pb-6 space-y-2 shadow-card-elevated max-h-[85vh] overflow-y-auto"
        >
          <Link
            href="/about"
            onClick={closeAllMenus}
            className={`block w-full text-left py-2.5 text-base font-medium border-b border-border transition-colors duration-150 ${
              currentPath === '/about' ? 'text-ink font-semibold underline decoration-sage underline-offset-4' : 'text-ink'
            }`}
          >
            About us
          </Link>

          {/* Expandable Mobile Products Section */}
          <div className="border-b border-border">
            <button
              type="button"
              onClick={() => setMobileProductsOpen((prev) => !prev)}
              aria-expanded={mobileProductsOpen}
              aria-controls="mobile-products-menu"
              className={`w-full flex items-center justify-between py-2.5 text-base transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded ${
                isProductsActive
                  ? 'text-ink font-semibold underline decoration-sage underline-offset-4'
                  : 'text-ink font-medium'
              }`}
            >
              <span>Products</span>
              <ChevronDown
                className={`w-4 h-4 text-sage transition-transform duration-150 ${
                  mobileProductsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {mobileProductsOpen && (
              <ul id="mobile-products-menu" className="pb-3 pl-2 space-y-1">
                {PRODUCT_MENU_ITEMS.map((item) => {
                  const active = isProductItemActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={closeAllMenus}
                        className={`w-full px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                          active
                            ? 'bg-canvas font-semibold text-ink border border-border'
                            : 'text-ink font-medium hover:bg-canvas border border-transparent'
                        }`}
                      >
                        {item.icon === 'layers' ? (
                          <Layers className="w-4 h-4 text-sage shrink-0" />
                        ) : (
                          <Cog className="w-4 h-4 text-sage shrink-0" />
                        )}
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Link
            href="/services"
            onClick={closeAllMenus}
            className={`block w-full text-left py-2.5 text-base font-medium border-b border-border transition-colors duration-150 ${
              currentPath === '/services' ? 'text-ink font-semibold underline decoration-sage underline-offset-4' : 'text-ink'
            }`}
          >
            Services
          </Link>

          <Link
            href="/facilities"
            onClick={closeAllMenus}
            className={`block w-full text-left py-2.5 text-base font-medium border-b border-border transition-colors duration-150 ${
              currentPath === '/facilities' ? 'text-ink font-semibold underline decoration-sage underline-offset-4' : 'text-ink'
            }`}
          >
            Facilities
          </Link>

          <Link
            href="/gallery"
            onClick={closeAllMenus}
            className={`block w-full text-left py-2.5 text-base font-medium border-b border-border transition-colors duration-150 ${
              currentPath === '/gallery' ? 'text-ink font-semibold underline decoration-sage underline-offset-4' : 'text-ink'
            }`}
          >
            Gallery
          </Link>

          <Link
            href="/contact"
            onClick={closeAllMenus}
            className={`block w-full text-left py-2.5 text-base font-medium border-b border-border transition-colors duration-150 ${
              currentPath === '/contact' ? 'text-ink font-semibold underline decoration-sage underline-offset-4' : 'text-ink'
            }`}
          >
            Contact us
          </Link>

          <div className="pt-3">
            <button
              type="button"
              onClick={() => handleNav('/contact')}
              className="w-full py-3 text-center text-sm font-semibold text-ivory bg-ink hover:bg-ink-hover rounded-xl transition-colors duration-150 shadow-soft-diffused"
            >
              Request Quote
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};
