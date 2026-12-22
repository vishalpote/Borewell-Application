import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Route, Switch, useLocation } from "wouter";
import {
  Activity, ArrowRight, Boxes, ChevronDown, CircleHelp, FilePlus2, FileText, Gauge,
  LayoutDashboard, LogOut, Menu, Package, Ruler, Search, Settings2, ShieldCheck,
  Store, Tags, X,
} from "lucide-react";
import { ThemeToggle } from "../shared/theme/ThemeToggle";
import { useTheme } from "../shared/theme/ThemeContext";
import DashboardPage from "../features/dashboard/DashboardPage";
import MaterialsPage from "../features/materials/MaterialsPage";
import CategoriesPage from "../features/categories/CategoriesPage";
import UnitsPage from "../features/units/UnitsPage";
import ShopProfilePage from "../features/shop-profile/ShopProfilePage";
import NewQuotationPage from "../features/quotations/NewQuotationPage";
import QuotationHistoryPage from "../features/quotations/QuotationHistoryPage";
import NewInvoicePage from "../features/invoices/NewInvoicePage";
import InvoiceHistoryPage from "../features/invoices/InvoiceHistoryPage";
import GstReportsPage from "../features/gst/GstReportsPage";

const navGroups = [
  { label: "WORKSPACE", items: [
    { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/materials", label: "Materials", icon: Package },
    { to: "/categories", label: "Categories", icon: Tags },
    { to: "/units", label: "Units", icon: Ruler },
  ] },
  { label: "DOCUMENTS", items: [
    { to: "/quotations/new", label: "New quotation", icon: FilePlus2 },
    { to: "/quotations", label: "Quotation history", icon: FileText },
    { to: "/invoices/new", label: "New invoice", icon: FilePlus2 },
    { to: "/invoices", label: "Invoice history", icon: Boxes },
  ] },
  { label: "PREFERENCES", items: [
    { to: "/shop", label: "Shop profile", icon: Store },
    { to: "/settings", label: "GST reports", icon: Settings2 },
  ] },
];

const allRoutes = navGroups.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label })),
);

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const staticTitles = {
  "/materials": ["Material master", "Manage your products, prices and tax details."],
  "/categories": ["Categories", "Organize the materials you sell."],
  "/units": ["Unit master", "Choose the measures that fit your products."],
  "/quotations/new": ["Create quotation", "Build a customer-ready quotation."],
  "/quotations": ["Quotation history", "Find and manage your quotations."],
  "/invoices": ["Invoices", "Your issued bills, all in one place."],
  "/invoices/new": ["Issue invoice", "Create a customer invoice with configured GST details."],
  "/shop": ["Shop profile", "Your business details for documents."],
  "/settings": ["GST reports", "Review GST collected on issued invoices."],
};

