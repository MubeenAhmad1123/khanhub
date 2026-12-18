// src/hooks/useAuth.ts
'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { User } from 'firebase/auth';
import {
    isAuthActiveRoute,
    setFirebaseAuthHint,
    shouldLoadFirebaseAuth,
} from '@/lib/auth/shouldLoadAuth';

export function useAuth() {
    const pathname = usePathname();
    const isAuthRoute = isAuthActiveRoute(pathname);
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(isAuthRoute);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        let unsubscribe: (() => void) | undefined;

        async function initAuth() {
            const shouldLoad = await shouldLoadFirebaseAuth(pathname);
            if (!active || !shouldLoad) {
                if (active) setLoading(false);
                return;
            }

            if (active) setLoading(true);

            const [{ onAuthStateChanged }, { auth }] = await Promise.all([
                import('firebase/auth'),
                import('@/lib/firebase'),
            ]);

            if (!active) return;

            unsubscribe = onAuthStateChanged(
                auth,
                (firebaseUser) => {
                    if (!active) return;
                    setUser(firebaseUser);
                    setFirebaseAuthHint(Boolean(firebaseUser));
                    setLoading(false);
                    setError(null);
                },
                (err) => {
                    if (!active) return;
                    console.error('Auth state change error:', err);
                    setError(err.message);
                    setLoading(false);
                }
            );
        }

        initAuth();

        return () => {
            active = false;
            if (unsubscribe) unsubscribe();
        };
    }, [pathname]);

    const signInWithGoogle = async () => {
        try {
            setError(null);
            const [{ signInWithPopup }, { auth, googleProvider }] = await Promise.all([
                import('firebase/auth'),
                import('@/lib/firebase'),
            ]);
            const result = await signInWithPopup(auth, googleProvider);
            setFirebaseAuthHint(true);
            setUser(result.user);
            return result.user;
        } catch (err: any) {
            console.error('Error signing in with Google:', err);
            setError(err.message || 'Failed to sign in with Google');
            throw err;
        }
    };

    const signOut = async () => {
        try {
            setError(null);
            const [{ signOut: firebaseSignOut }, { auth }] = await Promise.all([
                import('firebase/auth'),
                import('@/lib/firebase'),
            ]);
            await firebaseSignOut(auth);
            setFirebaseAuthHint(false);
            setUser(null);
        } catch (err: any) {
            console.error('Error signing out:', err);
            setError(err.message || 'Failed to sign out');
            throw err;
        }
    };

    return {
        user,
        loading,
        error,
        signInWithGoogle,
        signOut,
    };
}
