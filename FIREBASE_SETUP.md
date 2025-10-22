# Firebase Setup Guide for MovieSphere

This guide will walk you through setting up Firebase for MovieSphere's authentication and database features.

## Prerequisites

- A Google account
- MovieSphere code files
- A web browser

---

## Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Click **"Add project"** or **"Create a project"**
3. Enter project name: **`MovieSphere`** (or your preferred name)
4. Click **"Continue"**
5. **Google Analytics**: You can disable it for now (optional for learning projects)
6. Click **"Create Project"**
7. Wait for project creation (takes ~30 seconds)
8. Click **"Continue"** when ready

---

## Step 2: Register Web App

1. In your Firebase project dashboard, click the **web icon** (`</>`) to add a web app
2. **App nickname**: Enter `MovieSphere Web`
3. **Firebase Hosting**: Leave unchecked for now
4. Click **"Register app"**
5. You'll see a configuration code snippet - **DO NOT CLOSE THIS PAGE YET**

---

## Step 3: Copy Firebase Configuration

You'll see code that looks like this:

```javascript
const firebaseConfig = {
  apiKey: "AIzaSyBbpc...your-actual-key",
  authDomain: "moviesphere-xxxxx.firebaseapp.com",
  projectId: "moviesphere-xxxxx",
  storageBucket: "moviesphere-xxxxx.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abc123def456"
};
```

**Copy this entire `firebaseConfig` object** (you'll need it in Step 7)

Click **"Continue to console"** after copying

---

## Step 4: Enable Email/Password Authentication

1. In the Firebase Console left sidebar, click **"Authentication"** (or "Build" → "Authentication")
2. Click **"Get started"** button
3. Click the **"Sign-in method"** tab at the top
4. Find **"Email/Password"** in the list
5. Click on **"Email/Password"**
6. Toggle the **first switch** (Email/Password) to **Enable**
7. Leave "Email link (passwordless sign-in)" disabled
8. Click **"Save"**

✅ Email/Password authentication is now enabled!

---

## Step 5: Create Firestore Database

1. In the Firebase Console left sidebar, click **"Firestore Database"** (or "Build" → "Firestore Database")
2. Click **"Create database"** button
3. **Security rules**: Select **"Start in test mode"**
   - This allows read/write access for 30 days (good for development)
   - We'll add proper security rules later
4. Click **"Next"**
5. **Location**: Choose the region closest to you (e.g., `us-central`, `europe-west`, `asia-southeast1`)
6. Click **"Enable"**
7. Wait for database creation (~1 minute)

✅ Firestore database is now created!

---

## Step 6: Set Up Firestore Security Rules

After testing your app, you should update the security rules for better protection:

1. In **Firestore Database**, click the **"Rules"** tab
2. Replace the existing rules with these:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Users collection - users can only read/write their own document
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }

    // Watchlist - users can only access their own watchlist
    match /watchlist/{userId}/movies/{movieId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    // Reviews - anyone can read, only authenticated users can write their own
    match /reviews/{reviewId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow update, delete: if request.auth != null && request.auth.uid == resource.data.userId;
    }

    // Ratings - anyone can read, authenticated users can write
    match /ratings/{movieId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
  }
}
```

3. Click **"Publish"**

> **Note**: You can skip this step initially and come back later after testing.

---

## Step 7: Update Your Code with Firebase Config

Now update your `firebase-config.js` file:

1. Open `firebase-config.js` in your code editor
2. Find the `firebaseConfig` object with PLACEHOLDER values:

```javascript
const firebaseConfig = {
    apiKey: "PLACEHOLDER_API_KEY",
    authDomain: "PLACEHOLDER_PROJECT.firebaseapp.com",
    projectId: "PLACEHOLDER_PROJECT_ID",
    storageBucket: "PLACEHOLDER_PROJECT.appspot.com",
    messagingSenderId: "PLACEHOLDER_SENDER_ID",
    appId: "PLACEHOLDER_APP_ID"
};
```

3. Replace it with **your actual config** from Step 3:

```javascript
const firebaseConfig = {
    apiKey: "AIzaSyBbpc...your-actual-key",
    authDomain: "moviesphere-xxxxx.firebaseapp.com",
    projectId: "moviesphere-xxxxx",
    storageBucket: "moviesphere-xxxxx.appspot.com",
    messagingSenderId: "123456789012",
    appId: "1:123456789012:web:abc123def456"
};
```

4. **Save the file**

---

## Step 8: Test Your Setup

1. Open `index.html` in your web browser (use Live Server or local server)
2. You should see the homepage with a **"Login"** link in the navigation
3. Click **"Login"** to go to the auth page
4. Try creating an account:
   - Enter a display name
   - Enter an email address
   - Enter a password (minimum 6 characters)
   - Click **"Create Account"**
5. If successful:
   - You'll be redirected to the homepage
   - Navigation should show your name and a "Logout" button
   - "My Watchlist" link should appear

### Verify in Firebase Console

1. Go to **Authentication** in Firebase Console
2. Click the **"Users"** tab
3. You should see your newly created user!
4. Go to **Firestore Database**
5. You should see a `users` collection with your user document

---

## Troubleshooting

### Error: "Firebase: Error (auth/api-key-not-valid)"

**Solution**: Double-check that you copied the entire API key correctly from Firebase Console. The API key is long and starts with `AIza`.

### Error: "Firebase: Error (auth/configuration-not-found)"

**Solution**: Make sure Email/Password authentication is enabled in Firebase Console → Authentication → Sign-in method.

### Error: "Permission denied" when creating user document

**Solution**:
- Check Firestore security rules are in "test mode"
- Or update rules as shown in Step 6

### Error: Cannot read properties of undefined (reading 'currentUser')

**Solution**: Make sure you're using a local server (Live Server, http-server, etc.), not opening the file directly (`file://`). Firebase requires HTTP/HTTPS.

