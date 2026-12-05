import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CarFront, Eye, EyeOff } from 'lucide-react';
import { Button } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { Input } from '../components/common/Input';
import { useAuth } from '../hooks/useAuth';
import { extractErrorMessage } from '../utils/formatResponse';

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="w-full max-w-md mx-auto space-y-8">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2.5 text-[#002C5F] font-semibold">
              <span className="w-9 h-9 rounded-lg bg-[#002C5F] text-white flex items-center justify-center">
                <CarFront className="w-5 h-5" />
              </span>
              <span className="text-lg">Hyundai Desk</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 pt-2">Sign in to your account</h1>
            <p className="text-sm text-slate-500">
              Look up Hyundai brochure specs, compare trims, and assist showroom customers.
            </p>
          </div>

          {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email Address"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ashwitha.koyyala@cyepro-motors.in"
              required
            />
            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0057B8]/25 focus:border-[#0057B8]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
              Sign In
            </Button>
          </form>

          <p className="text-sm text-slate-600 text-center">
            New to the platform?{' '}
            <Link to="/register" className="font-semibold text-[#0057B8] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden lg:block relative bg-[#001F44] overflow-hidden">
        <img
          src="/src/assets/images/automotive_studio_suv_1796400433420.jpg"
          alt="Modern sapphire blue SUV in architectural showroom"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#001F44]/95 via-[#001F44]/40 to-transparent flex flex-col justify-end p-12 text-white">
          <p className="text-xs font-medium tracking-wide text-sky-300 mb-2">
            Hyundai Showroom Desk
          </p>
          <h2 className="text-2xl font-bold max-w-md text-balance">
            Every specification and trim answer, backed by the official brochure.
          </h2>
          <p className="text-sm text-slate-200 mt-2 max-w-md">
            Keep model PDFs in one place, compare features side by side, and check exact brochure page numbers during customer conversations.
          </p>
        </div>
      </div>
    </div>
  );
}
