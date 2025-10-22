// ============================================================================
// FIREBASE CONFIGURATION
// ============================================================================
//
// IMPORTANT: You need to create a Firebase project and replace the placeholder
// values below with your actual Firebase configuration.
//
// Follow these steps:
// 1. Go to https://console.firebase.google.com
// 2. Create a new project named "MovieSphere"
// 3. Register a web app in your project
// 4. Copy the firebaseConfig object from Firebase Console
// 5. Replace the PLACEHOLDER values below with your actual values
//
// See FIREBASE_SETUP.md for detailed instructions
// ============================================================================

// Firebase SDK v9+ modular imports from CDN
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// Firebase configuration object
// TODO: Replace these placeholder values with your actual Firebase config
const firebaseConfig = {
    apiKey: "PLACEHOLDER_API_KEY",
    authDomain: "PLACEHOLDER_PROJECT.firebaseapp.com",
    projectId: "PLACEHOLDER_PROJECT_ID",
    storageBucket: "PLACEHOLDER_PROJECT.appspot.com",
    messagingSenderId: "PLACEHOLDER_SENDER_ID",
    appId: "PLACEHOLDER_APP_ID"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize and export Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);

console.log('Firebase initialized successfully');