### Page doesn't redirect after login

**Solution**:
- Check browser console for errors (F12 → Console tab)
- Verify `firebase-config.js` has correct configuration
- Make sure you're serving the files via HTTP (not `file://`)

### "This site can't be reached" or CORS errors

**Solution**: Firebase CDN imports require internet connection. Check your connection and try again.

---

## Important Security Notes

### DO NOT Commit Firebase Config to Public Repositories

If you're using Git and planning to push to GitHub:

1. Your Firebase API key is safe to expose in client-side code (it's public by design)
2. **However**, you should still configure Firebase Authentication **domain restrictions**:
   - Go to Firebase Console → Project Settings → General
   - Scroll to "Public settings"
   - Add only your authorized domains

### API Key Restrictions (Optional but Recommended)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Select your Firebase project
3. Navigate to **APIs & Services** → **Credentials**
4. Find your **Browser key** (matches your Firebase API key)
5. Click on it → **Application restrictions**
6. Select **HTTP referrers (web sites)**
7. Add your domain (e.g., `localhost:3000`, `yourdomain.com`)

---

## Next Steps

Now that Firebase is set up, you can:

1. ✅ **Phase 1 Complete**: Users can sign up, log in, and log out
2. 📋 **Phase 2**: Add watchlist functionality (coming next)
3. ⭐ **Phase 3**: Add review and rating system
4. 🎨 **Phase 4**: Professional UI redesign

---

## Useful Firebase Console Pages

- **Authentication Users**: See all registered users
  - `https://console.firebase.google.com/project/YOUR_PROJECT/authentication/users`

- **Firestore Database**: View all data
  - `https://console.firebase.google.com/project/YOUR_PROJECT/firestore`

- **Usage & Billing**: Monitor free tier limits
  - `https://console.firebase.google.com/project/YOUR_PROJECT/usage`

---

## Firebase Free Tier Limits

Good news! The free tier is generous for learning projects:

- **Authentication**: Unlimited users
- **Firestore Reads**: 50,000/day
- **Firestore Writes**: 20,000/day
- **Firestore Storage**: 1 GB
- **Bandwidth**: 10 GB/month

For a portfolio project with moderate traffic, you'll likely stay within free limits.

---

## Getting Help

If you encounter issues:

1. Check browser console (F12 → Console) for error messages
2. Review Firebase Console logs
3. Consult [Firebase Documentation](https://firebase.google.com/docs)
4. Check [Stack Overflow](https://stackoverflow.com/questions/tagged/firebase) with tag `firebase`

---

**Congratulations! 🎉** Your Firebase setup is complete and MovieSphere now has authentication!
