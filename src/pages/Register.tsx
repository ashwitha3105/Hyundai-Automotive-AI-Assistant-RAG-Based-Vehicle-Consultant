import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CarFront } from 'lucide-react';
import { Button } from '../components/common/Button';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { Input } from '../components/common/Input';
import { useAuth } from '../hooks/useAuth';
import { extractErrorMessage } from '../utils/formatResponse';

export default function Register() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const validateForm = (): string | null => {
    if (fullName.trim().length < 2) {
      return 'Full name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      return 'Password must be at least 8 characters and include uppercase, lowercase, and a number.';
    }
    if (password !== confirmPassword) {
      return 'Passwords do not match.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
      });
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="w-full max-w-md mx-auto space-y-7">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2.5 text-[#002C5F] font-semibold">
              <span className="w-9 h-9 rounded-lg bg-[#002C5F] text-white flex items-center justify-center">
                <CarFront className="w-5 h-5" />
              </span>
              <span className="text-lg">Hyundai Automotive AI</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 pt-2">Create your account</h1>
            <p className="text-sm text-slate-500">
              Register to manage Hyundai PDF brochures and run RAG-powered automotive consultations.
            </p>
          </div>

          {error && <ErrorMessage message={error} onDismiss={() => setError('')} />}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Full Name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ananya Sharma"
              required
            />
            <Input
              label="Email Address"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="advisor@cyepro.com"
              required
            />
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              helperText="Minimum 8 characters with uppercase, lowercase, and a number."
              required
            />
            <Input
              label="Confirm Password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
              Create Account
            </Button>
          </form>

          <p className="text-sm text-slate-600 text-center">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#0057B8] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden lg:block relative bg-[#001F44] overflow-hidden">
        <img
          src="/src/assets/images/automotive_cockpit_detail_1796400434266.jpg"
          alt="Modern automotive interior digital cockpit"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#001F44]/95 via-[#001F44]/40 to-transparent flex flex-col justify-end p-12 text-white">
          <p className="text-xs font-medium tracking-wide text-sky-300 mb-2">
            Evidence-Only RAG Architecture
          </p>
          <h2 className="text-2xl font-bold max-w-md text-balance">
            Zero fabricated specifications. Every answer backed by source pages.
          </h2>
          <p className="text-sm text-slate-200 mt-2 max-w-md">
            Your uploaded Hyundai PDF brochures stay scoped to your authenticated workspace with page-level vector retrieval.
          </p>
        </div>
      </div>
    </div>
  );
}
