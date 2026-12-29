import React, { useState } from 'react';
import { Sprout, Loader2, Lock, Mail, AlertCircle, Database, Cloud } from 'lucide-react';
import { appSignIn, appSignUp } from '../lib/authAdapter';
import { DbBackend, getDbBackend, setDbBackend } from '../lib/dbBackend';

const Login: React.FC = () => {
  const [dbMode, setDbMode] = useState<DbBackend>(() => getDbBackend());
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSwitchBackend = (mode: DbBackend) => {
    setDbMode(mode);
    setDbBackend(mode, false);
    setError(null);
    if (mode === 'firebase') {
      setIsSignUp(false);
    }
  };

  const handleFillDefaultAdmin = () => {
    setEmail('admin@gmail.com');
    setPassword('admin');
    setIsSignUp(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (isSignUp) {
        await appSignUp(email, password);
      } else {
        await appSignIn(email, password);
      }
    } catch (err: any) {
      console.error(err);
      let msg = 'An error occurred.';
      if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password'
      ) {
        msg = 'Invalid email or password.';
      } else if (err.code === 'auth/email-already-in-use') {
        msg = 'Email is already registered.';
      } else if (err.code === 'auth/weak-password') {
        msg =
          dbMode === 'sqlite'
            ? 'Password should be at least 4 characters.'
            : 'Password should be at least 6 characters.';
      }
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-sage-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden border border-sage-100">
        {/* Header Area */}
        <div className="bg-sage-600 p-8 text-center">
          <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-sage-600 shadow-lg mx-auto mb-4">
            <Sprout size={32} />
          </div>
          <h1 className="text-3xl font-bold text-white">JFarm</h1>
          <p className="text-sage-200 text-sm tracking-wide uppercase mt-1">Management System</p>
        </div>

        {/* Form Area */}
        <div className="p-8">
          {/* Database Engine Switcher */}
          <div className="mb-5">
            <label className="block text-[11px] font-bold text-sage-400 uppercase tracking-wider mb-1.5 text-center">
              Database Engine
            </label>
            <div className="grid grid-cols-2 gap-1.5 bg-sage-100/80 p-1 rounded-xl border border-sage-200/70">
              <button
                type="button"
                onClick={() => handleSwitchBackend('firebase')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  dbMode === 'firebase'
                    ? 'bg-white text-sage-900 shadow-xs'
                    : 'text-sage-600 hover:text-sage-900'
                }`}
              >
                <Cloud size={14} className={dbMode === 'firebase' ? 'text-amber-500' : ''} />
                Firebase
              </button>
              <button
                type="button"
                onClick={() => handleSwitchBackend('sqlite')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                  dbMode === 'sqlite'
                    ? 'bg-white text-sage-900 shadow-xs'
                    : 'text-sage-600 hover:text-sage-900'
                }`}
              >
                <Database size={14} className={dbMode === 'sqlite' ? 'text-emerald-600' : ''} />
                SQLite (Local)
              </button>
            </div>
          </div>

          {dbMode === 'sqlite' && (
            <div className="mb-5 bg-emerald-50/80 border border-emerald-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="text-[11px] text-emerald-900 leading-snug">
                <div className="font-bold">Default SQLite Admin</div>
                <div className="text-emerald-700 font-mono">admin@gmail.com / admin</div>
              </div>
              <button
                type="button"
                onClick={handleFillDefaultAdmin}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors"
              >
                Use Admin
              </button>
            </div>
          )}

          <h2 className="text-xl font-bold text-sage-800 mb-5 text-center">
            {isSignUp ? 'Create Account' : 'Welcome Back'}
          </h2>

          {error && (
            <div className="mb-5 bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-lg text-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
              <AlertCircle size={16} className="shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-sage-500 uppercase mb-1 ml-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" size={18} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-sage-50 border-transparent focus:bg-white border focus:border-sage-400 rounded-xl text-sage-800 outline-none transition-all"
                  placeholder={dbMode === 'sqlite' ? 'admin@gmail.com' : 'name@example.com'}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-sage-500 uppercase mb-1 ml-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" size={18} />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-sage-50 border-transparent focus:bg-white border focus:border-sage-400 rounded-xl text-sage-800 outline-none transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-sage-600 hover:bg-sage-700 text-white font-bold py-3 rounded-xl shadow-md shadow-sage-200 transition-all transform active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <Loader2 size={20} className="animate-spin" />
              ) : isSignUp ? (
                'Sign Up'
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          {dbMode === 'sqlite' && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp((v) => !v);
                  setError(null);
                }}
                className="text-xs font-semibold text-sage-600 hover:text-sage-800 transition-colors"
              >
                {isSignUp ? 'Already have an account? Sign In' : 'Need a local SQLite account? Sign Up'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
