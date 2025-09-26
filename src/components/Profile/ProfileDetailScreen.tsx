// ProfileDetailScreen.tsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Heart,
  Handshake,
  MessageCircle,
  UserCheck,
  UserX,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Briefcase,
  Calendar,
  Phone,
  ArrowLeft,
} from "lucide-react";
import { BASE_URL1 } from "@/config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { User } from "../../types";

interface ProfileDetailScreenProps {
  user: User | null;
  currentUser?: User | null; // logged-in user used to decide membership access
  setCurrentScreen?: (screen: string) => void; // optional navigation helper
  onLike: (userId: string) => void;
  onMessage: (userId: string) => void;
  onBlock: (userId: string) => void;
  onUnblock: (userId: string) => void;
  onBack: () => void;
  onAcceptRequest?: (userId: string) => void;
  onRejectRequest?: (userId: string) => void;
  onSendRequest?: (userId: string) => void;
  sentRequestUserIds?: string[];
  isBlocked?: boolean;
  isConnected?: boolean;
}

const DEFAULT_AVATAR = `/img/umeedNew.png`;
const PLACEHOLDER = "/img/umeedNew.png";

const isInvalidFilename = (f?: string | null) => {
  if (!f) return true;
  const s = String(f).trim().toLowerCase();
  return s === "" || s === "nophoto.gif" || s === "none" || s === "null" || s === "undefined";
};

