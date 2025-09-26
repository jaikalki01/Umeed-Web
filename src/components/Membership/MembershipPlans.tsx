// MembershipPlans.tsx
import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Crown, MessageCircle, Video, Users, Star, Check, Zap, ArrowLeft } from 'lucide-react';
import { BASE_URL, RAZORPAY_KEY_ID } from '@/config'; // ensure RAZORPAY_KEY_ID exported in front-end env/config
import { User } from "../../types";
interface MembershipPlansProps {
  onSelectPlan?: (planId: string, amount: number, title: string) => void;
  compact?: boolean;
  onBack?: () => void;
  userCountry?: string | null; // optional: "IN" / "India" or ISO code
   user?: User | null;
}

type Plan = {
  id: string;
  title: string;
  price: number; // default INR rupees in your original array
  duration?: string;
  gst?: string;
  features: string[];
  color?: string;
  popular?: boolean;
  exclusive?: boolean;
  current?: boolean;
  altPrice?: string;
};

const MembershipPlans: React.FC<MembershipPlansProps> = ({user, onSelectPlan, compact = false, onBack, userCountry: userCountryProp = null }) => {
  const [userCountry, setUserCountry] = useState<string | null>(userCountryProp);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // your plans unchanged (use same list as you provided)
  const plans: Plan[] = [
    { id: 'free', title: 'Free Membership', price: 0, duration: 'Forever', features: ['View All Profiles', 'Send Unlimited Connection Requests', 'Chat with up to 5 Members per Day', 'Auto "Hi" or "Hello" Message After Daily Limit', 'No Video Chat Access'], color: 'gray', popular: false, current: true },
    { id: 'basic_chat_pack', title: 'Basic Chat Pack', price: 58, duration: 'per day', gst: '+18% GST', features: ['Chat with 5 additional members', 'Unlimited custom messages with these 5', 'No video call', 'Pride badge shown'], color: 'blue', popular: false },
    { id: 'standard_pack', title: 'Standard Pack', price: 118, duration: 'per day', gst: '+18% GST', features: ['Chat with 20 members per day', 'Unlimited messaging', '10 minutes of video chat/day', 'Pride badge shown'], color: 'green', popular: true },
    { id: 'weekly_pack', title: 'Weekly Pack', price: 295, duration: '7 days', gst: '+18% GST', features: ['Unlimited chats', '30 minutes total video calls/week', 'Pride badge shown'], color: 'purple', popular: false },
    { id: '12_day_pack', title: '12-Day Pack', price: 590, duration: '12 days', gst: '+18% GST', features: ['Unlimited chats', '2 hours total video calls', 'Pride badge shown'], color: 'orange', popular: false },
    { id: 'monthly_pack', title: 'Monthly Pack', price: 1180, duration: '30 days', gst: '+18% GST', features: ['Unlimited chats', '5 hours total video calls', 'Pride badge shown'], color: 'pink', popular: false },
    { id: 'exclusive_member_pack', title: 'Exclusive Member', price: 59, duration: 'per day', gst: '+18% GST', altPrice: '₹500/month', features: ['Shown in "Exclusive Members" section', '5 custom chats per day', 'Auto "Hi"/"Hello" messages after limit', 'No video chat (unless combined)', 'Can be combined with Pride memberships'], color: 'yellow', popular: false, exclusive: true }
  ];

  // USD price mapping for India users (as requested)
  const USD_PRICES_FOR_INDIA: Record<string, number> = {
    weekly_pack: 5,    // $5
    '12_day_pack': 10,  // $10
    monthly_pack: 20   // $20
  };

  const NON_INDIA_USD_PRICES: Record<string, number> = {
    basic_chat_pack:2,
  weekly_pack: 5,    // $5
  "12_day_pack": 10,  // $10
  monthly_pack: 20,   // $20
  standard_pack:3,
  exclusive_member_pack:2
};

  // utility to dynamically load Razorpay checkout script
  const loadRazorpayScript = (): Promise<void> =>
    new Promise((resolve, reject) => {
      if ((window as any).Razorpay) return resolve();
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Razorpay script'));
      document.body.appendChild(script);
    });

  // If userCountry not provided, try fetch /users/me for country (optional)

  const INDIA_BOUNDS = {
  minLat: 6.75,
  maxLat: 35.5,
  minLon: 68.1,
  maxLon: 97.4,
};
const isCoordInIndia = (lat: number, lon: number) => {
  return (
    lat >= INDIA_BOUNDS.minLat &&
    lat <= INDIA_BOUNDS.maxLat &&
    lon >= INDIA_BOUNDS.minLon &&
    lon <= INDIA_BOUNDS.maxLon
  );
};
const [isIndia, setIsIndia] = useState<boolean | null>(null); // null = unknown, true = India, false = non-India

useEffect(() => {
  // If parent explicitly provided a country preference, respect that
  if (userCountryProp) {
    const cc = String(userCountryProp).toLowerCase();
    setIsIndia(cc === "in" || cc.includes("india"));
    return;
  }

  // If geolocation unsupported -> fallback to non-India (change if you want different fallback)
  if (!("geolocation" in navigator)) {
    setIsIndia(false);
    return;
  }

  let didTimeout = false;
  const GEO_TIMEOUT = 4000; // ms

  const timeoutId = window.setTimeout(() => {
    didTimeout = true;
    // If geolocation takes too long, consider user non-India by default
    setIsIndia(false);
  }, GEO_TIMEOUT);

  navigator.geolocation.getCurrentPosition(
    (position) => {
      if (didTimeout) return; // already timed out
      clearTimeout(timeoutId);
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      const insideIndia = isCoordInIndia(lat, lon);
      setIsIndia(insideIndia);
    },
    (err) => {
      clearTimeout(timeoutId);
      // permission denied / unavailable / timeout -> fallback to non-India
      console.warn("Geolocation error:", err);
      setIsIndia(false);
    },
    {
      maximumAge: 60_000,
      timeout: GEO_TIMEOUT,
      enableHighAccuracy: false,
    }
  );

  return () => clearTimeout(timeoutId);
}, [userCountryProp]);

 const getDisplayedPrice = (plan: Plan) => {
  // if still unknown (null) treat as non-India to avoid blocking UI.
  const insideIndia = Boolean(isIndia); // null -> false

  if (insideIndia) {
    // India users -> show INR native plan.price (assume plan.price is INR)
    const inrAmount = plan.price ?? 0;
    return { amount: inrAmount, currency: "INR", human: inrAmount === 0 ? "Free" : `₹${inrAmount}` };
  }

  // Non-India users -> show USD for selected plans, otherwise fallback to INR display
  const usd = NON_INDIA_USD_PRICES[plan.id];
  if (usd !== undefined) {
    return { amount: usd, currency: "USD", human: `$${usd}` };
  }

  // fallback: show INR display (or you could convert INR->USD here if you prefer)
  const fallbackInr = plan.price ?? 0;
  return { amount: fallbackInr, currency: "INR", human: fallbackInr === 0 ? "Free" : `₹${fallbackInr}` };
};


  // create order on backend and launch Razorpay
  const handlePurchase = async (plan: Plan) => {
    setError(null);
    setLoadingPlan(plan.id);
    try {
      const display = getDisplayedPrice(plan);
      if (display.amount === 0) {
        // free plan, just call callback
        onSelectPlan?.(plan.id, 0, plan.title);
        setLoadingPlan(null);
        return;
      }

      // Prepare amount in smallest currency unit:
      // for INR -> paise (multiply by 100)
      // for USD -> cents (multiply by 100)
      const amountInSubunits = Math.round(display.amount * 100);

      // create order on backend
      const createRes = await fetch(`${BASE_URL}/users/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id, //
          amount: amountInSubunits,
          currency: display.currency,
          receipt: `receipt_${plan.id}_${Date.now()}`,
          plan_id: plan.id,
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.detail || createData.message || 'Failed to create order');

      const { id: order_id, amount: order_amount, currency: order_currency } = createData;

      // load Razorpay script
      await loadRazorpayScript();

      if (!(window as any).Razorpay) throw new Error('Razorpay SDK failed to load');

      const options = {
        key: RAZORPAY_KEY_ID, // from front-end config
        amount: order_amount,
        currency: order_currency,
        name: 'Umeed',
        description: plan.title,
        order_id: order_id,
        handler: async function (response: any) {
          // response contains razorpay_payment_id, razorpay_order_id, razorpay_signature
          try {
            const verifyRes = await fetch(`${BASE_URL}/users/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                plan_id: plan.id,
                amount: order_amount,
                currency: order_currency,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) throw new Error(verifyData.detail || verifyData.message || 'Payment verification failed');

            // success
            onSelectPlan?.(plan.id, display.amount, plan.title);
            alert('Payment successful. Thank you!');
          } catch (err: any) {
            console.error('verify error', err);
            setError(err.message || 'Payment verification failed');
          } finally {
            setLoadingPlan(null);
          }
        },
        prefill: {
          // optionally prefill user's email/phone if available from /users/me
        },
        theme: { color: '#6b21a8' },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.on('payment.failed', (resp: any) => {
        console.error('payment.failed', resp);
        setError(resp?.error?.description || 'Payment failed or was cancelled');
        setLoadingPlan(null);
      });
      rzp.open();

    } catch (err: any) {
      console.error('purchase error', err);
      setError(err.message || 'Failed to start payment');
      setLoadingPlan(null);
    }
  };

  const getColorClasses = (color: string | undefined, popular?: boolean, current?: boolean) => {
    if (current) return 'border-gray-300 bg-gray-50';
    if (popular) return 'border-purple-500 bg-purple-50 ring-2 ring-purple-500';
    const colorMap: Record<string, string> = {
      blue: 'border-blue-300 hover:border-blue-500',
      green: 'border-green-300 hover:border-green-500',
      purple: 'border-purple-300 hover:border-purple-500',
      orange: 'border-orange-300 hover:border-orange-500',
      pink: 'border-pink-300 hover:border-pink-500',
      yellow: 'border-yellow-300 hover:border-yellow-500',
      gray: 'border-gray-300'
    };
    return color ? (colorMap[color] || 'border-gray-300') : 'border-gray-300';
  };

  const getButtonColor = (color: string | undefined, current?: boolean) => {
    if (current) return 'bg-gray-400 text-white cursor-not-allowed';
    const colorMap: Record<string, string> = {
      blue: 'bg-blue-600 hover:bg-blue-700 text-white',
      green: 'bg-green-600 hover:bg-green-700 text-white',
      purple: 'bg-purple-600 hover:bg-purple-700 text-white',
      orange: 'bg-orange-600 hover:bg-orange-700 text-white',
      pink: 'bg-pink-600 hover:bg-pink-700 text-white',
      yellow: 'bg-yellow-600 hover:bg-yellow-700 text-white',
    };
    return color ? (colorMap[color] || 'bg-umeed-gradient hover:opacity-90 text-white') : 'bg-umeed-gradient hover:opacity-90 text-white';
  };

  // UI (keeps your original markup but wired up for Razorpay)
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-4 shadow-lg z-10" style={{ position: 'sticky', top: 0 }}>
        <div className="flex items-center space-x-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="text-white hover:bg-white/20">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">Membership Plan</h1>
          </div>
        </div>
      </div>

      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-4">Umeed Membership Plans</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">{userCountry ? `You&apos;re browsing from ${userCountry}` : "Choose a plan that's right for you"}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 container mx-auto">
        {plans.map((plan) => {
          const display = getDisplayedPrice(plan);
          return (
            <Card key={plan.id} className={`relative ${getColorClasses(plan.color, plan.popular, plan.current)} transition-all duration-200`}>
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <Badge className="bg-purple-600 text-white px-3 py-1"><Star className="w-3 h-3 mr-1" />Most Popular</Badge>
                </div>
              )}
              {plan.current && (
                <div className="absolute -top-3 right-3">
                  <Badge className="bg-gray-600 text-white px-3 py-1">Current Plan</Badge>
                </div>
              )}
              <CardHeader>
                <CardTitle className="text-xl flex items-center justify-between">
                  <span>{plan.title}</span>
                  {plan.exclusive && <Crown className="w-6 h-6 text-yellow-500" />}
                </CardTitle>
                <div className="flex items-baseline space-x-1">
                  <span className="text-3xl font-bold">{display.human}</span>
                  {display.currency === 'INR' && plan.price > 0 && <span className="text-sm text-gray-600">/{plan.duration}</span>}
                </div>
                {plan.altPrice && <p className="text-sm text-gray-600">or {plan.altPrice}</p>}
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-3">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start space-x-3">
                      <Check className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  className={`w-full ${getButtonColor(plan.color, plan.current)}`}
                  disabled={plan.current || Boolean(loadingPlan && loadingPlan !== plan.id)}
                  onClick={() => handlePurchase(plan)}
                >
                  {loadingPlan === plan.id ? 'Processing...' : (
                    plan.current ? 'Current Plan' : (plan.price === 0 ? 'Free Forever' : <>
                      <Zap className="w-4 h-4 mr-2" /> Upgrade Now
                    </>)
                  )}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {error && <div className="mt-6 container mx-auto text-red-600">{error}</div>}

      <div className="mt-8 p-6 bg-gradient-to-r from-purple-100 to-pink-100 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-800 mb-2">Pride Member Category</h3>
        <p className="text-sm text-gray-600 mb-3">You automatically become a Pride Member if you purchase any paid package.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="flex items-center space-x-2"><Users className="w-4 h-4 text-purple-600" /><span>Displayed in Pride Members section</span></div>
          <div className="flex items-center space-x-2"><MessageCircle className="w-4 h-4 text-purple-600" /><span>Full chat and video features</span></div>
          <div className="flex items-center space-x-2"><Star className="w-4 h-4 text-purple-600" /><span>Enhanced profile visibility</span></div>
        </div>
      </div>

      <div className="text-center text-sm text-gray-500"><p>All package prices shown. GST / fees will be added during checkout.</p></div>
    </div>
  );
};

export default MembershipPlans;
