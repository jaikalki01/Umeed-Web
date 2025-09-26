import React, { useEffect, useMemo, useState } from "react";
import { User } from '../../types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Heart, Handshake, UserCheck } from 'lucide-react';
import { BASE_URL1 } from '@/config';

interface ProfileCardProps {
  title?: string;
  user: User;
  onLike: (userId: string) => void;
  onMessage?: (userId: string) => void;
  onViewProfile: (userId: string) => void;
  onSendRequest?: (userId: string) => void;
  onUnblock?: (userId: string) => void;
  onAcceptRequest?: (userId: string) => void;
  onRejectRequest?: (userId: string) => void;
  sentRequestUserIds?: string[];
}

const DEFAULT_AVATAR = `/img/umeedNew.png`;
const PLACEHOLDER = "/img/umeedNew.png";

/** treat these as invalid filenames coming from backend */
const isInvalidFilename = (f?: string | null) => {
  if (!f) return true;
  const s = String(f).trim().toLowerCase();
  return s === "" || s === "nophoto.gif" || s === "none" || s === "null" || s === "undefined";
};

/**
 * ImageWithFallback
 * - candidate: candidate remote URL (may be null)
 * - placeholder: shown while validating/loading (defaults to /placeholder.svg)
 * - final fallback: DEFAULT_AVATAR on error or when candidate absent/invalid
 */
function ImageWithFallback({
  candidate,
  alt,
  className = "w-full aspect-[2/2] bg-center bg-cover rounded",
  style,
  placeholderNode,
}: {
  candidate?: string | null;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  placeholderNode?: React.ReactNode;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [checking, setChecking] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;

    // if no candidate (or candidate is empty) -> skip preload and use DEFAULT_AVATAR
    if (!candidate) {
      setSrc(DEFAULT_AVATAR);
      setChecking(false);
      return;
    }

    // Preload the candidate URL
    const img = new Image();
    img.onload = () => {
      if (!cancelled) {
        setSrc(candidate);
        setChecking(false);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setSrc(DEFAULT_AVATAR);
        setChecking(false);
      }
    };
    // start loading
    img.src = candidate;

    // cleanup
    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [candidate]);

  // while checking show placeholder
  if (checking) {
    return (
      <div
        className={`${className} bg-muted flex items-center justify-center`}
        style={{
          ...(style || {}),
          backgroundImage: `url("${PLACEHOLDER}")`,
          backgroundPosition: "center",
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
        }}
        role="img"
        aria-label={alt ?? "image placeholder"}
        title={alt}
      >
        {placeholderNode ?? null}
      </div>
    );
  }

  // final rendering as a background image (avoids broken image icon)
  return (
    <div
      className={className}
      style={{
        ...(style || {}),
        backgroundImage: `url("${src ?? PLACEHOLDER}")`,
        backgroundPosition: "center",
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
      }}
      role="img"
      aria-label={alt ?? "profile image"}
      title={alt}
    >
      {/* invisible <img> for accessibility / screen readers */}
      <img
        src={src ?? DEFAULT_AVATAR}
        alt={alt ?? ""}
        style={{ width: 1, height: 1, opacity: 0, position: "absolute", pointerEvents: "none" }}
        aria-hidden={true}
      />
    </div>
  );
}

