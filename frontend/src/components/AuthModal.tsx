import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Shield, UserCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/contexts/AppContext';
import { apiRequest } from '@/services/api';
import type { User } from '@/types/cricket';

const authSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().optional(),
});

type AuthFormValues = z.infer<typeof authSchema>;

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, setUserSession } = useApp();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(authSchema),
    defaultValues: { email: '', password: '', name: '' },
  });

  const handleSubmit = async (values: AuthFormValues) => {
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        if (!values.name || values.name.trim().length < 2) {
          form.setError('name', { message: 'Name must be at least 2 characters' });
          setSubmitting(false);
          return;
        }
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/signup', {
          method: 'POST',
          body: JSON.stringify({
            email: values.email,
            password: values.password,
            name: values.name,
          }),
        });
        setUserSession(res.token, res.user);
        toast.success(`Welcome to Krikbuzz Live, ${res.user.name}!`);
        setAuthModalOpen(false);
      } else {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: values.email,
            password: values.password,
          }),
        });
        setUserSession(res.token, res.user);
        toast.success(`Signed in as ${res.user.name}`);
        setAuthModalOpen(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (email: string, password: string) => {
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setUserSession(res.token, res.user);
      toast.success(`Signed in as ${res.user.name} (${res.user.role})`);
      setAuthModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={authModalOpen} onOpenChange={setAuthModalOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {mode === 'login' ? 'Sign in to KRIKBUZZ LIVE' : 'Create your Fan Account'}
          </DialogTitle>
          <p className="text-sm text-[#94A3B8]">
            Predict upcoming overs, compete on the live leaderboard, and join moderated fan rooms.
          </p>
        </DialogHeader>

        <div className="flex gap-2 rounded-full bg-[#090D12] p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 rounded-full py-1.5 text-sm font-medium transition ${
              mode === 'login' ? 'bg-[#B8F55B] text-[#090D12] font-semibold' : 'text-[#94A3B8]'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`flex-1 rounded-full py-1.5 text-sm font-medium transition ${
              mode === 'signup' ? 'bg-[#B8F55B] text-[#090D12] font-semibold' : 'text-[#94A3B8]'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#94A3B8]">Display Name</label>
              <Input placeholder="Virat Fan" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="mt-1 text-xs text-red-400">{form.formState.errors.name.message}</p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#94A3B8]">Email</label>
            <Input type="email" placeholder="you@krikbuzz.live" {...form.register('email')} />
            {form.formState.errors.email && (
              <p className="mt-1 text-xs text-red-400">{form.formState.errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#94A3B8]">Password</label>
            <Input type="password" placeholder="••••••••" {...form.register('password')} />
            {form.formState.errors.password && (
              <p className="mt-1 text-xs text-red-400">{form.formState.errors.password.message}</p>
            )}
          </div>

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </Button>
        </form>

        <div className="border-t border-white/10 pt-3">
          <p className="mb-2 text-xs text-[#94A3B8]">Demo Accounts (Real Database Users)</p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onClick={() => quickLogin('rahul@krikbuzz.live', 'Fan@123456')}
            >
              <UserCheck className="h-3.5 w-3.5 text-[#B8F55B]" />
              Demo Fan
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onClick={() => quickLogin('admin@krikbuzz.live', 'Admin@123456')}
            >
              <Shield className="h-3.5 w-3.5 text-[#FFB547]" />
              Demo Admin
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