export function ImageWithFallback({
  candidate,
  alt,
  className = "w-full h-full bg-center bg-cover",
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

    if (!candidate) {
      setSrc(DEFAULT_AVATAR);
      setChecking(false);
      return;
    }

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
    img.src = candidate;

    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [candidate]);

  if (checking && !src) {
    return (
      <div
        className={className}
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

  return (
    <div
      className={className}
      style={{
        ...(style || {}),
        backgroundImage: `url("${src ?? DEFAULT_AVATAR}")`,
        backgroundPosition: "center",
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
      }}
      role="img"
      aria-label={alt ?? "profile image"}
      title={alt}
    >
      <img
        src={src ?? DEFAULT_AVATAR}
        alt={alt ?? ""}
        style={{ width: 1, height: 1, opacity: 0, position: "absolute", pointerEvents: "none" }}
        aria-hidden={true}
      />
    </div>
  );
}

const ProfileDetailScreen: React.FC<ProfileDetailScreenProps> = ({
  user,
  currentUser = null,
  setCurrentScreen,
  onLike,
  onMessage,
  onBlock,
  onUnblock,
  onBack,
  onAcceptRequest,
  onRejectRequest,
  onSendRequest,
  sentRequestUserIds = [],
  isBlocked = false,
  isConnected = false,
}) => {
  // all hooks declared at top-level
  const navigate = useNavigate();
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [liked, setLiked] = useState<boolean>(user?.isSaved ?? false);
  const [showContact, setShowContact] = useState(false);

  useEffect(() => {
    setLiked(user?.isSaved ?? false);
    setCurrentPhotoIndex(0);
    setShowContact(false);
  }, [user]);

  if (!user) {
    return (
      <div className="text-center p-4">
        <p className="text-gray-600 font-semibold">⚠️ No profile available.</p>
      </div>
    );
  }

  // compute photos each render (removed useMemo)
  const photos: string[] = [];
  if ((user as any)?.photo1Approve && !isInvalidFilename(user.photo1)) {
    photos.push(`${BASE_URL1}/${user.photo1}`);
  }
  if ((user as any)?.photo2Approve && !isInvalidFilename(user.photo2)) {
    photos.push(`${BASE_URL1}/${user.photo2}`);
  }

  const nextPhoto = () => {
    setCurrentPhotoIndex((prev) => (photos.length ? (prev + 1) % photos.length : 0));
  };
  const prevPhoto = () => {
    setCurrentPhotoIndex((prev) => (photos.length ? (prev - 1 + photos.length) % photos.length : 0));
  };

  const getStatusColor = (status?: string) => {
    switch (String(status || "").toLowerCase()) {
      case "paid":
        return "bg-yellow-500";
      case "exclusive":
        return "bg-purple-600";
      case "active":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (String(status || "").toLowerCase()) {
      case "paid":
        return "💎";
      case "exclusive":
        return "👑";
      case "active":
        return "✨";
      default:
        return "";
    }
  };

  // compute membership check (no useMemo)
  let isCurrentUserPaid = false;
  if (currentUser) {
    const mem = String(currentUser.memtype || currentUser.status || "").toLowerCase();
    isCurrentUserPaid = mem === "paid" || mem === "exclusive";
  }

  const handleViewContact = () => {
    if (isCurrentUserPaid) {
      setShowContact((s) => !s);
      return;
    }
    if (typeof setCurrentScreen === "function") {
      setCurrentScreen("membership");
    } else {
      navigate("/membership");
    }
  };

  // simple masked mobile
  const maskedMobile = (() => {
    if (!user.mobile) return "";
    const m = String(user.mobile);
    if (m.length <= 4) return m;
    return `${m.slice(0, 2)}xxxx${m.slice(-2)}`;
  })();

  return (
    <div className="min-h-screen bg-gray-50 pb-[120px]">
      <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-4 shadow-lg" style={{ position: "sticky", top: 0, zIndex: 50 }}>
        <div className="flex items-center space-x-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-white hover:bg-white/20">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-xl font-bold">Profile Details</h1>
        </div>
      </div>

      <div className="relative h-80 bg-gray-200 overflow-hidden">
        {photos.length > 0 ? (
          <>
            <div className="flex transition-transform duration-500 ease-in-out h-full" style={{ width: `${photos.length * 100}%`, transform: `translateX(-${currentPhotoIndex * (100 / photos.length)}%)` }}>
              {photos.map((photoUrl, idx) => (
                <div key={idx} style={{ width: `${100 / photos.length}%`, height: "100%" }}>
                  <ImageWithFallback candidate={photoUrl} alt={`${user.id} photo ${idx + 1}`} className="w-full h-full" />
                </div>
              ))}
            </div>

            {photos.length > 1 && (
              <>
                <Button variant="ghost" size="sm" onClick={prevPhoto} className="absolute left-2 top-1/2 transform -translate-y-1/2 bg-black/20 text-white hover:bg-black/40">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={nextPhoto} className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-black/20 text-white hover:bg-black/40">
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2">
                  {photos.map((_, index) => (
                    <div key={index} className={`w-2 h-2 rounded-full ${index === currentPhotoIndex ? "bg-white" : "bg-white/50"}`} />
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center h-full">
            <ImageWithFallback candidate={null} alt="No photo" className="w-48 h-48 rounded" />
            <div className="ml-4 text-gray-400">No photo available</div>
          </div>
        )}

        <div className="absolute top-2 flex sm:items-center w-[100%]">
          <div className="flex sm:items-center gap-2 sm:gap-3 w-full justify-between items-baseline mx-2 sm:mx-4">
            
            <div className="flex flex-col gap-2 sm:gap-3">

            <Badge className={`${getStatusColor(user.status)} text-white text-xs sm:text-sm`}>
              {getStatusIcon(user.status)} {String(user.status || "").toUpperCase()}
            </Badge>

            {user.verify_status && (
              <Badge className="bg-blue-500 text-white flex items-center text-xs sm:text-sm">
                <UserCheck className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                Verified
              </Badge>
            )}

            </div>

            <div className="flex flex-col gap-[9px] justify-end sm:justify-center sm:items-center">
              {user.onlineUsers && (
                <Badge className="bg-green-500 text-white flex items-center text-xs sm:text-sm">
                  <div className="w-2 h-2 bg-white rounded-full mr-1" />
                  Online
                </Badge>
              )}

              <button onClick={() => { setLiked((p) => !p); onLike(user.id); }} className="p-2 sm:p-3 md:p-2 bg-white rounded-full shadow hover:bg-pink-50 transition-all duration-300 ease-in-out flex items-center justify-center">
                <Heart className={`transition-all duration-300 ease-in-out ${liked ? "text-red-500 fill-red-500 scale-110" : "text-gray-600 fill-none scale-100"}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-purple-600 mb-2">{user.id}, {user.age}</h2>
          <div className="flex items-center text-gray-600"><MapPin className="w-4 h-4 mr-1" />{user.city_name}, {user.state}, {user.country}</div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <Card><CardContent className="p-4"><h3 className="font-semibold text-purple-600 mb-3 flex items-center"><Briefcase className="w-4 h-4 mr-2" />Professional</h3><div className="space-y-2 text-sm"><div><strong>Occupation:</strong> {user.occupation}</div><div><strong>Education:</strong> {user.education}</div><div><strong>Languages:</strong> {user.language}</div></div></CardContent></Card>

          <Card><CardContent className="p-4"><h3 className="font-semibold text-purple-600 mb-3 flex items-center"><Calendar className="w-4 h-4 mr-2" />Personal</h3><div className="space-y-2 text-sm"><div><strong>Gender:</strong> {user.gender}</div><div><strong>Marital Status:</strong> {user.maritalStatus}</div><div><strong>Height:</strong> {user.height}</div></div></CardContent></Card>

          <Card><CardContent className="p-4"><h3 className="font-semibold text-purple-600 mb-3">Lifestyle</h3><div className="space-y-2 text-sm"><div><strong>Diet:</strong> {user.diet}</div><div><strong>Smoking:</strong> {user.smoke}</div><div><strong>Drinking:</strong> {user.drink}</div></div></CardContent></Card>

          <Card><CardContent className="p-4"><h3 className="font-semibold text-purple-600 mb-3 flex items-center"><Phone className="w-4 h-4 mr-2" />Contact</h3><div className="space-y-2 text-sm"><div><strong>Email:</strong> {user.verify_email ? user.email : "Hidden"}</div><div><strong>Mobile:</strong> {user.phonehide ? "Hidden by user" : showContact ? `${user.mobilecode} ${user.mobile}` : maskedMobile}</div></div></CardContent></Card>
        </div>

        {(user as any).bio_approval && user.bio && (<Card className="mb-6"><CardContent className="p-4"><h3 className="font-semibold text-purple-600 mb-3">About Me</h3><p className="text-gray-700">{user.bio}</p></CardContent></Card>)}

        {(user as any).partnerExpectations_approval && user.partnerExpectations && (<Card className="mb-6"><CardContent className="p-4"><h3 className="font-semibold text-purple-600 mb-3">What I'm Looking For</h3><p className="text-gray-700">{user.partnerExpectations}</p></CardContent></Card>)}
      </div>

      <div className="fixed bottom-20 left-0 right-0 bg-white border-t p-4 shadow-lg">
        <div className="flex gap-3 justify-center max-w-md mx-auto">
          {user.isBlocked ? (
            <Button onClick={() => onUnblock(user.id)} className="flex-1 bg-green-600 hover:bg-green-700 text-white"><UserCheck className="w-4 h-4 mr-2" />Unblock</Button>
          ) : (
            <>
              {user.match_status === "none" && (
                <Button variant="outline" size="sm" disabled={sentRequestUserIds.includes(user.id)} onClick={() => onSendRequest && onSendRequest(user.id)} className="flex-1 hover:bg-purple-50 hover:text-purple-600 hover:border-purple-600"><Handshake className="w-4 h-4 mr-1" />{sentRequestUserIds.includes(user.id) ? "Request Sent" : "Send Request"}</Button>
              )}

              {user.match_status === "sent" && <Button disabled className="flex-1 bg-gray-300 text-gray-700 cursor-not-allowed">Request Already Sent</Button>}

              {user.match_status === "pending" && (<div className="flex gap-3 w-full"><Button onClick={() => onAcceptRequest && onAcceptRequest(user.id)} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">Accept Request</Button><Button onClick={() => onRejectRequest && onRejectRequest(user.id)} className="flex-1 bg-gray-300 hover:bg-gray-400 text-black">Reject Request</Button></div>)}

              {user.match_status === "accepted" && (
                <>
                  <Button onClick={() => onMessage(user.id)} className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"><MessageCircle className="w-4 h-4 mr-2" />Chat</Button>

                  <Button onClick={handleViewContact} variant="outline" className="flex-1"><Phone className="w-4 h-4 mr-2" />{isCurrentUserPaid ? (showContact ? "Hide Contact" : "View Contact") : "View Contact"}</Button>

                  <Button onClick={() => onBlock(user.id)} variant="destructive" className="flex-1"><UserX className="w-4 h-4 mr-2" />Block</Button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfileDetailScreen;
