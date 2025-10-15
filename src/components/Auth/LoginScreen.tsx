import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import RegistrationScreen from './RegistrationScreen';
import { BASE_URL } from '@/config';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion, AnimatePresence } from "framer-motion";

const logo = "/img/logo.png";
const background = "/img/umeed-banner.jpg";

const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showRegistration, setShowRegistration] = useState(false);

  // OTP Login states
  const [otpCountry, setOtpCountry] = useState('91');
  const [otpMobile, setOtpMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpMethod, setOtpMethod] = useState<'whatsapp' | 'email'>('whatsapp');

  // Forget password states
  const [fpCountry, setFpCountry] = useState('91');
  const [fpMobile, setFpMobile] = useState('');
  const [fpOtp, setFpOtp] = useState('');
  const [fpPassword, setFpPassword] = useState('');
  const [fpSent, setFpSent] = useState(false);
  const [fpLoading, setFpLoading] = useState(false);
  const [fpError, setFpError] = useState<string | null>(null);
  const [fpCooldown, setFpCooldown] = useState(0);
  const [fpMethod, setFpMethod] = useState<'whatsapp' | 'email'>('whatsapp');

  const [mvError, setMvError] = useState<string | null>(null);
  const [mvCooldown, setMvCooldown] = useState(0);

  const { login, saveAuthAndRedirect, loading, error, ...auth } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("login");

  // Helper function to check if user is Indian
  const isIndianUser = (countryCode: string) => {
    return String(countryCode).trim() === '91';
  };

  // Update OTP method when country changes
  useEffect(() => {
    const indian = isIndianUser(otpCountry);
    setOtpMethod(indian ? 'whatsapp' : 'email');
  }, [otpCountry]);

  // Update FP method when country changes
  useEffect(() => {
    const indian = isIndianUser(fpCountry);
    setFpMethod(indian ? 'whatsapp' : 'email');
  }, [fpCountry]);

  // OTP cooldown timers
  useEffect(() => {
    let t: number | undefined;
    if (otpCooldown > 0) {
      t = window.setTimeout(() => setOtpCooldown(otpCooldown - 1), 1000);
    }
    return () => {
      if (t) clearTimeout(t);
    };
  }, [otpCooldown]);

  useEffect(() => {
    let t: number | undefined;
    if (mvCooldown > 0) {
      t = window.setTimeout(() => setMvCooldown(mvCooldown - 1), 1000);
    }
    return () => {
      if (t) clearTimeout(t);
    };
  }, [mvCooldown]);

  useEffect(() => {
    let t: number | undefined;
    if (fpCooldown > 0) {
      t = window.setTimeout(() => setFpCooldown(fpCooldown - 1), 1000);
    }
    return () => {
      if (t) clearTimeout(t);
    };
  }, [fpCooldown]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(email, password);
      navigate('/');
    } catch {
      // handled by useAuth
    }
  };

  async function safeParseJSON(res: Response) {
    const text = await res.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  // OTP Login
  const handleSendOtpLogin = async () => {
    setOtpLoading(true);
    setOtpError(null);
    try {
      const isIndian = isIndianUser(otpCountry);
      
      const body = {
        country_code: String(otpCountry).trim(),
        mobile: otpMobile.trim(),
        method: isIndian ? 'whatsapp' : 'email',
      };

      const res = await fetch(`${BASE_URL}/auth/login-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await safeParseJSON(res);

      if (!res.ok) {
        const message = data?.detail ?? data?.message ?? res.statusText ?? 'Failed to send OTP';
        setOtpError(message);
        return;
      }

      setOtpSent(true);
      setOtpCooldown(30);
    } catch (err: any) {
      setOtpError(err?.message || 'Network error');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtpLogin = async () => {
    setOtpLoading(true);
    setOtpError(null);
    try {
      const body = { 
        country_code: String(otpCountry).trim(), 
        mobile: otpMobile.trim(), 
        otp: otp.trim() 
      };

      const res = await fetch(`${BASE_URL}/auth/login-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await safeParseJSON(res);

      if (!res.ok) {
        const message = data?.detail ?? data?.message ?? res.statusText ?? 'Invalid OTP';
        setOtpError(message);
        setOtpLoading(false);
        return;
      }

      const token = data?.access_token || data?.token;
      const user = data?.user;

      if (!token) {
        setOtpError('No token returned from server');
        setOtpLoading(false);
        return;
      }

      saveAuthAndRedirect(token, user);
    } catch (err: any) {
      setOtpError(err?.message || 'Network error');
    } finally {
      setOtpLoading(false);
    }
  };

  // Forget Password
  const handleSendForgetOtp = async () => {
    setFpLoading(true);
    setFpError(null);
    try {
      const isIndian = isIndianUser(fpCountry);
      
      const body = {
        contact_info: fpMobile.trim(),
        mobile_code: String(fpCountry).trim(),
        method: isIndian ? 'whatsapp' : 'email',
      };

      const res = await fetch(`${BASE_URL}/users/api/forget-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await safeParseJSON(res);

      if (!res.ok) {
        const message = data?.detail ?? data?.message ?? res.statusText ?? 'Failed to send OTP';
        setFpError(message);
        return;
      }

      setFpSent(true);
      setFpCooldown(30);
    } catch (err: any) {
      setFpError(err?.message || 'Network error');
    } finally {
      setFpLoading(false);
    }
  };

  const handleVerifyForgetOtp = async () => {
    setFpLoading(true);
    setFpError(null);
    try {
      const body = {
        contact_info: fpMobile.trim(),
        mobile_code: String(fpCountry).trim(),
        otp: fpOtp.trim(),
        password: fpPassword
      };

      const res = await fetch(`${BASE_URL}/users/api/forget_password_verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await safeParseJSON(res);
      if (!res.ok) {
        const message = data?.detail ?? data?.message ?? res.statusText ?? 'Invalid OTP or password';
        setFpError(message);
        setFpLoading(false);
        return;
      }

      setFpSent(false);
      setFpOtp('');
      setFpPassword('');
      setFpCooldown(0);
      alert(data?.message ?? 'Password reset successful. Please login.');
    } catch (err: any) {
      setFpError(err?.message || 'Network error');
    } finally {
      setFpLoading(false);
    }
  };

  // Country codes API integration
  type WorldCode = { country: string; code: string };
  const [countries, setCountries] = useState<WorldCode[]>([]);
  const [countryCodes, setCountryCodes] = useState<string[]>([]);

  const fetchCountries = async () => {
    try {
      const res = await fetch(`${BASE_URL}/users/api/world_mobile_codes`);
      const datas = await res.json();

      if (!res.ok) throw new Error(datas.detail || datas.message || 'Failed to fetch countries');

      const list: WorldCode[] = datas.data || [];
      setCountries(list);
      const codes = list.map((item) => String(item.code));
      setCountryCodes(codes);

      if (list.length > 0) {
        setOtpCountry((prev) => prev || String(list[0].code));
        setFpCountry((prev) => prev || String(list[0].code));
      }

      return list;
    } catch (err) {
      console.error('Fetch countries error', err);
      return [];
    }
  };

  useEffect(() => {
    fetchCountries();
  }, []);

  const handleRegistrationComplete = () => {
    setShowRegistration(false);
  };

  if (showRegistration) {
    return (
      <RegistrationScreen
        onComplete={handleRegistrationComplete}
        onBack={() => setShowRegistration(false)}
      />
    );
  }

  return (
    <div
      className="h-screen w-screen bg-cover bg-center bg-fixed bg-no-repeat flex items-center justify-center p-4 overflow-hidden"
      style={{ backgroundImage: `url(${background})` }}
    >
      <Card className="w-full max-w-md shadow-2xl bg-black/30 backdrop-blur-md border-none">
        <CardHeader className="text-center pb-2">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <img src={logo} alt="Umeed Logo" className="h-12" />
          </div>
          <CardTitle className="text-center text-2xl font-bold bg-gradient-to-r from-red-300 to-purple-300 bg-clip-text text-transparent">
            Welcome Back!
          </CardTitle>
          <CardDescription className="text-white ">
            World's First LGBTQ+ Matrimony App
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-3 gap-1 mb-6 bg-white/20 rounded-full p-1">
              <TabsTrigger value="login" className="opacity-80 rounded-full">Login</TabsTrigger>
              <TabsTrigger value="otp" className="opacity-80 rounded-full">OTP Login</TabsTrigger>
              <TabsTrigger value="forgot" className="opacity-80 rounded-full">Forgot Password</TabsTrigger>
            </TabsList>

            <div className="relative">
              <AnimatePresence mode="wait">
                {activeTab === "login" && (
                  <motion.div
                    key="login"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                  >
                    <TabsContent value="login" className="space-y-4">
                      <form onSubmit={handleLogin} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="email" className="text-white">Email</Label>
                          <Input
                            id="email"
                            type="email"
                            placeholder="Enter your email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="opacity-90"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="password" className="text-white">Password</Label>
                          <Input
                            id="password"
                            type="password"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            className="opacity-90"
                          />
                        </div>
                        {(error || otpError || mvError) && (
                          <div className="text-white-500 text-sm opacity-80">
                            {error || otpError || mvError}
                          </div>
                        )}
                        <Button
                          type="submit"
                          className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                          disabled={loading}
                        >
                          {loading ? 'Signing In...' : 'Sign In'}
                        </Button>
                      </form>
                    </TabsContent>
                  </motion.div>
                )}

                {activeTab === "otp" && (
                  <motion.div
                    key="otp"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                  >
                    <TabsContent value="otp" className="space-y-4">
                      <div className="space-y-4">
                        <div className="flex gap-2">
                          <div className="w-1/3">
                            <Label htmlFor="mobilecode" className="text-white">Country*</Label>
                            <Select
                              value={String(otpCountry)}
                              onValueChange={(value) => setOtpCountry(value)}
                              required
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {countryCodes.map((code) => (
                                  <SelectItem key={code} value={`${code}`}>
                                    {countries.find(c => String(c.code) === code)?.country || `+${code}`} (+{code})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="w-2/3">
                            <Label className="text-white">Phone Number*</Label>
                            <Input
                              value={otpMobile}
                              onChange={(e) => setOtpMobile(e.target.value)}
                              type="tel"
                              placeholder="Enter your phone number"
                            />
                          </div>
                        </div>

                        {/* OTP Method Display */}
                        <div className="text-sm text-white/80 bg-white/20 p-2 rounded text-center">
                          OTP will be sent via{' '}
                          <strong>
                            {isIndianUser(otpCountry) ? 'WHATSAPP' : 'EMAIL'}
                          </strong>
                          {!isIndianUser(otpCountry) && ' (to your registered email)'}
                        </div>

                        {!otpSent ? (
                          <Button
                            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white"
                            onClick={handleSendOtpLogin}
                            disabled={otpLoading || !otpMobile || otpCooldown > 0}
                          >
                            {otpLoading ? 'Sending OTP...' : otpCooldown > 0 ? `Wait ${otpCooldown}s` : 'Send OTP'}
                          </Button>
                        ) : (
                          <>
                            <div className="space-y-2">
                              <Label className="text-white">Enter OTP</Label>
                              <Input 
                                value={otp} 
                                onChange={(e) => setOtp(e.target.value)} 
                                type="text" 
                                placeholder="6-digit OTP" 
                              />
                            </div>

                            <Button
                              className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white"
                              onClick={handleVerifyOtpLogin}
                              disabled={otpLoading || !otp}
                            >
                              {otpLoading ? 'Verifying...' : 'Verify & Sign In'}
                            </Button>

                            <div className="flex gap-2 justify-between items-center">
                              <small className="text-xs text-white/80">
                                Didn't receive? Resend in {otpCooldown}s
                              </small>
                              <Button
                                variant="ghost"
                                onClick={handleSendOtpLogin}
                                disabled={otpCooldown > 0 || otpLoading}
                                className="text-white/70"
                              >
                                Resend
                              </Button>
                            </div>
                          </>
                        )}

                        {otpError && <div className="text-red-400 text-sm">{otpError}</div>}
                      </div>
                    </TabsContent>
                  </motion.div>
                )}

                {activeTab === "forgot" && (
                  <motion.div
                    key="forgot"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                  >
                    <TabsContent value="forgot" className="space-y-4">
                      <div className="space-y-4">
                        <div className="flex gap-2">
                          <div className="w-1/3">
                            <Label className="text-white">Country</Label>
                            <Select
                              value={String(fpCountry)}
                              onValueChange={(value) => setFpCountry(value)}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {countryCodes.map((code) => (
                                  <SelectItem key={code} value={`${code}`}>
                                    {countries.find(c => String(c.code) === code)?.country || `+${code}`} (+{code})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="w-2/3">
                            <Label className="text-white">Phone Number*</Label>
                            <Input
                              value={fpMobile}
                              onChange={(e) => setFpMobile(e.target.value)}
                              type="tel"
                              placeholder="Enter registered phone number"
                            />
                          </div>
                        </div>

                        {/* OTP Method Display for Forgot Password */}
                        <div className="text-sm text-white/80 bg-white/20 p-2 rounded text-center">
                          OTP will be sent via{' '}
                          <strong>
                            {isIndianUser(fpCountry) ? 'WHATSAPP' : 'EMAIL'}
                          </strong>
                          {!isIndianUser(fpCountry) && ' (to your registered email)'}
                        </div>

                        {!fpSent ? (
                          <Button
                            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white"
                            onClick={handleSendForgetOtp}
                            disabled={fpLoading || !fpMobile || fpCooldown > 0}
                          >
                            {fpLoading ? 'Sending OTP...' : fpCooldown > 0 ? `Wait ${fpCooldown}s` : 'Send OTP'}
                          </Button>
                        ) : (
                          <>
                            <div className="space-y-2">
                              <Label className="text-white">Enter OTP</Label>
                              <Input 
                                value={fpOtp} 
                                onChange={(e) => setFpOtp(e.target.value)} 
                                type="text" 
                                placeholder="6-digit OTP" 
                              />
                            </div>

                            <div className="space-y-2">
                              <Label className="text-white">New Password</Label>
                              <Input 
                                value={fpPassword} 
                                onChange={(e) => setFpPassword(e.target.value)} 
                                type="password" 
                                placeholder="Enter new password" 
                              />
                            </div>

                            <Button
                              className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white"
                              onClick={handleVerifyForgetOtp}
                              disabled={fpLoading || !fpOtp || !fpPassword}
                            >
                              {fpLoading ? 'Verifying & Resetting...' : 'Verify & Reset Password'}
                            </Button>

                            <div className="flex gap-2 justify-between items-center">
                              <small className="text-xs text-white/80">
                                Didn't receive? Resend in {fpCooldown}s
                              </small>
                              <Button
                                variant="ghost"
                                onClick={handleSendForgetOtp}
                                disabled={fpCooldown > 0 || fpLoading}
                                className="text-white/70"
                              >
                                Resend
                              </Button>
                            </div>
                          </>
                        )}

                        {fpError && <div className="text-red-100 text-sm">{fpError}</div>}
                      </div>
                    </TabsContent>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Tabs>

          <div className="mt-6 space-y-4">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-gray-300 opacity-50" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white/50 px-2 text-black-500">New to Umeed?</span>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={() => setShowRegistration(true)}
              className="
                w-full 
                border-none 
                text-purple-600 
                bg-white/50
                transition-all duration-[100ms] ease-in-out
                hover:purple-50 hover:scale-105
              "
            >
              Create New Account
            </Button>
          </div>

          <p className="text-xs text-center text-white mt-6">
            By continuing, you agree to our{' '}
            <a href="/terms-condition" className="underline font-medium">
              Terms & Conditions
            </a>, <br />
            <a href="/privacy-policy" className="underline font-medium">
              Privacy & Policy
            </a>{' '}
            and{' '}
            <a href="/child-policy" className="underline font-medium">
              Child Policy
            </a>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default LoginScreen;