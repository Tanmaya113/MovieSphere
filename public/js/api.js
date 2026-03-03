/**
 * MovieSphere API Client
 * Centralized API calls for both backend and TMDb
 */

// Configuration
// Use relative base so it works in dev (localhost) and production (same-origin)
const API_BASE_URL = '/api';
const TMDB_API_KEY = '25c9a50c497653afc9ac6df20433c5a8';
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

// ============================================================
// GLOBAL THEME MANAGER
// ============================================================
// Initialize theme early to prevent FOUC where possible
const savedTheme = localStorage.getItem('theme') || 'dark';
document.documentElement.setAttribute('data-theme', savedTheme);

document.addEventListener('DOMContentLoaded', () => {
    // Inject Theme Toggle Button if it doesn't exist
    if (!document.getElementById('themeToggleBtn')) {
        const btn = document.createElement('button');
        btn.id = 'themeToggleBtn';
        btn.className = 'theme-toggle-btn';
        btn.title = 'Toggle Theme';
        btn.innerHTML = savedTheme === 'light' ? '🌙' : '☀️';
        
        // Find best place to inject
        const searchContainer = document.querySelector('.search-container');
        const userSection = document.getElementById('userSection');
        
        if (searchContainer) {
            // Next to search container in header
            searchContainer.parentNode.insertBefore(btn, searchContainer);
            btn.style.marginRight = '15px';
        } else if (userSection) {
            // Next to user section
            userSection.parentNode.insertBefore(btn, userSection);
            btn.style.marginRight = '15px';
        } else {
            // Fallback for auth pages: fixed position top right
            btn.style.position = 'fixed';
            btn.style.top = '20px';
            btn.style.right = '20px';
            btn.style.zIndex = '1000';
            document.body.appendChild(btn);
        }

        // Toggle logic
        btn.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            btn.innerHTML = newTheme === 'light' ? '🌙' : '☀️';
            
            document.body.classList.add('theme-transitioning');
            setTimeout(() => document.body.classList.remove('theme-transitioning'), 300);
        });
    }
});

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * TMDb API call wrapper
 */
async function tmdbApiCall(endpoint, params = {}) {
  try {
    const queryParams = new URLSearchParams({ api_key: TMDB_API_KEY, ...params }).toString();
    const url = `${TMDB_BASE_URL}${endpoint}?${queryParams}`;

    const response = await fetch(url);
    
    const data = await response.json();
    
    if (!response.ok) {
      console.error('TMDb API Error:', data);
      throw new Error(data.status_message || data.message || 'Error fetching data from TMDb');
    }
    
    return data;
  } catch (error) {
    console.error('TMDb API Call Error:', error);
    throw error;
  }
}

/**
 * Generic API call wrapper with error handling
 */
