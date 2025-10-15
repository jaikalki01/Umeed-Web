import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { GENDER_OPTIONS } from '../../types';
const background = "/img/umeed-banner.jpg";
import { BASE_URL } from '@/config';

interface RegistrationData {
  email: string; password: string; confirm_password: string; name: string;
  mobile: string; mobilecode: string; gender: string; dob: string;
  maritalStatus: string; education: string; occupation: string; language: string;
  height: string; diet: string; smoke: string; drink: string;
  city_name: string; postal: string; state: string; country: string;
  partnerExpectations: string; bio: string; photo1: File | null; photo2: File | null;
}

interface RegistrationScreenProps { onComplete: () => void; onBack: () => void; }

const RegistrationScreen = ({ onComplete, onBack }: RegistrationScreenProps) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otpSuccess, setOtpSuccess] = useState(false);
  const [otp, setOtp] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [mockOtp, setMockOtp] = useState<string | null>(null);
  const [timer, setTimer] = useState(60);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [otpMethod, setOtpMethod] = useState<'whatsapp' | 'email'>('whatsapp');

  const [formData, setFormData] = useState<RegistrationData>({
    email: '', password: '', confirm_password: '', name: '',
    mobile: '', mobilecode: '+91', gender: '', dob: '',
    maritalStatus: '', education: '', occupation: '', language: '',
    height: '', diet: '', smoke: '', drink: '',
    city_name: '', postal: '', state: '', country: '',
    partnerExpectations: '', bio: '', photo1: null, photo2: null
  });

  // Helper function to check if user is Indian
  const isIndianUser = (countryCode: string) => {
    return normalizedMobileCode(countryCode) === '91';
  };

  // Update OTP method when country code changes
  useEffect(() => {
    const indian = isIndianUser(formData.mobilecode);
    setOtpMethod(indian ? 'whatsapp' : 'email');
  }, [formData.mobilecode]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isTimerActive && timer > 0) {
      interval = setInterval(() => {
        setTimer((prevTimer) => prevTimer - 1);
      }, 1000);
    } else if (timer === 0) {
      setIsTimerActive(false);
      setTimer(60); 
    }
    return () => clearInterval(interval);
  }, [isTimerActive, timer]);

  useEffect(() => {
    if (currentStep === 5 && !isTimerActive) {
      setIsTimerActive(true);
      setTimer(60);
    }
  }, [currentStep, isTimerActive]);

  const updateFormData = (field: keyof RegistrationData, value: string | File | null) => {
    const newVal = (value instanceof File || value === null) ? value : String(value ?? '');
    setFormData(prev => ({ ...prev, [field]: newVal as any }));
  };

  const normalizedMobileCode = (code: string) => code.replace('+', '');

  const HEIGHT_MAP: Record<number, string> = { 1: '4ft (121 cm)', 2: '4ft 1in (124 cm)', 3: '4ft 2in (127 cm)', 4: '4ft 3in (129 cm)', 5: '4ft 4in (132 cm)', 6: '4ft 5in (134 cm)', 7: '4ft 6in (137 cm)', 8: '4ft 7in (139 cm)', 9: '4ft 8in (142 cm)', 10: '4ft 9in (144 cm)', 11: '4ft 10in (147 cm)', 12: '4ft 11in (149 cm)', 13: '5ft (152 cm)', 14: '5ft 1in (154 cm)', 15: '5ft 2in (157 cm)', 16: '5ft 3in (160 cm)', 17: '5ft 4in (162 cm)', 18: '5ft 5in (165 cm)', 19: '5ft 6in (167 cm)', 20: '5ft 7in (170 cm)', 21: '5ft 8in (172 cm)', 22: '5ft 9in (175 cm)', 23: '5ft 10in (177 cm)', 24: '5ft 11in (180 cm)', 25: '6ft (182 cm)', 26: '6ft 1in (185 cm)', 27: '6ft 2in (187 cm)', 28: '6ft 3in (190 cm)', 29: '6ft 4in (193 cm)', 30: '6ft 5in (195 cm)', 31: '6ft 6in (198 cm)', 32: '6ft 7in (200 cm)', 33: '6ft 8in (203 cm)', 34: '6ft 9in (205 cm)', 35: '6ft 10in (208 cm)', 36: '6ft 11in (210 cm)', 37: '7ft (212 cm)' };
  const LANGUAGES = ["Hindi", "English", "Bengali", "Telugu", "Marathi", "Tamil", "Urdu", "Gujarati", "Kannada", "Malayalam", "Punjabi", "Assamese", "Odia", "Maithili", "Sindhi", "Nepali", "Konkani", "Mandarin Chinese", "Spanish", "Arabic"];

  function validateStep(step: number): string | null {
    const { name, email, password, confirm_password, gender, dob, mobile, education, occupation, language, city_name, state, country, bio, photo1 } = formData;
    switch (step) {
      case 1:
        if (!name || !email || !password || !gender || !dob || !mobile) return `Please fill all required fields.`;
        if (password !== confirm_password) return "Passwords don't match";
        if (!/^\S+@\S+\.\S+$/.test(email)) return "Please enter a valid email address.";
        return null;
      case 2:
        if (!education || !occupation || !language) return `Please fill all required fields.`;
        return null;
      case 3:
        if (!city_name || !state || !country) return `Please fill all required fields.`;
        return null;
      case 4:
        if (!bio) return 'Your bio is required.';
        if (!photo1) return 'Profile photo is required.';
        return null;
      default: return null;
    }
  }

  async function submitStep1() {
    if (validateStep(1)) { setError(validateStep(1)); return; }
    setLoading(true); setError(null);
    try {
      const isIndian = isIndianUser(formData.mobilecode);
      
      const payload = new FormData();
      payload.append('email', formData.email);
      payload.append('password', formData.password);
      payload.append('name', formData.name);
      payload.append('gender', formData.gender);
      payload.append('dob', formData.dob);
      payload.append('mobilecode', normalizedMobileCode(formData.mobilecode));
      payload.append('mobile', formData.mobile);
      payload.append('method', otpMethod); // Add OTP method to the request

      const res = await fetch(`${BASE_URL}/users/signup123`, { method: 'POST', body: payload });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to start signup');

      if (data.phase === 'request_otp' && data.session_id) {
        setSessionId(String(data.session_id));
        setOtpSent(true);
        // The backend should send the OTP in the response for testing purposes
        if (data.otp) {
          setMockOtp(data.otp);
        }
        setCurrentStep(2);
      } else {
        throw new Error('Unexpected response from server');
      }
    } catch (err: any) {
      setError(err.message || 'Network error during step 1');
    } finally {
      setLoading(false);
    }
  }

  const resendOtp = async () => {
    if (!sessionId) { setError('Missing session id to resend OTP'); return; }
    setResendLoading(true); setError(null);
    try {
      const payload = new FormData();
      payload.append('session_id', sessionId);
      payload.append('action', 'resend');
      payload.append('method', otpMethod); // Add OTP method for resend

      const res = await fetch(`${BASE_URL}/users/signup123`, { method: 'POST', body: payload });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to resend OTP');
      }
      // The backend should send the new OTP in the response for testing purposes
      if (data.otp) {
        setMockOtp(data.otp);
      }
      setOtp('');
      setTimer(60);
      setIsTimerActive(true);
    } catch (err: any) {
      setError(err.message || 'Resend OTP failed');
    } finally {
      setResendLoading(false);
    }
  };

  async function confirmAndFinish() {
    if (!otp.trim()) { setError('Please enter the OTP.'); return; }
    if (!sessionId) { setError('Missing session id. Please start signup again.'); return; }

    setOtpLoading(true); setError(null);

    try {
      const payload = new FormData();
      payload.append('session_id', sessionId);
      payload.append('otp', otp.trim());

      Object.entries(formData).forEach(([key, value]) => {
        const skipKeys = ['email', 'password', 'confirm_password', 'name', 'gender', 'dob', 'mobile', 'mobilecode'];
        if (skipKeys.includes(key) || value === null || value === '') return;
        if (value instanceof File) payload.append(key, value);
        else payload.append(key, String(value));
      });

      const res = await fetch(`${BASE_URL}/users/signup123`, { method: 'POST', body: payload });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'OTP invalid or server error');

      if (data.phase === 'confirm_otp' && data.user) {
        setOtpSuccess(true);
        setTimeout(() => onComplete(), 1500);
      } else {
        throw new Error('Unexpected server response during confirmation: ' + JSON.stringify(data));
      }
    } catch (err: any) {
      setError(err.message || 'OTP verification failed');
    } finally {
      setOtpLoading(false);
    }
  }

  const nextStep = async () => {
    setError(null);
    const validationError = validateStep(currentStep);
    if (validationError) { setError(validationError); return; }

    if (currentStep === 1) await submitStep1();
    else if (currentStep < 5) setCurrentStep(currentStep + 1);
  };

  const prevStep = () => currentStep > 1 ? setCurrentStep(currentStep - 1) : onBack();
  
  const progress = (currentStep / 5) * 100;

  type WorldCode = { country: string; code: string };
  const [countries, setCountries] = useState<WorldCode[]>([]);

  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const res = await fetch(`${BASE_URL}/users/api/world_mobile_codes`);
        const datas = await res.json();
        if (!res.ok) throw new Error(datas.detail || 'Failed to fetch countries');
        setCountries(datas.data || []);
      } catch (e) { console.error(e); }
    };
    fetchCountries();
  }, []);
  
  const renderStep1 = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><Label htmlFor="name" className="text-white">Full Name*</Label><Input id="name" value={formData.name} onChange={(e) => updateFormData('name', e.target.value)} placeholder="Enter your full name" required /></div>
        <div><Label htmlFor="email" className="text-white">Email*</Label><Input id="email" type="email" value={formData.email} onChange={(e) => updateFormData('email', e.target.value)} placeholder="Enter your email" required /></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><Label htmlFor="password" className="text-white">Password*</Label><Input id="password" type="password" value={formData.password} onChange={(e) => updateFormData('password', e.target.value)} placeholder="Create a password" required /></div>
        <div><Label htmlFor="confirm_password" className="text-white">Confirm Password*</Label><Input id="confirm_password" type="password" value={formData.confirm_password} onChange={(e) => updateFormData('confirm_password', e.target.value)} placeholder="Confirm password" required /></div>
      </div>
      <div><Label htmlFor="gender" className="text-white">Gender*</Label><Select value={formData.gender} onValueChange={(v) => updateFormData('gender', v)} required><SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger><SelectContent>{Object.keys(GENDER_OPTIONS).map((g) => (<SelectItem key={g} value={g}>{g}</SelectItem>))}</SelectContent></Select></div>
      <div className="flex space-x-2">
        <div className="w-1/3"><Label htmlFor="mobilecode" className="text-white">Country*</Label><Select value={formData.mobilecode} onValueChange={(v) => updateFormData('mobilecode', v)} required><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{countries.map((c) => (<SelectItem key={`${c.country}-${c.code}`} value={`+${c.code}`}>{c.country} (+{c.code})</SelectItem>))}</SelectContent></Select></div>
        <div className="flex-1"><Label htmlFor="mobile" className="text-white">Phone Number*</Label><Input id="mobile" value={formData.mobile} onChange={(e) => updateFormData('mobile', e.target.value)} placeholder="Enter phone number" required /></div>
      </div>
      
      {/* OTP Method Display */}
      <div className="text-sm text-white/80 bg-white/20 p-2 rounded text-center">
        OTP will be sent via{' '}
        <strong>
          {isIndianUser(formData.mobilecode) ? 'WHATSAPP' : 'EMAIL'}
        </strong>
        {!isIndianUser(formData.mobilecode) && ' (to your registered email)'}
      </div>
      
      <div><Label htmlFor="dob" className="text-white">Date of Birth*</Label><Input id="dob" type="date" value={formData.dob} onChange={(e) => updateFormData('dob', e.target.value)} required /></div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-4">
      <div><Label htmlFor="maritalStatus" className="text-white">Marital Status</Label><Select value={formData.maritalStatus} onValueChange={(v) => updateFormData('maritalStatus', v)}><SelectTrigger><SelectValue placeholder="Select marital status" /></SelectTrigger><SelectContent><SelectItem value="Single">Single</SelectItem><SelectItem value="Divorced">Divorced</SelectItem><SelectItem value="Widowed">Widowed</SelectItem></SelectContent></Select></div>
      <div><Label htmlFor="education" className="text-white">Education*</Label><Select value={formData.education} onValueChange={(v) => updateFormData('education', v)} required><SelectTrigger><SelectValue placeholder="Select education" /></SelectTrigger><SelectContent><SelectItem value="High School">High School</SelectItem><SelectItem value="Bachelors">Bachelors</SelectItem><SelectItem value="Masters">Masters</SelectItem><SelectItem value="PhD">PhD</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent></Select></div>
      <div><Label htmlFor="occupation" className="text-white">Occupation*</Label><Input id="occupation" value={formData.occupation} onChange={(e) => updateFormData('occupation', e.target.value)} placeholder="Enter your occupation" required /></div>
      <div><Label htmlFor="language" className="text-white">Languages*</Label><Select value={formData.language} onValueChange={(v) => updateFormData('language', v)} required><SelectTrigger><SelectValue placeholder="Select language" /></SelectTrigger><SelectContent>{LANGUAGES.map((lang) => (<SelectItem key={lang} value={lang}>{lang}</SelectItem>))}<SelectItem value="Other">Other</SelectItem></SelectContent></Select></div>
      <div><Label htmlFor="height" className="text-white">Height</Label><Select value={formData.height} onValueChange={(v) => updateFormData('height', v)}><SelectTrigger><SelectValue placeholder="Select height" /></SelectTrigger><SelectContent>{Object.entries(HEIGHT_MAP).map(([key, label]) => (<SelectItem key={key} value={label}>{label}</SelectItem>))}</SelectContent></Select></div>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <div><Label htmlFor="diet" className="text-white">Diet</Label><Select value={formData.diet} onValueChange={(v) => updateFormData('diet', v)}><SelectTrigger><SelectValue placeholder="Diet" /></SelectTrigger><SelectContent><SelectItem value="Vegetarian">Vegetarian</SelectItem><SelectItem value="Non-vegetarian">Non-vegetarian</SelectItem><SelectItem value="Vegan">Vegan</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent></Select></div>
        <div><Label htmlFor="smoke" className="text-white">Smoke</Label><Select value={formData.smoke} onValueChange={(v) => updateFormData('smoke', v)}><SelectTrigger><SelectValue placeholder="Smoke" /></SelectTrigger><SelectContent><SelectItem value="Yes">Yes</SelectItem><SelectItem value="No">No</SelectItem><SelectItem value="Occasionally">Occasionally</SelectItem></SelectContent></Select></div>
        <div><Label htmlFor="drink" className="text-white">Drink</Label><Select value={formData.drink} onValueChange={(v) => updateFormData('drink', v)}><SelectTrigger><SelectValue placeholder="Drink" /></SelectTrigger><SelectContent><SelectItem value="Yes">Yes</SelectItem><SelectItem value="No">No</SelectItem><SelectItem value="Socially">Socially</SelectItem><SelectItem value="Occasionally">Occasionally</SelectItem></SelectContent></Select></div>
      </div>
      <div><Label htmlFor="city_name" className="text-white">City*</Label><Input id="city_name" value={formData.city_name} onChange={(e) => updateFormData('city_name', e.target.value)} placeholder="Enter your city" required /></div>
      <div className="grid grid-cols-3 gap-4">
        <div><Label htmlFor="postal" className="text-white">Postal Code</Label><Input id="postal" value={formData.postal} onChange={(e) => updateFormData('postal', e.target.value)} placeholder="Postal code" /></div>
        <div><Label htmlFor="state" className="text-white">State*</Label><Input id="state" value={formData.state} onChange={(e) => updateFormData('state', e.target.value)} placeholder="State" required /></div>
        <div><Label htmlFor="country" className="text-white">Country*</Label><Input id="country" value={formData.country} onChange={(e) => updateFormData('country', e.target.value)} placeholder="Country" required /></div>
      </div>
    </div>
  );
  
  const renderStep4 = () => (
    <div className="space-y-4">
      <div><Label htmlFor="partnerExpectations" className="text-white">Partner Expectations</Label><Textarea id="partnerExpectations" value={formData.partnerExpectations} onChange={(e) => updateFormData("partnerExpectations", e.target.value)} placeholder="What are you looking for?" rows={3} /></div>
      <div><Label htmlFor="bio" className="text-white">Bio*</Label><Textarea id="bio" value={formData.bio} onChange={(e) => updateFormData("bio", e.target.value)} placeholder="Tell us about yourself" rows={4} required /></div>
      <div><Label htmlFor="photo1" className="text-white">Profile Photo 1*</Label><Input id="photo1" type="file" accept="image/*" onChange={(e) => updateFormData("photo1", e.target.files?.[0] || null)} required />{formData.photo1 && (<div className="mt-2 text-sm text-gray-300">Selected: {formData.photo1.name}</div>)}</div>
      <div><Label htmlFor="photo2" className="text-white">Profile Photo 2</Label><Input id="photo2" type="file" accept="image/*" onChange={(e) => updateFormData("photo2", e.target.files?.[0] || null)} />{formData.photo2 && (<div className="mt-2 text-sm text-gray-300">Selected: {formData.photo2.name}</div>)}</div>
    </div>
  );
  
  const renderStep5 = () => (
    <div className="space-y-4">
        <div className="mt-4 p-4 bg-white/10 rounded">
            <div className="mb-2 text-white text-[14px]">
              Enter OTP sent to {formData.mobilecode} {formData.mobile} via{' '}
              <strong>
                {isIndianUser(formData.mobilecode) ? 'WHATSAPP' : 'EMAIL'}
              </strong>
              {!isIndianUser(formData.mobilecode) && ' (to your registered email)'}.
              {otpSent ? "" : " (If you didn't get it, click Resend)"}
            </div>
            {mockOtp && (<div className="my-2 p-2 bg-yellow-500/20 text-yellow-200 border border-yellow-500/30 rounded text-center text-sm">
                (For Testing) Your OTP is: <span className="font-bold tracking-widest">{mockOtp}</span>
            </div>)}
            <div className="flex space-x-2 items-center">
              <Input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Enter OTP" />
            </div>
            {otpSuccess && (<div className="mt-2 text-green-400 font-medium text-sm">✅ OTP verified! Completing registration...</div>)}
        </div>
    </div>
  );

  const getStepTitle = () => {
    switch (currentStep) {
      case 1: return 'Create Your Account';
      case 2: return 'Personal & Professional Details';
      case 3: return 'Lifestyle & Location';
      case 4: return 'About You & Photos';
      case 5: return 'Verification';
      default: return '';
    }
  };

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1: return renderStep1(); 
      case 2: return renderStep2(); 
      case 3: return renderStep3(); 
      case 4: return renderStep4(); 
      case 5: return renderStep5();
      default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed bg-no-repeat flex items-center justify-center p-4" style={{ backgroundImage: `url(${background})` }}>
      <Card className="w-full max-w-md shadow-2xl bg-black/40 backdrop-blur-md border-white/20">
        <CardHeader>
          <CardTitle className="text-center text-2xl font-bold bg-gradient-to-r from-red-300 via-orange-200 to-purple-300 bg-clip-text text-transparent">Join Umeed - Step {currentStep} of 5</CardTitle>
          <div className="text-center text-sm text-white/80 mb-4">{getStepTitle()}</div>
          <Progress value={progress} className="w-full" />
        </CardHeader>
        <CardContent>
          {renderCurrentStep()}
          {error && (<div className="mt-4 p-3 bg-red-500/30 text-red-200 border border-red-500/50 rounded-md text-sm gap-1">{error}</div>)}
          <div className="flex justify-between flex-col sm:flex-row gap-1 mt-6">
            <Button variant="outline" onClick={prevStep} className="flex items-center space-x-2" disabled={loading || otpLoading}>
              <ArrowLeft className="w-4 h-4" /><span>Back</span>
            </Button>
            {currentStep === 5 ? (
              <div className='flex flex-col sm:flex-row items-center gap-1'>
                <Button variant="outline" onClick={resendOtp} className="w-full sm:w-auto" disabled={resendLoading || otpLoading || isTimerActive}>
                  {resendLoading ? "Resending..." : isTimerActive ? `Resend in ${timer}s` : "Resend OTP"}
                </Button>
                <Button onClick={confirmAndFinish} className="bg-gradient-to-r from-green-500 to-teal-500 hover:from-green-600 hover:to-teal-600 flex items-center space-x-2 w-full sm:w-auto" disabled={loading || otpLoading}>
                  {otpLoading ? <span>Verifying...</span> : <><span>Verify & Complete</span></>}
                </Button>
              </div>
            ) : (
              <Button onClick={nextStep} className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 flex items-center space-x-2" disabled={loading || otpLoading}>
                {loading ? <span>Processing...</span> : <><span>Next</span><ArrowRight className="w-4 h-4" /></>}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default RegistrationScreen;