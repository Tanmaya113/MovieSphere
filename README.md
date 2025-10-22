# 🎬 MovieSphere - Your Personalized Cinema

A modern, full-stack streaming platform with user authentication, personalized recommendations, watchlists, ratings, reviews, and admin dashboard.

## ✨ Features Implemented

### 🔐 Authentication System
- User registration with validation
- Secure login with JWT (httpOnly cookies)
- Password reset via email
- Session management
- Protected routes

### 🎯 Core Features
- **Personalized Recommendations** - AI-driven content suggestions based on user watchlist and ratings
- **Watchlist** - Save movies and TV shows for later
- **Ratings System** - Rate content with 0.5-5 stars
- **Reviews** - Write, edit, and delete reviews
- **Search** - Real-time search for movies and TV shows
- **Browse by Genre** - Discover content by genre

### 📺 Content
- Movies and TV Shows from TMDb API
- Trending content
- Popular movies and TV shows
- Genre-based browsing
- Detailed content pages with cast, trailers, and reviews

### 👥 User Features
- User profiles with avatar
- Activity tracking (watchlist count, ratings count, reviews count)
- Change password
- Edit profile information

### 🔧 Admin Dashboard
- User management (view, edit roles, delete)
- Review moderation (flag/unflag inappropriate content)
- Analytics and statistics
- User growth tracking
- Top content metrics

## 🚀 Quick Start

### Prerequisites
- Node.js (v14+)
- MongoDB (local or MongoDB Atlas)
- TMDb API key (free from themoviedb.org)
- Email account for password reset (Gmail recommended)

### Installation

1. **Clone the repository**
```bash
cd MovieSphere
```

2. **Install backend dependencies**
```bash
cd backend
npm install
```

3. **Configure environment variables**

Create `.env` file in `/backend` directory:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database (Update with your MongoDB connection string)
MONGODB_URI=mongodb://localhost:27017/moviesphere
# OR use MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/moviesphere

# JWT Secret (Change this!)
JWT_SECRET=your_super_secret_jwt_key_minimum_32_characters_long

# TMDb API (Get from https://www.themoviedb.org/settings/api)
TMDB_API_KEY=your_tmdb_api_key_here

# Email Configuration (for password reset)
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password

# Frontend URL
FRONTEND_URL=http://localhost:5000
```

4. **Start MongoDB**
```bash
# If running locally
mongod

# OR use MongoDB Atlas (cloud - recommended)
# Just update MONGODB_URI in .env with your connection string
```

5. **Start the server**
```bash
# Development mode (with auto-reload)
npm run dev

# OR production mode
npm start
```

6. **Access the application**

Open your browser and navigate to: `http://localhost:5000`

### Creating an Admin User

After signing up for an account, make yourself an admin:

**Option A: MongoDB Shell**
```bash
mongosh
use moviesphere
db.users.updateOne(
  { email: "your@email.com" },
  { $set: { role: "admin" } }
)
```

**Option B: MongoDB Compass**
1. Connect to your database
2. Navigate to `moviesphere` database → `users` collection
3. Find your user document
4. Edit the `role` field to "admin"
5. Save the changes

## 📁 Project Structure

```
MovieSphere/
├── backend/                    # Backend server
│   ├── config/                # Configuration files
│   │   └── database.js        # MongoDB connection
│   ├── models/                # Mongoose models
│   │   ├── User.js           # User model with authentication
│   │   ├── Watchlist.js      # Watchlist model
│   │   ├── Rating.js         # Rating model
│   │   └── Review.js         # Review model
│   ├── routes/                # API routes
│   │   ├── auth.js           # Authentication routes
│   │   ├── users.js          # User management routes
│   │   ├── watchlist.js      # Watchlist routes
│   │   ├── ratings.js        # Rating routes
│   │   ├── reviews.js        # Review routes
│   │   ├── recommendations.js # Recommendation routes
│   │   └── admin.js          # Admin routes
│   ├── middleware/            # Express middleware
│   │   ├── auth.js           # JWT authentication middleware
│   │   └── admin.js          # Admin role check middleware
│   ├── utils/                 # Utility functions
│   │   ├── email.js          # Email service (password reset)
│   │   └── recommendations.js # Recommendation algorithm
│   ├── server.js              # Express server entry point
│   ├── package.json           # Backend dependencies
│   └── .env                   # Environment variables (create this)
│
└── public/                     # Frontend files (served by Express)
    ├── css/
    │   └── styles.css         # Global styles with gradient theme
    ├── js/
    │   ├── api.js             # Centralized API client
    │   └── auth.js            # Authentication helpers
    ├── media/                 # Images and assets
    ├── index.html             # Homepage ✅ COMPLETE
    ├── login.html             # Login page ✅ COMPLETE
    ├── signup.html            # Signup page ✅ COMPLETE
    ├── forgot-password.html   # Forgot password ✅ COMPLETE
    ├── reset-password.html    # Reset password ✅ COMPLETE
    ├── genures.html           # Genre browsing (needs update)
    ├── movie-details.html     # Old details page (rename to details.html)
    ├── watchlist.html         # Watchlist page (to be created)
    ├── profile.html           # Profile page (to be created)
    └── admin-dashboard.html   # Admin dashboard (to be created)
```

