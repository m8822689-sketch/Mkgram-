import React, { useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ArrowRight, Eye, EyeOff, Loader2, Mail, Phone, ShieldCheck } from 'lucide-react';
import { auth, facebookProvider, googleProvider } from '../lib/firebase';
import { VerifiedBadge } from './SharedUI';

type AuthMode = 'login' | 'signup';
type MethodTab = 'email' | 'phone';

declare global {
  interface Window {
    mkgramRecaptcha?: RecaptchaVerifier;
  }
}

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [method, setMethod] = useState<MethodTab>('email');

  // Email / password state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Phone OTP state
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const recaptchaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (window.mkgramRecaptcha) {
        try {
          window.mkgramRecaptcha.clear();
        } catch {
          // ignore cleanup errors
        }
        window.mkgramRecaptcha = undefined;
      }
    };
  }, []);

  const mapAuthError = (err: unknown, providerName: string): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return `${providerName} sign-in is not enabled yet in Firebase Console. Enable it under Authentication → Sign-in method, or continue with Google right now.`;
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Sign-in popup was closed before completing.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Popup was blocked by your browser. Please allow popups for Mkgram and try again.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Incorrect email or password. Please check and try again.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'This email is already registered. Switch to Log In instead.';
    }
    if (code === 'auth/weak-password') {
      return 'Password should be at least 6 characters long.';
    }
    if (code === 'auth/invalid-phone-number') {
      return 'Please enter a valid 10-digit mobile number.';
    }
    if (code === 'auth/invalid-verification-code') {
      return 'Invalid OTP code. Please check your SMS and try again.';
    }
    if (code === 'auth/billing-not-enabled') {
      return 'Phone SMS is unavailable on the free plan. Please use Google or Email sign-in for free (no bank account needed).';
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return 'An account already exists with this email using another sign-in method.';
    }
    if (code === 'auth/captcha-check-failed' || code === 'auth/too-many-requests') {
      return 'Verification check could not complete right now. Please try again in a moment.';
    }
    return (err as { message?: string })?.message || 'Could not sign in. Please try again.';
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setLoadingProvider('google');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(mapAuthError(err, 'Google'));
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleFacebookSignIn = async () => {
    setError(null);
    setNotice(null);
    setLoadingProvider('facebook');
    try {
      await signInWithPopup(auth, facebookProvider);
    } catch (err) {
      setError(mapAuthError(err, 'Facebook'));
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError('Enter both email address and password.');
      return;
    }
    setLoadingProvider('email');
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setError(mapAuthError(err, 'Email / Password'));
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const cleaned = phoneDigits.replace(/\D/g, '');
    if (cleaned.length < 8) {
      setError('Enter a valid mobile number (e.g. 9876543210).');
      return;
    }
    const fullNumber = `${countryCode}${cleaned}`;
    setLoadingProvider('phone');
    try {
      if (!window.mkgramRecaptcha && recaptchaRef.current) {
        window.mkgramRecaptcha = new RecaptchaVerifier(auth, recaptchaRef.current, {
          size: 'invisible',
        });
      }
      const result = await signInWithPhoneNumber(auth, fullNumber, window.mkgramRecaptcha!);
      setConfirmationResult(result);
      setNotice(`OTP sent to ${fullNumber}. Enter the 6-digit code below.`);
    } catch (err) {
      setError(mapAuthError(err, 'Phone Number'));
      if (window.mkgramRecaptcha) {
        try {
          window.mkgramRecaptcha.clear();
        } catch {
          // ignore
        }
        window.mkgramRecaptcha = undefined;
      }
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setError(null);
    setNotice(null);
    setLoadingProvider('otp');
    try {
      const cred = await confirmationResult.confirm(otpCode.trim());
      if (mode === 'signup' && fullName.trim()) {
        await updateProfile(cred.user, { displayName: fullName.trim() });
      }
    } catch (err) {
      setError(mapAuthError(err, 'Phone OTP'));
    } finally {
      setLoadingProvider(null);
    }
  };

  const busy = loadingProvider !== null;

  return (
    <div className="min-h-screen w-full bg-white dark:bg-neutral-950 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-[390px] flex flex-col">
        {/* App brand header */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-16 h-16 rounded-[18px] story-ring flex items-center justify-center mb-3.5 shadow-sm">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5.5" stroke="#FFFFFF" strokeWidth="2.1" />
              <circle cx="12" cy="12" r="4" stroke="#FFFFFF" strokeWidth="2.1" />
              <circle cx="17.3" cy="6.7" r="1.2" fill="#FFFFFF" />
            </svg>
          </div>
          <h1 className="wordmark text-4xl font-bold text-neutral-950 dark:text-white leading-none">
            Mkgram
          </h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            Photos, Stories, Reels with Music &amp; Blue Tick
          </p>
        </div>

        {/* Auth card */}
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5">
          {/* Login / Sign Up switch */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-sm'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-sm'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Method selector: Email vs Mobile Number */}
          <div className="flex border-b border-neutral-200 dark:border-neutral-800 mb-4">
            <button
              type="button"
              onClick={() => {
                setMethod('email');
                setError(null);
                setNotice(null);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 pb-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                method === 'email'
                  ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
                  : 'border-transparent text-neutral-500 dark:text-neutral-400'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Gmail / Email
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod('phone');
                setError(null);
                setNotice(null);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 pb-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                method === 'phone'
                  ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
                  : 'border-transparent text-neutral-500 dark:text-neutral-400'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              Phone Number
            </button>
          </div>

          {method === 'email' ? (
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'signup' && (
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  autoComplete="name"
                  className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#0095F6]"
                />
              )}
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address (e.g. you@gmail.com)"
                autoComplete="email"
                required
                className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#0095F6]"
              />
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#0095F6]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-neutral-500"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
              >
                {loadingProvider === 'email' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>{mode === 'login' ? 'Log In' : 'Create Account'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : confirmationResult ? (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              {mode === 'signup' && (
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                  className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#0095F6]"
                />
              )}
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm tracking-[0.25em] text-center font-semibold text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
              />
              <button
                type="submit"
                disabled={busy || otpCode.length < 6}
                className="w-full h-11 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {loadingProvider === 'otp' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify OTP & Continue'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmationResult(null);
                  setOtpCode('');
                }}
                className="w-full py-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
              >
                Change phone number
              </button>
            </form>
          ) : (
            <form onSubmit={handleSendOtp} className="space-y-3">
              <div className="flex gap-2">
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  aria-label="Country code"
                  className="h-11 px-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm font-medium text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
                >
                  <option value="+91">+91 IN</option>
                  <option value="+1">+1 US</option>
                  <option value="+44">+44 UK</option>
                  <option value="+971">+971 AE</option>
                </select>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phoneDigits}
                  onChange={(e) => setPhoneDigits(e.target.value.replace(/[^\d]/g, '').slice(0, 12))}
                  placeholder="Mobile number"
                  autoComplete="tel"
                  required
                  className="flex-1 h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#0095F6]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {loadingProvider === 'phone' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send OTP'}
              </button>
            </form>
          )}

          {/* Divider */}
          <div className="flex items-center gap-3 my-4">
            <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
            <span className="text-[11px] font-semibold text-neutral-400">OR</span>
            <div className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
          </div>

          {/* Google & Facebook */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full h-11 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-sm font-semibold text-neutral-900 dark:text-white flex items-center justify-center gap-2.5 transition-colors active:scale-[0.99]"
            >
              {loadingProvider === 'google' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 22c2.8 0 5.1-.9 6.8-2.5l-3.2-2.5c-.9.6-2.1 1-3.6 1-2.8 0-5.1-1.9-5.9-4.4H2.8v2.6C4.5 19.6 8 22 12 22z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M6.1 13.6c-.2-.6-.4-1.3-.4-2s.1-1.4.4-2V7H2.8C2.1 8.4 1.7 10 1.7 11.6s.4 3.2 1.1 4.6l3.3-2.6z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.2c1.5 0 2.9.5 3.9 1.5l2.9-2.9C17.1 2.2 14.8 1.2 12 1.2 8 1.2 4.5 3.6 2.8 7l3.3 2.6c.8-2.5 3.1-4.4 5.9-4.4z"
                    />
                  </svg>
                  <span>Continue with Google / Gmail</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleFacebookSignIn}
              className="w-full h-11 rounded-xl bg-[#1877F2] hover:bg-[#1565cc] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors active:scale-[0.99]"
            >
              {loadingProvider === 'facebook' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M22 12a10 10 0 10-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.1 0 2.24.2 2.24.2v2.46H15.2c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.45 2.89h-2.33v6.99A10 10 0 0022 12z" />
                  </svg>
                  <span>Continue with Facebook</span>
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 leading-relaxed">
              {error}
            </div>
          )}

          {notice && (
            <div className="mt-4 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 px-3.5 py-2.5 text-xs text-sky-700 dark:text-sky-300 leading-relaxed">
              {notice}
            </div>
          )}
        </div>

        {/* Footer trust note */}
        <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
          <ShieldCheck className="w-3.5 h-3.5 text-neutral-400" />
          <span>Secured by Firebase</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            Blue Tick ready <VerifiedBadge size={13} />
          </span>
        </div>

        {/* Invisible reCAPTCHA mount point */}
        <div ref={recaptchaRef} />
      </div>
    </div>
  );
};
