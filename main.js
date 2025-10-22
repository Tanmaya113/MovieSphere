// ============================================================================
// IMPORTS
// ============================================================================
import { initAuthStateListener, getCurrentUser, handleLogout } from './auth.js';

// ============================================================================
// API CONFIGURATION
// ============================================================================
const API_KEY = '58c6e0f50e114a9ed31c9e0a5865f12c'; // Replace with your TMDb API key
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

// ============================================================================
// UPDATE UI BASED ON AUTH STATE
// ============================================================================
function updateUIForAuthState(user) {
    const authLink = document.getElementById('authLink');
    const watchlistLink = document.getElementById('watchlistLink');
    const userMenu = document.getElementById('userMenu');
    const userName = document.getElementById('userName');
    const logoutBtn = document.getElementById('logoutBtn');

    if (user) {
        // User is signed in
        if (authLink) authLink.style.display = 'none';
        if (watchlistLink) watchlistLink.style.display = 'inline';
        if (userMenu) userMenu.style.display = 'flex';
        if (userName) userName.textContent = user.displayName || 'User';

        // Setup logout button (only once)
        if (logoutBtn && !logoutBtn.hasAttribute('data-listener-added')) {
            logoutBtn.setAttribute('data-listener-added', 'true');
            logoutBtn.addEventListener('click', async () => {
                const result = await handleLogout();
                if (result.success) {
                    window.location.reload();
                } else {
                    alert('Logout failed. Please try again.');
                }
            });
        }

        console.log('UI updated for authenticated user:', user.displayName);
    } else {
        // User is signed out
        if (authLink) authLink.style.display = 'inline';
        if (watchlistLink) watchlistLink.style.display = 'none';
        if (userMenu) userMenu.style.display = 'none';

        console.log('UI updated for logged out state');
    }
}

