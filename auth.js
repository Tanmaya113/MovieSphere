// ============================================================================
// AUTHENTICATION MODULE
// ============================================================================
// This module handles all authentication-related functionality including:
// - User signup (registration)
// - User login (sign in)
// - User logout (sign out)
// - Auth state monitoring
// - Protected route handling
// ============================================================================

import { auth, db } from './firebase-config.js';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    updateProfile
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import {
    doc,
    setDoc
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// ============================================================================
// SIGN UP FUNCTION
// ============================================================================
/**
 * Create a new user account with email and password
 * @param {string} email - User's email address
 * @param {string} password - User's password
 * @param {string} displayName - User's display name
 * @returns {Promise<Object>} - {success: boolean, user?: Object, error?: string}
 */
export async function handleSignup(email, password, displayName) {
    try {
        // Validate inputs
        if (!email || !password || !displayName) {
            return {
                success: false,
                error: 'All fields are required'
            };
        }

        if (password.length < 6) {
            return {
                success: false,
                error: 'Password must be at least 6 characters'
            };
        }

        // Create user in Firebase Authentication
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // Update user profile with display name
        await updateProfile(user, {
            displayName: displayName
        });

        // Create user document in Firestore database
        await setDoc(doc(db, 'users', user.uid), {
            email: user.email,
            displayName: displayName,
            createdAt: new Date(),
            preferences: {
                favoriteGenres: [],
                notificationsEnabled: true
            }
        });

        console.log('User signed up successfully:', user.uid);
        return { success: true, user };

    } catch (error) {
        console.error('Signup error:', error);

        // Map Firebase error codes to user-friendly messages
        let errorMessage = 'Signup failed. Please try again.';

        switch (error.code) {
            case 'auth/email-already-in-use':
                errorMessage = 'This email is already registered';
                break;
            case 'auth/invalid-email':
                errorMessage = 'Invalid email address';
                break;
            case 'auth/weak-password':
                errorMessage = 'Password is too weak';
                break;
            case 'auth/operation-not-allowed':
                errorMessage = 'Email/password accounts are not enabled';
                break;
            case 'auth/network-request-failed':
                errorMessage = 'Network error. Please check your connection';
                break;
        }

        return { success: false, error: errorMessage };
    }
}

// ============================================================================
// LOGIN FUNCTION
// ============================================================================
/**
 * Sign in existing user with email and password
 * @param {string} email - User's email address
 * @param {string} password - User's password
 * @returns {Promise<Object>} - {success: boolean, user?: Object, error?: string}
 */
export async function handleLogin(email, password) {
    try {
        // Validate inputs
        if (!email || !password) {
            return {
                success: false,
                error: 'Email and password are required'
            };
        }

        // Sign in with Firebase Authentication
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        console.log('User logged in successfully:', user.uid);
        return { success: true, user };

    } catch (error) {
        console.error('Login error:', error);

        // Map Firebase error codes to user-friendly messages
        let errorMessage = 'Login failed. Please try again.';

        switch (error.code) {
            case 'auth/user-not-found':
                errorMessage = 'No account found with this email';
                break;
            case 'auth/wrong-password':
                errorMessage = 'Incorrect password';
                break;
            case 'auth/invalid-email':
                errorMessage = 'Invalid email address';
                break;
            case 'auth/user-disabled':
                errorMessage = 'This account has been disabled';
                break;
            case 'auth/too-many-requests':
                errorMessage = 'Too many failed login attempts. Try again later';
                break;
            case 'auth/network-request-failed':
                errorMessage = 'Network error. Please check your connection';
                break;
        }

        return { success: false, error: errorMessage };
    }
}

// ============================================================================
// LOGOUT FUNCTION
// ============================================================================
/**
 * Sign out the currently logged in user
 * @returns {Promise<Object>} - {success: boolean, error?: string}
 */
export async function handleLogout() {
    try {
        await signOut(auth);
        console.log('User logged out successfully');
        return { success: true };

    } catch (error) {
        console.error('Logout error:', error);
        return {
            success: false,
            error: 'Logout failed. Please try again.'
        };
    }
}

// ============================================================================
// AUTH STATE LISTENER
// ============================================================================
/**
 * Initialize Firebase auth state observer
 * Calls the callback function whenever the user's auth state changes
 * @param {Function} callback - Function to call with user object (or null if logged out)
 */
export function initAuthStateListener(callback) {
    onAuthStateChanged(auth, (user) => {
        if (user) {
            console.log('Auth state changed: User logged in', user.uid);
        } else {
            console.log('Auth state changed: User logged out');
        }
        callback(user);
    });
}

// ============================================================================
// GET CURRENT USER
// ============================================================================
/**
 * Get the currently logged in user
 * @returns {Object|null} - Current user object or null if not logged in
 */
export function getCurrentUser() {
    return auth.currentUser;
}

// ============================================================================
// PROTECTED ROUTE HANDLER
// ============================================================================
/**
 * Redirect to auth page if user is not authenticated
 * Use this on pages that require login (e.g., watchlist page)
 */
export function redirectIfNotAuthenticated() {
    const user = getCurrentUser();
    if (!user) {
        console.log('User not authenticated, redirecting to auth page');
        window.location.href = 'auth.html';
    }
}

// ============================================================================
// REDIRECT IF ALREADY AUTHENTICATED
// ============================================================================
/**
 * Redirect to home page if user is already authenticated
 * Use this on auth page to prevent logged-in users from seeing login form
 */
export function redirectIfAuthenticated() {
    const user = getCurrentUser();
    if (user) {
        console.log('User already authenticated, redirecting to home');
        window.location.href = 'index.html';
    }
}
