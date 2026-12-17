import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  increment,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  type ComplaintReport,
  type ComplaintValidation,
  type ContributorProfile,
  type CreateComplaintInput,
  sanitizeComplaintInput,
  VALIDATION_LIMITS,
} from '@/src/types/complaint';

const COMPLAINTS_COL = 'complaints';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function buildHandleFromUser(user: User): string {
  const base = (user.email?.split('@')[0] || user.displayName || 'wargapky')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 28);
  return `@${base || 'wargapky'}`;
}

export function subscribePublicComplaints(
  onData: (items: ComplaintReport[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, COMPLAINTS_COL),
    where('status', 'in', ['reported', 'community_verified', 'archived']),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ComplaintReport[] = snapshot.docs
        .map((d): ComplaintReport => {
          const data = d.data();
          const fallbackName = String(data.authorName ?? data.authorAlias ?? 'Warga Palangka Raya');
          return {
            id: d.id,
            title: String(data.title ?? ''),
            description: String(data.description ?? ''),
            domain: data.domain,
            tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
            severity: data.severity,
            status: data.status,
            latitude: Number(data.latitude ?? 0),
            longitude: Number(data.longitude ?? 0),
            locationLabel: String(data.locationLabel ?? ''),
            district: String(data.district ?? ''),
            images: Array.isArray(data.images) ? data.images.map(String) : [],
            authorUid: String(data.authorUid ?? ''),
            authorName: fallbackName,
            authorHandle: String(
              data.authorHandle ??
                `@${fallbackName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) || 'warga'}`
            ),
            authorAvatarUrl: String(data.authorAvatarUrl ?? ''),
            validationCount: Number(data.validationCount ?? 0),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        })
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COMPLAINTS_COL);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function getOrCreateContributorProfile(user: User): Promise<ContributorProfile> {
  const userRef = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Warga Palangka Raya')
    .trim()
    .slice(0, VALIDATION_LIMITS.nameMax);
  const handle = buildHandleFromUser(user);
  const photoURL = (user.photoURL || '').slice(0, VALIDATION_LIMITS.imageUrlMax);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        displayName: String(data.displayName ?? displayName),
        handle: String(data.handle ?? handle),
        bio: String(data.bio ?? ''),
        photoURL: String(data.photoURL ?? photoURL),
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
      };
    }

    await setDoc(userRef, {
      uid: user.uid,
      displayName: displayName.length >= 2 ? displayName : 'Warga Palangka Raya',
      handle,
      bio: 'Kontributor informasi publik Kota Palangka Raya.',
      photoURL,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const created = await getDoc(userRef);
    const data = created.data() || {};
    return {
      uid: user.uid,
      displayName: String(data.displayName ?? displayName),
      handle: String(data.handle ?? handle),
      bio: String(data.bio ?? ''),
      photoURL: String(data.photoURL ?? photoURL),
      createdAt: data.createdAt ?? null,
      updatedAt: data.updatedAt ?? null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function getContributorProfileByUid(uid: string): Promise<ContributorProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      displayName: String(data.displayName ?? 'Warga Palangka Raya'),
      handle: String(data.handle ?? '@wargapky'),
      bio: String(data.bio ?? ''),
      photoURL: String(data.photoURL ?? ''),
      createdAt: data.createdAt ?? null,
      updatedAt: data.updatedAt ?? null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function updateContributorProfile(
  uid: string,
  updates: { displayName: string; handle: string; bio: string; photoURL: string }
): Promise<void> {
  const cleanName = updates.displayName.trim().slice(0, VALIDATION_LIMITS.nameMax);
  const rawHandle = updates.handle.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '');
  const cleanHandle = `@${rawHandle.slice(0, VALIDATION_LIMITS.handleMax - 1)}`;
  const cleanBio = updates.bio.trim().slice(0, VALIDATION_LIMITS.bioMax);

  if (cleanName.length < VALIDATION_LIMITS.nameMin) {
    throw new Error('Nama profil minimal 2 karakter.');
  }
  if (cleanHandle.length < VALIDATION_LIMITS.handleMin) {
    throw new Error('Username handle minimal 2 karakter.');
  }

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, path), {
      displayName: cleanName,
      handle: cleanHandle,
      bio: cleanBio,
      photoURL: updates.photoURL.slice(0, VALIDATION_LIMITS.imageUrlMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createComplaintReport(
  user: User,
  profile: ContributorProfile | null,
  input: CreateComplaintInput
): Promise<string> {
  const checked = sanitizeComplaintInput(input);
  if (!checked.valid || !checked.sanitized) {
    throw new Error(checked.error || 'Input laporan tidak valid.');
  }

  const s = checked.sanitized;
  const complaintId = makeSafeId('rep');
  const authorName = (profile?.displayName || user.displayName || 'Warga Palangka Raya')
    .trim()
    .slice(0, VALIDATION_LIMITS.nameMax);
  const authorHandle = (profile?.handle || buildHandleFromUser(user))
    .trim()
    .slice(0, VALIDATION_LIMITS.handleMax);
  const authorAvatarUrl = (profile?.photoURL || user.photoURL || '').slice(
    0,
    VALIDATION_LIMITS.imageUrlMax
  );

  const reportRef = doc(db, COMPLAINTS_COL, complaintId);
  try {
    await setDoc(reportRef, {
      title: s.title,
      description: s.description,
      domain: s.domain,
      tags: s.tags,
      severity: s.severity,
      status: 'reported',
      latitude: s.latitude,
      longitude: s.longitude,
      locationLabel: s.locationLabel,
      district: s.district,
      images: s.images,
      authorUid: user.uid,
      authorName: authorName.length >= 2 ? authorName : 'Warga Palangka Raya',
      authorHandle,
      authorAvatarUrl,
      validationCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return complaintId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${COMPLAINTS_COL}/${complaintId}`);
  }
}

export async function getComplaintValidations(
  complaintId: string
): Promise<ComplaintValidation[]> {
  const path = `${COMPLAINTS_COL}/${complaintId}/validations`;
  try {
    const q = query(
      collection(db, path),
      where('complaintId', '==', complaintId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        complaintId: String(data.complaintId ?? complaintId),
        userId: String(data.userId ?? d.id),
        userName: String(data.userName ?? 'Kontributor'),
        userHandle: String(data.userHandle ?? '@wargapky'),
        note: String(data.note ?? ''),
        createdAt: data.createdAt ?? null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function castCommunityValidation(
  user: User,
  profile: ContributorProfile | null,
  complaint: ComplaintReport,
  note: string
): Promise<void> {
  const validationPath = `${COMPLAINTS_COL}/${complaint.id}/validations/${user.uid}`;
  const reportPath = `${COMPLAINTS_COL}/${complaint.id}`;

  const existingSnap = await getDoc(doc(db, validationPath)).catch((err) =>
    handleFirestoreError(err, OperationType.GET, validationPath)
  );
  if (existingSnap.exists()) {
    throw new Error('Anda sudah memvalidasi laporan ini.');
  }

  const cleanNote = note.trim().slice(0, VALIDATION_LIMITS.noteMax);
  const nextValidationCount = complaint.validationCount + 1;
  const nextStatus =
    nextValidationCount >= VALIDATION_LIMITS.communityVerifiedThreshold
      ? 'community_verified'
      : complaint.status;

  const userName = (profile?.displayName || user.displayName || 'Kontributor')
    .trim()
    .slice(0, VALIDATION_LIMITS.nameMax);
  const userHandle = (profile?.handle || buildHandleFromUser(user))
    .trim()
    .slice(0, VALIDATION_LIMITS.handleMax);

  const batch = writeBatch(db);
  batch.set(doc(db, validationPath), {
    complaintId: complaint.id,
    userId: user.uid,
    userName: userName.length >= 2 ? userName : 'Kontributor',
    userHandle,
    note: cleanNote,
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, reportPath), {
    validationCount: increment(1),
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reportPath);
  }
}

export async function archiveOwnComplaint(complaintId: string): Promise<void> {
  const path = `${COMPLAINTS_COL}/${complaintId}`;
  try {
    await updateDoc(doc(db, path), {
      status: 'archived',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Exactly 2 real-news-based public complaint reports in Kota Palangka Raya
export const TWO_PALANGKA_NEWS_REPORTS: CreateComplaintInput[] = [
  {
    title: 'Luapan drainase dan genangan di kawasan Flamboyan Bawah saat hujan deras',
    description:
      'Setiap curah hujan tinggi mengguyur Kota Palangka Raya, saluran drainase menuju Sungai Kahayan di kawasan Flamboyan Bawah dan tepi Jl. Ahmad Yani kerap meluap karena sedimentasi serta sampah plastik. Genangan setinggi 20–30 cm merendam badan jalan dan menghambat aktivitas warga maupun pedagang pasar.',
    domain: 'sanitation',
    tags: ['flamboyan-bawah', 'drainase', 'banjir-palangkaraya'],
    severity: 'critical',
    latitude: -2.20784,
    longitude: 113.92865,
    locationLabel: 'Kawasan Flamboyan Bawah & Jl. Ahmad Yani, tepi Sungai Kahayan',
    district: 'Pahandut',
    images: [
      '/src/assets/images/palangka_flamboyan_drainage_1_1797415693464.jpg',
      '/src/assets/images/palangka_flamboyan_drainage_2_1797415691497.jpg',
    ],
  },
  {
    title: 'Aspal berlubang dan bahu jalan tergerus di ruas Jl. Mahir Mahar (Lingkar Luar)',
    description:
      'Sejumlah titik di ruas Jalan Mahir Mahar (Lingkar Luar Palangka Raya) mengalami kerusakan lapisan aspal dengan lubang lebar yang tergenang air hujan serta erosi bahu jalan. Kondisi ini kerap dikeluhkan pengguna jalan lintas kota dan pengendara roda dua karena rawan kecelakaan pada malam hari.',
    domain: 'infrastructure',
    tags: ['mahir-mahar', 'lingkar-luar', 'jalan-berlubang'],
    severity: 'high',
    latitude: -2.18945,
    longitude: 113.88214,
    locationLabel: 'Jl. Mahir Mahar KM 6 (Lingkar Luar Palangka Raya)',
    district: 'Jekan Raya',
    images: [
      '/src/assets/images/palangka_mahirmahar_road_1_1797415693675.jpg',
      '/src/assets/images/palangka_mahirmahar_road_2_1797415694626.jpg',
    ],
  },
];

export async function syncTwoNewsComplaints(
  user: User,
  profile: ContributorProfile | null
): Promise<number> {
  try {
    const existingQ = query(
      collection(db, COMPLAINTS_COL),
      where('status', 'in', ['reported', 'community_verified', 'archived']),
      limit(100)
    );
    const existingSnap = await getDocs(existingQ);

    const batch = writeBatch(db);
    for (const docSnap of existingSnap.docs) {
      if (
        docSnap.data().authorUid === user.uid ||
        user.email === 'sayurkoll841@gmail.com'
      ) {
        batch.delete(docSnap.ref);
      }
    }

    const authorName = (profile?.displayName || user.displayName || 'Warga Palangka Raya')
      .trim()
      .slice(0, VALIDATION_LIMITS.nameMax);
    const authorHandle = (profile?.handle || buildHandleFromUser(user))
      .trim()
      .slice(0, VALIDATION_LIMITS.handleMax);
    const authorAvatarUrl = (profile?.photoURL || user.photoURL || '').slice(
      0,
      VALIDATION_LIMITS.imageUrlMax
    );

    for (let i = 0; i < TWO_PALANGKA_NEWS_REPORTS.length; i++) {
      const item = TWO_PALANGKA_NEWS_REPORTS[i];
      const reportId = `pky_news_${Date.now().toString(36)}_${i + 1}`;
      batch.set(doc(db, COMPLAINTS_COL, reportId), {
        ...item,
        status: 'reported',
        authorUid: user.uid,
        authorName: authorName.length >= 2 ? authorName : 'Warga Palangka Raya',
        authorHandle,
        authorAvatarUrl,
        validationCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'meta', 'seed_status'), {
      seededBy: user.uid,
      count: TWO_PALANGKA_NEWS_REPORTS.length,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return TWO_PALANGKA_NEWS_REPORTS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COMPLAINTS_COL);
  }
}
