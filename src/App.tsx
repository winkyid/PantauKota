import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Database,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { ComplaintMap } from '@/src/components/ComplaintMap';
import { ReportFormDialog } from '@/src/components/ReportFormDialog';
import { ComplaintDetailDialog } from '@/src/components/ComplaintDetailDialog';
import { ProfileDialog } from '@/src/components/ProfileDialog';
import { TrendsAndSchemaView } from '@/src/components/TrendsAndSchemaView';
import { AuthorAvatar } from '@/src/components/AuthorAvatar';
import { PalangkaKotaLogo } from '@/src/components/PalangkaKotaLogo';
import { auth, googleProvider } from '@/src/lib/firebase';
import {
  getOrCreateContributorProfile,
  subscribePublicComplaints,
  syncTwoNewsComplaints,
} from '@/src/services/complaintsService';
import {
  type ComplaintDomain,
  type ComplaintReport,
  type ComplaintStatus,
  type ContributorProfile,
  DOMAIN_META,
  formatPostTimestamp,
  SEVERITY_META,
  STATUS_META,
} from '@/src/types/complaint';

type WorkspaceSection = 'explorer' | 'trends' | 'governance';

const KECAMATAN_OPTIONS = [
  'all',
  'Pahandut',
  'Jekan Raya',
  'Sabangau',
  'Bukit Batu',
  'Rakumpit',
] as const;

