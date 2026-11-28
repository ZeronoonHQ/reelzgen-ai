import React, { createContext, useContext, useEffect, useState } from 'react';
import { User as SupabaseUser } from '@supabase/supabase-js';
import supabase from '../../utils/supabase';

type User = SupabaseUser | null;

type AuthContextType = {
    user: User;
    loading: boolean; // Add loading to the context type
    signUp: (email: string, password: string) => Promise<void>;
    signIn: (email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User>(null);
    const [loading, setLoading] = useState<boolean>(true); // Initialize loading to true

    useEffect(() => {
        // Fetch the current session
        const fetchSession = async () => {
            const {
                data: { session },
                error,
            } = await supabase.auth.getSession();
            if (error) console.error('Error fetching session:', error.message);
            setUser(session?.user || null);
            setLoading(false); // Set loading to false after fetching session
        };

        fetchSession();

        // Listen for auth state changes
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user || null);
            setLoading(false); // Ensure loading is false after auth state change
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    const signUp = async (email: string, password: string) => {
        setLoading(true);
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) {
            setLoading(false);
            throw new Error(error.message);
        }
        setLoading(false);
    };

    const signIn = async (email: string, password: string) => {
        setLoading(true);
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
            setLoading(false);
            throw new Error(error.message);
        }
        setLoading(false);
    };

    const signOut = async () => {
        setLoading(true);
        const { error } = await supabase.auth.signOut();
        if (error) {
            setLoading(false);
            throw new Error(error.message);
        }
        setLoading(false);
    };

    return (
        <AuthContext.Provider value={{ user, loading, signUp, signIn, signOut }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
};