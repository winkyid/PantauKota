import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { ImagePlus, LocateFixed, LogIn, MapPin, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { Textarea } from '@/src/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { ComplaintMap } from '@/src/components/ComplaintMap';
import { createComplaintReport } from '@/src/services/complaintsService';
import {
  type ComplaintDomain,
  type ComplaintSeverity,
  type ContributorProfile,
  DOMAIN_META,
  SEVERITY_META,
  VALIDATION_LIMITS,
} from '@/src/types/complaint';

interface ReportFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  profile: ContributorProfile | null;
  onSignIn: () => Promise<void>;
  initialCoords?: { lat: number; lng: number } | null;
  onCreated?: (complaintId: string) => void;
}

const PALANGKA_RAYA_DEFAULT = { lat: -2.2136, lng: 113.9108 };

const SAMPLE_FIELD_PHOTOS = [
  {
    label: 'Foto Drainase Meluap',
    url: '/src/assets/images/palangka_flamboyan_drainage_1_1797415693464.jpg',
  },
  {
    label: 'Foto Jalan Berlubang',
    url: '/src/assets/images/palangka_mahirmahar_road_1_1797415693675.jpg',
  },
];

export function ReportFormDialog({
  open,
  onOpenChange,
  user,
  profile,
  onSignIn,
  initialCoords,
  onCreated,
}: ReportFormDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [domain, setDomain] = useState<ComplaintDomain>('infrastructure');
  const [severity, setSeverity] = useState<ComplaintSeverity>('medium');
  const [tagsRaw, setTagsRaw] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [district, setDistrict] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(
    initialCoords ?? PALANGKA_RAYA_DEFAULT
  );
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (initialCoords) {
      setCoords(initialCoords);
    }
  }, [initialCoords]);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      toast.error('Peramban tidak mendukung geolokasi GPS.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        toast.success('Koordinat GPS perangkat berhasil diambil.');
        setLocating(false);
      },
      () => {
        toast.error('Izin lokasi ditolak atau GPS tidak tersedia.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleAddImageUrl = (urlToAdd?: string) => {
    const val = (urlToAdd ?? imageUrlInput).trim();
    if (!val) return;
    if (images.length >= VALIDATION_LIMITS.maxImages) {
      toast.error(`Maksimal ${VALIDATION_LIMITS.maxImages} foto per laporan.`);
      return;
    }
    if (images.includes(val)) {
      toast.info('Foto tersebut sudah dilampirkan.');
      return;
    }
    setImages((prev) => [...prev, val]);
    if (!urlToAdd) setImageUrlInput('');
  };

  const handleRemoveImage = (url: string) => {
    setImages((prev) => prev.filter((item) => item !== url));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('Silakan masuk terlebih dahulu untuk memulai kontribusi.');
      return;
    }

    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const createdId = await createComplaintReport(user, profile, {
        title,
        description,
        domain,
        severity,
        tags,
        latitude: coords.lat,
        longitude: coords.lng,
        locationLabel,
        district,
        images,
      });

      toast.success('Laporan publik Kota Palangka Raya berhasil dipublikasikan.');
      setTitle('');
      setDescription('');
      setTagsRaw('');
      setLocationLabel('');
      setDistrict('');
      setImages([]);
      onOpenChange(false);
      onCreated?.(createdId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Buat Postingan Keluhan — Kota Palangka Raya</DialogTitle>
          <DialogDescription>
            Dipublikasikan atas nama {profile?.displayName || user?.displayName || 'Kontributor'} ({profile?.handle || '@wargapky'}) secara terbuka tanpa keterikatan SLA instansi.
          </DialogDescription>
        </DialogHeader>

        {!user ? (
          <div className="rounded-xl border border-border bg-secondary/50 p-5 space-y-3">
            <p className="text-sm text-foreground font-medium">
              Masuk Terlebih Dahulu untuk Memulai Kontribusi
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Setiap postingan menampilkan profil kontributor, tanggal, dan jam pengiriman secara transparan.
            </p>
            <Button type="button" onClick={onSignIn}>
              <LogIn className="h-4 w-4" />
              <span>Masuk dengan Google</span>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Domain Permasalahan
                </label>
                <Select
                  value={domain}
                  onValueChange={(v) => setDomain(v as ComplaintDomain)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DOMAIN_META).map(([key, meta]) => (
                      <SelectItem key={key} value={key}>
                        {meta.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Tingkat Dampak
                </label>
                <Select
                  value={severity}
                  onValueChange={(v) => setSeverity(v as ComplaintSeverity)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(SEVERITY_META).map(([key, meta]) => (
                      <SelectItem key={key} value={key}>
                        {meta.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground">
                  Judul Keluhan
                </label>
                <span className="text-xs font-mono tabular-nums text-muted-foreground">
                  {title.length}/{VALIDATION_LIMITS.titleMax}
                </span>
              </div>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={VALIDATION_LIMITS.titleMax}
                placeholder="Contoh: Drainase meluap di kawasan Flamboyan Bawah"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground">
                  Deskripsi Observasi Lapangan
                </label>
                <span className="text-xs font-mono tabular-nums text-muted-foreground">
                  {description.length}/{VALIDATION_LIMITS.descriptionMax}
                </span>
              </div>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={VALIDATION_LIMITS.descriptionMax}
                placeholder="Ceritakan kondisi objektif di lokasi dan dampaknya bagi warga sekitar..."
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Alamat / Penanda Lokasi
                </label>
                <Input
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  maxLength={VALIDATION_LIMITS.locationMax}
                  placeholder="Contoh: Jl. Mahir Mahar KM 6"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Kecamatan di Palangka Raya
                </label>
                <Input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  maxLength={VALIDATION_LIMITS.districtMax}
                  placeholder="Contoh: Pahandut / Jekan Raya / Sabangau"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Tag Pencarian (pisahkan dengan koma, maksimal 6)
              </label>
              <Input
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="contoh: drainase, jalan-berlubang, banjir"
              />
            </div>

            {/* Multi-Image Attachment Section */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-foreground">
                  Lampiran Foto Dokumentasi ({images.length}/{VALIDATION_LIMITS.maxImages})
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SAMPLE_FIELD_PHOTOS.map((sample) => (
                    <button
                      key={sample.url}
                      type="button"
                      onClick={() => handleAddImageUrl(sample.url)}
                      className="text-[11px] px-2.5 py-1 rounded-md border border-border bg-secondary hover:bg-accent text-foreground transition-colors cursor-pointer"
                    >
                      + {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="Tempel URL gambar (https://...) lalu klik Tambah"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  onClick={() => handleAddImageUrl()}
                  disabled={!imageUrlInput.trim() || images.length >= VALIDATION_LIMITS.maxImages}
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>Tambah</span>
                </Button>
              </div>

              {images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {images.map((imgUrl) => (
                    <div
                      key={imgUrl}
                      className="relative aspect-[4/3] rounded-lg overflow-hidden border border-border bg-secondary"
                    >
                      <img
                        src={imgUrl}
                        alt="Lampiran laporan"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(imgUrl)}
                        aria-label="Hapus foto"
                        className="absolute right-1.5 top-1.5 h-7 w-7 rounded-md bg-black/80 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>Pin Geolokasi</span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDetectGps}
                  disabled={locating}
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  <span>{locating ? 'Mengambil GPS...' : 'Gunakan GPS Saat Ini'}</span>
                </Button>
              </div>

              <ComplaintMap
                complaints={[]}
                selectedId={null}
                onSelectComplaint={() => {}}
                pickMode
                pickedCoords={coords}
                onPickCoords={setCoords}
                heightClass="h-[180px] sm:h-[200px]"
                compactControls
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Mempublikasikan...' : 'Publikasikan Postingan'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
