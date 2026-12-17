import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  LogIn,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Textarea } from '@/src/components/ui/textarea';
import { Separator } from '@/src/components/ui/separator';
import { AuthorAvatar } from '@/src/components/AuthorAvatar';
import {
  archiveOwnComplaint,
  castCommunityValidation,
  getComplaintValidations,
} from '@/src/services/complaintsService';
import {
  type ComplaintReport,
  type ComplaintValidation,
  type ContributorProfile,
  DOMAIN_META,
  formatPostTimestamp,
  SEVERITY_META,
  STATUS_META,
  VALIDATION_LIMITS,
} from '@/src/types/complaint';

interface ComplaintDetailDialogProps {
  complaint: ComplaintReport | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  profile: ContributorProfile | null;
  onSignIn: () => Promise<void>;
  onOpenAuthorProfile: (complaint: ComplaintReport) => void;
  initialImageIndex?: number;
}

export function ComplaintDetailDialog({
  complaint,
  open,
  onOpenChange,
  user,
  profile,
  onSignIn,
  onOpenAuthorProfile,
  initialImageIndex = 0,
}: ComplaintDetailDialogProps) {
  const [validations, setValidations] = useState<ComplaintValidation[]>([]);
  const [loadingValidations, setLoadingValidations] = useState(false);
  const [showContributeForm, setShowContributeForm] = useState(false);
  const [note, setNote] = useState('');
  const [submittingVote, setSubmittingVote] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(initialImageIndex);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setActivePhotoIndex(initialImageIndex);
    setBrokenImages({});
    setShowContributeForm(false);
    setNote('');
  }, [open, complaint?.id, initialImageIndex]);

  useEffect(() => {
    if (!open || !complaint) return;
    let active = true;
    setLoadingValidations(true);
    getComplaintValidations(complaint.id)
      .then((rows) => {
        if (active) setValidations(rows);
      })
      .catch(() => {
        if (active) setValidations([]);
      })
      .finally(() => {
        if (active) setLoadingValidations(false);
      });
    return () => {
      active = false;
    };
  }, [open, complaint?.id, complaint?.validationCount]);

  if (!complaint) return null;

  const domainInfo = DOMAIN_META[complaint.domain] ?? DOMAIN_META.infrastructure;
  const severityInfo = SEVERITY_META[complaint.severity] ?? SEVERITY_META.medium;
  const statusInfo = STATUS_META[complaint.status] ?? STATUS_META.reported;

  const userHasVoted = user ? validations.some((v) => v.userId === user.uid) : false;
  const isAuthor = user ? complaint.authorUid === user.uid : false;
  const verificationProgress = Math.min(
    100,
    Math.round((complaint.validationCount / VALIDATION_LIMITS.communityVerifiedThreshold) * 100)
  );

  const photos = complaint.images;
  const safeIdx = Math.min(activePhotoIndex, Math.max(0, photos.length - 1));

  const handleConfirm = async () => {
    if (!user) {
      toast.error('Silakan masuk terlebih dahulu untuk memulai kontribusi validasi.');
      return;
    }
    setSubmittingVote(true);
    try {
      await castCommunityValidation(user, profile, complaint, note);
      setNote('');
      setShowContributeForm(false);
      toast.success('Konfirmasi lapangan Anda berhasil dicatat.');
      const updated = await getComplaintValidations(complaint.id);
      setValidations(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan validasi.');
    } finally {
      setSubmittingVote(false);
    }
  };

  const handleArchive = async () => {
    setArchiving(true);
    try {
      await archiveOwnComplaint(complaint.id);
      toast.success('Laporan ditandai selesai dipantau / diarsipkan.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengarsipkan laporan.');
    } finally {
      setArchiving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          {/* Social-style Author Header with Exact Date & Clock Time */}
          <div className="flex items-center justify-between gap-3 pb-2">
            <button
              type="button"
              onClick={() => onOpenAuthorProfile(complaint)}
              className="flex items-center gap-3 text-left group cursor-pointer"
            >
              <AuthorAvatar
                name={complaint.authorName}
                avatarUrl={complaint.authorAvatarUrl}
                size="md"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-foreground group-hover:underline">
                    {complaint.authorName}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground">
                    {complaint.authorHandle}
                  </span>
                </div>
                <p className="text-xs font-mono tabular-nums text-muted-foreground">
                  {formatPostTimestamp(complaint.createdAt)}
                </p>
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{domainInfo.label}</span>
            <span aria-hidden="true">·</span>
            <span>Kec. {complaint.district}</span>
            <span aria-hidden="true">·</span>
            <span>{statusInfo.label}</span>
          </div>

          <DialogTitle className="text-xl leading-snug pt-1">{complaint.title}</DialogTitle>
          <DialogDescription className="sr-only">
            Detail laporan keluhan publik dan galeri foto dokumentasi lapangan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Multi-Image Gallery Viewer */}
          {photos.length > 0 && (
            <div className="space-y-2.5">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-secondary">
                {brokenImages[safeIdx] ? (
                  <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                    <ImageOff className="h-6 w-6" />
                    <span>Foto dokumentasi tidak dapat dimuat</span>
                  </div>
                ) : (
                  <img
                    src={photos[safeIdx]}
                    alt={`${complaint.title} - foto ${safeIdx + 1}`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [safeIdx]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                )}

                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Foto sebelumnya"
                      onClick={() =>
                        setActivePhotoIndex((prev) => (prev - 1 + photos.length) % photos.length)
                      }
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Foto berikutnya"
                      onClick={() => setActivePhotoIndex((prev) => (prev + 1) % photos.length)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <span className="absolute right-3 bottom-3 rounded-md bg-black/75 px-2.5 py-1 text-xs font-mono tabular-nums text-white">
                      {safeIdx + 1} / {photos.length}
                    </span>
                  </>
                )}
              </div>

              {photos.length > 1 && (
                <div className="grid grid-cols-4 gap-2">
                  {photos.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      className={`aspect-[4/3] rounded-lg overflow-hidden border transition-opacity cursor-pointer ${
                        idx === safeIdx
                          ? 'border-foreground opacity-100'
                          : 'border-border opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Thumbnail ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="text-sm text-foreground leading-relaxed">{complaint.description}</p>

          {/* Compact Location & Tag Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl border border-border bg-secondary/40 p-4 text-xs">
            <div className="space-y-1">
              <span className="text-muted-foreground block">Lokasi & Koordinat</span>
              <span className="font-medium text-foreground block">{complaint.locationLabel}</span>
              <span className="font-mono tabular-nums text-muted-foreground flex items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0" />
                {complaint.latitude.toFixed(6)}, {complaint.longitude.toFixed(6)}
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-muted-foreground block">Tingkat Dampak</span>
              <span className="font-semibold block" style={{ color: severityInfo.colorHex }}>
                {severityInfo.label}
              </span>
              <span className="text-muted-foreground block">Independen · Tanpa SLA</span>
            </div>

            <div className="space-y-1">
              <span className="text-muted-foreground block">Tag Klasifikasi</span>
              <span className="font-mono text-foreground block">
                {complaint.tags.length > 0
                  ? complaint.tags.map((t) => `#${t}`).join('  ')
                  : 'Tanpa tag'}
              </span>
            </div>
          </div>

          <Separator />

          {/* Community Validation Section (Contribution box hidden in view mode until user initiates) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" />
                <h4 className="text-sm font-semibold">Validasi Komunitas</h4>
              </div>
              <span className="text-xs font-mono tabular-nums text-muted-foreground">
                {complaint.validationCount} / {VALIDATION_LIMITS.communityVerifiedThreshold} konfirmasi
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                <div
                  className="h-full bg-foreground transition-all duration-300"
                  style={{ width: `${verificationProgress}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {complaint.validationCount >= VALIDATION_LIMITS.communityVerifiedThreshold
                  ? 'Terverifikasi oleh minimal 3 kontributor independen.'
                  : `Butuh ${
                      VALIDATION_LIMITS.communityVerifiedThreshold - complaint.validationCount
                    } konfirmasi lagi untuk status Terverifikasi Komunitas.`}
              </p>
            </div>

            {/* Strict View-Mode: Show button first; reveal validation input ONLY when user clicks to contribute */}
            {complaint.status !== 'archived' && !userHasVoted && (
              <div>
                {!showContributeForm ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!user) {
                        void onSignIn();
                      } else {
                        setShowContributeForm(true);
                      }
                    }}
                  >
                    {!user ? <LogIn className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>{!user ? 'Masuk untuk Mulai Validasi' : 'Mulai Validasi Laporan'}</span>
                  </Button>
                ) : (
                  <AnimatePresence>
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      className="rounded-xl border border-border p-4 space-y-3"
                    >
                      <Textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={VALIDATION_LIMITS.noteMax}
                        placeholder="Tambahkan catatan observasi lapangan Anda (opsional, maks. 300 karakter)..."
                        className="min-h-[72px]"
                      />
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setShowContributeForm(false)}
                          disabled={submittingVote}
                        >
                          Batal
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleConfirm}
                          disabled={submittingVote}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{submittingVote ? 'Menyimpan...' : 'Kirim Konfirmasi'}</span>
                        </Button>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                )}
              </div>
            )}

            {userHasVoted && (
              <p className="text-xs font-medium text-foreground">
                Anda sudah mencatat konfirmasi lapangan untuk laporan ini.
              </p>
            )}

            {/* Validation Log */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Riwayat Validasi ({validations.length})
              </p>
              {loadingValidations ? (
                <p className="text-xs text-muted-foreground">Memuat riwayat validasi...</p>
              ) : validations.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada catatan validasi komunitas pada laporan ini.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border">
                  {validations.map((v) => (
                    <div key={v.id} className="px-3.5 py-2.5 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-foreground">
                          {v.userName}{' '}
                          <span className="font-mono text-muted-foreground">{v.userHandle}</span>
                        </span>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {formatPostTimestamp(v.createdAt)}
                        </span>
                      </div>
                      {v.note && <p className="text-muted-foreground">{v.note}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {isAuthor && complaint.status !== 'archived' && (
            <div className="flex items-center justify-between pt-3 border-t border-border">
              <span className="text-xs text-muted-foreground">Anda pembuat postingan ini.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleArchive}
                disabled={archiving}
              >
                <Archive className="h-3.5 w-3.5" />
                <span>{archiving ? 'Mengarsipkan...' : 'Arsipkan Laporan'}</span>
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
