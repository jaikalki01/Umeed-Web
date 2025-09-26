import { useState,useEffect, useRef } from 'react';
import LoginScreen from '../components/Auth/LoginScreen';
import Header from '../components/Layout/Header';
import BottomNav from '../components/Layout/BottomNav';
import HomeScreen from '../components/Home/HomeScreen';
import SearchScreen from '../components/Search/SearchScreen';
import SearchFilterScreen from '../components/Search/SearchFilterScreen';
import ChatScreen from '../components/Chat/ChatScreen';
import ConnectionsScreen from '../components/Connections/ConnectionsScreen';
import MoreScreen from '../components/More/MoreScreen';
import ContactUsScreen from '../components/More/ContactUsScreen';
import AboutUsScreen from '../components/More/AboutUsScreen';
import FAQScreen from '../components/More/FAQScreen';
import PrivacyPolicyScreen from  '../components/More/PrivacyPolicy';
import TermsAndConditionsScreen from '../components/More/TermsConditionScreen';
import ChildPolicyScreen from '../components/More/ChildPolicyScreen';
import NotificationScreen from '../components/Notifications/NotificationScreen';
import ProfileListScreen from '../components/Profile/ProfileListScreen';
import ProfileDetailScreen from '../components/Profile/ProfileDetailScreen';
import OwnProfileScreen from '../components/Profile/OwnProfileScreen';
import EditProfileScreen from '../components/Profile/EditProfileScreen';
import { useToast } from '../hooks/use-toast';
import { mockUsers } from '../data/mockData';
import { useAuth } from '@/context/AuthContext'; // <-- Import AuthContext
import { notifyCount, toggleBlockUser,toggleSaveProfile, editUserProfile,fetchProfileDetails, respondToRequest,sendConnectionRequest, fetchBlockedUsers } from '@/helpers/apiHelper';
import MembershipPlans from '../components/Membership/MembershipPlans';
import { BASE_URL1, BASE_URL } from '@/config';
const Index = () => {
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem('activeTab') || 'home');
  const [currentScreen, setCurrentScreen] = useState<'chat'|'more'|'connections'|'search' | 'home' | 'notification' | 'profile-list' | 'profile-detail' | 'own-profile' | 'edit-profile' | 'contact-us' | 'about-us' | 'faq' | 'search-filters' |'membership' | 'saved-profile' | 'blocked-profiles' | 'terms' | 'privacy-policy' | 'child-policy'>(() => (localStorage.getItem('currentScreen') as any) || 'home');
  
  const [previousScreen, setPreviousScreen] = useState<'search' | 'home' | 'notification' | 'profile-list' | 'profile-detail' | 'own-profile' | 'edit-profile' | 'contact-us' | 'about-us' | 'faq' | 'search-filters' |'membership' | 'saved-profile' | 'blocked-profiles' | 'terms' | 'privacy-policy' | 'child-policy' |null>(null);
  
  //const [previousScreen, setPreviousScreen] = useState<'home' | 'profile-list' | null>(null);
  const [profileListData, setProfileListData] = useState<{ title: string; users: any[] }>({
    title: '',
    users: []
  });
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  //const [getUser, setGetUser] = useState<any | null>(null);
   const [profile, setProfile] = useState(null);
    const [error, setError] = useState('');
  const { toast } = useToast();

  // Use AuthContext for login state
  const { user, setUser, logout } = useAuth();
  const [profileListFilterType, setProfileListFilterType] = useState<'gender' | 'status'>('gender');
  const [profileListFilterValue, setProfileListFilterValue] = useState<string>('');
  // Remove local isLoggedIn state, use user from AuthContext
  const isLoggedIn = !!user;

  const [likedUsers, setLikedUsers] = useState<string[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
   const [requestSent, setRequestSent] = useState(false);
const [showBlockedProfiles, setShowBlockedProfiles] = useState(false);

const [showSavedProfiles, setShowSavedProfiles] = useState(false);
const [notificationCount, setNotificationCount] = useState<number>(null); // Test notifications
const [chatCount, setChatCount] = useState<number>(null);


const fetchAllNotifications = async () => {
  try {
    const data = await notifyCount();
    setNotificationCount((data as { total_unread?: number }).total_unread || 0);
   
  } catch (error) {
    //console.error("Failed to fetch notifications:", error);
    setNotificationCount(0);
   
  }
};

  useEffect(() => {
    if (isLoggedIn) {
      fetchAllNotifications();
    }
  }, [isLoggedIn]);


useEffect(() => {

    const token = localStorage.getItem('token');
        const ws = new WebSocket(
          `${BASE_URL.replace(/^http/, 'ws')}/chat/ws/unread?token=${token}`
        );
    //const ws = new WebSocket("ws://localhost:8000/ws/unread"); 
    // 🔴 change localhost:8000 to your backend host (e.g., wss://api.umeed.app/ws/unread)

    ws.onopen = () => {
      //console.log("✅ WebSocket connected");
      // Send a ping to trigger first counts
      ws.send("refresh");
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
       // setNotificationCount(data.notify_unread || 0);
        setChatCount(data.chat_unread || 0);
       
      } catch (err) {
       // console.error("Error parsing WS data:", err);
      }
    };

     

    ws.onclose = () => {
     // console.log("❌ WebSocket disconnected");
    };

    return () => {
      ws.close();
    };
  }, []);

 
  useEffect(() => {
    localStorage.setItem('activeTab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem('currentScreen', currentScreen);
  }, [currentScreen]);

  useEffect(() => {
   
  // If the page is reloaded, reset to home
  setActiveTab('home');
  setCurrentScreen('home');
  // Optionally clear other navigation-related state here
}, []);

useEffect(() => {
  const onPopState = () => {
    handleBack();
  };
  window.addEventListener("popstate", onPopState);
  return () => {
    window.removeEventListener("popstate", onPopState);
  };
}, []);

  // const backPressRef = useRef(0);
  // const tabHistoryRef = useRef<string[]>([]);
  // useEffect(() => {
  //   // Ensure we stay within the SPA and handle hardware back
  //   const pushState = () => window.history.pushState(null, '', window.location.href);
  //   pushState();

  //   const handlePopState = () => {
  //     // Step 1: Collapse in-app screens to home
  //     if (currentScreen !== 'home') {
  //       setCurrentScreen('home');
  //       pushState();
  //       return;
  //     }
  //     // Step 2: Walk back through tab history if available
  //     if (tabHistoryRef.current.length > 0) {
  //       const previousTab = tabHistoryRef.current.pop() as string;
  //       setActiveTab(previousTab || 'home');
  //       pushState();
  //       return;
  //     }
  //     // Step 3: Collapse to home if not already
  //     if (activeTab !== 'home') {
  //       setActiveTab('home');
  //       pushState();
  //       return;
  //     }
  //     // Step 4: Triple-back to really exit the page/app
  //     if (backPressRef.current === 0) {
  //       backPressRef.current = 1;
  //       alert('Press back 2 more times to exit');
  //       pushState();
  //       setTimeout(() => (backPressRef.current = 0), 2000);
  //     } else if (backPressRef.current === 1) {
  //       backPressRef.current = 2;
  //       alert('Press back once more to exit');
  //       pushState();
  //     } else {
  //       // Attempt to navigate back, then close if possible (PWA/standalone)
  //       window.history.back();
  //       setTimeout(() => {
  //         try { window.close(); } catch { /* ignore */ }
  //       }, 100);
  //     }
  //   };

  //   window.addEventListener('popstate', handlePopState);
  //   return () => window.removeEventListener('popstate', handlePopState);
  // }, [activeTab, currentScreen]);
  const handleLogin = (email: string, password: string) => {
    console.log('Logging in with:', email, password);
    // setIsLoggedIn(true); // <-- Remove this line
    toast({
      title: "Welcome to Umeed!",
      description: "You have successfully logged in.",
    });
  };

  const handleRegister = () => {
    alert('Registration flow would start here');
  };
  const PAGE_SIZE = 10;
const fetchBlockedUsersGet = async () => {
  try {
     let data: any[] = [];
    const response = await fetchBlockedUsers(1, PAGE_SIZE) as {users: any[]}; // ✅ Call the function
    data = Array.isArray(response.users) ? response.users : [];
    setBlockedUsers(response.users || []);    // ✅ response.blocked, not response.data.blocked
    setShowBlockedProfiles(true);
  } catch (error) {
    toast({
      title: "Error",
      description: "Failed to fetch blocked profiles",
      variant: "destructive"
    });
  }
};


const handleToggleLike = async (userId: string) => {
  try {
    const res = await toggleSaveProfile(userId) as { success: boolean; message: string };

    if (res.success) {
      // Profile liked
      setLikedUsers(prev => [...prev, userId]);

    } else {
      // Profile unliked
      setLikedUsers(prev => prev.filter(id => id !== userId));
      
    }
  } catch {
    toast({
      title: "Error",
      description: "Could not update like status.",
      variant: "destructive",
    });
  }
};
  

   const handleSendRequest = async (userId: string) => {
    try {
      const res = await sendConnectionRequest(userId) as { success: boolean; message?: string };
      if (res.success) {
        setRequestSent(true);
        toast({
          title: "Request Sent",
          description: res.message || "Your request has been sent.",
        });
      }
    } catch (err) {
      toast({
        title: "Error",
        description: "Could not send request.",
        variant: "destructive"
      });
    }
  };
  
const [sentRequestUserIds, setSentRequestUserIds] = useState<string[]>([]);

const handleSendRequest1 = async (userId: string) => {
  try {
    const res = await sendConnectionRequest(userId) as { success: boolean; message?: string };
    if (res.success) {
      setSentRequestUserIds(prev => [...prev, userId]); // Mark as sent
     
    }
  } catch (err) {
   
  }
};
  const handleLike = async (userId: string) => {
    try {
      const res = await toggleSaveProfile(userId) as { success: boolean; message: string };
      if (res.success) {
        setLikedUsers(prev => [...prev, userId]);
        toast({ title: "Profile Liked!", description: res.message });
      } else {
        setLikedUsers(prev => prev.filter(id => id !== userId));
        toast({ title: "Profile Unliked!", description: res.message });
      }
    } catch {
      toast({ title: "Error", description: "Could not update like status.", variant: "destructive" });
    }
  };

const FetchUserDetails = async (userId: string) => {
  try {
    const res = await fetchProfileDetails(userId);

    if (res) {
      setSelectedUser(res);
      setCurrentScreen('profile-detail');
    } else {
      toast({
        title: "Error",
        description: "Could not fetch user details.",
        variant: "destructive"
      });
    }
  } catch (error) {
    console.error("FetchUserDetails Error:", error);
    toast({
      title: "Error",
      description: "An unexpected error occurred.",
      variant: "destructive"
    });
  }
};
   
  const handleToggleBlock = async (userId: string) => {
  try {
    const res = await toggleBlockUser(userId);
    const result = res as { success: boolean; message: string };

    if (result.success) {
      // User just got blocked
      setBlockedUsers(prev => [...prev, userId]);
      toast({
        title: "User Blocked!",
        description: result.message,
      });
    } else {
      // User just got unblocked
      setBlockedUsers(prev => prev.filter(id => id !== userId));
      toast({
        title: "User Unblocked!",
        description: result.message,
      });
    }
  } catch {
    toast({
      title: "Error",
      description: "Could not update block status.",
      variant: "destructive",
    });
  }
};

  const handleMessage = (userId: string) => {
    console.log('Message user:', userId);
    setActiveTab('chat');
    setCurrentScreen('home');
    toast({
      title: "Opening Chat",
      description: "Redirecting to chat screen.",
    });
  };

    
type ScreenType = 'search' |'home' | 'notification' | 'profile-list' | 'profile-detail' | 'own-profile' | 'edit-profile' | 'contact-us' | 'about-us' | 'faq' | 'search-filters' |'membership' | 'saved-profile' | 'blocked-profiles' | 'terms' | 'privacy-policy' | 'child-policy'
;

const handleViewProfile = (user: any, fromScreen: ScreenType) => {
  setPreviousScreen(fromScreen);     // dynamically set previous screen
  FetchUserDetails(user.id);
  //setSelectedUser(user);
  setCurrentScreen('profile-detail');
};

const handleBack = () => {
  if (previousScreen) {
    setCurrentScreen(previousScreen);
    setPreviousScreen(null);  // reset after going back
  } else {
    setCurrentScreen('home'); // fallback
  }
};

  const handleViewProfile2 = (user: any) => {
    FetchUserDetails(user.id);
    setSelectedUser(user);
    //setCurrentScreen('profile-detail');
    //console.log('View profile:', user.id);
  };

  const handleViewProfile1 = (user: any) => {
    FetchUserDetails(user.id);
    setSelectedUser(user);
    setCurrentScreen('profile-detail');
    //console.log('View profile:', user.id);
  };

  const handleShowProfileList = (
  title: string,
  users: any[],
  filterType?: 'gender' | 'status',
  filterValue?: string
) => {
  setProfileListData({ title, users });
  setProfileListFilterType(filterType || 'gender');
  setProfileListFilterValue(filterValue || '');
  setCurrentScreen('profile-list');
};



  const handleBackToMain = () => {
    setCurrentScreen('home');
  };

const handleAcceptRequest = async (userId: string) => {
  try {
    const res = await respondToRequest(userId, 'accepted') as { success: boolean; message: string };
    toast({
      title: "Request Accepted",
      description: res.message || "You have accepted the connection request.",
    });
    // Optional: refresh state if needed
  } catch (error) {
    toast({
      title: "Error",
      description: "Failed to accept the request.",
      variant: "destructive",
    });
  }
};

const handleRejectRequest = async (userId: string) => {
  try {
    const res = await respondToRequest(userId, 'rejected') as { success: boolean; message: string };
    toast({
      title: "Request Rejected",
      description: res.message || "You have rejected the connection request.",
    });
    // Optional: refresh state if needed
  } catch (error) {
    toast({
      title: "Error",
      description: "Failed to reject the request.",
      variant: "destructive",
    });
  }
};

  const handleNotifications = () => {
    //setActiveTab('notifications');
    setCurrentScreen('notification');
  };
  const handleOwnProfile = () => {
    setCurrentScreen('own-profile');
  };

  const handleEditProfile = () => {
    setCurrentScreen('edit-profile');
  };

 const handleSaveProfile = async (profileData: any) => {
  try {
    const res = await editUserProfile(profileData);
    const { success, message, user } = res as { success: boolean; message: string, user: any };
    if (!success) {
      throw new Error(message || "Failed to update profile");
    }
    toast({
      title: "Profile Updated",

      description: message || "Your profile has been successfully updated.",
      
    });
    setUser(user);
    localStorage.setItem("user", JSON.stringify(user));
    setCurrentScreen('own-profile');

  } catch (error) {
    toast({
      title: "Update Failed",
      description: (error as Error).message || "An error occurred while updating your profile.",
      variant: "destructive",
    });
  }
};


  const handleContactUs = () => {
    setCurrentScreen('contact-us');
  };

  const handleAboutUs = () => {
    setCurrentScreen('about-us');
  };

  const handleFAQ = () => {
    setCurrentScreen('faq');
  };

  const handleDeleteAccount = () => {
    toast({
      title: "Account Deletion",
      description: "Account deletion functionality will be implemented soon.",
    });
  };

  const handleShowSearchFilters = () => {
    setCurrentScreen('search-filters');
  };

  const handleApplySearchFilters = (filters: any) => {
    console.log('Applied search filters:', filters);
    toast({
      title: "Filters Applied",
      description: "Search results have been updated based on your filters.",
    });
  };
 
  const handleMembership = () => {
    setCurrentScreen('membership');
  }
const handleSaveProfiles = () => {
    setCurrentScreen('saved-profile');
  }
  const handleBlockedProfiles = () => {
    setCurrentScreen('blocked-profiles');
  }
  const handleSelectPlan = (planId: string, amount: number, title: string) => {
    console.log('Selected plan:', planId, amount, title);
    // Here you would integrate with your payment gateway
    alert(`Payment gateway integration for ${title} - ₹${amount} would be implemented here`);
  };

  const handlePrivacyPolicy = () => {
    setCurrentScreen('privacy-policy');
  };

  const handleTerms = () => {
    setCurrentScreen('terms');
  };

  const handleChildPolicy = () => {
    setCurrentScreen('child-policy');
  };

  // const handleTabChange = (tabId: string) => {
  //   if (tabId !== activeTab) {
  //     // push current tab to history before switching
  //    // tabHistoryRef.current.push(activeTab);
  //   }
  //   setActiveTab(tabId);
  //   setCurrentScreen('home'); // Reset to home screen when changing tabs
  // };

  // ...existing code...
const handleTabChange = (tabId: string) => {
  setActiveTab(tabId);
  // Set currentScreen based on tab
  switch (tabId) {
    case 'home':
      setCurrentScreen('home');
      break;
    case 'search':
      setCurrentScreen('search');
      break;
    case 'connections':
      setCurrentScreen('connections');
      break;
    case 'chat':
      setCurrentScreen('chat');
      break;
    case 'more':
      setCurrentScreen('more');
      break;
    default:
      setCurrentScreen('home');
  }
};
// ...existing code...
  const getHeaderTitle = () => {
    if (currentScreen === 'profile-detail') return 'Profile';
    if (currentScreen === 'profile-list') return profileListData.title;
    if (currentScreen === 'own-profile') return 'My Profile';
    if (currentScreen === 'edit-profile') return 'Edit Profile';
    if (currentScreen === 'contact-us') return 'Contact Us';
    if (currentScreen === 'about-us') return 'About Us';
    if (currentScreen === 'faq') return 'FAQ';
    if (currentScreen === 'notification') return 'Notifications';
    if (currentScreen === 'search-filters') return 'Search Filters';
    if (currentScreen === 'membership') return 'Membership Plans';
     if (currentScreen === 'saved-profile') return 'Likes Profiles';
      if (currentScreen === 'blocked-profiles') return 'Blocked Profiles';
    switch (activeTab) {
      case 'home': return 'Umeed';
      case 'search': return 'Search';
     // case 'notifications': return 'Notifications';
      case 'chat': return 'Chat';
      case 'connections': return 'Connections';
      case 'more': return 'More';
      default: return 'Umeed';
    }
  };

  if (!isLoggedIn) {
    return <LoginScreen />;
  }

  
  // Show search filters screen
  if (currentScreen === 'search-filters') {
    return (
      <div className="min-h-screen bg-gray-50">
        <SearchFilterScreen
          title='search-filters'
          //onBack={handleBackToMain}
          onBack={handleBack}
           onLike={handleToggleLike}
          //onSendRequest={handleSendRequest}
          onSendRequest={handleSendRequest1}
            sentRequestUserIds={sentRequestUserIds}
         // onViewProfile={handleViewProfile}
         onViewProfile={(user) => handleViewProfile(user, 'search-filters')}//{handleViewProfile}
          //onApplyFilters={handleApplySearchFilters}


        />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
         changeCount={chatCount}
        />
      </div>
    );
  }
  // Show membership plans screen
  if (currentScreen === 'membership') {
    return (  
      <div className="min-h-screen bg-gray-50">
        <MembershipPlans
        user={user as any}
        onSelectPlan={handleSelectPlan}
        onBack={handleBackToMain}
         />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
         changeCount={chatCount}
        />
      </div>
    );
  }

  if (currentScreen === 'saved-profile') {
    return (  
      <div className="min-h-screen bg-gray-50">
         <ProfileListScreen
        title="Saved Profiles"
        //users={[]}
        onLike={handleToggleLike}
       // onViewProfile={handleViewProfile}
       onViewProfile={(user) => handleViewProfile(user, 'saved-profile')}//{handleViewProfile}
        //onBack={handleBackToMain}
        onBack={handleBack}
        filterType="status"
        filterValue={"saveProfile"}
      />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
           changeCount={chatCount}
        />
      </div>
    );
  }

   if (currentScreen === 'blocked-profiles') {
    return (  
      <div className="min-h-screen bg-gray-50">
         <ProfileListScreen
        title="Blocked Profiles"
        //users={[]}
        onLike={handleToggleLike}
        onUnblock={handleToggleBlock}
        //onViewProfile={handleViewProfile}
        onViewProfile={(user) => handleViewProfile(user, 'blocked-profiles')}//{handleViewProfile}
       // onBack={handleBackToMain}
       onBack={handleBack}
        filterType="status"
        filterValue={"blocked"}
      />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      </div>
    );
  }
  // Show FAQ screen
  if (currentScreen === 'faq') {
    return (
      <div className="min-h-screen bg-gray-50">
        <FAQScreen onBack={handleBackToMain} />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
         changeCount={chatCount}
        />
      </div>
    );
  }

  if (currentScreen === 'terms') {
  return (
    <div className="min-h-screen bg-gray-50">
      <TermsAndConditionsScreen onBack={handleBackToMain} />
      <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
       changeCount={chatCount}
      />
    </div>
  );
}

if (currentScreen === 'privacy-policy') {
  return (
    <div className="min-h-screen bg-gray-50">
      <PrivacyPolicyScreen onBack={handleBackToMain} />
      <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
       changeCount={chatCount}
      />
    </div>
  );
}

if (currentScreen === 'child-policy') {
  return (
    <div className="min-h-screen bg-gray-50">
      <ChildPolicyScreen onBack={handleBackToMain} />
      <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
       changeCount={chatCount}
      />
    </div>
  );
}

  // Show about us screen
  if (currentScreen === 'about-us') {
    return (
      <div className="min-h-screen bg-gray-50">
        <AboutUsScreen onBack={handleBackToMain} />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      </div>
    );
  }

  // Show contact us screen
  if (currentScreen === 'contact-us') {
    return (
      <div className="min-h-screen bg-gray-50">
        <ContactUsScreen onBack={handleBackToMain} />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
         changeCount={chatCount}
        />
      </div>
    );
  }

  // Show edit profile screen
  if (currentScreen === 'edit-profile') {
    return (
      <div className="min-h-screen bg-gray-50">
        <EditProfileScreen
          user={user}
          onSave={handleSaveProfile}
          onBack={() => setCurrentScreen('own-profile')}
        />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange} 
         changeCount={chatCount}
        />
      </div>
    );
  }

  // Show own profile screen
  if (currentScreen === 'own-profile') {
    return (
      <div className="min-h-screen bg-gray-50">
        <OwnProfileScreen
          user={user}
          onEdit={handleEditProfile}
          onBack={handleBackToMain}
        />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
         changeCount={chatCount}
        />
      </div>
    );
  }

  // Show profile detail screen
  if (currentScreen === 'profile-detail') {
    return (
      <div className="min-h-screen bg-gray-50">
        <ProfileDetailScreen
          user={selectedUser}
          onLike={handleToggleLike}
          onMessage={handleMessage}
          onBlock={handleToggleBlock}
          onUnblock={handleToggleBlock}
          onAcceptRequest={handleAcceptRequest}
          onRejectRequest={handleRejectRequest}
          //onSendRequest={handleSendRequest}
          onSendRequest={handleSendRequest1}
            sentRequestUserIds={sentRequestUserIds}
          //onBack={handleBackToMain}
          onBack={handleBack}
          isBlocked={false}
          isConnected={false}
          setCurrentScreen={handleMembership}
        />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
         changeCount={chatCount} />
      </div>
    );
  }

  // Show profile list screen
  if (currentScreen === 'profile-list') {
    return (
      <div className="min-h-screen bg-gray-50">
       <ProfileListScreen
  title={profileListData.title}
  //users={[]}
  onLike={handleToggleLike}
  //onSendRequest={handleSendRequest}
  onSendRequest={handleSendRequest1}
  sentRequestUserIds={sentRequestUserIds}
  //onViewProfile={handleViewProfile}
  onViewProfile={(user) => handleViewProfile(user, 'profile-list')}//{handleViewProfile}
  //onBack={handleBackToMain}
  onBack={handleBack}
  filterType={profileListFilterType}
  filterValue={profileListFilterValue}
/>
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange}
         changeCount={chatCount} />
      </div>
    );
  }

  if (currentScreen === 'notification') {
    return (
      <div className="min-h-screen bg-gray-50">
        <NotificationScreen
          //user={user}
          //onViewProfile={handleViewProfile}
          onViewProfile={(user) => handleViewProfile(user, 'notification')}//{handleViewProfile}
          onAcceptRequest={handleAcceptRequest}
          onRejectRequest={handleRejectRequest}
          onBack={handleBackToMain}

        />
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange} 
         changeCount={chatCount}
        />
      </div>
    );
  }

  // Show main screens
  return (
    <div className="min-h-screen bg-gray-50">
      <Header
        title={getHeaderTitle()}
        showSearch={activeTab === 'search'}
        onProfileClick={handleOwnProfile}
        onNotificationClick={handleNotifications}
        onSearchClick={handleShowSearchFilters}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        notificationCount={notificationCount}
        //onHandleBack={currentScreen !== 'main' ? handleBackToMain : undefined}
     // onBack={handleBackToMain}
      />
      
      <main className="">
        {activeTab === 'home' && (
          <HomeScreen
            onLike={handleToggleLike}
            onMessage={handleMessage}
            //onSendRequest={handleSendRequest}
            onSendRequest={handleSendRequest1}
            sentRequestUserIds={sentRequestUserIds}
            //onViewProfile={handleViewProfile}
             onViewProfile={(user) => handleViewProfile(user, 'home')}//{handleViewProfile}
            onShowProfileList={handleShowProfileList}
           onViewMemberPlan={ handleMembership}
          />
        )}
        {activeTab === 'search' && (
          <SearchScreen
          title='search'
            onLike={handleToggleLike}
            onMessage={handleMessage}
            //onViewProfile={handleViewProfile}
             onViewProfile={(user) => handleViewProfile(user, 'search')}//{handleViewProfile}
            //onSendRequest={handleSendRequest}
            onSendRequest={handleSendRequest1}
            sentRequestUserIds={sentRequestUserIds}
           //onShowFilters={handleShowSearchFilters}
          />
        )}
        {/* {activeTab === 'notifications' && (
          <NotificationScreen
            onViewProfile={handleViewProfile}
            onAcceptRequest={handleAcceptRequest}
            onRejectRequest={handleRejectRequest}
            onBack={handleBackToMain}
          />
        )} */}
        {activeTab === 'chat' && <ChatScreen
        chatUser={chatCount}
          onBlock={handleToggleBlock}
           setCurrentScreen={handleMembership}
        />}
        {activeTab === 'connections' && <ConnectionsScreen
         title='search'
        onViewProfile={(user) => handleViewProfile(user, 'search')}//{handleViewProfile}
        
        />}
       {activeTab === 'more' && (
  <>
    {showBlockedProfiles || showSavedProfiles ? (
      <ProfileListScreen
        title={showBlockedProfiles ? "Blocked Profiles" : "Saved Profiles"}
       // users={[]}
        onLike={handleToggleLike}
        onMessage={handleMessage}
        onViewProfile={handleViewProfile1}
        onBack={() => {
          setShowBlockedProfiles(false);
          setShowSavedProfiles(false);
        }}
        filterType="status"
        filterValue={showBlockedProfiles ? "blocked" : "saveProfile"}
      />
    ) : (
      <MoreScreen
        onContactUs={handleContactUs}
        onAboutUs={handleAboutUs}
        onFAQ={handleFAQ}
        onDeleteAccount={handleDeleteAccount}
        onEditProfile={handleEditProfile}
        onSaveProfile={handleSaveProfile}
        onLogout={logout}
        onViewBlockedProfiles={handleBlockedProfiles}
        onViewSavedProfiles={handleSaveProfiles}
        onViewMemberPlan={ handleMembership}
                    onPrivacyPolicy={handlePrivacyPolicy}
                    onTermsAndConditions={handleTerms}
                    onChildPolicy={handleChildPolicy}
      />
    )}
  </>
)}


      </main>
      
      <BottomNav activeTab={activeTab} onTabChange={handleTabChange} 
      changeCount={chatCount}
      />
    </div>
  );
};

export default Index;