// ============================================================================
// MAIN APP INITIALIZATION
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    // Initialize auth state listener first
    initAuthStateListener((user) => {
        updateUIForAuthState(user);
    });

    // Highlight active navigation link
    const navLinks = document.querySelectorAll('nav a');
    if (navLinks.length > 0) {
        navLinks.forEach(link => {
            if (link.href === window.location.href) {
                link.classList.add('active');
            }
        });
    }

    // Fetch and populate top picks for index.html
    const topPicksSections = document.querySelectorAll('.top-picks');
    if (topPicksSections.length > 0) {
        topPicksSections.forEach(section => {
            const isGenresPage = section.closest('main').querySelector('.hero h2').textContent === 'Explore by Genre';
            const container = isGenresPage ? section.querySelector('.genres-grid') : section.querySelector('.movies-masonry');
            if (container) {
                const endpoint = isGenresPage ? `${BASE_URL}/genre/movie/list?api_key=${API_KEY}` : `${BASE_URL}/trending/movie/week?api_key=${API_KEY}`;
                fetch(endpoint)
                    .then(response => {
                        if (!response.ok) throw new Error('Network response was not okay');
                        return response.json();
                    })
                    .then(data => {
                        if (isGenresPage) {
                            const genresGrid = document.getElementById('genresGrid');
                            fetch(`${BASE_URL}/genre/movie/list?api_key=${API_KEY}`)
                                .then(response => response.json())
                                .then(genresData => {
                                    const genres = genresData.genres.slice(0, 6); // Limit to 6 genres
                                    genres.forEach(genre => {
                                        fetch(`${BASE_URL}/discover/movie?api_key=${API_KEY}&with_genres=${genre.id}&sort_by=popularity.desc`)
                                            .then(response => response.json())
                                            .then(movieData => {
                                                const randomMovie = movieData.results[Math.floor(Math.random() * movieData.results.length)];
                                                const posterPath = randomMovie.poster_path ? `${IMAGE_BASE_URL}${randomMovie.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                                                const genreCard = document.createElement('div');
                                                genreCard.className = 'genre-card';
                                                genreCard.setAttribute('data-genre-id', genre.id);
                                                genreCard.innerHTML = `
                                                    <div class="genre-poster" style="background-image: url(${posterPath});"></div>
                                                    <h4>${genre.name}</h4>
                                                `;
                                                genresGrid.appendChild(genreCard);
                                            })
                                            .catch(err => console.error(`Error fetching movies for genre preview ${genre.name}:`, err));
                                    });

                                    // Add click event to genre cards
                                    genresGrid.addEventListener('click', (event) => {
                                        const genreCard = event.target.closest('.genre-card');
                                        if (genreCard) {
                                            const genreId = genreCard.getAttribute('data-genre-id');
                                            displayGenreMovies(genreId);
                                        }
                                    });
                                })
                                .catch(error => console.error('Error fetching genres:', error));
                        } else {
                            data.results.slice(0, 12).forEach(movie => {
                                const movieCard = document.createElement('div');
                                movieCard.className = 'movie-card';
                                movieCard.setAttribute('data-movie-id', movie.id);
                                const posterPath = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                                movieCard.innerHTML = `
                                    <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                                    <h4>${movie.title}</h4>
                                    <span class="rating">★ ${movie.vote_average.toFixed(1)}</span>
                                `;
                                container.appendChild(movieCard);
                            });
                        }
                    })
                    .catch(error => console.error('Error fetching data:', error));
            }
        });
    }

    // Function to fetch fallback movies from popular genres
    async function fetchFallbackMovies(count, excludeIds) {
        try {
            const fallbackGenres = [28, 12, 35]; // Action, Adventure, Comedy
            const genreString = fallbackGenres.join(',');
            const response = await fetch(`${BASE_URL}/discover/movie?api_key=${API_KEY}&with_genres=${genreString}&sort_by=popularity.desc&page=1`);
            
            if (!response.ok) throw new Error('Fallback fetch failed');
            
            const data = await response.json();
            const filtered = data.results.filter(movie => !excludeIds.includes(movie.id));
            return filtered.slice(0, count);
        } catch (error) {
            console.error('Error fetching fallback movies:', error);
            return [];
        }
    }

    // Function to fetch and display recommendations
    async function fetchRecommendations() {
        const recommendationsContainer = document.getElementById('recommendations-container');
        
        // Return early if not on homepage
        if (!recommendationsContainer) return;

        try {
            // Step 1: Display skeleton loading state
            recommendationsContainer.innerHTML = '';
            for (let i = 0; i < 12; i++) {
                const skeletonCard = document.createElement('div');
                skeletonCard.className = 'movie-card skeleton';
                skeletonCard.innerHTML = `
                    <div class="skeleton-poster"></div>
                    <div class="skeleton-title"></div>
                    <div class="skeleton-rating"></div>
                `;
                recommendationsContainer.appendChild(skeletonCard);
            }

            // Step 2: Fetch trending movies to use as seeds
            const trendingResponse = await fetch(`${BASE_URL}/trending/movie/week?api_key=${API_KEY}`);
            if (!trendingResponse.ok) throw new Error('Failed to fetch trending movies');
            
            const trendingData = await trendingResponse.json();
            const seedMovieIds = trendingData.results.slice(0, 3).map(m => m.id);
            const allTrendingIds = trendingData.results.slice(0, 12).map(m => m.id);

            // Step 3: Fetch recommendations and similar movies for each seed
            const fetchPromises = [];
            seedMovieIds.forEach(movieId => {
                fetchPromises.push(
                    fetch(`${BASE_URL}/movie/${movieId}/recommendations?api_key=${API_KEY}`).then(r => r.json())
                );
                fetchPromises.push(
                    fetch(`${BASE_URL}/movie/${movieId}/similar?api_key=${API_KEY}`).then(r => r.json())
                );
            });

            const allResponses = await Promise.all(fetchPromises);

            // Step 4: Combine and process results
            let allMovies = [];
            allResponses.forEach(response => {
                if (response.results) {
                    allMovies = allMovies.concat(response.results);
                }
            });

            // Deduplicate by movie ID
            const uniqueMovies = [];
            const seenIds = new Set();
            allMovies.forEach(movie => {
                if (!seenIds.has(movie.id)) {
                    seenIds.add(movie.id);
                    uniqueMovies.push(movie);
                }
            });

            // Filter out trending movies
            const filteredMovies = uniqueMovies.filter(movie => !allTrendingIds.includes(movie.id));

            // Get first 12 recommendations
            let finalRecommendations = filteredMovies.slice(0, 12);

            // Step 5: Fallback if insufficient results
            if (finalRecommendations.length < 12) {
                const needed = 12 - finalRecommendations.length;
                const excludeIds = [...allTrendingIds, ...finalRecommendations.map(m => m.id)];
                const fallbackMovies = await fetchFallbackMovies(needed, excludeIds);
                finalRecommendations = finalRecommendations.concat(fallbackMovies);
            }

            // Step 6: Display recommendations
            recommendationsContainer.innerHTML = '';
            finalRecommendations.forEach(movie => {
                const movieCard = document.createElement('div');
                movieCard.className = 'movie-card';
                movieCard.setAttribute('data-movie-id', movie.id);
                const posterPath = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
                movieCard.innerHTML = `
                    <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                    <h4>${movie.title}</h4>
                    <span class="rating">★ ${rating}</span>
                `;
                recommendationsContainer.appendChild(movieCard);
            });

        } catch (error) {
            console.error('Error fetching recommendations:', error);
            
            // Fallback on error
            try {
                const fallbackMovies = await fetchFallbackMovies(12, []);
                recommendationsContainer.innerHTML = '';
                
                if (fallbackMovies.length > 0) {
                    fallbackMovies.forEach(movie => {
                        const movieCard = document.createElement('div');
                        movieCard.className = 'movie-card';
                        movieCard.setAttribute('data-movie-id', movie.id);
                        const posterPath = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
                        movieCard.innerHTML = `
                            <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                            <h4>${movie.title}</h4>
                            <span class="rating">★ ${rating}</span>
                        `;
                        recommendationsContainer.appendChild(movieCard);
                    });
                } else {
                    recommendationsContainer.innerHTML = '<p style="text-align: center; color: #a0a0a0;">Unable to load recommendations. Please try again later.</p>';
                }
            } catch (fallbackError) {
                console.error('Error fetching fallback movies:', fallbackError);
                recommendationsContainer.innerHTML = '<p style="text-align: center; color: #a0a0a0;">Unable to load recommendations. Please try again later.</p>';
            }
        }
    }

    // Fetch and display recommendations
    fetchRecommendations();

    // Function to display movies for a selected genre
    function displayGenreMovies(genreId) {
        const genreMoviesSection = document.getElementById('genreMovies');
        const genreMoviesList = document.getElementById('genreMoviesList');
        const genresGrid = document.getElementById('genresGrid');
        genreMoviesList.innerHTML = '<p>Loading movies...</p>';
        genreMoviesSection.style.display = 'block';
        genresGrid.style.display = 'none';

        fetch(`${BASE_URL}/discover/movie?api_key=${API_KEY}&with_genres=${genreId}&sort_by=popularity.desc`)
            .then(response => {
                if (!response.ok) throw new Error('Network response was not okay');
                return response.json();
            })
            .then(data => {
                genreMoviesList.innerHTML = '';
                data.results.slice(0, 12).forEach(movie => {
                    const movieCard = document.createElement('div');
                    movieCard.className = 'movie-card';
                    movieCard.setAttribute('data-movie-id', movie.id);
                    const posterPath = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                    movieCard.innerHTML = `
                        <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                        <h4>${movie.title}</h4>
                        <span class="rating">★ ${movie.vote_average.toFixed(1)}</span>
                    `;
                    genreMoviesList.appendChild(movieCard);

                    // Add click event to redirect to movie details
                    movieCard.addEventListener('click', () => {
                        window.location.href = `movie-details.html?id=${movie.id}`;
                    });
                });

                // Add back button functionality
                const backButton = document.createElement('button');
                backButton.textContent = 'Back to Genres';
                backButton.className = 'back-button';
                backButton.addEventListener('click', () => {
                    genreMoviesSection.style.display = 'none';
                    genresGrid.style.display = 'grid';
                });
                genreMoviesList.appendChild(backButton);
            })
            .catch(error => {
                console.error('Error fetching genre movies:', error);
                genreMoviesList.innerHTML = '<p>Error loading movies. Please try again later.</p>';
            });
    }

    // Search functionality with TMDb
    const searchBar = document.querySelector('.search-bar');
    if (searchBar) {
        searchBar.addEventListener('input', () => {
            const searchTerm = searchBar.value.trim();
            const moviesMasonry = document.querySelector('.movies-masonry');
            if (searchTerm.length > 2 && moviesMasonry) {
                fetch(`${BASE_URL}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(searchTerm)}`)
                    .then(response => {
                        if (!response.ok) throw new Error('Network response was not okay');
                        return response.json();
                    })
                    .then(data => {
                        moviesMasonry.innerHTML = '';
                        data.results.slice(0, 8).forEach(movie => {
                            const posterPath = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                            const movieCard = document.createElement('div');
                            movieCard.className = 'movie-card';
                            movieCard.setAttribute('data-movie-id', movie.id);
                            movieCard.innerHTML = `
                                <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                                <h4>${movie.title}</h4>
                                <span class="rating">★ ${movie.vote_average.toFixed(1)}</span>
                            `;
                            moviesMasonry.appendChild(movieCard);
                        });
                    })
                    .catch(error => console.error('Error searching movies:', error));
            }
        });
    }

    // Hover and click effects for movie cards
    document.addEventListener('click', (event) => {
        const card = event.target.closest('.movie-card, .genre-card');
        if (card) {
            const movieId = card.getAttribute('data-movie-id');
            if (movieId && !card.closest('#genreMovies')) {
                window.location.href = `movie-details.html?id=${movieId}`;
            }
        }
    });

    const movieCards = document.querySelectorAll('.movie-card');
    if (movieCards.length > 0) {
        movieCards.forEach(card => {
            card.addEventListener('mouseenter', () => {
                card.style.transform = 'translateY(-10px)';
                card.style.boxShadow = '0 15px 30px rgba(0, 0, 0, 0.7)';
                card.querySelector('.movie-poster').style.transform = 'scale(1.05)';
            });
            card.addEventListener('mouseleave', () => {
                card.style.transform = 'translateY(0)';
                card.style.boxShadow = 'none';
                card.querySelector('.movie-poster').style.transform = 'scale(1)';
            });
        });
    }
});