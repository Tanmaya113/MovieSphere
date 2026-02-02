# Synopsis on PBL

## MovieSphere: A Personalized Movie and TV Streaming Platform with AI-Driven Recommendations

Submitted in partial fulfilment of the requirement for the award of the degree
of
**BACHELOR OF TECHNOLOGY (B.Tech)**
in 
**Information Technology**
by

**Tanmaya Raghuwanshi**
**(Reg. No.)**

Under the guidance of
**<<Guide Name>>**
___________________
Signature of Supervisor
**(Name of the Department)** 
**MANIPAL UNIVERSITY JAIPUR JAIPUR-303007**
**RAJASTHAN, INDIA**

**Month Year**

---

## Problem Statement and Objectives to be Accomplished

### Problem Statement

In the current digital era, the entertainment industry has witnessed exponential growth in streaming services and content consumption. However, users often face significant challenges in discovering content that aligns with their preferences. Existing platforms lack sophisticated personalization mechanisms that can effectively analyze user behavior, preferences, and viewing history to provide tailored recommendations. Moreover, there is a gap in platforms that combine comprehensive user management features (watchlists, ratings, reviews) with an intelligent recommendation system, all while maintaining robust security and administrative capabilities.

Traditional streaming platforms either focus solely on content delivery without meaningful user engagement features, or they provide basic recommendation systems that fail to adapt to individual user preferences effectively. Users frequently spend excessive time browsing through irrelevant content, leading to poor user experience and decreased engagement. Additionally, content creators and platform administrators lack comprehensive tools to manage users, moderate content, and analyze user behavior effectively.

### Objectives to be Accomplished

1. **Primary Objectives:**
   - To develop a full-stack web application for movie and TV show streaming with personalized content recommendations
   - To implement an AI-driven recommendation engine that analyzes user watchlist, ratings, and preferences to suggest relevant content
   - To create a comprehensive user engagement system including watchlists, star ratings, and user reviews
   - To build a secure authentication and authorization system with role-based access control
   - To design and implement an admin dashboard for user management, content moderation, and analytics

2. **Technical Objectives:**
   - To develop a RESTful API backend using Node.js and Express.js with 30+ endpoints
   - To implement MongoDB database with optimized schemas for User, Watchlist, Rating, and Review models
   - To integrate TMDb API for fetching real-time movie and TV show data
   - To create a responsive frontend with modern UI/UX design principles
   - To implement security best practices including JWT authentication, password hashing, and secure session management

3. **Functional Objectives:**
   - To enable users to search, browse, and discover movies and TV shows across genres
   - To provide personalized content recommendations based on user behavior analysis
   - To facilitate user interactions through ratings, reviews, and watchlist management
   - To offer administrative capabilities for platform management and content moderation
   - To ensure scalability, performance, and security of the platform

Under the guidance of								Date:
**<<Guide Name>>**
____________________
  (Signature of Guide)

---

## I. Introduction and Motivation

### Introduction

MovieSphere is a modern, full-stack web application designed to revolutionize the way users discover and interact with movies and television shows. The platform combines the power of artificial intelligence, comprehensive user engagement features, and robust administrative tools to create an immersive entertainment experience. Built using cutting-edge web technologies, MovieSphere addresses the growing need for personalized content discovery in the digital entertainment landscape.

The platform leverages The Movie Database (TMDb) API to provide users with access to an extensive library of movies and TV shows, including trending content, popular releases, and genre-based collections. However, MovieSphere's unique value proposition lies in its intelligent recommendation system that analyzes user preferences, watchlist patterns, and rating behaviors to deliver highly personalized content suggestions.

### Motivation

The motivation for developing MovieSphere stems from several critical observations in the current streaming and entertainment industry:

1. **Personalization Gap:** Existing platforms often rely on generic recommendation algorithms that fail to adapt to individual user preferences, resulting in poor content discovery and user frustration.

2. **Fragmented User Experience:** Most streaming platforms lack integrated features for user engagement such as watchlists, ratings, and reviews, forcing users to rely on external platforms or mental notes.

3. **Administrative Inefficiency:** Content platforms struggle with effective user management, content moderation, and analytical insights, limiting their ability to optimize user experience and platform growth.

4. **Security Concerns:** Many platforms suffer from inadequate security measures, exposing user data to potential breaches and compromising user trust.

