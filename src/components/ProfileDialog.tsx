import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Calendar, Edit3, MapPin } from 'lucide-react';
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
import { Separator } from '@/src/components/ui/separator';
import { AuthorAvatar } from '@/src/components/AuthorAvatar';
import {
  getContributorProfileByUid,
  updateContributorProfile,
} from '@/src/services/complaintsService';
import {
  type ComplaintReport,
  type ContributorProfile,
  DOMAIN_META,
  formatPostTimestamp,
  VALIDATION_LIMITS,
} from '@/src/types/complaint';

interface ProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUid: string | null;
  fallbackName?: string;
  fallbackHandle?: string;
  fallbackAvatarUrl?: string;
  currentUser: User | null;
  myProfile: ContributorProfile | null;
  onProfileUpdated: (updated: ContributorProfile) => void;
  allComplaints: ComplaintReport[];
  onSelectComplaint: (complaint: ComplaintReport) => void;
}

export function ProfileDialog({
  open,
  onOpenChange,
  targetUid,
  fallbackName = 'Warga Palangka Raya',
  fallbackHandle = '@wargapky',
  fallbackAvatarUrl = '',
  currentUser,
  myProfile,
  onProfileUpdated,
  allComplaints,
  onSelectComplaint,
}: ProfileDialogProps) {
  const [profile, setProfile] = useState<ContributorProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);

  const [editName, setEditName] = useState('');
  const [editHandle, setEditHandle] = useState('');
  const [editBio, setEditBio] = useState('');
  const [saving, setSaving] = useState(false);

  const isOwnProfile = Boolean(currentUser && targetUid && currentUser.uid === targetUid);

  useEffect(() => {
    if (!open || !targetUid) return;
    setEditing(false);

    if (isOwnProfile && myProfile) {
      setProfile(myProfile);
      setEditName(myProfile.displayName);
      setEditHandle(myProfile.handle);
      setEditBio(myProfile.bio);
      return;
    }

    let active = true;
    setLoading(true);
    getContributorProfileByUid(targetUid)
      .then((found) => {
        if (!active) return;
        setProfile(found);
        if (found) {
          setEditName(found.displayName);
          setEditHandle(found.handle);
          setEditBio(found.bio);
        }
      })
      .catch(() => {
        if (active) setProfile(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, targetUid, isOwnProfile, myProfile]);

  if (!targetUid) return null;

  const displayName = profile?.displayName || fallbackName;
  const handle = profile?.handle || fallbackHandle;
  const photoURL = profile?.photoURL || fallbackAvatarUrl;
  const bio = profile?.bio || 'Kontributor informasi publik Kota Palangka Raya.';
  const joinedText = profile?.createdAt
    ? profile.createdAt.toDate().toLocaleDateString('id-ID', {
        month: 'long',
        year: 'numeric',
      })
    : 'Kontributor Aktif';

  const userPosts = allComplaints.filter((c) => c.authorUid === targetUid);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSaving(true);
    try {
      await updateContributorProfile(currentUser.uid, {
        displayName: editName,
        handle: editHandle,
        bio: editBio,
        photoURL,
      });
      const updated = await getContributorProfileByUid(currentUser.uid);
      if (updated) {
        setProfile(updated);
        onProfileUpdated(updated);
      }
      setEditing(false);
      toast.success('Profil kontributor berhasil diperbarui.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Profil Akun Kontributor</DialogTitle>
          <DialogDescription>
            Identitas publik yang ditampilkan pada setiap laporan dan verifikasi lapangan.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="h-32 rounded-lg bg-secondary animate-pulse" />
        ) : (
          <div className="space-y-5">
            {/* Social Profile Card Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <AuthorAvatar name={displayName} avatarUrl={photoURL} size="lg" />
                <div className="space-y-0.5">
                  <h3 className="text-lg font-bold leading-tight">{displayName}</h3>
                  <p className="text-sm font-mono text-muted-foreground">{handle}</p>
                </div>
              </div>

              {isOwnProfile && !editing && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(true)}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Profil</span>
                </Button>
              )}
            </div>

            {editing ? (
              <form onSubmit={handleSave} className="space-y-3 rounded-lg border border-border p-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Nama Tampilan</label>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={VALIDATION_LIMITS.nameMax}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Handle (@username)</label>
                  <Input
                    value={editHandle}
                    onChange={(e) => setEditHandle(e.target.value)}
                    maxLength={VALIDATION_LIMITS.handleMax}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Bio Singkat</label>
                  <Textarea
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    maxLength={VALIDATION_LIMITS.bioMax}
                    className="min-h-[72px]"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(false)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? 'Menyimpan...' : 'Simpan Profil'}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-2.5 text-sm">
                <p className="text-foreground leading-relaxed">{bio}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Bergabung {joinedText}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-foreground">
                    {userPosts.length} laporan dipublikasikan
                  </span>
                </div>
              </div>
            )}

            <Separator />

            {/* Posts by this author */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-muted-foreground">
                Riwayat Postingan ({userPosts.length})
              </h4>
              {userPosts.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada laporan keluhan yang dipublikasikan oleh akun ini.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border max-h-[260px] overflow-y-auto">
                  {userPosts.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => {
                        onOpenChange(false);
                        onSelectComplaint(post);
                      }}
                      className="w-full text-left p-3.5 hover:bg-secondary/60 transition-colors cursor-pointer space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>{DOMAIN_META[post.domain]?.shortLabel}</span>
                        <span className="font-mono tabular-nums">
                          {formatPostTimestamp(post.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-foreground line-clamp-1">
                        {post.title}
                      </p>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          Kec. {post.district}
                        </span>
                        <span className="font-mono tabular-nums">
                          {post.images.length} foto · {post.validationCount} konfirmasi
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
