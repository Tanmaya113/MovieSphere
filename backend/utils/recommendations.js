const Watchlist = require('../models/Watchlist');
const Rating = require('../models/Rating');

/**
 * Generate personalized recommendations for a user
 * Based on their watchlist and ratings
 *
 * @param {string} userId - User's MongoDB ID
 * @param {number} limit - Number of recommendations to return (default 12)
 * @returns {Promise<Array>} Array of recommendation objects with TMDb data
 */
const generateUserRecommendations = async (userId, limit = 12) => {
  try {
    const TMDB_API_KEY = process.env.TMDB_API_KEY;
    const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

    // Step 1: Get user's watchlist
    const watchlist = await Watchlist.find({ userId }).lean();

    // Step 2: Get user's ratings (focus on highly rated items)
    const ratings = await Rating.find({ userId }).lean();
    const highlyRated = ratings.filter(r => r.rating >= 4.0);

    // If user has no watchlist or ratings, return trending content (fallback)
    if (watchlist.length === 0 && ratings.length === 0) {
      return await getFallbackRecommendations(limit);
    }

    // Step 3: Analyze genre preferences
    const genreWeights = {};
    const contentIdsToExclude = new Set();

    // Add watchlist items to exclusion set
    watchlist.forEach(item => {
      contentIdsToExclude.add(`${item.contentType}_${item.contentId}`);
    });

    // Add rated items to exclusion set
    ratings.forEach(item => {
      contentIdsToExclude.add(`${item.contentType}_${item.contentId}`);
    });

    // Collect content IDs to fetch genres
    const contentToAnalyze = [];

    // Add highly rated content (priority)
    highlyRated.forEach(item => {
      contentToAnalyze.push({
        id: item.contentId,
        type: item.contentType,
        weight: item.rating // Weight by rating
      });
    });

    // Add watchlist content (lower priority)
    watchlist.forEach(item => {
      contentToAnalyze.push({
        id: item.contentId,
        type: item.contentType,
        weight: 2 // Default weight for watchlist items
      });
    });

    // Fetch genres for user's content and build genre weights
    for (const content of contentToAnalyze.slice(0, 10)) { // Limit to top 10 for performance
      try {
        const endpoint = content.type === 'movie' ? 'movie' : 'tv';
        const response = await fetch(
          `${TMDB_BASE_URL}/${endpoint}/${content.id}?api_key=${TMDB_API_KEY}`
        );
        const data = await response.json();

        if (data.genres) {
          data.genres.forEach(genre => {
            genreWeights[genre.id] = (genreWeights[genre.id] || 0) + content.weight;
          });
        }
      } catch (error) {
        console.error(`Error fetching genres for ${content.type} ${content.id}:`, error);
      }
    }

    // Get top 3 genres
    const topGenres = Object.entries(genreWeights)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(entry => entry[0]);

    // Step 4: Fetch similar and recommended content from TMDb
    const recommendations = [];
    const seenIds = new Set();

    // Get recommendations from top-rated items (up to 3)
    for (const item of highlyRated.slice(0, 3)) {
      try {
        const endpoint = item.contentType === 'movie' ? 'movie' : 'tv';

        // Get recommendations
        const recResponse = await fetch(
          `${TMDB_BASE_URL}/${endpoint}/${item.contentId}/recommendations?api_key=${TMDB_API_KEY}&page=1`
        );
        const recData = await recResponse.json();

        if (recData.results) {
          recData.results.forEach(result => {
            const key = `${item.contentType}_${result.id}`;
            if (!contentIdsToExclude.has(key) && !seenIds.has(key)) {
              seenIds.add(key);
              recommendations.push({
                ...normalizeContent(result, item.contentType),
                score: 10 + (result.vote_average || 0) // Base score for recommendations
              });
            }
          });
        }

        // Get similar content
        const simResponse = await fetch(
          `${TMDB_BASE_URL}/${endpoint}/${item.contentId}/similar?api_key=${TMDB_API_KEY}&page=1`
        );
        const simData = await simResponse.json();

        if (simData.results) {
          simData.results.forEach(result => {
            const key = `${item.contentType}_${result.id}`;
            if (!contentIdsToExclude.has(key) && !seenIds.has(key)) {
              seenIds.add(key);
              recommendations.push({
                ...normalizeContent(result, item.contentType),
                score: 8 + (result.vote_average || 0) // Lower score for similar
              });
            }
          });
        }
      } catch (error) {
        console.error(`Error fetching recommendations for ${item.contentType} ${item.contentId}:`, error);
      }
    }

    // Step 5: Fetch content by preferred genres
    for (const genreId of topGenres) {
      try {
        // Fetch movies with this genre
        const movieResponse = await fetch(
          `${TMDB_BASE_URL}/discover/movie?api_key=${TMDB_API_KEY}&with_genres=${genreId}&sort_by=vote_average.desc&vote_count.gte=100&page=1`
        );
        const movieData = await movieResponse.json();

        if (movieData.results) {
          movieData.results.slice(0, 5).forEach(result => {
            const key = `movie_${result.id}`;
            if (!contentIdsToExclude.has(key) && !seenIds.has(key)) {
              seenIds.add(key);
              recommendations.push({
                ...normalizeContent(result, 'movie'),
                score: 6 + (result.vote_average || 0)
              });
            }
          });
        }

        // Fetch TV shows with this genre
        const tvResponse = await fetch(
          `${TMDB_BASE_URL}/discover/tv?api_key=${TMDB_API_KEY}&with_genres=${genreId}&sort_by=vote_average.desc&vote_count.gte=100&page=1`
        );
        const tvData = await tvResponse.json();

        if (tvData.results) {
          tvData.results.slice(0, 5).forEach(result => {
            const key = `tv_${result.id}`;
            if (!contentIdsToExclude.has(key) && !seenIds.has(key)) {
              seenIds.add(key);
              recommendations.push({
                ...normalizeContent(result, 'tv'),
                score: 6 + (result.vote_average || 0)
              });
            }
          });
        }
      } catch (error) {
        console.error(`Error fetching content for genre ${genreId}:`, error);
      }
    }

    // Step 6: Score and sort recommendations
    recommendations.forEach(rec => {
      // Bonus for matching multiple preferred genres
      if (rec.genre_ids) {
        const matchingGenres = rec.genre_ids.filter(id => topGenres.includes(id.toString()));
        rec.score += matchingGenres.length * 2;
      }
    });

    // Sort by score descending
    recommendations.sort((a, b) => b.score - a.score);

    // Step 7: Return top results
    return recommendations.slice(0, limit);

  } catch (error) {
    console.error('Error generating recommendations:', error);
    // Return fallback on error
    return await getFallbackRecommendations(limit);
  }
};