5. **Technological Advancement:** The availability of powerful APIs (TMDb), modern web frameworks (Node.js, Express.js), and database technologies (MongoDB) presents an opportunity to build a sophisticated platform that addresses these limitations.

MovieSphere aims to bridge these gaps by providing a comprehensive solution that combines intelligent recommendations, robust user engagement features, secure authentication, and powerful administrative tools, all within a modern, responsive, and user-friendly interface.

---

## II. Literature Survey

### Existing Solutions and Research

#### 2.1 Recommendation Systems

**Collaborative Filtering Approach:** Traditional recommendation systems employ collaborative filtering techniques that analyze user-item interactions to predict preferences. However, these systems suffer from the "cold start problem" where new users or new content cannot be effectively recommended. MovieSphere addresses this by implementing a hybrid approach that combines collaborative filtering signals with content-based filtering using genre analysis.

**Content-Based Filtering:** Research by Lops et al. (2011) demonstrates that content-based filtering, which analyzes item features (genres, actors, directors), provides more transparent recommendations. MovieSphere incorporates this approach by analyzing user watchlist genres and calculating weighted preferences to drive recommendations.

**Hybrid Recommendation Systems:** Burke (2002) established that hybrid systems combining multiple recommendation techniques outperform individual approaches. MovieSphere's recommendation engine analyzes multiple signals: genre preferences from watchlist, user ratings, and trending content, creating a more robust recommendation system.

#### 2.2 Web Application Architecture

**RESTful API Design:** Richardson and Ruby (2007) introduced REST architectural principles for web services. MovieSphere follows RESTful conventions with 34 well-defined endpoints organized by resource categories (auth, users, watchlist, ratings, reviews, recommendations, admin).

**Three-Tier Architecture:** The separation of presentation, business logic, and data layers, as advocated by Fowler (2002), enables scalability and maintainability. MovieSphere implements a clean three-tier architecture with frontend (HTML/CSS/JavaScript), backend (Node.js/Express.js), and database (MongoDB) layers.

#### 2.3 Security and Authentication

**JWT-based Authentication:** The use of JSON Web Tokens (JWT) for stateless authentication, as standardized by IETF RFC 7519, provides scalable session management. MovieSphere implements JWT tokens stored in httpOnly cookies, preventing XSS attacks while maintaining security.

**Password Security:** Research by Bonneau (2012) emphasizes the importance of secure password storage using cryptographic hashing. MovieSphere employs bcrypt with 10 salt rounds, following industry best practices for password security.

**Role-Based Access Control (RBAC):** Sandhu et al. (1996) established RBAC as a standard authorization model. MovieSphere implements RBAC with user and admin roles, controlling access to administrative features and protected resources.

#### 2.4 Database Design

**NoSQL Databases:** MongoDB's document-based architecture, as documented by Chodorow and Dirolf (2013), provides flexibility for evolving schemas and efficient querying. MovieSphere leverages MongoDB's aggregation pipelines for complex queries like recommendation calculations and analytics.

**Data Modeling:** Proper schema design for User, Watchlist, Rating, and Review models ensures data integrity and query performance. MovieSphere implements indexes on frequently queried fields (userId, contentId) to optimize database operations.

#### 2.5 User Interface and Experience

**Responsive Design:** Marcotte (2010) introduced responsive web design principles that adapt to various screen sizes. MovieSphere implements a mobile-first design approach with breakpoints at 768px, 1024px, ensuring optimal experience across devices.

