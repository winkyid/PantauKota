import { Timestamp } from 'firebase/firestore';

export type ComplaintDomain =
  | 'infrastructure'
  | 'sanitation'
  | 'mobility'
  | 'environment'
  | 'utilities'
  | 'public_safety';

export type ComplaintSeverity = 'low' | 'medium' | 'high' | 'critical';

export type ComplaintStatus = 'reported' | 'community_verified' | 'archived';

export interface ComplaintReport {
  id: string;
  title: string;
  description: string;
  domain: ComplaintDomain;
  tags: string[];
  severity: ComplaintSeverity;
  status: ComplaintStatus;
  latitude: number;
  longitude: number;
  locationLabel: string;
  district: string;
  images: string[];
  authorUid: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl: string;
  validationCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ComplaintValidation {
  id: string;
  complaintId: string;
  userId: string;
  userName: string;
  userHandle: string;
  note: string;
  createdAt: Timestamp | null;
}

export interface ContributorProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  photoURL: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CreateComplaintInput {
  title: string;
  description: string;
  domain: ComplaintDomain;
  tags: string[];
  severity: ComplaintSeverity;
  latitude: number;
  longitude: number;
  locationLabel: string;
  district: string;
  images: string[];
}

export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  titleMin: 5,
  titleMax: 140,
  descriptionMin: 15,
  descriptionMax: 2000,
  maxTags: 6,
  tagMax: 32,
  maxImages: 4,
  imageUrlMax: 400,
  locationMin: 3,
  locationMax: 160,
  districtMin: 2,
  districtMax: 80,
  nameMin: 2,
  nameMax: 60,
  handleMin: 2,
  handleMax: 40,
  bioMax: 200,
  noteMax: 300,
  communityVerifiedThreshold: 3,
} as const;

export const DOMAIN_META: Record<
  ComplaintDomain,
  { label: string; shortLabel: string; colorHex: string; description: string }
> = {
  infrastructure: {
    label: 'Infrastruktur Jalan & Trotoar',
    shortLabel: 'Infrastruktur',
    colorHex: '#E5E5E5',
    description: 'Jalan berlubang, trotoar rusak, jembatan, atau bahu jalan.',
  },
  sanitation: {
    label: 'Sanitasi & Drainase',
    shortLabel: 'Sanitasi',
    colorHex: '#2DD4BF',
    description: 'Saluran tersumbat, genangan air, atau penumpukan sampah.',
  },
  mobility: {
    label: 'Mobilitas & Lalu Lintas',
    shortLabel: 'Mobilitas',
    colorHex: '#A78BFA',
    description: 'Lampu lalu lintas, simpang padat, atau fasilitas halte.',
  },
  environment: {
    label: 'Lingkungan & Pohon',
    shortLabel: 'Lingkungan',
    colorHex: '#4ADE80',
    description: 'Pohon miring, polusi, atau kerusakan ruang hijau.',
  },
  utilities: {
    label: 'Utilitas & Penerangan',
    shortLabel: 'Utilitas',
    colorHex: '#FBBF24',
    description: 'Lampu jalan padam, kabel menjuntai, atau gangguan pipa.',
  },
  public_safety: {
    label: 'Keselamatan Publik',
    shortLabel: 'Keselamatan',
    colorHex: '#F87171',
    description: 'Titik rawan kecelakaan, penutup got hilang, atau hambatan akses.',
  },
};

export const SEVERITY_META: Record<
  ComplaintSeverity,
  { label: string; colorHex: string; weight: number }
> = {
  low: { label: 'Rendah', colorHex: '#A3A3A3', weight: 1 },
  medium: { label: 'Sedang', colorHex: '#FBBF24', weight: 2 },
  high: { label: 'Tinggi', colorHex: '#FB923C', weight: 3 },
  critical: { label: 'Kritis', colorHex: '#F87171', weight: 4 },
};

export const STATUS_META: Record<
  ComplaintStatus,
  { label: string; description: string }
> = {
  reported: {
    label: 'Dilaporkan',
    description: 'Menunggu konfirmasi lapangan minimal 3 kontributor independen.',
  },
  community_verified: {
    label: 'Terverifikasi Komunitas',
    description: 'Terkonfirmasi minimal 3 kontributor independen di lapangan.',
  },
  archived: {
    label: 'Diarsipkan',
    description: 'Catatan historis yang selesai dipantau.',
  },
};

export function formatPostTimestamp(ts: Timestamp | null): string {
  if (!ts) return 'Baru saja';
  const d = ts.toDate();
  const datePart = d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart} · ${timePart} WIB`;
}

export function sanitizeComplaintInput(input: CreateComplaintInput): {
  valid: boolean;
  error?: string;
  sanitized?: CreateComplaintInput;
} {
  const title = input.title.trim().slice(0, VALIDATION_LIMITS.titleMax);
  const description = input.description.trim().slice(0, VALIDATION_LIMITS.descriptionMax);
  const locationLabel = input.locationLabel.trim().slice(0, VALIDATION_LIMITS.locationMax);
  const district = input.district.trim().slice(0, VALIDATION_LIMITS.districtMax);

  const tags = Array.from(
    new Set(
      input.tags
        .map((t) => t.trim().toLowerCase().replace(/^#/, '').slice(0, VALIDATION_LIMITS.tagMax))
        .filter((t) => t.length > 0)
    )
  ).slice(0, VALIDATION_LIMITS.maxTags);

  const images = Array.from(
    new Set(
      input.images
        .map((img) => img.trim().slice(0, VALIDATION_LIMITS.imageUrlMax))
        .filter((img) => img.length > 0)
    )
  ).slice(0, VALIDATION_LIMITS.maxImages);

  if (title.length < VALIDATION_LIMITS.titleMin) {
    return { valid: false, error: `Judul minimal ${VALIDATION_LIMITS.titleMin} karakter.` };
  }
  if (description.length < VALIDATION_LIMITS.descriptionMin) {
    return { valid: false, error: `Deskripsi minimal ${VALIDATION_LIMITS.descriptionMin} karakter.` };
  }
  if (locationLabel.length < VALIDATION_LIMITS.locationMin) {
    return { valid: false, error: `Label lokasi minimal ${VALIDATION_LIMITS.locationMin} karakter.` };
  }
  if (district.length < VALIDATION_LIMITS.districtMin) {
    return { valid: false, error: `Kecamatan minimal ${VALIDATION_LIMITS.districtMin} karakter.` };
  }
  if (Number.isNaN(input.latitude) || input.latitude < -90 || input.latitude > 90) {
    return { valid: false, error: 'Koordinat lintang tidak valid (-90 s.d. 90).' };
  }
  if (Number.isNaN(input.longitude) || input.longitude < -180 || input.longitude > 180) {
    return { valid: false, error: 'Koordinat bujur tidak valid (-180 s.d. 180).' };
  }

  return {
    valid: true,
    sanitized: {
      ...input,
      title,
      description,
      locationLabel,
      district,
      tags,
      images,
      latitude: Number(input.latitude.toFixed(6)),
      longitude: Number(input.longitude.toFixed(6)),
    },
  };
}
