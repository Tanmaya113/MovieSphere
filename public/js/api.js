/**
 * MovieSphere API Client
 * Centralized API calls for both backend and TMDb
 */

// Configuration
const API_BASE_URL = window.location.origin + '/api';
const TMDB_API_KEY = 'be5b75f680c7f0975e774df0a29c0cb6'; // Public key from existing code
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Generic API call wrapper with error handling
 */
async function apiCall(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      credentials: 'include', // Include cookies for authentication
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    const data = await response.json();

    if (!response.ok) {
      // Handle 401 Unauthorized
      if (response.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/signup')) {
        // Redirect to login for protected routes
        if (window.location.pathname !== '/login.html') {
          window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname);
        }
      }
      throw new Error(data.message || 'Request failed');
    }

    return data;
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
}

/**
 * Normalize TMDb content (movie or TV) to consistent format
 */
function normalizeContent(data, contentType) {
  return {
    id: data.id,
    title: contentType === 'movie' ? data.title : data.name,
    releaseDate: contentType === 'movie' ? data.release_date : data.first_air_date,
    posterPath: data.poster_path,
    backdropPath: data.backdrop_path,
    overview: data.overview,
    voteAverage: data.vote_average,
    voteCount: data.vote_count,
    contentType: contentType,
    genreIds: data.genre_ids || [],
    genres: data.genres || [],

    // TV-specific
    numberOfSeasons: contentType === 'tv' ? data.number_of_seasons : null,
    numberOfEpisodes: contentType === 'tv' ? data.number_of_episodes : null,

    // Movie-specific
    runtime: contentType === 'movie' ? data.runtime : null
  };
}

/**
 * Get TMDb image URL with appropriate size
 */
function getImageUrl(path, size = 'w500') {
  if (!path) return '/media/placeholder.jpg';
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

// ============================================================
// AUTHENTICATION API
// ============================================================

const AuthAPI = {
  /**
   * Sign up new user
   */
  async signup(username, email, password) {
    return apiCall(`${API_BASE_URL}/auth/signup`, {
      method: 'POST',
      body: JSON.stringify({ username, email, password })
    });
  },

  /**
   * Login user
   */
  async login(email, password) {
    return apiCall(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
  },

  /**
   * Logout user
   */
  async logout() {
    return apiCall(`${API_BASE_URL}/auth/logout`, {
      method: 'POST'
    });
  },

  /**
   * Get current user info
   */
  async getCurrentUser() {
    try {
      return await apiCall(`${API_BASE_URL}/auth/me`);
    } catch (error) {
      return null; // Not logged in
    }
  },

  /**
   * Send password reset email
   */
  async forgotPassword(email) {
    return apiCall(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  /**
   * Reset password with token
   */
  async resetPassword(token, newPassword) {
    return apiCall(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ token, newPassword })
    });
  }
};

// ============================================================
// USER API
// ============================================================

const UserAPI = {
  /**
   * Get user profile
   */
  async getProfile(userId) {
    return apiCall(`${API_BASE_URL}/users/${userId}`);
  },

  /**
   * Update user profile
   */
  async updateProfile(userId, data) {
    return apiCall(`${API_BASE_URL}/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  /**
   * Change password
   */
  async changePassword(userId, currentPassword, newPassword) {
    return apiCall(`${API_BASE_URL}/users/${userId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword })
    });
  },

  /**
   * Get user statistics
   */
  async getStats(userId) {
    return apiCall(`${API_BASE_URL}/users/${userId}/stats`);
  }
};

// ============================================================
// WATCHLIST API
// ============================================================

const WatchlistAPI = {
  /**
   * Add to watchlist
   */
  async add(contentId, contentType, title, posterPath) {
    return apiCall(`${API_BASE_URL}/watchlist`, {
      method: 'POST',
      body: JSON.stringify({ contentId, contentType, title, posterPath })
    });
  },

  /**
   * Get user's watchlist
   */
  async get(type = 'all', sort = 'recent') {
    const params = new URLSearchParams({ type, sort });
    return apiCall(`${API_BASE_URL}/watchlist?${params}`);
  },

  /**
   * Check if content is in watchlist
   */
  async check(contentType, contentId) {
    return apiCall(`${API_BASE_URL}/watchlist/check/${contentType}/${contentId}`);
  },

  /**
   * Remove from watchlist
   */
  async remove(contentType, contentId) {
    return apiCall(`${API_BASE_URL}/watchlist/${contentType}/${contentId}`, {
      method: 'DELETE'
    });
  }
};

