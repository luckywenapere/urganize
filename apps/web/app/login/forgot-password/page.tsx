'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@urganize/ui';
import { Input } from '@urganize/ui';
import { Card } from '@urganize/ui';
import { Logo } from '@urganize/ui';
import { ArrowLeft, Mail, CheckCircle } from '@/components/icons';
import { supabase } from '@/lib/supabase/client';
import { errorMessage } from "@/lib/errors";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login/reset-password`,
      });

      if (resetError) throw resetError;

      setIsSubmitted(true);
    } catch (err) {
      setError(errorMessage(err, 'Failed to send reset email. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div role="main" className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 bg-bg-base" />
      <div className="urg-blob absolute top-0 left-1/4 w-[600px] h-[600px] bg-brand/5 rounded-full blur-[120px]" />
      <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-brand/3 rounded-full blur-[100px]" />
      
      <div className="w-full max-w-[400px] relative z-10">
        {/* Logo */}
        <div className="text-center mb-8 animate-in">
          <Logo size="xl" className="justify-center mb-4" priority />
          <p className="text-xs uppercase tracking-[0.14em] text-content-tertiary">
            Password reset
          </p>
        </div>

        {/* Forgot Password Card */}
        <Card className="animate-in delay-1 rounded-3xl border border-stroke-default bg-bg-surface/95 backdrop-blur-sm shadow-[0_10px_40px_rgb(var(--shadow-ink)/calc(0.18*var(--shadow-alpha-scale)))]" padding="lg">
          {!isSubmitted ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <Link 
                  href="/login"
                  className="hit-44 relative inline-flex items-center gap-1.5 text-sm text-content-tertiary hover:text-content-primary transition-colors mb-4"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to login
                </Link>
                
                <div className="text-center">
                  <h1 className="text-xl font-semibold text-content-primary mb-1">
                    Forgot password?
                  </h1>
                  <p className="text-sm text-content-tertiary">
                    We&apos;ll send you a reset link.
                  </p>
                </div>
              </div>

              {error && (
                <div role="alert" className="p-3 rounded-lg bg-status-error/10 border border-status-error/20 text-status-error text-sm animate-bounce-in">
                  {error}
                </div>
              )}

              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
                placeholder="you@example.com"
                leftIcon={<Mail className="w-4 h-4" />}
                required
              />

              <Button type="submit" className="w-full" isLoading={isLoading}>
                Send link
              </Button>
            </form>
          ) : (
            <div className="text-center space-y-5">
              <div className="w-12 h-12 rounded-full bg-brand/15 flex items-center justify-center mx-auto">
                <CheckCircle className="w-6 h-6 text-brand" />
              </div>
              
              <div>
                <h1 className="text-xl font-semibold text-content-primary mb-1">
                  Check your email
                </h1>
              <p className="text-sm text-content-tertiary">
                We sent a reset link to
              </p>
                <p className="text-sm font-medium text-content-primary mt-1">
                  {email}
                </p>
              </div>

              <p className="text-sm text-content-tertiary">
                Didn&apos;t receive the email?{' '}
                <button
                  type="button"
                  onClick={() => setIsSubmitted(false)}
                  className="text-brand underline underline-offset-2 font-medium"
                >
                  Resend
                </button>
              </p>

              <Link 
                href="/login"
                className="hit-44 relative inline-flex items-center justify-center gap-1.5 text-sm text-content-tertiary hover:text-content-primary transition-colors mt-4"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to login
              </Link>
            </div>
          )}
        </Card>

        <p className="text-center text-xs text-content-tertiary mt-6">
          By continuing, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  );
}