async function apiCall(url, options = {}) {
  try {
    console.log(`API Call: ${url}`);
    // Ensure cookies (httpOnly JWT) are included and JSON headers are set by default
    const finalOptions = {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    };
    const response = await fetch(url, finalOptions);
    
    const data = await response.text(); // Read as text initially

    if (!response.ok) {
      console.error('API Error Response:', data); // Log the raw response
      let errorMessage = `Request failed with status ${response.status}`;
      try {
        const errorJson = JSON.parse(data);
        errorMessage = errorJson.message || errorMessage;
      } catch (e) {
        // If it's not JSON, use the raw text as the message
        errorMessage = data || errorMessage;
      }
      throw new Error(errorMessage);
    }

    try {
      return JSON.parse(data); // Try to parse as JSON if response was OK
    } catch (e) {
      throw new Error('Invalid JSON response from API');
    }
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
  if (!path) {
    // Return inline SVG placeholder
    return 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="500" height="750"%3E%3Crect fill="%23222" width="500" height="750"/%3E%3Ctext fill="%23666" font-family="sans-serif" font-size="24" x="50%25" y="50%25" text-anchor="middle" dominant-baseline="middle"%3ENo Image%3C/text%3E%3C/svg%3E';
  }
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
    async add(contentType, contentId, title, posterPath) {
        return apiCall(`${API_BASE_URL}/watchlist`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ contentId, contentType, title, posterPath }),
        });
    },

    async remove(contentType, contentId) {
        return apiCall(`${API_BASE_URL}/watchlist/${contentType}/${contentId}`, {
            method: 'DELETE',
        });
    },

    async getWatchlist() {
        const res = await apiCall(`${API_BASE_URL}/watchlist`);
        // Normalize to array for consumers
        return Array.isArray(res) ? res : (res && res.watchlist) || [];
    },

    async check(contentType, contentId) {
        return apiCall(`${API_BASE_URL}/watchlist/check/${contentType}/${contentId}`);
    },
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
  async create(contentType, contentId, reviewText) {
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

// TMDb API
const TMDbAPI = {
  // Expose the access token, base URL and image base URL for direct API calls

  BASE_URL: TMDB_BASE_URL,
  IMAGE_BASE: TMDB_IMAGE_BASE,
  tmdbApiCall: tmdbApiCall,
  
  /**
   * Get trending content
   */
  async getTrending(mediaType = 'all', timeWindow = 'week', page = 1) {
    try {
      const data = await tmdbApiCall(`/trending/${mediaType}/${timeWindow}`, { page });
      
      return data.results.map(item => {
        const type = item.media_type || mediaType;
        return normalizeContent(item, type);
      });
    } catch (error) {
      console.error('Error getting trending content:', error);
      return [];
    }
  },

  /**
   * Get content details
   */
  async getDetails(contentType, contentId) {
    const endpoint = contentType === 'movie' ? 'movie' : 'tv';
    try {
      const data = await tmdbApiCall(`/${endpoint}/${contentId}`, {
        append_to_response: 'credits,videos,recommendations,similar'
      });
      return normalizeContent(data, contentType);
    } catch (error) {
      console.error('Error getting content details:', error);
      return null;
    }
  },

  /**
   * Search content
   */
  async search(query, mediaType = 'multi') {
    const endpoint = mediaType === 'multi' ? 'multi' : (mediaType === 'movie' ? 'movie' : 'tv');
    try {
      const data = await tmdbApiCall(`/search/${endpoint}`, {
        query: query
      });

      return data.results.map(item => {
        const type = item.media_type || mediaType;
        if (type !== 'movie' && type !== 'tv') return null; // Skip person results
        return normalizeContent(item, type);
      }).filter(Boolean);
    } catch (error) {
      console.error('Error searching content:', error);
      return [];
    }
  },

  /**
   * Get recommendations from TMDb
   */
  async getRecommendations(contentType, contentId) {
    const endpoint = contentType === 'movie' ? 'movie' : 'tv';
    try {
      const data = await tmdbApiCall(`/${endpoint}/${contentId}/recommendations`);
      return data.results.map(item => normalizeContent(item, contentType));
    } catch (error) {
      console.error('Error getting recommendations:', error);
      return [];
    }
  },

  /**
   * Get similar content
   */
  async getSimilar(contentType, contentId) {
    const endpoint = contentType === 'movie' ? 'movie' : 'tv';
    try {
      const data = await tmdbApiCall(`/${endpoint}/${contentId}/similar`);
      return data.results.map(item => normalizeContent(item, contentType));
    } catch (error) {
      console.error('Error getting similar content:', error);
      return [];
    }
  },

  /**
   * Get genres
   */
  async getGenres(mediaType = 'movie') {
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    try {
      const data = await tmdbApiCall(`/genre/${endpoint}/list`);
      return data.genres;
    } catch (error) {
      console.error('Error getting genres:', error);
      return [];
    }
  },

  /**
   * Discover by genre
   */
  async discoverByGenre(mediaType, genreId, page = 1) {
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    try {
      const data = await tmdbApiCall(`/discover/${endpoint}`, {
        with_genres: genreId,
        page: page,
        sort_by: 'popularity.desc'
      });
      return data.results.map(item => normalizeContent(item, mediaType));
    } catch (error) {
      console.error('Error discovering by genre:', error);
      return [];
    }
  },

  /**
   * Get popular content
   */
  async getPopular(mediaType = 'movie', page = 1) {
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    try {
      const data = await tmdbApiCall(`/${endpoint}/popular`, { page: page });
      return data.results.map(item => normalizeContent(item, mediaType));
    } catch (error) {
      console.error('Error getting popular content:', error);
      return [];
    }
  }
};

/**
 * Discover movies with filters
 */
TMDbAPI.discoverMovies = async function(filters = {}) {
  const params = {
    sort_by: 'popularity.desc',
    page: filters.page || 1,
  };

  if (filters.genreId) params.with_genres = filters.genreId;
  if (filters.minRating) params['vote_average.gte'] = filters.minRating;
  if (filters.releaseFrom) params['primary_release_date.gte'] = filters.releaseFrom;
  if (filters.releaseTo) params['primary_release_date.lte'] = filters.releaseTo;
  if (filters.originCountry) params.with_origin_country = filters.originCountry;
  if (filters.language) params.with_original_language = filters.language;

  try {
    const data = await tmdbApiCall('/discover/movie', params);
    return data.results.map(item => normalizeContent(item, 'movie'));
  } catch (e) {
    console.error('Error discovering movies with filters:', e);
    return [];
  }
}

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
  },

  /**
   * Get all ratings
   */
  async getRatings(search = '', filter = 'all', sort = 'newest', page = 1) {
    const params = new URLSearchParams({ search, filter, sort, page });
    return apiCall(`${API_BASE_URL}/admin/ratings?${params}`);
  },

  /**
   * Delete rating
   */
  async deleteRating(ratingId) {
    return apiCall(`${API_BASE_URL}/admin/ratings/${ratingId}`, {
      method: 'DELETE'
    });
  },

  /**
   * Delete all ratings for content
   */
  async deleteContentRatings(contentType, contentId) {
    return apiCall(`${API_BASE_URL}/admin/ratings/content/${contentType}/${contentId}`, {
      method: 'DELETE'
    });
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