const ProfileCard: React.FC<ProfileCardProps> = ({
  sentRequestUserIds = [],
  title,
  user,
  onLike,
  onMessage,
  onViewProfile,
  onSendRequest,
  onUnblock,
}) => {
  const [liked, setLiked] = useState<boolean>(title === "Saved Profiles"); // initial liked state

  const handleLike = () => {
    setLiked((v) => !v);
    onLike(user.id);
  };

  const getStatusColor = (status?: string) => {
    switch ((status || "").toLowerCase()) {
      case 'paid':
        return 'bg-yellow-500';
      case 'exclusive':
        return 'bg-purple-600';
      case 'active':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusIcon = (status?: string) => {
    switch ((status || "").toLowerCase()) {
      case 'paid':
        return '💎';
      case 'exclusive':
        return '👑';
      case 'active':
        return '✨';
      default:
        return '';
    }
  };

  // Candidate URL logic:
  // show actual remote file only if approved and filename is valid; else candidate is null
  const primaryCandidate = useMemo(() => {
    if ((user as any)?.photo1Approve && !isInvalidFilename(user.photo1)) {
      return `${BASE_URL1}/${user.photo1}`;
    }
    return null;
  }, [user.photo1, (user as any)?.photo1Approve]);

  // Secondary candidate (not used in UI here but ready)
  const secondaryCandidate = useMemo(() => {
    if ((user as any)?.photo2Approve && !isInvalidFilename(user.photo2)) {
      return `${BASE_URL1}/${user.photo2}`;
    }
    return null;
  }, [user.photo2, (user as any)?.photo2Approve]);

  return (
    <Card className="overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300">
      <div className="relative">
        <ImageWithFallback
          candidate={primaryCandidate}
          alt={`${user.id} photo`}
          className="w-full aspect-[2/2] !object-cover rounded"
        />

        <div className="absolute top-2 left-2 right-2 flex justify-between items-center">
          {/* Left: Status Badge */}
          <Badge className={`${getStatusColor(user.status)} text-white`}>
            {getStatusIcon(user.status)} {String(user.status || "").toUpperCase()}
          </Badge>

          {/* Right: Like Button */}
          <button onClick={handleLike} className="p-1.5 bg-white rounded-full shadow hover:bg-pink-50 transition">
            <Heart
              className={`w-5 h-5 transition-all ${
                liked ? 'text-red-500 fill-red-500 scale-110' : 'text-gray-600 fill-none scale-100'
              }`}
            />
          </button>
        </div>

        {user.verify_status && (
          <div className="absolute top-10 left-2">
            <Badge className="bg-blue-500 text-white">
              <UserCheck className="w-3 h-3 mr-1" />
              Verified
            </Badge>
          </div>
        )}

        {user.onlineUsers && (
          <div className="absolute bottom-2 left-2">
            <div className="w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
          </div>
        )}
      </div>

      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-2">
          <div>
            <h3 className="font-semibold text-lg">{user.id}</h3>
            <p className="text-sm text-gray-600">{user.age} years • {user.city_name}</p>
          </div>
        </div>

        <div className="mb-3">
          <Badge variant="outline" className="mr-2 mb-1">{user.gender}</Badge>
          <Badge variant="outline" className="mr-2 mb-1">{user.occupation}</Badge>
        </div>

        <p className="text-sm text-gray-700 mb-4 line-clamp-2">{user.bio}</p>

        <div className="flex space-x-2">
          {title !== "Saved Profiles" && title !== "Blocked Profiles" && (
            <Button
              variant="outline"
              size="sm"
              disabled={sentRequestUserIds && sentRequestUserIds.includes(user.id)}
              onClick={() => onSendRequest && onSendRequest(user.id)}
              className="flex-1 hover:bg-purple-50 hover:text-purple-600 hover:border-purple-600"
            >
              {sentRequestUserIds && sentRequestUserIds.includes(user.id) ? (
                <>
                  <Handshake className="w-4 h-4 mr-1" />
                  Request Sent
                </>
              ) : (
                <>
                  <Handshake className="w-4 h-4 mr-1" />
                  Send Request
                </>
              )}
            </Button>
          )}

          {title === "Blocked Profiles" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onUnblock && onUnblock(user.id)}
              className="flex-1 hover:bg-green-50 hover:text-green-600 hover:border-green-600"
            >
              <UserCheck className="w-4 h-4 mr-1" />
              Unblock
            </Button>
          )}

          <Button
            size="sm"
            onClick={() => onViewProfile(user.id)}
            className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
          >
            View
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default ProfileCard;
