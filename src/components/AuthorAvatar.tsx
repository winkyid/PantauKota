import { useState } from 'react';
import { cn } from '@/src/lib/utils';

interface AuthorAvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function AuthorAvatar({
  name,
  avatarUrl,
  size = 'md',
  className,
}: AuthorAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'W';

  const sizeClasses =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
      ? 'h-14 w-14 text-base'
      : 'h-10 w-10 text-xs';

  return (
    <div
      className={cn(
        'relative rounded-full border border-border bg-secondary text-foreground font-semibold flex items-center justify-center overflow-hidden shrink-0 select-none',
        sizeClasses,
        className
      )}
    >
      {avatarUrl && !imgError ? (
        <img
          src={avatarUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