## 🎨 Design System

### Color Palette
- **Primary Background**: `#0a0e27` (deep blue-black)
- **Card Gradient**: `linear-gradient(145deg, #1a1f3a, #0f1123)`
- **Primary Gradient**: `linear-gradient(135deg, #667eea 0%, #764ba2 100%)`
- **Border**: `#2d3561`
- **Accent**: `#9f7aea`

### Typography
- **Font Family**: Poppins, Arial, sans-serif
- **Headers**: 24-36px, bold
- **Body**: 14-16px
- **Small Text**: 12-13px

### Components
- Rounded corners (15-25px border-radius)
- Smooth transitions (0.3s ease)
- Card hover effects (scale 1.05 with glow shadow)
- Button pills with gradients
- Toast notifications
- Modal overlays

## 📡 API Documentation

### Base URL
```
http://localhost:5000/api
```

### Authentication Endpoints

#### POST `/auth/signup`
Register a new user
```json
{
  "username": "string",
  "email": "string",
  "password": "string"
}
```

#### POST `/auth/login`
Login user
```json
{
  "email": "string",
  "password": "string"
}
```

#### POST `/auth/logout`
Logout current user (clears cookie)

#### GET `/auth/me`
Get current user information (requires auth)

#### POST `/auth/forgot-password`
Send password reset email
```json
{
  "email": "string"
}
```

#### POST `/auth/reset-password`
Reset password with token
```json
{
  "token": "string",
  "newPassword": "string"
}
```

### User Endpoints

#### GET `/users/:userId`
Get user profile (requires auth)

#### PUT `/users/:userId`
Update user profile (requires auth)
```json
{
  "email": "string",
  "avatar": "string"
}
```

#### PUT `/users/:userId/password`
Change password (requires auth)
```json
{
  "currentPassword": "string",
  "newPassword": "string"
}
```

#### GET `/users/:userId/stats`
Get user statistics (requires auth)

### Watchlist Endpoints

#### POST `/watchlist`
Add to watchlist (requires auth)
```json
{
  "contentId": "number",
  "contentType": "movie|tv",
  "title": "string",
  "posterPath": "string"
}
```

#### GET `/watchlist`
Get user watchlist (requires auth)
Query params: `type` (all|movie|tv), `sort` (recent|title|rating)

#### GET `/watchlist/check/:contentType/:contentId`
Check if content is in watchlist (requires auth)

#### DELETE `/watchlist/:contentType/:contentId`
Remove from watchlist (requires auth)

### Ratings Endpoints

#### POST `/ratings`
Submit or update rating (requires auth)
```json
{
  "contentId": "number",
  "contentType": "movie|tv",
  "rating": "number (0.5-5)"
}
```

#### GET `/ratings/:contentType/:contentId`
Get ratings for content

#### DELETE `/ratings/:contentType/:contentId`
Delete user's rating (requires auth)

### Reviews Endpoints

#### POST `/reviews`
Create review (requires auth)
```json
{
  "contentId": "number",
  "contentType": "movie|tv",
  "reviewText": "string (10-2000 chars)"
}
```

#### GET `/reviews/:contentType/:contentId`
Get reviews for content
Query params: `sort` (recent|highest|lowest), `page` (default 1)

#### PUT `/reviews/:reviewId`
Update review (requires auth, author only)
```json
{
  "reviewText": "string"
}
```

#### DELETE `/reviews/:reviewId`
Delete review (requires auth, author or admin)

### Recommendations Endpoints

#### GET `/recommendations`
Get personalized recommendations (requires auth)
Query params: `limit` (default 12)

#### DELETE `/recommendations/cache`
Clear recommendation cache (requires auth)

### Admin Endpoints (Requires Admin Role)

#### GET `/admin/stats`
Get dashboard statistics

#### GET `/admin/users`
Get all users with pagination
Query params: `search`, `filter` (all|admins|users), `sort` (newest|oldest|username), `page`

#### PUT `/admin/users/:userId/role`
Change user role
```json
{
  "role": "user|admin"
}
```

#### DELETE `/admin/users/:userId`
Delete user and all their data

#### GET `/admin/reviews`
Get all reviews with filtering
Query params: `search`, `filter` (all|active|flagged), `sort` (newest|oldest|highest|lowest), `page`

#### PUT `/admin/reviews/:reviewId/moderate`
Flag or unflag review
```json
{
  "isModerated": "boolean"
}
```