export default function AppLayout({ user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [location, navigate] = useLocation();
  const searchRef = useRef(null);
  const searchWrapRef = useRef(null);
  const { isDark, toggleTheme } = useTheme();

  const title = location === "/"
    ? [getGreeting(), "Here’s what’s happening with your shop today."]
    : staticTitles[location] || [getGreeting(), "Here’s what’s happening with your shop today."];

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.innerWidth <= 768) {
          setMobileSearchOpen(true);
        } else {
          searchRef.current?.focus();
          setSearchFocused(true);
        }
      } else if (event.key === "Escape") {
        setSearchFocused(false);
        setMobileSearchOpen(false);
        setHelpOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (event) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return allRoutes.slice(0, 6);
    return allRoutes.filter(
      (item) =>
        item.label.toLowerCase().includes(trimmed) ||
        item.group.toLowerCase().includes(trimmed) ||
        item.to.toLowerCase().includes(trimmed),
    );
  }, [query]);

  const jumpTo = (to) => {
    navigate(to);
    setQuery("");
    setSearchFocused(false);
    setMobileSearchOpen(false);
    setMenuOpen(false);
  };

  return (
    <div className="app-shell">
      {menuOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Activity size={21} strokeWidth={2.5} /></div>
          <div><strong>wellflow<span>.</span></strong><small>BOREWELL SHOP</small></div>
          <button className="icon-btn sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="workspace-switcher">
          <div className="workspace-avatar">{(user.shopName || "W").slice(0, 1).toUpperCase()}</div>
          <div className="workspace-copy">
            <strong>{user.shopName || "My workspace"}</strong>
            <span>Code: {user.userCode || "—"}</span>
          </div>
          <ChevronDown size={16} className="muted" />
        </div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navGroups.map((group) => (
            <section className="nav-group" key={group.label}>
              <p className="nav-group-label">{group.label}</p>
              {group.items.map((item) => <NavItem key={item.to} {...item} closeMenu={() => setMenuOpen(false)} />)}
            </section>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-theme-row">
            <span className="sidebar-theme-label">APPEARANCE</span>
            <ThemeToggle variant="segmented" />
          </div>
          <button type="button" className="help-card" onClick={() => setHelpOpen(true)}>
            <div className="help-icon"><CircleHelp size={17} /></div>
            <div><strong>Need a hand?</strong><span>Shortcuts & tips</span></div>
            <ChevronDown size={14} />
          </button>
          <div className="profile-row">
            <div className="profile-avatar">{(user.name || "A").slice(0, 1).toUpperCase()}</div>
            <div className="profile-copy">
              <strong>{user.name}</strong>
              <span>@{user.username || user.email} · {user.userCode}</span>
            </div>
            <button className="icon-btn logout-btn" onClick={onLogout} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{title[0]}</strong></div>
          <div className="topbar-actions">
            <div className="global-search-wrap" ref={searchWrapRef}>
              <label className="global-search">
                <Search size={16} />
                <input
                  ref={searchRef}
                  placeholder="Jump to page..."
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setSearchFocused(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && searchResults.length > 0) {
                      event.preventDefault();
                      jumpTo(searchResults[0].to);
                    }
                  }}
                />
                <kbd>⌘K</kbd>
              </label>
              {searchFocused && (
                <div className="quick-jump-menu" role="listbox" aria-label="Quick navigation">
                  {searchResults.length === 0 ? (
                    <div className="quick-jump-empty">No matching module for "{query}"</div>
                  ) : (
                    searchResults.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button type="button" key={item.to} className="quick-jump-item" onClick={() => jumpTo(item.to)}>
                          <span className="quick-jump-icon"><Icon size={15} /></span>
                          <span className="quick-jump-copy"><strong>{item.label}</strong><span>{item.group}</span></span>
                          <ArrowRight size={14} className="muted" />
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
            <button className="icon-btn mobile-search-btn" onClick={() => setMobileSearchOpen(true)} aria-label="Quick jump"><Search size={18} /></button>
            <ThemeToggle variant="pill" />
            <div className="topbar-divider" />
            <button className="icon-btn notification-btn" aria-label="Workspace secure status" title="Workspace secure & connected" onClick={() => setHelpOpen(true)}><ShieldCheck size={18} /><i /></button>
            <div className="topbar-date">{new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "2-digit", month: "short" }).format(now)}</div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> YOUR BUSINESS, IN FLOW</div>
              <h1>{title[0]}</h1>
              <p>{title[1]}</p>
            </div>
            <div className="heading-actions">
              {location === "/" && <Link className="button button-primary heading-quote-button" href="/quotations/new"><FilePlus2 size={16} /> New quotation</Link>}
              <div className="heading-date"><span>LOCAL TIME</span><strong>{new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" }).format(now)}</strong></div>
            </div>
          </div>
          <div className="page-transition" key={location}>
            <Switch>
              <Route path="/" component={() => <DashboardPage user={user} />} />
              <Route path="/materials" component={MaterialsPage} />
              <Route path="/categories" component={CategoriesPage} />
              <Route path="/units" component={UnitsPage} />
              <Route path="/quotations/new" component={NewQuotationPage} />
              <Route path="/quotations" component={QuotationHistoryPage} />
              <Route path="/invoices/new" component={NewInvoicePage} />
              <Route path="/invoices" component={InvoiceHistoryPage} />
              <Route path="/settings" component={GstReportsPage} />
              <Route path="/shop" component={ShopProfilePage} />
              <Route component={() => <ComingSoon title={title[0]} />} />
            </Switch>
          </div>
          <footer className="page-footer"><span>WellFlow <i>•</i> Built for the way your shop works.</span><span>Secure owner workspace <ShieldCheck size={13} /></span></footer>
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <Link href="/" className={`mobile-nav-item ${location === "/" ? "active" : ""}`}>
          <LayoutDashboard size={19} />
          <span>Home</span>
        </Link>
        <Link href="/materials" className={`mobile-nav-item ${location === "/materials" ? "active" : ""}`}>
          <Package size={19} />
          <span>Materials</span>
        </Link>
        <Link href="/quotations/new" className={`mobile-nav-item mobile-nav-cta ${location === "/quotations/new" ? "active" : ""}`}>
          <FilePlus2 size={19} />
          <span>Quote</span>
        </Link>
        <Link href="/invoices" className={`mobile-nav-item ${location.startsWith("/invoices") ? "active" : ""}`}>
          <Boxes size={19} />
          <span>Invoices</span>
        </Link>
        <button type="button" className={`mobile-nav-item ${menuOpen ? "active" : ""}`} onClick={() => setMenuOpen(true)}>
          <Menu size={19} />
          <span>More</span>
        </button>
      </nav>

      {mobileSearchOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMobileSearchOpen(false); }}>
          <section className="modal-card modal-small" role="dialog" aria-modal="true" aria-label="Quick navigation">
            <div className="modal-heading">
              <div>
                <span className="section-kicker">QUICK JUMP</span>
                <h2>Go to module</h2>
              </div>
              <button className="icon-btn" onClick={() => setMobileSearchOpen(false)} aria-label="Close"><X size={19} /></button>
            </div>
            <label className="toolbar-search" style={{ width: "100%", marginBottom: "12px" }}>
              <Search size={16} />
              <input
                autoFocus
                placeholder="Search pages (materials, GST, invoices)..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              {searchResults.map((item) => {
                const Icon = item.icon;
                return (
                  <button type="button" key={item.to} className="quick-jump-item" onClick={() => jumpTo(item.to)}>
                    <span className="quick-jump-icon"><Icon size={16} /></span>
                    <span className="quick-jump-copy"><strong>{item.label}</strong><span>{item.group}</span></span>
                    <ArrowRight size={15} className="muted" />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {helpOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false); }}>
          <section className="modal-card modal-small" role="dialog" aria-modal="true" aria-labelledby="help-modal-title">
            <div className="modal-heading">
              <div>
                <span className="section-kicker">WORKSPACE GUIDE</span>
                <h2 id="help-modal-title">Tips &amp; shortcuts</h2>
                <p>Get around WellFlow quickly on desktop or mobile.</p>
              </div>
              <button className="icon-btn" onClick={() => setHelpOpen(false)} aria-label="Close"><X size={19} /></button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div className="quote-info" style={{ marginTop: 0 }}>
                <ShieldCheck size={16} />
                <span><strong>Private shop workspace:</strong> All materials, quotations, invoices, and GST summaries belong strictly to <strong>{user.shopName || "your shop"}</strong>.</span>
              </div>
              <div className="detail-shop" style={{ marginBottom: 0 }}>
                <strong>Quick keyboard shortcuts</strong>
                <span>Press <kbd>⌘K</kbd> or <kbd>Ctrl+K</kbd> anywhere to jump between modules.</span>
                <span>Current appearance: <strong>{isDark ? "Dark mode" : "Light mode"}</strong></span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "6px" }}>
                <button type="button" className="button button-quiet" onClick={toggleTheme}>
                  Switch to {isDark ? "light" : "dark"} theme
                </button>
                <button type="button" className="button button-primary" onClick={() => setHelpOpen(false)}>Got it</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function NavItem({ to, label, icon: Icon, badge, closeMenu }) {
  const [location] = useLocation();
  const active = location === to;
  return (
    <Link href={to} onClick={closeMenu} className={`nav-link ${active ? "active" : ""}`}>
      <Icon size={18} strokeWidth={1.85} />
      <span>{label}</span>
      {badge && <small className="nav-badge">{badge}</small>}
    </Link>
  );
}

function ComingSoon({ title }) {
  return (
    <section className="coming-card">
      <div className="coming-icon"><Gauge size={23} /></div>
      <div>
        <span className="coming-kicker">COMING UP NEXT</span>
        <h2>{title} is being prepared</h2>
        <p>Your workspace is ready for this module. Complete your shop setup and add your materials to get started.</p>
      </div>
    </section>
  );
}