export default function App() {
  const [section, setSection] = useState<WorkspaceSection>('explorer');
  const [mobilePane, setMobilePane] = useState<'both' | 'feed' | 'map'>('both');
  const [darkMode, setDarkMode] = useState(true);

  // Firebase Auth & Profile State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [myProfile, setMyProfile] = useState<ContributorProfile | null>(null);

  // Complaints Data State
  const [complaints, setComplaints] = useState<ComplaintReport[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [syncingNews, setSyncingNews] = useState(false);

  // Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<ComplaintDomain | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all'>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');

  // Dialog & View Mode State (Contribution dialogs remain closed until explicitly initiated)
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailInitialPhoto, setDetailInitialPhoto] = useState(0);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);

  // Profile Modal State
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileTarget, setProfileTarget] = useState<{
    uid: string;
    name?: string;
    handle?: string;
    avatarUrl?: string;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        getOrCreateContributorProfile(currentUser)
          .then((prof) => setMyProfile(prof))
          .catch(() => {});
      } else {
        setMyProfile(null);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    setLoadingData(true);
    const unsub = subscribePublicComplaints(
      (items) => {
        setComplaints(items);
        setLoadingData(false);
        setDataError(null);
      },
      (err) => {
        setDataError(err.message);
        setLoadingData(false);
      }
    );
    return unsub;
  }, []);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      toast.success('Berhasil masuk ke akun kontributor.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    toast.success('Anda telah keluar dari akun.');
  };

  const handleSyncTwoNews = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }
    setSyncingNews(true);
    try {
      const count = await syncTwoNewsComplaints(user, myProfile);
      toast.success(`${count} laporan berbasis berita Kota Palangka Raya siap ditampilkan.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat data berita.');
    } finally {
      setSyncingNews(false);
    }
  };

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((item) => {
      if (domainFilter !== 'all' && item.domain !== domainFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (
        districtFilter !== 'all' &&
        item.district.toLowerCase() !== districtFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.locationLabel.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.authorHandle.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q) || `#${t}`.toLowerCase().includes(q))
      );
    });
  }, [complaints, domainFilter, statusFilter, districtFilter, searchQuery]);

  const selectedComplaint = useMemo(
    () => complaints.find((c) => c.id === selectedComplaintId) ?? null,
    [complaints, selectedComplaintId]
  );

  const openComplaintDetail = (item: ComplaintReport, photoIndex = 0) => {
    setSelectedComplaintId(item.id);
    setDetailInitialPhoto(photoIndex);
    setDetailOpen(true);
  };

  const openAuthorProfile = (item: ComplaintReport) => {
    setProfileTarget({
      uid: item.authorUid,
      name: item.authorName,
      handle: item.authorHandle,
      avatarUrl: item.authorAvatarUrl,
    });
    setProfileOpen(true);
  };

  const openMyProfile = () => {
    if (!user) return;
    setProfileTarget({
      uid: user.uid,
      name: myProfile?.displayName || user.displayName || 'Warga Palangka Raya',
      handle: myProfile?.handle,
      avatarUrl: myProfile?.photoURL || user.photoURL || '',
    });
    setProfileOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-background text-foreground overflow-x-clip">
        <Toaster position="top-right" richColors theme={darkMode ? 'dark' : 'light'} />

        {/* Strict 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-background/95">
          <div className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
            <button
              type="button"
              onClick={() => setSection('explorer')}
              className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0 cursor-pointer"
            >
              <PalangkaKotaLogo className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 text-foreground" />
              <div className="min-w-0 leading-tight">
                <span className="block text-sm sm:text-base font-bold tracking-tight font-display text-foreground truncate">
                  PantauKota
                </span>
                <span className="block text-[10px] sm:text-[11px] font-mono text-muted-foreground truncate">
                  Palangka Raya
                </span>
              </div>
            </button>

            <nav
              aria-label="Navigasi Utama"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground"
            >
              {(
                [
                  { id: 'explorer', label: 'Linimasa & Peta' },
                  { id: 'trends', label: 'Tren & Skema' },
                  { id: 'governance', label: 'Tata Kelola' },
                ] as const
              ).map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-foreground text-foreground font-semibold'
                        : 'border-transparent hover:text-foreground hover:border-border'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="shrink-0">
              <Button
                type="button"
                size="sm"
                className="h-9 sm:h-10 px-3 sm:px-4 rounded-full text-xs sm:text-sm"
                onClick={() => setReportDialogOpen(true)}
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">Kontribusi</span>
                <span className="hidden sm:inline">Mulai Kontribusi</span>
              </Button>
            </div>
          </div>
        </header>

        {/* Mobile / Narrow Nav */}
        <div className="md:hidden border-b border-border bg-card px-3 py-2 grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'explorer', label: 'Linimasa & Peta' },
              { id: 'trends', label: 'Tren & Skema' },
              { id: 'governance', label: 'Tata Kelola' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-2 py-1.5 rounded-md text-[11px] sm:text-xs font-medium text-center truncate cursor-pointer transition-colors ${
                section === item.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-muted-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="flex-1 mx-auto w-full max-w-[1440px] px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 sm:space-y-6">
          {/* Compact Social Header + Account Chip & Theme Toggle */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-border">
            <div className="space-y-1 max-w-3xl">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-balance">
                Linimasa &amp; Peta Keluhan Publik Kota Palangka Raya
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Pusat informasi publik independen berbasis crowdsourcing warga tanpa keterikatan SLA instansi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {authReady && (
                <>
                  {user ? (
                    <>
                      <button
                        type="button"
                        onClick={openMyProfile}
                        className="flex items-center gap-2.5 rounded-full border border-border bg-card pl-1.5 pr-3.5 py-1 hover:bg-secondary transition-colors cursor-pointer"
                      >
                        <AuthorAvatar
                          name={myProfile?.displayName || user.displayName || 'Warga'}
                          avatarUrl={myProfile?.photoURL || user.photoURL || ''}
                          size="sm"
                        />
                        <div className="text-left leading-tight">
                          <span className="text-xs font-semibold block">
                            {myProfile?.displayName || user.displayName || 'Kontributor'}
                          </span>
                          <span className="text-[11px] font-mono text-muted-foreground block">
                            {myProfile?.handle || '@wargapky'}
                          </span>
                        </div>
                      </button>

                      <Button type="button" size="sm" variant="outline" onClick={handleSignOut}>
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Keluar</span>
                      </Button>
                    </>
                  ) : (
                    <Button type="button" size="sm" variant="outline" onClick={handleSignIn}>
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Masuk Akun</span>
                    </Button>
                  )}
                </>
              )}

              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Ubah tema hitam atau putih"
                onClick={() => setDarkMode((prev) => !prev)}
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          {(section === 'explorer' || section === 'trends') && (
            <div className="grid grid-cols-2 md:grid-cols-12 gap-2.5 sm:gap-3 items-center">
              <div className="col-span-2 md:col-span-5 relative">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-3" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari laporan, jalan, @akun, kecamatan, atau #tag..."
                  className="pl-9 rounded-full"
                />
              </div>

              <div className="col-span-2 sm:col-span-2 md:col-span-3">
                <Select
                  value={domainFilter}
                  onValueChange={(v) => setDomainFilter(v as ComplaintDomain | 'all')}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Semua Domain" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Domain (6)</SelectItem>
                    {Object.entries(DOMAIN_META).map(([key, meta]) => (
                      <SelectItem key={key} value={key}>
                        {meta.shortLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-1 md:col-span-2">
                <Select value={districtFilter} onValueChange={(v) => setDistrictFilter(v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Semua Kecamatan" />
                  </SelectTrigger>
                  <SelectContent>
                    {KECAMATAN_OPTIONS.map((kec) => (
                      <SelectItem key={kec} value={kec}>
                        {kec === 'all' ? 'Semua Kecamatan' : `Kec. ${kec}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-1 md:col-span-2">
                <Select
                  value={statusFilter}
                  onValueChange={(v) => setStatusFilter(v as ComplaintStatus | 'all')}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Semua Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Status</SelectItem>
                    <SelectItem value="reported">Dilaporkan</SelectItem>
                    <SelectItem value="community_verified">Terverifikasi</SelectItem>
                    <SelectItem value="archived">Diarsipkan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {dataError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
              Terjadi kendala saat menyinkronkan data Firestore: {dataError}
            </div>
          )}

          <AnimatePresence mode="wait">
            {section === 'explorer' && (
              <motion.section
                key="section-explorer"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                {/* Mobile Viewport Mode Switcher (Semua / Linimasa / Peta) */}
                <div className="lg:hidden grid grid-cols-3 gap-1.5 rounded-lg border border-border bg-card p-1">
                  {(
                    [
                      { id: 'both', label: 'Semua' },
                      { id: 'feed', label: 'Linimasa' },
                      { id: 'map', label: 'Peta' },
                    ] as const
                  ).map((pane) => (
                    <button
                      key={pane.id}
                      type="button"
                      onClick={() => setMobilePane(pane.id)}
                      className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        mobilePane === pane.id
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {pane.label}
                    </button>
                  ))}
                </div>

                {/* Social Feed (Threads/X style) + Sticky Palangka Raya Map */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                  {/* Left: Social Feed Stream (View Mode only: no inline composer!) */}
                  <div
                    className={`lg:col-span-6 space-y-3 min-w-0 ${
                      mobilePane === 'map' ? 'hidden lg:block' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-semibold">Linimasa Laporan Warga</h2>
                      <div className="flex items-center gap-3">
                        {user && complaints.length > 2 && (
                          <button
                            type="button"
                            onClick={handleSyncTwoNews}
                            disabled={syncingNews}
                            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 cursor-pointer"
                          >
                            {syncingNews ? 'Merampingkan...' : 'Reset ke 2 Data Berita'}
                          </button>
                        )}
                        <span className="text-xs font-mono tabular-nums text-muted-foreground">
                          {filteredComplaints.length} postingan
                        </span>
                      </div>
                    </div>

                    {loadingData ? (
                      <div className="space-y-3">
                        {[1, 2].map((n) => (
                          <div
                            key={n}
                            className="h-56 rounded-2xl border border-border bg-card animate-pulse"
                          />
                        ))}
                      </div>
                    ) : complaints.length === 0 ? (
                      <Card className="rounded-2xl">
                        <CardHeader>
                          <CardTitle>Belum Ada Postingan di Linimasa Palangka Raya</CardTitle>
                          <CardDescription>
                            Anda dapat memuat 2 laporan berdasarkan berita umum Kota Palangka Raya atau klik Mulai Kontribusi di kanan atas untuk membuat postingan baru.
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-3">
                          <Button
                            type="button"
                            onClick={handleSyncTwoNews}
                            disabled={syncingNews}
                          >
                            <Database className="h-4 w-4" />
                            <span>
                              {syncingNews
                                ? 'Memuat Data...'
                                : user
                                ? 'Muat 2 Data Berita Palangka Raya'
                                : 'Masuk & Muat 2 Data Berita'}
                            </span>
                          </Button>
                        </CardContent>
                      </Card>
                    ) : filteredComplaints.length === 0 ? (
                      <div className="rounded-2xl border border-border bg-card p-6 text-center space-y-2">
                        <p className="text-sm font-medium">
                          Tidak ada postingan yang cocok dengan filter aktif.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSearchQuery('');
                            setDomainFilter('all');
                            setStatusFilter('all');
                            setDistrictFilter('all');
                          }}
                        >
                          Atur Ulang Filter
                        </Button>
                      </div>
                    ) : (
                      <div className="divide-y divide-border rounded-2xl border border-border bg-card overflow-hidden">
                        {filteredComplaints.map((item) => {
                          const domainInfo =
                            DOMAIN_META[item.domain] ?? DOMAIN_META.infrastructure;
                          const severityInfo =
                            SEVERITY_META[item.severity] ?? SEVERITY_META.medium;
                          const statusInfo =
                            STATUS_META[item.status] ?? STATUS_META.reported;
                          const isSelected = item.id === selectedComplaintId;

                          return (
                            <article
                              key={item.id}
                              onMouseEnter={() => setSelectedComplaintId(item.id)}
                              className={`p-4 sm:p-5 transition-colors space-y-3 ${
                                isSelected ? 'bg-accent/40' : 'hover:bg-secondary/35'
                              }`}
                            >
                              {/* Social Post Author Header (Who + Exact Date & Clock Time) */}
                              <div className="flex items-start justify-between gap-2 sm:gap-3">
                                <button
                                  type="button"
                                  onClick={() => openAuthorProfile(item)}
                                  className="flex items-center gap-2.5 sm:gap-3 text-left group cursor-pointer min-w-0"
                                >
                                  <AuthorAvatar
                                    name={item.authorName}
                                    avatarUrl={item.authorAvatarUrl}
                                    size="md"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                      <span className="text-sm font-semibold text-foreground group-hover:underline truncate">
                                        {item.authorName}
                                      </span>
                                      <span className="text-xs font-mono text-muted-foreground truncate">
                                        {item.authorHandle}
                                      </span>
                                    </div>
                                    <span className="text-[11px] sm:text-xs font-mono tabular-nums text-muted-foreground block">
                                      {formatPostTimestamp(item.createdAt)}
                                    </span>
                                  </div>
                                </button>

                                <span
                                  className="text-xs font-medium shrink-0 pt-0.5"
                                  style={{ color: severityInfo.colorHex }}
                                >
                                  {severityInfo.label}
                                </span>
                              </div>

                              {/* Post Content */}
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() => openComplaintDetail(item, 0)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    openComplaintDetail(item, 0);
                                  }
                                }}
                                className="space-y-2 cursor-pointer focus-visible:outline-none"
                              >
                                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                  <span className="font-medium text-foreground">
                                    {domainInfo.shortLabel}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>Kec. {item.district}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{statusInfo.label}</span>
                                </div>

                                <h3 className="text-base font-semibold text-foreground leading-snug">
                                  {item.title}
                                </h3>

                                <p className="text-sm text-muted-foreground leading-relaxed">
                                  {item.description}
                                </p>

                                {item.tags.length > 0 && (
                                  <p className="text-xs font-mono text-foreground/80">
                                    {item.tags.map((t) => `#${t}`).join('  ')}
                                  </p>
                                )}
                              </div>

                              {/* Multi-Image Social Attachment Grid */}
                              {item.images.length > 0 && (
                                <div
                                  className={`grid gap-2 pt-1 ${
                                    item.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                                  }`}
                                >
                                  {item.images.slice(0, 4).map((imgUrl, idx) => (
                                    <button
                                      key={`${item.id}-img-${idx}`}
                                      type="button"
                                      onClick={() => openComplaintDetail(item, idx)}
                                      className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-secondary group cursor-pointer"
                                    >
                                      <img
                                        src={imgUrl}
                                        alt={`${item.title} - lampiran ${idx + 1}`}
                                        referrerPolicy="no-referrer"
                                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* Location Caption + Social Actions Bar */}
                              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs text-muted-foreground">
                                <span className="font-mono flex items-center gap-1.5 min-w-0 flex-1">
                                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                                  <span className="truncate">{item.locationLabel}</span>
                                </span>

                                <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedComplaintId(item.id);
                                      setMobilePane('map');
                                    }}
                                    className="hover:text-foreground transition-colors cursor-pointer"
                                  >
                                    Fokus Peta
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openComplaintDetail(item, 0)}
                                    className="inline-flex items-center gap-1.5 text-foreground font-medium hover:underline cursor-pointer"
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    <span className="font-mono tabular-nums">
                                      {item.validationCount}
                                    </span>
                                    <span>· Detail &amp; Validasi</span>
                                  </button>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right: Sticky Palangka Raya Spatial Map */}
                  <div
                    className={`lg:col-span-6 lg:sticky lg:top-20 space-y-3 min-w-0 ${
                      mobilePane === 'feed' ? 'hidden lg:block' : ''
                    }`}
                  >
                    <ComplaintMap
                      complaints={filteredComplaints}
                      selectedId={selectedComplaintId}
                      onSelectComplaint={(item) => openComplaintDetail(item, 0)}
                      heightClass="h-[320px] sm:h-[420px] lg:h-[580px]"
                    />

                    {/* Clean Unboxed Domain Filter Legend */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground pt-1">
                      {(Object.keys(DOMAIN_META) as ComplaintDomain[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setDomainFilter((prev) => (prev === d ? 'all' : d))
                          }
                          className={`inline-flex items-center gap-1.5 cursor-pointer transition-opacity ${
                            domainFilter !== 'all' && domainFilter !== d
                              ? 'opacity-40 hover:opacity-80'
                              : 'opacity-100'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: DOMAIN_META[d].colorHex }}
                          />
                          <span className="font-medium text-foreground">
                            {DOMAIN_META[d].shortLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.section>
            )}

            {section === 'trends' && (
              <TrendsAndSchemaView key="section-trends" complaints={filteredComplaints} />
            )}

            {section === 'governance' && (
              <motion.section
                key="section-governance"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 md:grid-cols-3 gap-6"
              >
                <Card>
                  <CardHeader>
                    <CardTitle>Independensi & Tanpa SLA</CardTitle>
                    <CardDescription>
                      Posisi platform sebagai pusat informasi publik terbuka.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground leading-relaxed space-y-2">
                    <p>
                      PantauKota Palangka Raya tidak terikat struktur organisasi maupun Service Level Agreement (SLA) dengan instansi atau operator layanan mana pun.
                    </p>
                    <p>
                      Status laporan mencerminkan observasi warga (<strong className="text-foreground">Dilaporkan</strong>, <strong className="text-foreground">Terverifikasi Komunitas</strong>, <strong className="text-foreground">Diarsipkan</strong>).
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Transparansi Profil & Waktu Postingan</CardTitle>
                    <CardDescription>
                      Akuntabilitas sosial setiap laporan lapangan.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground leading-relaxed space-y-2">
                    <p>
                      Setiap postingan memuat identitas akun kontributor (nama tampilan, <span className="font-mono text-xs text-foreground">@handle</span>), tanggal, dan jam publikasi (WIB) serta dokumentasi foto.
                    </p>
                    <p>
                      Kolom kontribusi dan validasi tersembunyi dalam mode baca hingga pengguna memilih untuk berkontribusi.
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Cakupan Spasial Kota Palangka Raya</CardTitle>
                    <CardDescription>
                      Peta OpenStreetMap bebas API key untuk 5 kecamatan.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground leading-relaxed space-y-2">
                    <p>
                      Koordinat keluhan dipetakan di atas lapisan OpenStreetMap bebas API key yang mencakup kecamatan Pahandut, Jekan Raya, Sabangau, Bukit Batu, dan Rakumpit.
                    </p>
                    <p>
                      Seluruh dataset ramping dapat diunduh bebas dalam format JSON maupun CSV melalui menu Tren &amp; Skema.
                    </p>
                  </CardContent>
                </Card>
              </motion.section>
            )}
          </AnimatePresence>
        </main>

        <footer className="border-t border-border bg-card mt-12">
          <div className="mx-auto max-w-[1440px] px-3 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground text-center sm:text-left">
            <span>
              PantauKota Palangka Raya · Pusat Informasi Web Terbuka (Independen, Tanpa SLA)
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSection('trends')}
                className="hover:text-foreground cursor-pointer"
              >
                Ekspor Data Terbuka
              </button>
              <button
                type="button"
                onClick={() => setSection('governance')}
                className="hover:text-foreground cursor-pointer"
              >
                Tata Kelola Data
              </button>
            </div>
          </div>
        </footer>

        {/* Contribution Composer Modal (Only opened when user clicks "Mulai Kontribusi") */}
        <ReportFormDialog
          open={reportDialogOpen}
          onOpenChange={setReportDialogOpen}
          user={user}
          profile={myProfile}
          onSignIn={handleSignIn}
          onCreated={(id) => setSelectedComplaintId(id)}
        />

        {/* Post Detail & Multi-Photo Gallery Modal */}
        <ComplaintDetailDialog
          complaint={selectedComplaint}
          open={detailOpen}
          onOpenChange={setDetailOpen}
          user={user}
          profile={myProfile}
          onSignIn={handleSignIn}
          onOpenAuthorProfile={openAuthorProfile}
          initialImageIndex={detailInitialPhoto}
        />

        {/* Author Account Profile Modal */}
        <ProfileDialog
          open={profileOpen}
          onOpenChange={setProfileOpen}
          targetUid={profileTarget?.uid ?? null}
          fallbackName={profileTarget?.name}
          fallbackHandle={profileTarget?.handle}
          fallbackAvatarUrl={profileTarget?.avatarUrl}
          currentUser={user}
          myProfile={myProfile}
          onProfileUpdated={(updated) => setMyProfile(updated)}
          allComplaints={complaints}
          onSelectComplaint={(item) => openComplaintDetail(item, 0)}
        />
      </div>
    </MotionConfig>
  );
}