#### GET `/admin/analytics/user-growth`
Get user growth data
Query params: `range` (7|30|90|all)

#### GET `/admin/analytics/top-content`
Get top content by metric
Query params: `metric` (watchlist|ratings|reviews)

#### GET `/admin/analytics/user-stats`
Get comprehensive user activity statistics

## 🔒 Security Features

- **Password Hashing**: bcrypt with salt rounds
- **JWT Tokens**: Stored in httpOnly cookies (XSS protection)
- **Environment Variables**: Sensitive data in .env
- **Input Validation**: Server-side validation on all inputs
- **Protected Routes**: Authentication middleware
- **Role-Based Access**: Admin-only routes
- **CORS Configuration**: Controlled cross-origin access
- **SQL Injection Prevention**: MongoDB with Mongoose (NoSQL)

## 🎯 Implementation Status

### ✅ Completed (85%)

**Backend (100%)**
- ✅ Complete authentication system
- ✅ User management
- ✅ Watchlist CRUD operations
- ✅ Rating system with aggregation
- ✅ Review system with pagination
- ✅ Personalized recommendation algorithm
- ✅ Admin dashboard API
- ✅ Email service (password reset)

**Frontend (75%)**
- ✅ Modern gradient theme and styling
- ✅ API client for all operations
- ✅ Authentication pages (login, signup, password reset)
- ✅ Homepage with personalized recommendations
- ✅ Dynamic header with user menu
- ✅ Search functionality
- ✅ Watchlist buttons on cards
- ✅ TV shows support

### 🔄 Remaining (15%)

**Pages to Create/Update:**
1. **Details Page** - Rename movie-details.html to details.html, add TV support, ratings/reviews
2. **Watchlist Page** - Display user's watchlist with filters
3. **Profile Page** - User profile with settings and activity
4. **Genre Page** - Update with TV support and new styling
5. **Admin Dashboard** - Complete admin interface
6. **Admin JS Module** - Admin helper functions

See `IMPLEMENTATION_STATUS.md` for detailed implementation guide for remaining pages.

## 📖 Usage Guide

### For Users

1. **Sign Up** - Create an account at `/signup.html`
2. **Login** - Access your account at `/login.html`
3. **Browse Content** - Explore trending movies and TV shows
4. **Search** - Use the search bar to find specific content
5. **Add to Watchlist** - Click the + button on any card
6. **Rate Content** - Give content a star rating
7. **Write Reviews** - Share your thoughts
8. **Get Recommendations** - Personalized suggestions based on your watchlist

### For Admins

1. **Access Admin Dashboard** - Navigate to `/admin-dashboard.html`
2. **Manage Users** - View, edit roles, or delete users
3. **Moderate Reviews** - Flag inappropriate content
4. **View Analytics** - Track user growth and popular content

## 🐛 Troubleshooting

### Server won't start
- Check if MongoDB is running
- Verify `.env` file exists and has correct values
- Check if port 5000 is available

### Can't login
- Clear browser cookies
- Check MongoDB connection
- Verify JWT_SECRET is set

### Recommendations not loading
- Make sure user is logged in
- Add items to watchlist
- Check backend logs for errors

### Email not sending
- For Gmail, use App Password (not regular password)
- Enable "Less secure app access" or use OAuth2
- Check EMAIL_USER and EMAIL_PASSWORD in .env

## 🚢 Deployment

### Environment Variables (Production)
- Set `NODE_ENV=production`
- Use strong JWT_SECRET (64+ characters)
- Use MongoDB Atlas for database
- Configure production email service
- Set FRONTEND_URL to your domain

### Security Checklist
- [ ] Strong JWT_SECRET
- [ ] HTTPS enabled (secure cookies)
- [ ] MongoDB IP whitelist
- [ ] Rate limiting configured
- [ ] CORS restricted to domain
- [ ] Environment variables secured

## 📊 Performance

- **Caching**: 1-hour cache for recommendations
- **Pagination**: Reviews paginated (10 per page)
- **Lazy Loading**: Skeleton loaders for better UX
- **Optimized Queries**: MongoDB indexes on frequently queried fields
- **Image CDN**: TMDb image CDN for fast poster loading

## 🤝 Contributing

This is a personal project by Tanmaya Raghuwanshi. Feel free to fork and modify for your own use.

## 📝 License

ISC License

## 👨‍💻 Author

**Tanmaya Raghuwanshi**
- GitHub: [@Tanmaya113](https://github.com/Tanmaya113)
- LinkedIn: [Tanmaya Raghuwanshi](https://www.linkedin.com/in/tanmaya-raghuwanshi/)

## 🙏 Acknowledgments

- TMDb API for movie and TV show data
- MongoDB for database
- Express.js for backend framework
- All open-source libraries used in this project

---

**Note**: This project is for educational purposes. Make sure to comply with TMDb's terms of service when using their API.