// ============================================================
// RATINGS API
// ============================================================

const RatingsAPI = {
  /**
   * Submit or update rating
   */
  async rate(contentId, contentType, rating) {
    return apiCall(`${API_BASE_URL}/ratings`, {
      method: 'POST',
      body: JSON.stringify({ contentId, contentType, rating })
    });
  },

  /**
   * Get ratings for content
   */
  async get(contentType, contentId) {
    return apiCall(`${API_BASE_URL}/ratings/${contentType}/${contentId}`);
  },

  /**
   * Delete rating
   */
  async delete(contentType, contentId) {
    return apiCall(`${API_BASE_URL}/ratings/${contentType}/${contentId}`, {
      method: 'DELETE'
    });
  }
};

// ============================================================
// REVIEWS API
// ============================================================

const ReviewsAPI = {
  /**
   * Submit review
   */
  async create(contentId, contentType, reviewText) {
    return apiCall(`${API_BASE_URL}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ contentId, contentType, reviewText })
    });
  },

  /**
   * Get reviews for content
   */
  async get(contentType, contentId, sort = 'recent', page = 1) {
    const params = new URLSearchParams({ sort, page });
    return apiCall(`${API_BASE_URL}/reviews/${contentType}/${contentId}?${params}`);
  },

  /**
   * Update review
   */
  async update(reviewId, reviewText) {
    return apiCall(`${API_BASE_URL}/reviews/${reviewId}`, {
      method: 'PUT',
      body: JSON.stringify({ reviewText })
    });
  },

  /**
   * Delete review
   */
  async delete(reviewId) {
    return apiCall(`${API_BASE_URL}/reviews/${reviewId}`, {
      method: 'DELETE'
    });
  }
};

// ============================================================
// RECOMMENDATIONS API
// ============================================================

const RecommendationsAPI = {
  /**
   * Get personalized recommendations
   */
  async get(limit = 12) {
    return apiCall(`${API_BASE_URL}/recommendations?limit=${limit}`);
  },

  /**
   * Clear recommendation cache
   */
  async clearCache() {
    return apiCall(`${API_BASE_URL}/recommendations/cache`, {
      method: 'DELETE'
    });
  }
};

// ============================================================
// TMDB API
// ============================================================

const TMDbAPI = {
  /**
   * Get trending content
   */
  async getTrending(mediaType = 'all', timeWindow = 'week') {
    const response = await fetch(
      `${TMDB_BASE_URL}/trending/${mediaType}/${timeWindow}?api_key=${TMDB_API_KEY}`
    );
    const data = await response.json();

    return data.results.map(item => {
      const type = item.media_type || mediaType;
      return normalizeContent(item, type);
    });
  },

  /**
   * Get content details
   */
  async getDetails(contentType, contentId) {
    const endpoint = contentType === 'movie' ? 'movie' : 'tv';
    const response = await fetch(
      `${TMDB_BASE_URL}/${endpoint}/${contentId}?api_key=${TMDB_API_KEY}&append_to_response=credits,videos,recommendations,similar`
    );
    const data = await response.json();
    return normalizeContent(data, contentType);
  },

  /**
   * Search content
   */
  async search(query, mediaType = 'multi') {
    const endpoint = mediaType === 'multi' ? 'multi' : (mediaType === 'movie' ? 'movie' : 'tv');
    const response = await fetch(
      `${TMDB_BASE_URL}/search/${endpoint}?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`
    );
    const data = await response.json();

    return data.results.map(item => {
      const type = item.media_type || mediaType;
      if (type !== 'movie' && type !== 'tv') return null; // Skip person results
      return normalizeContent(item, type);
    }).filter(Boolean);
  },

  /**
   * Get recommendations from TMDb
   */
  async getRecommendations(contentType, contentId) {
    const endpoint = contentType === 'movie' ? 'movie' : 'tv';
    const response = await fetch(
      `${TMDB_BASE_URL}/${endpoint}/${contentId}/recommendations?api_key=${TMDB_API_KEY}`
    );
    const data = await response.json();
    return data.results.map(item => normalizeContent(item, contentType));
  },

  /**
   * Get similar content
   */
  async getSimilar(contentType, contentId) {
    const endpoint = contentType === 'movie' ? 'movie' : 'tv';
    const response = await fetch(
      `${TMDB_BASE_URL}/${endpoint}/${contentId}/similar?api_key=${TMDB_API_KEY}`
    );
    const data = await response.json();
    return data.results.map(item => normalizeContent(item, contentType));
  },

  /**
   * Get genres
   */
  async getGenres(mediaType = 'movie') {
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    const response = await fetch(
      `${TMDB_BASE_URL}/genre/${endpoint}/list?api_key=${TMDB_API_KEY}`
    );
    const data = await response.json();
    return data.genres;
  },

  /**
   * Discover by genre
   */
  async discoverByGenre(mediaType, genreId, page = 1) {
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    const response = await fetch(
      `${TMDB_BASE_URL}/discover/${endpoint}?api_key=${TMDB_API_KEY}&with_genres=${genreId}&page=${page}&sort_by=popularity.desc`
    );
    const data = await response.json();
    return data.results.map(item => normalizeContent(item, mediaType));
  },

  /**
   * Get popular content
   */
  async getPopular(mediaType = 'movie', page = 1) {
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    const response = await fetch(
      `${TMDB_BASE_URL}/${endpoint}/popular?api_key=${TMDB_API_KEY}&page=${page}`
    );
    const data = await response.json();
    return data.results.map(item => normalizeContent(item, mediaType));
  }
};

// ============================================================
// ADMIN API
// ============================================================

const AdminAPI = {
  /**
   * Get dashboard stats
   */
  async getStats() {
    return apiCall(`${API_BASE_URL}/admin/stats`);
  },

  /**
   * Get all users
   */
  async getUsers(search = '', filter = 'all', sort = 'newest', page = 1) {
    const params = new URLSearchParams({ search, filter, sort, page });
    return apiCall(`${API_BASE_URL}/admin/users?${params}`);
  },

  /**
   * Change user role
   */
  async changeUserRole(userId, role) {
    return apiCall(`${API_BASE_URL}/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role })
    });
  },

  /**
   * Delete user
   */
  async deleteUser(userId) {
    return apiCall(`${API_BASE_URL}/admin/users/${userId}`, {
      method: 'DELETE'
    });
  },

  /**
   * Get all reviews
   */
  async getReviews(search = '', filter = 'all', sort = 'newest', page = 1) {
    const params = new URLSearchParams({ search, filter, sort, page });
    return apiCall(`${API_BASE_URL}/admin/reviews?${params}`);
  },

  /**
   * Moderate review (flag/unflag)
   */
  async moderateReview(reviewId, isModerated) {
    return apiCall(`${API_BASE_URL}/admin/reviews/${reviewId}/moderate`, {
      method: 'PUT',
      body: JSON.stringify({ isModerated })
    });
  },

  /**
   * Get user growth analytics
   */
  async getUserGrowth(range = '30') {
    return apiCall(`${API_BASE_URL}/admin/analytics/user-growth?range=${range}`);
  },

  /**
   * Get top content analytics
   */
  async getTopContent(metric = 'watchlist') {
    return apiCall(`${API_BASE_URL}/admin/analytics/top-content?metric=${metric}`);
  },

  /**
   * Get user stats analytics
   */
  async getUserStats() {
    return apiCall(`${API_BASE_URL}/admin/analytics/user-stats`);
  }
};

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

/**
 * Show toast notification
 */
function showToast(message, type = 'info') {
  // Create toast element
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;

  // Add to body
  document.body.appendChild(toast);

  // Trigger animation
  setTimeout(() => toast.classList.add('show'), 10);

  // Remove after 3 seconds
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

/**
 * Check if user is logged in
 */
async function isLoggedIn() {
  const user = await AuthAPI.getCurrentUser();
  return user !== null;
}

// Export APIs
window.API = {
  Auth: AuthAPI,
  User: UserAPI,
  Watchlist: WatchlistAPI,
  Ratings: RatingsAPI,
  Reviews: ReviewsAPI,
  Recommendations: RecommendationsAPI,
  TMDb: TMDbAPI,
  Admin: AdminAPI,

  // Utilities
  getImageUrl,
  showToast,
  isLoggedIn,
  normalizeContent
};