**Modern Design Systems:** Design systems, as discussed by Frost (2016), provide consistency and scalability. MovieSphere employs a cohesive design system with a gradient color palette (#667eea to #764ba2), consistent typography (Poppins font family), and reusable UI components.

#### 2.6 Performance Optimization

**Caching Strategies:** Research by Megiddo and Modha (2003) demonstrates that strategic caching significantly improves application performance. MovieSphere implements 1-hour TTL caching for recommendations, reducing TMDb API calls and improving response times.

**Pagination:** Implementing pagination for large datasets, as recommended by Kifer et al. (2004), prevents performance degradation. MovieSphere paginates reviews with 10 items per page, ensuring efficient data loading.

#### 2.7 Gap Analysis

While existing research and platforms provide foundational concepts, MovieSphere addresses several gaps:
- **Integration:** Combining multiple features (recommendations, watchlist, ratings, reviews, admin) in a single cohesive platform
- **Personalization Depth:** Genre-based analysis combined with rating-weighted preferences
- **User Engagement:** Comprehensive engagement features beyond simple viewing
- **Administrative Tools:** Complete admin dashboard with analytics and moderation capabilities
- **Security:** Implementation of multiple security layers following best practices

---

## III. Problem Statement and Objectives

### Problem Statement (Detailed)

The entertainment streaming industry, while growing rapidly, faces significant challenges in content discovery and user engagement. Current platforms exhibit several limitations:

1. **Ineffective Recommendation Systems:** Most platforms rely on basic recommendation algorithms that fail to provide truly personalized suggestions, leading to user frustration and decreased engagement.

2. **Limited User Engagement Features:** Existing platforms lack integrated systems for users to manage watchlists, provide ratings, and share reviews within the same ecosystem.

3. **Inadequate Administrative Tools:** Platform administrators lack comprehensive tools for user management, content moderation, and analytical insights to optimize platform performance.

4. **Security Vulnerabilities:** Many platforms implement insufficient security measures, risking user data breaches and compromising user trust.

5. **Poor User Experience:** Fragmented interfaces and lack of personalization result in users spending excessive time searching for relevant content.

6. **Scalability Challenges:** Traditional architectures struggle to handle growing user bases and increasing content libraries efficiently.

### Objectives

#### Primary Objectives:

1. **Develop a Full-Stack Streaming Platform**
   - Create a complete web application for movie and TV show streaming
   - Implement both frontend (user interface) and backend (API server) components
   - Ensure seamless integration between frontend and backend systems

2. **Implement AI-Driven Recommendation Engine**
   - Analyze user watchlist patterns to identify genre preferences
   - Calculate weighted preferences based on user ratings
   - Generate personalized content recommendations using TMDb API
   - Implement caching mechanisms for performance optimization

3. **Build Comprehensive User Engagement System**
   - Enable users to create and manage personalized watchlists
   - Implement star rating system (0.5-5 stars) for movies and TV shows
   - Provide platform for users to write, edit, and delete reviews
   - Track user activity and preferences

4. **Design Secure Authentication System**
   - Implement user registration and login functionality
   - Use JWT tokens with httpOnly cookies for session management
   - Create password reset mechanism via email
   - Implement role-based access control (user and admin roles)

5. **Develop Administrative Dashboard**
   - Provide tools for user management (view, edit roles, delete users)
   - Enable review moderation (flag/unflag inappropriate content)
   - Implement analytics dashboard with user growth tracking
   - Create top content metrics and activity statistics

#### Technical Objectives:

1. **Backend Development**
   - Build RESTful API with 30+ endpoints using Node.js and Express.js
   - Design and implement MongoDB database schemas (User, Watchlist, Rating, Review models)
   - Create authentication middleware and admin role checking middleware
   - Integrate TMDb API for content data retrieval
   - Implement email service using Nodemailer for password reset

2. **Frontend Development**
   - Create responsive user interface using HTML5, CSS3, and JavaScript (ES6+)
   - Design modern UI with gradient theme and consistent design system
   - Implement API client module for centralized HTTP requests
   - Build authentication pages (login, signup, password reset)
   - Create content browsing pages (homepage, details, watchlist, profile, admin dashboard)

3. **Security Implementation**
   - Implement bcrypt password hashing (10 salt rounds)
   - Use JWT tokens in httpOnly cookies (XSS protection)
   - Add input validation and sanitization
   - Configure CORS for secure cross-origin requests
   - Protect sensitive data using environment variables

4. **Performance Optimization**
   - Implement recommendation caching (1-hour TTL)
   - Create MongoDB indexes on frequently queried fields
   - Add pagination for large datasets (10 items per page)
   - Optimize database queries using aggregation pipelines
   - Implement lazy loading and skeleton screens

#### Functional Objectives:

1. **Content Discovery**
   - Enable real-time search for movies and TV shows
   - Provide genre-based content browsing
   - Display trending and popular content
   - Show detailed content pages with cast, trailers, and reviews

2. **Personalization**
   - Generate personalized recommendations based on user behavior
   - Adapt recommendations as user preferences evolve
   - Provide fallback recommendations for new users

3. **User Interaction**
   - Allow users to save content to watchlist
   - Enable content rating and review submission
   - Display user statistics (watchlist count, ratings count, reviews count)
   - Facilitate profile management and password changes

4. **Administrative Functions**
   - Enable user role management (promote to admin, demote to user)
   - Provide review moderation tools
   - Display comprehensive analytics and statistics
   - Track user growth and content popularity

---

## IV. Methodology

### 4.1 System Architecture

MovieSphere follows a three-tier architecture pattern:

1. **Presentation Layer (Frontend):**
   - Static HTML pages served by Express.js
   - JavaScript modules for client-side logic
   - CSS for styling and responsive design
   - Fetch API for HTTP requests to backend

2. **Business Logic Layer (Backend):**
   - Express.js server handling API requests
   - Route handlers for different resource categories
   - Middleware for authentication and authorization
   - Utility functions for recommendations and email

3. **Data Layer (Database):**
   - MongoDB database for persistent storage
   - Mongoose ODM for schema definition and validation
   - Collections: users, watchlists, ratings, reviews

### 4.2 Technology Stack

**Backend Technologies:**
- **Node.js:** JavaScript runtime environment
- **Express.js:** Web application framework
- **MongoDB:** NoSQL database
- **Mongoose:** MongoDB object modeling
- **JWT (jsonwebtoken):** Authentication tokens
- **bcryptjs:** Password hashing
- **Nodemailer:** Email service
- **Axios:** HTTP client for external APIs
- **dotenv:** Environment variable management

**Frontend Technologies:**
- **HTML5:** Structure and semantic markup
- **CSS3:** Styling with modern features (gradients, animations)
- **JavaScript (ES6+):** Client-side logic and API integration
- **Fetch API:** HTTP requests to backend

**External Services:**
- **TMDb API:** Movie and TV show data source
- **Email Service:** Password reset functionality

### 4.3 Database Design

**User Model:**
- Fields: username, email, password (hashed), role (user/admin), avatar, createdAt, updatedAt
- Indexes: email (unique), username

**Watchlist Model:**
- Fields: userId (reference), contentId, contentType (movie/tv), title, posterPath, addedAt
- Indexes: userId, contentId + contentType (compound)

**Rating Model:**
- Fields: userId (reference), contentId, contentType, rating (0.5-5), createdAt
- Indexes: userId, contentId + contentType (compound)

**Review Model:**
- Fields: userId (reference), contentId, contentType, reviewText, isModerated (boolean), createdAt, updatedAt
- Indexes: userId, contentId + contentType (compound)

### 4.4 Recommendation Algorithm

**Step 1: Genre Analysis**
- Extract all genres from user's watchlist items
- Calculate frequency of each genre
- Normalize frequencies to create genre weights

**Step 2: Rating Weighted Preferences**
- Analyze user's ratings to identify highly-rated genres
- Apply additional weight to genres with high average ratings
- Combine with watchlist genre analysis

**Step 3: Content Fetching**
- Use weighted genre preferences to query TMDb API
- Fetch recommendations based on genres
- Fetch similar content to highly-rated items
- Fetch trending content as fallback for new users

**Step 4: Caching**
- Cache recommendation results for 1 hour
- Store cache keyed by userId
- Clear cache when user adds/removes from watchlist or rates content

### 4.5 API Design

**RESTful Principles:**
- Resource-based URLs (/api/users, /api/watchlist)
- HTTP methods (GET, POST, PUT, DELETE)
- Status codes (200, 201, 400, 401, 404, 500)
- JSON request/response format

**Endpoint Categories:**
- Authentication: `/api/auth/*` (6 endpoints)
- Users: `/api/users/*` (4 endpoints)
- Watchlist: `/api/watchlist/*` (4 endpoints)
- Ratings: `/api/ratings/*` (3 endpoints)
- Reviews: `/api/reviews/*` (4 endpoints)
- Recommendations: `/api/recommendations/*` (2 endpoints)
- Admin: `/api/admin/*` (8 endpoints)
- TMDb Proxy: `/api/tmdb/*` (3 endpoints)

**Total: 34 API Endpoints**

### 4.6 Security Implementation

**Authentication:**
- User registration with email and password validation
- Password hashing using bcrypt (10 salt rounds)
- JWT token generation upon successful login
- Tokens stored in httpOnly cookies (XSS protection)
- Token expiration: 7 days

**Authorization:**
- Middleware to verify JWT tokens
- Protected routes requiring authentication
- Admin middleware for role-based access control
- Route-level permission checking

**Data Protection:**
- Input validation and sanitization
- SQL injection prevention (NoSQL database)
- CORS configuration for cross-origin requests
- Environment variables for sensitive data (JWT_SECRET, API keys)
- Password reset tokens with expiration

### 4.7 Frontend Development Process

**Page Structure:**
1. **Authentication Pages:**
   - Login page with form validation
   - Signup page with real-time validation
   - Forgot password page
   - Reset password page

2. **Content Pages:**
   - Homepage with personalized recommendations
   - Content details page
   - Watchlist page
   - Profile page
   - Admin dashboard

**API Integration:**
- Centralized API client module (`api.js`)
- Error handling and user feedback (toast notifications)
- Automatic redirect on authentication errors
- Loading states and skeleton screens

**Responsive Design:**
- Mobile-first CSS approach
- Breakpoints: 480px, 768px, 1024px
- Flexible grid layouts
- Touch-friendly interface elements

### 4.8 Testing and Validation

**Unit Testing:**
- Test individual functions (recommendation algorithm, password hashing)
- Validate API endpoint responses
- Test authentication and authorization middleware

**Integration Testing:**
- Test complete user flows (signup → login → browse → rate)
- Test API integrations (TMDb API, email service)
- Test database operations (CRUD operations)

**User Acceptance Testing:**
- Test user interface functionality
- Validate responsive design across devices
- Test authentication flows
- Verify recommendation accuracy

### 4.9 Deployment Strategy

**Development Environment:**
- Local MongoDB instance or MongoDB Atlas (cloud)
- Environment variables in `.env` file
- Development server with nodemon (auto-restart)

**Production Considerations:**
- MongoDB Atlas for database (cloud)
- Environment variables in secure configuration
- HTTPS for secure cookie transmission
- Rate limiting for API endpoints
- Error logging and monitoring

---

## V. Work Planning (for next semester)

### Phase 1: Completion of Frontend Pages (Weeks 1-3)

**Week 1: Details Page Completion**
- Implement movie/TV details page with tabs (Overview, Cast, Reviews, Similar)
- Integrate rating component with star input
- Add review form with character counter
- Display user reviews with pagination
- Add watchlist button functionality
- Support for both movies and TV shows (seasons/episodes for TV)

**Week 2: Watchlist and Profile Pages**
- Create watchlist page with filter tabs (All, Movies, TV Shows)
- Implement sort functionality (Recent, Title, Rating)
- Add remove from watchlist functionality
- Create user profile page with sidebar and main content
- Implement profile editing form
- Add change password functionality
- Display user statistics (watchlist count, ratings count, reviews count)
- Show recent activity (ratings and reviews)

**Week 3: Admin Dashboard and Genre Page**
- Build admin dashboard UI with sidebar navigation
- Implement overview tab (stats cards, recent activity)
- Create user management tab (table with search, filters, actions)
- Build review moderation tab (table with flag/unflag, delete)
- Add analytics tab (charts for user growth, top content)
- Update genre page with Movie/TV toggle and new styling
- Create admin JavaScript module for helper functions

### Phase 2: Testing and Bug Fixes (Week 4)

**Comprehensive Testing:**
- Test all user flows end-to-end
- Verify API integrations
- Test responsive design on multiple devices
- Validate security features
- Performance testing (load times, API response times)
- Fix identified bugs and issues

**User Acceptance Testing:**
- Gather feedback from beta testers
- Identify UI/UX improvements
- Optimize user experience based on feedback

### Phase 3: Performance Optimization (Week 5)

**Backend Optimization:**
- Review and optimize database queries
- Implement additional caching strategies if needed
- Optimize recommendation algorithm performance
- Add database indexes for frequently queried fields

**Frontend Optimization:**
- Optimize image loading (lazy loading, compression)
- Minimize JavaScript bundle size
- Implement service worker for offline functionality (optional)
- Optimize CSS for faster rendering

### Phase 4: Documentation and Deployment (Week 6)

**Documentation:**
- Complete API documentation with examples
- Create user manual/guide
- Document deployment process
- Prepare presentation materials

**Deployment:**
- Set up production environment
- Configure production database (MongoDB Atlas)
- Set up production email service
- Deploy application to hosting platform (Heroku, Vercel, or AWS)
- Configure domain and SSL certificate
- Set up monitoring and error tracking

### Phase 5: Future Enhancements Planning (Remaining Weeks)

**Research and Planning:**
- Research social features (follow users, share watchlists)
- Plan mobile app development (React Native)
- Research ML improvements for recommendations
- Plan integration of video streaming capabilities
- Design social login integration (Google, Facebook)

**Prototype Development:**
- Build prototypes for high-priority enhancements
- Conduct user research for new features
- Create detailed specifications for future development

### Timeline Summary

| Week | Task | Deliverable |
|------|------|-------------|
| 1-3 | Complete Frontend Pages | All pages functional |
| 4 | Testing and Bug Fixes | Bug-free application |
| 5 | Performance Optimization | Optimized performance |
| 6 | Documentation and Deployment | Deployed application |
| 7+ | Future Enhancements Planning | Roadmap and prototypes |

---

## VI. Bibliography/References

### Books and Research Papers

1. Burke, R. (2002). "Hybrid Recommender Systems: Survey and Experiments." *User Modeling and User-Adapted Interaction*, 12(4), 331-370.

2. Chodorow, K., & Dirolf, M. (2013). *MongoDB: The Definitive Guide* (2nd ed.). O'Reilly Media.

3. Fowler, M. (2002). *Patterns of Enterprise Application Architecture*. Addison-Wesley Professional.

4. Frost, B. (2016). *Atomic Design*. Brad Frost.

5. Kifer, D., Ben-David, S., & Gehrke, J. (2004). "Detecting Change in Data Streams." *Proceedings of the 30th International Conference on Very Large Data Bases*.

6. Lops, P., de Gemmis, M., & Semeraro, G. (2011). "Content-based Recommender Systems: State of the Art and Trends." *Recommender Systems Handbook*, 73-105.

7. Marcotte, E. (2010). "Responsive Web Design." *A List Apart*, 306.

8. Megiddo, N., & Modha, D. S. (2003). "ARC: A Self-tuning, Low Overhead Replacement Cache." *FAST '03: Proceedings of the 2nd USENIX Conference on File and Storage Technologies*.

9. Richardson, L., & Ruby, S. (2007). *RESTful Web Services*. O'Reilly Media.

10. Sandhu, R. S., Coyne, E. J., Feinstein, H. L., & Youman, C. E. (1996). "Role-Based Access Control Models." *IEEE Computer*, 29(2), 38-47.

### Standards and Specifications

11. IETF. (2015). *RFC 7519: JSON Web Token (JWT)*. Internet Engineering Task Force.

12. IETF. (2015). *RFC 7231: Hypertext Transfer Protocol (HTTP/1.1): Semantics and Content*. Internet Engineering Task Force.

### Web Technologies Documentation

13. Node.js Documentation. Retrieved from https://nodejs.org/docs/

14. Express.js Documentation. Retrieved from https://expressjs.com/

15. MongoDB Documentation. Retrieved from https://docs.mongodb.com/

16. Mongoose Documentation. Retrieved from https://mongoosejs.com/docs/

17. The Movie Database (TMDb) API Documentation. Retrieved from https://developers.themoviedb.org/3

18. MDN Web Docs - JavaScript. Retrieved from https://developer.mozilla.org/en-US/docs/Web/JavaScript

19. MDN Web Docs - Fetch API. Retrieved from https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API

### Security Best Practices

20. Bonneau, J. (2012). "The Science of Guessing: Analyzing an Anonymized Corpus of 70 Million Passwords." *2012 IEEE Symposium on Security and Privacy*.

21. OWASP. (2021). *OWASP Top 10 - 2021: The Ten Most Critical Web Application Security Risks*. OWASP Foundation. Retrieved from https://owasp.org/www-project-top-ten/

### Design and User Experience

22. Nielsen, J. (1994). "Usability Engineering." Morgan Kaufmann.

23. Krug, S. (2014). *Don't Make Me Think: A Common Sense Approach to Web Usability* (3rd ed.). New Riders.

### Additional References

24. ECMA International. (2021). *ECMAScript 2021 Language Specification* (12th ed.). ECMA-262.

25. W3C. (2021). *HTML Living Standard*. World Wide Web Consortium. Retrieved from https://html.spec.whatwg.org/

26. W3C. (2021). *CSS Snapshot 2021*. World Wide Web Consortium. Retrieved from https://www.w3.org/TR/css-2021/

---

**End of Synopsis**

