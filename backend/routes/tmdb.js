const express = require('express');
const fetch = require('node-fetch');
const router = express.Router();

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_ACCESS_TOKEN = process.env.TMDB_ACCESS_TOKEN;
const TMDB_BASE_URL = process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3';

if (!TMDB_ACCESS_TOKEN && !TMDB_API_KEY) {
  console.warn('TMDB credentials are not set. Please set TMDB_ACCESS_TOKEN or TMDB_API_KEY in environment.');
}

// Fetch with timeout and retry functionality
const fetchWithRetry = async (url, options, retries = 3, timeout = 120000) => {
  // Add timeout to fetch options
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  const fetchOptions = {
    ...options,
    signal: controller.signal
  };
  
  let lastError;
  
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, fetchOptions);
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      lastError = error;
      console.log(`Attempt ${i + 1} failed for ${url}. Retrying...`);
      // Wait before retrying (exponential backoff)
      if (i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, i)));
      }
    }
  }
  
  throw lastError;
};

/**
 * @route   GET /api/tmdb/trending/:mediaType/:timeWindow
 * @desc    Get trending content from TMDb
 * @access  Public
 */
router.get('/trending/:mediaType/:timeWindow', async (req, res) => {
  try {
    const { mediaType, timeWindow } = req.params;
    const url = `${TMDB_BASE_URL}/trending/${mediaType}/${timeWindow}`;
    
    // Use fetchWithRetry instead of fetch directly
    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.status_message || 'TMDb API error');
    }
    
    res.json({
      success: true,
      data: data.results
    });
  } catch (error) {
    console.error('TMDb trending error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching trending content'
    });
  }
});

/**
 * @route   GET /api/tmdb/movie/:id
 * @desc    Get movie details from TMDb
 * @access  Public
 */
router.get('/movie/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const url = `${TMDB_BASE_URL}/movie/${id}?append_to_response=credits,videos,recommendations,similar`;
    
    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();
    
    if (!response.ok) {
      console.error(`TMDb API error for movie ${id}: ${response.status} - ${data.status_message || data.message}`);
      throw new Error(data.status_message || data.message || 'TMDb API error');
    }
    
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('TMDb movie details error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching movie details'
    });
  }
});

/**
 * @route   GET /api/tmdb/tv/:id
 * @desc    Get TV show details from TMDb
 * @access  Public
 */
router.get('/tv/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const url = `${TMDB_BASE_URL}/tv/${id}?append_to_response=credits,videos,recommendations,similar`;
    
    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'TMDb API error');
    }
    
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('TMDb TV details error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching TV show details'
    });
  }
});

/**
 * @route   GET /api/tmdb/search
 * @desc    Search content on TMDb
 * @access  Public
 */
router.get('/search', async (req, res) => {
  try {
    const { query, mediaType = 'multi' } = req.query;
    
    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Query parameter is required'
      });
    }
    
    const endpoint = mediaType === 'multi' ? 'multi' : (mediaType === 'movie' ? 'movie' : 'tv');
    const url = `${TMDB_BASE_URL}/search/${endpoint}?query=${encodeURIComponent(query)}`;
    
    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'TMDb API error');
    }
    
    res.json({
      success: true,
      data: data.results
    });
  } catch (error) {
    console.error('TMDb search error:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching content'
    });
  }
});

/**
 * @route   GET /api/tmdb/genres/:mediaType
 * @desc    Get genres from TMDb
 * @access  Public
 */
/**
 * @route   GET /api/tmdb/movie/popular
 * @desc    Get popular movies from TMDb
 * @access  Public
 */
router.get('/movie/popular', async (req, res) => {
  try {
    const { page = 1 } = req.query;
    const url = `${TMDB_BASE_URL}/movie/popular?page=${page}`;

    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'TMDb API error');
    }

    res.json({
      success: true,
      data: data.results,
      page: data.page,
      totalPages: data.total_pages
    });
  } catch (error) {
    console.error('TMDb popular movies error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching popular movies'
    });
  }
});

/**
 * @route   GET /api/tmdb/tv/popular
 * @desc    Get popular TV shows from TMDb
 * @access  Public
 */
router.get('/tv/popular', async (req, res) => {
  try {
    const { page = 1 } = req.query;
    const url = `${TMDB_BASE_URL}/tv/popular?page=${page}`;

    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'TMDb API error');
    }

    res.json({
      success: true,
      data: data.results,
      page: data.page,
      totalPages: data.total_pages
    });
  } catch (error) {
    console.error('TMDb popular TV shows error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching popular TV shows'
    });
  }
});

/**
 * @route   GET /api/tmdb/trending/all/week
 * @desc    Get trending content for all media types for the week
 * @access  Public
 */
router.get('/trending/all/week', async (req, res) => {
  try {
    const { page = 1 } = req.query;
    const url = `${TMDB_BASE_URL}/trending/all/week?page=${page}`;

    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'TMDb API error');
    }

    res.json({
      success: true,
      data: data.results,
      page: data.page,
      totalPages: data.total_pages
    });
  } catch (error) {
    console.error('TMDb trending all week error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching trending content for all media types'
    });
  }
});

router.get('/genres/:mediaType', async (req, res) => {
  try {
    const { mediaType } = req.params;
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    const url = `${TMDB_BASE_URL}/genre/${endpoint}/list`;
    
    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'TMDb API error');
    }
    
    res.json({
      success: true,
      data: data.genres
    });
  } catch (error) {
    console.error('TMDb genres error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching genres'
    });
  }
});

/**
 * @route   GET /api/tmdb/discover/:mediaType
 * @desc    Discover content by genre
 * @access  Public
 */
router.get('/discover/:mediaType', async (req, res) => {
  try {
    const { mediaType } = req.params;
    const { genreId, page = 1 } = req.query;
    
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    let url = `${TMDB_BASE_URL}/discover/${endpoint}?page=${page}&sort_by=popularity.desc`;
    
    if (genreId) {
      url += `&with_genres=${genreId}`;
    }
    
    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const errorText = await response.text();
      console.error('TMDb API non-JSON response:', errorText);
      throw new Error('TMDb API returned non-JSON response');
    }
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'TMDb API error');
    }
    
    res.json({
      success: true,
      data: data.results
    });
  } catch (error) {
    console.error('TMDb discover error:', error);
    res.status(500).json({
      success: false,
      message: 'Error discovering content'
    });
  }
});

/**
 * @route   GET /api/tmdb/popular/:mediaType
 * @desc    Get popular content from TMDb
 * @access  Public
 */
router.get('/popular/:mediaType', async (req, res) => {
  try {
    const { mediaType } = req.params;
    const { page = 1 } = req.query;
    
    const endpoint = mediaType === 'movie' ? 'movie' : 'tv';
    const url = `${TMDB_BASE_URL}/${endpoint}/popular?page=${page}`;
    
    const response = await fetchWithRetry(url, {
      headers: {
        'Authorization': `Bearer ${TMDB_ACCESS_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'TMDb API error');
    }
    
    res.json({
      success: true,
      data: data.results
    });
  } catch (error) {
    console.error('TMDb popular error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching popular content'
    });
  }
});

module.exports = router;