/**
 * Get fallback recommendations (trending content)
 * Used when user has no watchlist/ratings or on error
 */
const getFallbackRecommendations = async (limit = 12) => {
  try {
    const TMDB_API_KEY = process.env.TMDB_API_KEY;
    const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

    const recommendations = [];

    // Fetch trending movies
    const movieResponse = await fetch(
      `${TMDB_BASE_URL}/trending/movie/week?api_key=${TMDB_API_KEY}`
    );
    const movieData = await movieResponse.json();

    if (movieData.results) {
      movieData.results.slice(0, limit / 2).forEach(result => {
        recommendations.push(normalizeContent(result, 'movie'));
      });
    }

    // Fetch trending TV shows
    const tvResponse = await fetch(
      `${TMDB_BASE_URL}/trending/tv/week?api_key=${TMDB_API_KEY}`
    );
    const tvData = await tvResponse.json();

    if (tvData.results) {
      tvData.results.slice(0, limit / 2).forEach(result => {
        recommendations.push(normalizeContent(result, 'tv'));
      });
    }

    // Mix and return
    return recommendations.slice(0, limit);

  } catch (error) {
    console.error('Error fetching fallback recommendations:', error);
    return [];
  }
};

/**
 * Normalize TMDb response to consistent format
 * Handles differences between movie and TV show data structures
 */
const normalizeContent = (data, contentType) => {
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
    genre_ids: data.genre_ids,

    // TV-specific fields
    numberOfSeasons: contentType === 'tv' ? data.number_of_seasons : null,
    numberOfEpisodes: contentType === 'tv' ? data.number_of_episodes : null,

    // Movie-specific fields
    runtime: contentType === 'movie' ? data.runtime : null
  };
};

module.exports = { generateUserRecommendations };
