// Constants
const API_KEY = "58c6e0f50e114a9ed31c9e0a5865f12c"; // Replace with your actual TMDb API key
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

document.addEventListener('DOMContentLoaded', () => {

    // Ensure currentUser is available globally across pages
    if (typeof window.currentUser === 'undefined') {
        API.Auth.getCurrentUser()
            .then(u => { window.currentUser = u; })
            .catch(() => { window.currentUser = null; });
    }

    // Navbar scroll interaction
    let lastScroll = 0;
    const header = document.querySelector('header');
    window.addEventListener('scroll', () => {
        const currentScroll = window.scrollY;
        
        if (currentScroll <= 0) {
            header.classList.remove('nav-hidden');
            return;
        }
        
        if (currentScroll > lastScroll && currentScroll > 60) {
            // Scrolling down & past header height
            header.classList.add('nav-hidden');
        } else {
            // Scrolling up
            header.classList.remove('nav-hidden');
        }
        
        lastScroll = currentScroll;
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

                if (isGenresPage) {
                    // For genres page, use centralized TMDb client
                    (async () => {
                        try {
                            const genres = await API.TMDb.getGenres('movie');
                            const genresGrid = document.getElementById('genresGrid');
                            if (!genresGrid) return;

                            genresGrid.innerHTML = '';
                            const genresToShow = genres.slice(0, 12);

                            const cards = await Promise.all(genresToShow.map(async (genre) => {
                                try {
                                    const movies = await API.TMDb.discoverByGenre('movie', genre.id, 1);
                                    const randomMovie = movies[Math.floor(Math.random() * Math.max(movies.length, 1))];
                                    const posterPath = randomMovie && randomMovie.posterPath ? randomMovie.posterPath : '';
                                    const posterUrl = posterPath ? `${IMAGE_BASE_URL}${posterPath}` : 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="200" height="300"%3E%3Crect fill="%23222" width="200" height="300"/%3E%3Ctext fill="%23666" font-family="sans-serif" font-size="16" x="50%25" y="50%25" text-anchor="middle" dominant-baseline="middle"%3ENo Image%3C/text%3E%3C/svg%3E';

                                    const genreCard = document.createElement('div');
                                    genreCard.className = 'genre-card';
                                    genreCard.setAttribute('data-genre-id', genre.id);
                                    genreCard.innerHTML = `
                                        <div class="genre-poster" style="background-image: url(${posterUrl});">
                                            <div class="genre-overlay"><span>${genre.name}</span></div>
                                        </div>
                                    `;
                                    genreCard.addEventListener('click', () => {
                                        window.location.href = `/genures.html?id=${genre.id}&name=${encodeURIComponent(genre.name)}`;
                                    });
                                    return genreCard;
                                } catch (e) {
                                    console.error(`Error fetching movies for genre preview ${genre.name}:`, e);
                                    const fallback = document.createElement('div');
                                    fallback.className = 'genre-card';
                                    fallback.setAttribute('data-genre-id', genre.id);
                                    fallback.innerHTML = `
                                        <div class="genre-poster" style="background-image: url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22300%22%3E%3Crect fill=%22%23222%22 width=%22200%22 height=%22300%22/%3E%3Ctext fill=%22%23666%22 font-family=%22sans-serif%22 font-size=%2216%22 x=%2250%25%22 y=%2250%25%22 text-anchor=%22middle%22 dominant-baseline=%22middle%22%3ENo Image%3C/text%3E%3C/svg%3E'); background-color: #222;">
                                            <div class="genre-overlay"><span>${genre.name}</span></div>
                                        </div>
                                    `;
                                    fallback.addEventListener('click', () => {
                                        window.location.href = `/genures.html?id=${genre.id}&name=${encodeURIComponent(genre.name)}`;
                                    });
                                    return fallback;
                                }
                            }));

                            cards.forEach(card => genresGrid.appendChild(card));

                            // If arriving with a genre id in URL, show its movies
                            const params = new URLSearchParams(window.location.search);
                            const genreId = params.get('id');
                            if (genreId) {
                                displayGenreMovies(genreId);
                            }
                        } catch (error) {
                            console.error('Error loading genres:', error);
                        }
                    })();
                } else {
                    // For non-genre pages, use TMDb API directly
                    const sectionTitle = section.querySelector('h3').textContent.toLowerCase();
                    
                    if (sectionTitle.includes('trending')) {
                         // Load trending content
                         fetch(`${BASE_URL}/trending/all/week?api_key=${API_KEY}`)
                             .then(response => response.json())
                             .then(data => {
                                 if (data && data.results && data.results.length > 0) {
                                     const trendingItems = data.results.slice(0, 12);
                                     trendingItems.forEach(item => {
                                         const movieCard = document.createElement('div');
                                         movieCard.className = 'movie-card';
                                         movieCard.setAttribute('data-movie-id', item.id);
                                         movieCard.setAttribute('data-type', item.media_type || 'movie');
                                         
                                         const title = item.title || item.name;
                                         const voteAverage = item.vote_average || 0;
                                         const posterPath = item.poster_path ? `${IMAGE_BASE_URL}${item.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                                         
                                         movieCard.innerHTML = `
                                             <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                                             <h4>${title}</h4>
                                             <span class="rating">★ ${voteAverage.toFixed(1)}</span>
                                         `;
                                         
                                         // Make the card clickable
                                         movieCard.addEventListener('click', () => {
                                             const contentType = item.media_type || 'movie';
                                             window.location.href = `/movie-details.html?type=${contentType}&id=${item.id}`;
                                         });
                                         
                                         container.appendChild(movieCard);
                                     });
                                 }
                             })
                             .catch(error => {
                                 console.error('Error loading trending content:', error);
                                 container.innerHTML = `<p class="error-message">Failed to load trending content. Please try again later.</p>`;
                             });
                    } else if (sectionTitle.includes('tv') || sectionTitle.includes('shows')) {
                         // Load TV shows
                         fetch(`${BASE_URL}/trending/tv/day?api_key=${API_KEY}`)
                             .then(response => response.json())
                             .then(data => {
                                 if (data && data.results && data.results.length > 0) {
                                     const tvShows = data.results.slice(0, 10);
                                     tvShows.forEach(show => {
                                         const movieCard = document.createElement('div');
                                         movieCard.className = 'movie-card';
                                         movieCard.setAttribute('data-movie-id', show.id);
                                         movieCard.setAttribute('data-type', 'tv');
                                         
                                         const posterPath = show.poster_path ? `${IMAGE_BASE_URL}${show.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                                         
                                         movieCard.innerHTML = `
                                             <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                                             <h4>${show.name}</h4>
                                             <span class="rating">★ ${show.vote_average.toFixed(1)}</span>
                                         `;
                                         
                                         // Make the card clickable
                                         movieCard.addEventListener('click', () => {
                                             window.location.href = `/movie-details.html?type=tv&id=${show.id}`;
                                         });
                                         
                                         container.appendChild(movieCard);
                                     });
                                 }
                             })
                             .catch(error => {
                                 console.error('Error loading TV shows:', error);
                                 container.innerHTML = `<p class="error-message">Failed to load TV shows. Please try again later.</p>`;
                             });
                    } else {
                         // Load movies (default)
                         fetch(`${BASE_URL}/trending/movie/day?api_key=${API_KEY}`)
                             .then(response => response.json())
                             .then(data => {
                                 if (data && data.results && data.results.length > 0) {
                                     const movies = data.results.slice(0, 10);
                                     movies.forEach(movie => {
                                         const movieCard = document.createElement('div');
                                         movieCard.className = 'movie-card';
                                         movieCard.setAttribute('data-movie-id', movie.id);
                                         movieCard.setAttribute('data-type', 'movie');
                                         
                                         const posterPath = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : `${IMAGE_BASE_URL}/default.jpg`;
                                         
                                         movieCard.innerHTML = `
                                             <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                                             <h4>${movie.title}</h4>
                                             <span class="rating">★ ${movie.vote_average.toFixed(1)}</span>
                                         `;
                                         
                                         // Make the card clickable
                                         movieCard.addEventListener('click', () => {
                                             window.location.href = `/movie-details.html?type=movie&id=${movie.id}`;
                                         });
                                         
                                         container.appendChild(movieCard);
                                     });
                                 }
                             })
                             .catch(error => {
                                 console.error('Error loading movies:', error);
                                 container.innerHTML = `<p class="error-message">Failed to load movies. Please try again later.</p>`;
                             });
                    }
                }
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
            const options = {
                headers: {
                    'Authorization': `Bearer ${API.TMDb.accessToken}`
                }
            };
            seedMovieIds.forEach(movieId => {
                fetchPromises.push(
                    fetch(`${TMDB_BASE_URL}/movie/${movieId}/recommendations`, options).then(r => r.json())
                );
                fetchPromises.push(
                    fetch(`${TMDB_BASE_URL}/movie/${movieId}/similar`, options).then(r => r.json())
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
                movieCard.setAttribute('data-type', 'movie');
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
    async function displayGenreMovies(genreId) {
        const genreMoviesSection = document.getElementById('genreMovies');
        const genreMoviesList = document.getElementById('genreMoviesList');
        const genresGrid = document.getElementById('genresGrid');
        genreMoviesList.innerHTML = '<p>Loading movies...</p>';
        genreMoviesSection.style.display = 'block';
        genresGrid.style.display = 'none';

        try {
            // Initialize paging state
            genreMoviesList.dataset.genreId = String(genreId);
            genreMoviesList.dataset.page = '1';

            const results = await API.TMDb.discoverByGenre('movie', genreId, 1);
            genreMoviesList.innerHTML = '';

            results.slice(0, 12).forEach(movie => {
                const posterPath = movie.posterPath ? `${IMAGE_BASE_URL}${movie.posterPath}` : `${IMAGE_BASE_URL}/default.jpg`;
                const rating = movie.voteAverage ? movie.voteAverage.toFixed(1) : 'N/A';

                const card = document.createElement('div');
                card.className = 'content-card';
                card.setAttribute('data-movie-id', movie.id);
                card.setAttribute('data-type', 'movie');
                card.innerHTML = `
                    <div class=\"card-poster\" style=\"background-image: url('${posterPath}')\">${(window.currentUser ? `<button class=\\\"watchlist-btn\\\" onclick=\\\"event.stopPropagation(); toggleWatchlist('movie', ${movie.id}, '${movie.title.replace(/'/g, "\\'")}', '${movie.posterPath || ''}', this)\\\">+</button>` : '')}</div>
                    <div class=\"card-info\">
                        <div class=\"card-title\">${movie.title}</div>
                        <div class=\"card-meta\">
                            <span class=\"rating-badge\">⭐ ${rating}</span>
                            <span class=\"type-badge\">🎬 Movie</span>
                        </div>
                    </div>
                `;
                card.addEventListener('click', () => {
                    window.location.href = `/movie-details.html?type=movie&id=${movie.id}`;
                });
                genreMoviesList.appendChild(card);
            });

            // Setup or update action bar container
            let actionsBar = genreMoviesSection.querySelector('.page-actions');
            if (!actionsBar) {
                actionsBar = document.createElement('div');
                actionsBar.className = 'page-actions';
                genreMoviesSection.appendChild(actionsBar);
            }

            // Setup or update View More button
            let viewMoreBtn = document.getElementById('viewMoreBtn');
            if (!viewMoreBtn) {
                viewMoreBtn = document.createElement('button');
                viewMoreBtn.id = 'viewMoreBtn';
                viewMoreBtn.className = 'view-more-btn';
                viewMoreBtn.textContent = 'View More';
                actionsBar.appendChild(viewMoreBtn);
            } else {
                viewMoreBtn.style.display = 'inline-flex';
                viewMoreBtn.textContent = 'View More';
                viewMoreBtn.disabled = false;
                if (!viewMoreBtn.parentElement || !viewMoreBtn.parentElement.classList.contains('page-actions')) {
                    actionsBar.appendChild(viewMoreBtn);
                }
            }

            viewMoreBtn.onclick = async () => {
                try {
                    viewMoreBtn.disabled = true;
                    viewMoreBtn.textContent = 'Loading...';
                    const currentPage = parseInt(genreMoviesList.dataset.page || '1', 10);
                    const nextPage = currentPage + 1;
                    const gId = genreMoviesList.dataset.genreId;
                    const more = await API.TMDb.discoverByGenre('movie', gId, nextPage);

                    if (!more || more.length === 0) {
                        viewMoreBtn.style.display = 'none';
                        return;
                    }

                    more.slice(0, 12).forEach(movie => {
                        const posterPath = movie.posterPath ? `${IMAGE_BASE_URL}${movie.posterPath}` : `${IMAGE_BASE_URL}/default.jpg`;
                        const rating = movie.voteAverage ? movie.voteAverage.toFixed(1) : 'N/A';

                        const card = document.createElement('div');
                        card.className = 'content-card';
                        card.setAttribute('data-movie-id', movie.id);
                        card.setAttribute('data-type', 'movie');
                        card.innerHTML = `
                            <div class=\"card-poster\" style=\"background-image: url('${posterPath}')\">${(window.currentUser ? `<button class=\\\"watchlist-btn\\\" onclick=\\\"event.stopPropagation(); toggleWatchlist('movie', ${movie.id}, '${movie.title.replace(/'/g, "\\'")}', '${movie.posterPath || ''}', this)\\\">+</button>` : '')}</div>
                            <div class=\"card-info\">
                                <div class=\"card-title\">${movie.title}</div>
                                <div class=\"card-meta\">
                                    <span class=\"rating-badge\">⭐ ${rating}</span>
                                    <span class=\"type-badge\">🎬 Movie</span>
                                </div>
                            </div>
                        `;
                        card.addEventListener('click', () => {
                            window.location.href = `/movie-details.html?type=movie&id=${movie.id}`;
                        });
                        genreMoviesList.appendChild(card);
                    });

                    genreMoviesList.dataset.page = String(nextPage);
                    viewMoreBtn.disabled = false;
                    viewMoreBtn.textContent = 'View More';
                } catch (e) {
                    console.error('Error loading more movies:', e);
                    viewMoreBtn.disabled = false;
                    viewMoreBtn.textContent = 'View More';
                }
            };

            // Add back button functionality
            let backButton = actionsBar.querySelector('.back-button');
            if (!backButton) {
                backButton = document.createElement('button');
                backButton.textContent = 'Back to Genres';
                backButton.className = 'back-button';
                actionsBar.appendChild(backButton);
            }
            backButton.onclick = () => {
                genreMoviesSection.style.display = 'none';
                genresGrid.style.display = 'grid';
                // Reset paging and hide action buttons when going back
                genreMoviesList.dataset.page = '1';
                if (actionsBar) actionsBar.style.display = 'none';
            };
            actionsBar.style.display = 'flex';
        } catch (error) {
            console.error('Error fetching genre movies:', error);
            genreMoviesList.innerHTML = '<p>Error loading movies. Please try again later.</p>';
        }
    }

    // Search functionality with TMDb
    const searchBar = document.querySelector('.search-bar');
    if (searchBar) {
        searchBar.addEventListener('input', () => {
            const searchTerm = searchBar.value.trim();
            const moviesMasonry = document.querySelector('.movies-masonry');
            if (searchTerm.length > 2 && moviesMasonry) {
                API.TMDb.search(searchTerm, 'movie')
                    .then(results => {
                        moviesMasonry.innerHTML = '';
                        results.slice(0, 8).forEach(movie => {
                            const posterPath = movie.posterPath ? `${IMAGE_BASE_URL}${movie.posterPath}` : `${IMAGE_BASE_URL}/default.jpg`;
                            const movieCard = document.createElement('div');
                            movieCard.className = 'movie-card';
                            movieCard.setAttribute('data-movie-id', movie.id);
                            movieCard.setAttribute('data-type', 'movie');
                            movieCard.innerHTML = `
                                <div class="movie-poster" style="background-image: url(${posterPath});"></div>
                                <h4>${movie.title}</h4>
                                <span class="rating">★ ${movie.voteAverage ? movie.voteAverage.toFixed(1) : 'N/A'}</span>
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
            const contentType = card.getAttribute('data-type') || 'movie';
            if (movieId && !card.closest('#genreMovies')) {
                window.location.href = `/movie-details.html?type=${contentType}&id=${movieId}`;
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

// Go to details page
function goToDetails(type, id) {
    window.location.href = `/movie-details.html?type=${type}&id=${id}`;
}

// Toggle watchlist
async function toggleWatchlist(contentType, contentId, title, posterPath, button) {
    if (!window.currentUser) {
        API.showToast('Please login to use watchlist', 'info');
        return;
    }

    try {
        // Normalize content type to required values
        let finalType = (contentType === 'movie' || contentType === 'tv') ? contentType : 'movie';
        const typeHolder = button && button.closest('[data-type]');
        if (typeHolder) {
            const dt = typeHolder.getAttribute('data-type');
            if (dt === 'movie' || dt === 'tv') finalType = dt;
        }

        // Check current status
        const status = await API.Watchlist.check(finalType, contentId);

        if (status.inWatchlist) {
            // Remove from watchlist
            await API.Watchlist.remove(finalType, contentId);
            button.textContent = '+';
            button.classList.remove('in-watchlist');
            API.showToast('Removed from watchlist', 'success');
        } else {
            // Add to watchlist
            await API.Watchlist.add(finalType, contentId, title, posterPath);
            button.textContent = '✓';
            button.classList.add('in-watchlist');
            API.showToast('Added to watchlist', 'success');

            // Clear recommendation cache
            await API.Recommendations.clearCache();
        }
    } catch (error) {
        console.error('Watchlist toggle error:', error);
        API.showToast('Error updating watchlist', 'error');
    }
}

// Setup search
function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    const searchResults = document.getElementById('searchResults');

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();

        clearTimeout(searchTimeout);

        if (query.length < 2) {
            searchResults.classList.remove('show');
            return;
        }

        searchTimeout = setTimeout(async () => {
            try {
                const results = await API.TMDb.search(query, 'multi');
                renderSearchResults(results.slice(0, 8));
            } catch (error) {
                console.error('Search error:', error);
            }
        }, 300);
    });

    // Close search results when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            searchResults.classList.remove('show');
        }
    });
}

// Render search results
function renderSearchResults(results) {
    const searchResults = document.getElementById('searchResults');

    if (results.length === 0) {
        searchResults.innerHTML = '<div style="padding: 15px; text-align: center; color: rgba(255,255,255,0.7);">No results found</div>';
        searchResults.classList.add('show');
        return;
    }

    searchResults.innerHTML = results.map(item => {
        const posterUrl = item.posterPath ? `${API.TMDb.IMAGE_BASE}/w92${item.posterPath}` : '';
        const type = item.contentType === 'movie' ? 'Movie' : 'TV';
        const year = item.releaseDate ? new Date(item.releaseDate).getFullYear() : '';

        return `
            <div class="search-result-item" onclick="goToDetails('${item.contentType}', ${item.id})">
                <div class="search-result-poster" style="background-image: url('${posterUrl}')"></div>
                <div class="search-result-info">
                    <div class="search-result-title">${item.title}</div>
                    <div class="search-result-meta">${type} ${year ? '• ' + year : ''}</div>
                </div>
            </div>
        `;
    }).join('');

    searchResults.classList.add('show');
}
