# 🎬 MovieSphere

A modern, full-stack movie and TV streaming platform with personalized recommendations, user watchlists, ratings, and reviews.

## What It Does

MovieSphere is a web application that allows users to:
- Browse and discover movies and TV shows from TMDb API
- Get personalized content recommendations based on their preferences
- Save movies and TV shows to their watchlist
- Rate content (0.5-5 stars) and write reviews
- Search for movies and TV shows in real-time
- Manage their profile and view activity statistics

**Admin Features:**
- User management and role assignment
- Review moderation
- Analytics dashboard

## 🚀 How to Start the Server

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local installation or MongoDB Atlas account)
- TMDb API key (get free from [themoviedb.org](https://www.themoviedb.org/settings/api))

### Setup Steps

1. **Install dependencies**
   ```bash
   cd backend
   npm install
   ```

2. **Create environment file**
   
   Create a `.env` file in the `backend` directory with the following:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGODB_URI=mongodb://localhost:27017/moviesphere
   JWT_SECRET=your_super_secret_jwt_key_minimum_32_characters_long
   TMDB_API_KEY=your_tmdb_api_key_here
   EMAIL_SERVICE=gmail
   EMAIL_USER=your_email@gmail.com
   EMAIL_PASSWORD=your_app_password
   FRONTEND_URL=http://localhost:5000
   ```

3. **Start MongoDB**
   
   If using local MongoDB:
   ```bash
   mongod
   ```
   
   Or use MongoDB Atlas (cloud) and update `MONGODB_URI` in `.env`

4. **Start the server**
   ```bash
   cd backend
   npm run dev
   ```

5. **Access the application**
   
   Open your browser and go to: `http://localhost:5000`

## Technology Stack

- **Backend:** Node.js, Express.js, MongoDB, Mongoose
- **Frontend:** HTML, CSS, JavaScript
- **External APIs:** TMDb API

---

**Note:** Make sure to configure all environment variables in the `.env` file before starting the server.
