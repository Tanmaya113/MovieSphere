document.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const type = urlParams.get('type');
    const id = urlParams.get('id');

    if (!type || !id) {
        console.error('Missing type or ID in URL parameters.');
        document.getElementById('movieDetailsHero').innerHTML = '<p>Error: Movie or TV show not found.</p>';
        return;
    }

    // Global state
    let currentUser = null;
    let searchTimeout = null;
    let selectedRating = null;
    let currentContentType = type;
    let currentContentId = id;
    let tmdbRating = 'N/A';
    let existingReview = null;
    let existingRating = null;

    // Initialize page
    async function init() {
        // Check auth status
        try {
            currentUser = await API.Auth.getCurrentUser();
        } catch (error) {
            console.warn('User not authenticated:', error);
            currentUser = null;
        }

        // Render header
        renderHeader();

        // Setup search
        setupSearch();

        // If user is not authenticated, show sign-in prompt instead of loading content
        if (!currentUser || !currentUser.user) {
            showSignInPrompt();
            return;
        }

        // Load movie/TV show details
        loadDetails(type, id);
        
        // Load reviews
        loadReviews();
        
        // Setup review form
        setupReviewForm();
    }

    // Show sign-in prompt for unauthenticated users
    function showSignInPrompt() {
        const heroSection = document.getElementById('movieDetailsHero');
        heroSection.innerHTML = `
            <div style="
                min-height: 60vh;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 2rem;
            ">
                <div style="
                    background: linear-gradient(135deg, rgba(72, 202, 228, 0.1) 0%, rgba(0, 0, 0, 0.4) 100%);
                    backdrop-filter: blur(20px);
                    border: 1px solid rgba(72, 202, 228, 0.2);
                    border-radius: 24px;
                    padding: 3rem 2rem;
                    max-width: 500px;
                    text-align: center;
                    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5), 0 0 80px rgba(72, 202, 228, 0.15);
                ">
                    <div style="font-size: 64px; margin-bottom: 1.5rem;">🔒</div>
                    <h2 style="
                        font-size: 28px;
                        font-weight: 700;
                        color: #ffffff;
                        margin-bottom: 1rem;
                        text-shadow: 0 0 20px rgba(72, 202, 228, 0.3);
                    ">Sign In Required</h2>
                    <p style="
                        font-size: 16px;
                        color: rgba(255, 255, 255, 0.8);
                        margin-bottom: 2rem;
                        line-height: 1.6;
                    ">Please sign in to view movie details, ratings, and reviews.</p>
                    <div style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
                        <a href="/login.html" style="
                            padding: 12px 30px;
                            border-radius: 25px;
                            font-size: 16px;
                            font-weight: 600;
                            cursor: pointer;
                            text-decoration: none;
                            background: #48cae4;
                            color: #000000;
                            border: 1px solid #48cae4;
                            box-shadow: 0 4px 15px rgba(72, 202, 228, 0.3);
                            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                            display: inline-block;
                        " onmouseover="this.style.transform='translateY(-2px) scale(1.02)'; this.style.boxShadow='0 0 30px rgba(72, 202, 228, 0.6), 0 8px 20px rgba(72, 202, 228, 0.4)'; this.style.background='#90e0ef';" onmouseout="this.style.transform=''; this.style.boxShadow='0 4px 15px rgba(72, 202, 228, 0.3)'; this.style.background='#48cae4';">
                            Sign In
                        </a>
                        <a href="/signup.html" style="
                            padding: 12px 30px;
                            border-radius: 25px;
                            font-size: 16px;
                            font-weight: 600;
                            cursor: pointer;
                            text-decoration: none;
                            background: transparent;
                            color: #ffffff;
                            border: 1px solid rgba(72, 202, 228, 0.3);
                            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                            display: inline-block;
                        " onmouseover="this.style.transform='translateY(-2px)'; this.style.borderColor='#48cae4'; this.style.boxShadow='0 0 20px rgba(72, 202, 228, 0.2)'; this.style.background='rgba(255, 255, 255, 0.06)';" onmouseout="this.style.transform=''; this.style.borderColor='rgba(72, 202, 228, 0.3)'; this.style.boxShadow=''; this.style.background='transparent';">
                            Create Account
                        </a>
                    </div>
                    <p style="
                        font-size: 14px;
                        color: rgba(255, 255, 255, 0.5);
                        margin-top: 1.5rem;
                    ">or <a href="/index.html" style="color: #48cae4; text-decoration: none;">return to home</a></p>
                </div>
            </div>
        `;

        // Hide other sections
        document.getElementById('reviewsSection').style.display = 'none';
        const castSection = document.querySelector('.section:has(#castGrid)');
        if (castSection) castSection.style.display = 'none';
        const similarSection = document.querySelector('.section:has(#similarMoviesGrid)');
        if (similarSection) similarSection.style.display = 'none';
    }

    // Render header based on auth state
    function renderHeader() {
        const nav = document.getElementById('mainNav');
        const userSection = document.getElementById('userSection');

        if (currentUser && currentUser.user) {
            // Check if we're in guest mode
            const isGuest = currentUser.user.isGuest === true;
            
            // Logged in navigation
            nav.innerHTML = `
                <a href="/index.html">Discover</a>
                <a href="/genures.html">Genres</a>
                ${!isGuest ? '<a href="/watchlist.html">My Watchlist</a>' : ''}
                ${(currentUser.user.role === 'admin' && !isGuest) ? '<a href="/admin-dashboard.html">Admin</a>' : ''}
            `;

            // User menu
            if (currentUser.user.isGuest) {
                // Guest mode menu
                userSection.innerHTML = `
                    <div class="user-menu">
                        <div class="user-menu-btn">
                            <div class="user-avatar">G</div>
                            <span>Guest Mode</span>
                        </div>
                    </div>
                `;
            } else {
                // Regular user menu
                userSection.innerHTML = `
                    <div class="user-menu">
                        <div class="user-menu-btn" onclick="toggleUserMenu()">
                            <div class="user-avatar">${currentUser.user.username.charAt(0).toUpperCase()}</div>
                            <span>${currentUser.user.username}</span>
                            <span>▼</span>
                        </div>
                        <div class="user-dropdown" id="userDropdown">
                            <a href="/profile.html">Profile</a>
                            <a href="/watchlist.html">My Watchlist</a>
                            <a href="#" onclick="logout()">Logout</a>
                        </div>
                    </div>
                `;
            }

    
        } else {
            // Logged out navigation
            nav.innerHTML = `
                <a href="/index.html">Home</a>
                <a href="/genures.html">Genres</a>
            `;

            userSection.innerHTML = `
                <a href="/login.html" class="nav-item">Login</a>
                <a href="/signup.html" class="nav-item">Sign Up</a>
            `;
        }
    }

    // Toggle user menu dropdown
    function toggleUserMenu() {
        const dropdown = document.getElementById('userDropdown');
        dropdown.classList.toggle('show');
    }

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.user-menu')) {
            const dropdown = document.getElementById('userDropdown');
            if (dropdown) dropdown.classList.remove('show');
        }
    });

    // Logout
    async function logout() {
        try {
            await API.Auth.logout();
            API.showToast('Logged out successfully', 'success');
            setTimeout(() => {
                window.location.reload();
            }, 500);
        } catch (error) {
            console.error('Logout error:', error);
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
            const itemType = item.contentType === 'movie' ? 'Movie' : 'TV';
            const year = item.releaseDate ? new Date(item.releaseDate).getFullYear() : '';

            return `
                <div class="search-result-item" onclick="goToDetails('${item.contentType}', ${item.id})">
                    <div class="search-result-poster" style="background-image: url('${posterUrl}')"></div>
                    <div class="search-result-info">
                        <div class="search-result-title">${item.title}</div>
                        <div class="search-result-meta">${itemType} ${year ? '• ' + year : ''}</div>
                    </div>
                </div>
            `;
        }).join('');

        searchResults.classList.add('show');
    }

    // Go to details page
    function goToDetails(itemType, itemId) {
        window.location.href = `/movie-details.html?type=${itemType}&id=${itemId}`;
    }

    // Load details for movie or TV show
    async function loadDetails(itemType, itemId) {
        try {
            const details = await API.TMDb.tmdbApiCall(`/${itemType}/${itemId}`);
            const credits = await API.TMDb.tmdbApiCall(`/${itemType}/${itemId}/credits`);
            const similar = await API.TMDb.tmdbApiCall(`/${itemType}/${itemId}/similar`);
            const videos = await API.TMDb.tmdbApiCall(`/${itemType}/${itemId}/videos`);

            // Pick best trailer (YouTube official trailer preferred)
            let trailerUrl = '';
            if (videos && Array.isArray(videos.results)) {
                const sorted = videos.results
                    .filter(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'))
                    .sort((a, b) => {
                        // Prefer Official, Trailer over Teaser, and recent ones
                        const aScore = (a.official ? 2 : 0) + (a.type === 'Trailer' ? 1 : 0);
                        const bScore = (b.official ? 2 : 0) + (b.type === 'Trailer' ? 1 : 0);
                        if (bScore !== aScore) return bScore - aScore;
                        return new Date(b.published_at || 0) - new Date(a.published_at || 0);
                    });
                if (sorted.length > 0) {
                    trailerUrl = `https://www.youtube.com/watch?v=${sorted[0].key}`;
                }
            }

            renderMovieDetails(details, itemType, trailerUrl);
            renderCast(credits.cast);
            renderSimilar(similar.results, itemType);

        } catch (error) {
            console.error(`Error loading ${itemType} details:`, error);
            document.getElementById('movieDetailsHero').innerHTML = `<p>Error loading details. Please try again later.</p>`;
        }
    }

    // Render movie/TV show details
    async function renderMovieDetails(details, itemType, trailerUrl) {
        const heroSection = document.getElementById('movieDetailsHero');
        const posterPath = details.poster_path ? `https://image.tmdb.org/t/p/w500${details.poster_path}` : '';
        const backdropPath = details.backdrop_path ? `https://image.tmdb.org/t/p/original${details.backdrop_path}` : '';

        const title = details.title || details.name;
        const releaseDate = details.release_date || details.first_air_date;
        const overview = details.overview;
        tmdbRating = details.vote_average ? details.vote_average.toFixed(1) : 'N/A';
        const voteAverage = tmdbRating;
        const genres = details.genres.map(genre => genre.name).join(', ');
        const runtime = itemType === 'movie' ? `${details.runtime} mins` : (details.episode_run_time && details.episode_run_time.length > 0 ? `${details.episode_run_time[0]} mins/episode` : 'N/A');
        
        // Format release date
        const formattedDate = releaseDate ? new Date(releaseDate).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        }) : 'N/A';

        // Check if item is in watchlist
        let inWatchlist = false;
        if (currentUser) {
            const status = await API.Watchlist.check(itemType, details.id);
            inWatchlist = status.inWatchlist;
        }

        // Get user ratings
        let userRatings = null;
        try {
            userRatings = await API.Ratings.get(itemType, details.id);
        } catch (error) {
            console.warn('Error fetching user ratings:', error);
        }

        // Get additional details based on content type
        let additionalDetails = '';
        if (itemType === 'movie') {
            const director = details.credits?.crew?.find(person => person.job === 'Director')?.name || 'Unknown';
            const budget = details.budget ? `$${(details.budget / 1000000).toFixed(1)}M` : 'N/A';
            const revenue = details.revenue ? `$${(details.revenue / 1000000).toFixed(1)}M` : 'N/A';
            
            additionalDetails = `
                <div class="detail-additional">
                    <div class="detail-stat">
                        <span class="stat-label">Director</span>
                        <span class="stat-value">${director}</span>
                    </div>
                    <div class="detail-stat">
                        <span class="stat-label">Budget</span>
                        <span class="stat-value">${budget}</span>
                    </div>
                    <div class="detail-stat">
                        <span class="stat-label">Revenue</span>
                        <span class="stat-value">${revenue}</span>
                    </div>
                    <div class="detail-stat">
                        <span class="stat-label">Status</span>
                        <span class="stat-value">${details.status || 'N/A'}</span>
                    </div>
                </div>
            `;
        } else {
            // TV show specific details
            const seasons = details.number_of_seasons || 'N/A';
            const episodes = details.number_of_episodes || 'N/A';
            const status = details.status || 'N/A';
            const network = details.networks && details.networks.length > 0 ? details.networks[0].name : 'N/A';
            
            additionalDetails = `
                <div class="detail-additional">
                    <div class="detail-stat">
                        <span class="stat-label">Seasons</span>
                        <span class="stat-value">${seasons}</span>
                    </div>
                    <div class="detail-stat">
                        <span class="stat-label">Episodes</span>
                        <span class="stat-value">${episodes}</span>
                    </div>
                    <div class="detail-stat">
                        <span class="stat-label">Status</span>
                        <span class="stat-value">${status}</span>
                    </div>
                    <div class="detail-stat">
                        <span class="stat-label">Network</span>
                        <span class="stat-value">${network}</span>
                    </div>
                </div>
            `;
        }
        // Prepare ratings display
        let ratingsHTML = '';
        if (userRatings && userRatings.ratingCount > 0) {
            const userAvg = userRatings.avgRating.toFixed(1);
            const ratingIcons = {
                '5.0': '🏆',
                '4.0': '👍',
                '2.5': '😐',
                '1.0': '🗑️'
            };
            
            // Find closest rating for icon
            const ratingValues = [5.0, 4.0, 2.5, 1.0];
            const closestRating = ratingValues.reduce((prev, curr) => 
                Math.abs(curr - userRatings.avgRating) < Math.abs(prev - userRatings.avgRating) ? curr : prev
            );
            const ratingIcon = ratingIcons[closestRating.toFixed(1)] || '⭐';
            
            ratingsHTML = `
                <div class="detail-rating">
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:rgba(255,255,255,0.7);text-transform:uppercase;letter-spacing:0.5px;">TMDb</span>
                            <span class="rating-value">${voteAverage}</span>
                            <span class="rating-max">/10</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:var(--border-accent);text-transform:uppercase;letter-spacing:0.5px;">Users</span>
                            <span class="rating-value" style="color:var(--border-accent);">${ratingIcon} ${userAvg}</span>
                            <span class="rating-max">/5</span>
                            <span style="font-size:11px;color:rgba(255,255,255,0.5);">(${userRatings.ratingCount})</span>
                        </div>
                    </div>
                </div>
            `;
        } else {
            ratingsHTML = `
                <div class="detail-rating">
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:rgba(255,255,255,0.7);text-transform:uppercase;letter-spacing:0.5px;">TMDb</span>
                            <span class="rating-value">${voteAverage}</span>
                            <span class="rating-max">/10</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:rgba(255,255,255,0.5);text-transform:uppercase;letter-spacing:0.5px;">Users</span>
                            <span style="font-size:13px;color:rgba(255,255,255,0.5);">No ratings yet</span>
                        </div>
                    </div>
                </div>
            `;
        }

        heroSection.innerHTML = `
            <div class="backdrop-image" style="background-image: url('${backdropPath}')"></div>
            <div class="detail-content-wrapper">
                <div class="detail-poster" style="background-image: url('${posterPath}')"></div>
                <div class="detail-info">
                    <div class="detail-header">
                        <h1 class="detail-title">${title}</h1>
                        ${ratingsHTML}
                    </div>
                    
                    <div class="detail-meta">
                        <span class="meta-item">${formattedDate}</span>
                        <span class="meta-separator">•</span>
                        <span class="meta-item">${genres}</span>
                        <span class="meta-separator">•</span>
                        <span class="meta-item">${runtime}</span>
                    </div>
                    
                    <div class="detail-actions">
                        <button class="play-btn" onclick="playTrailer('${trailerUrl || ''}')"><i class="fas fa-play"></i> Play Trailer</button>
                        <button class="watchlist-btn ${inWatchlist ? 'in-watchlist' : ''}" onclick="toggleWatchlist('${itemType}', ${details.id}, '${title.replace(/'/g, "\'")}', '${details.poster_path}', this)">
                            <i class="fas fa-bookmark"></i> ${inWatchlist ? 'Added' : 'Add to Watchlist'}
                        </button>
                    </div>
                    
                    <div class="detail-section">
                        <h3 class="section-title">Overview</h3>
                        <p class="detail-overview">${overview}</p>
                    </div>
                    
                    <div class="detail-section">
                        <h3 class="section-title">Details</h3>
                        ${additionalDetails}
                    </div>
                </div>
            </div>
        `;
    }

    // Play trailer helper (global within this page script)
    function playTrailer(url) {
        if (url && url.startsWith('http')) {
            window.open(url, '_blank');
        } else {
            API.showToast('Trailer not available', 'info');
        }
    }

    // Render cast
    function renderCast(cast) {
        const castGrid = document.getElementById('castGrid');
        if (cast.length === 0) {
            castGrid.innerHTML = '<p>No cast information available.</p>';
            return;
        }
        castGrid.innerHTML = cast.slice(0, 8).map(person => {
            const profilePath = person.profile_path ? API.TMDb.IMAGE_BASE + '/w185' + person.profile_path : '';
            return `
                <div class="content-card">
                    <div class="card-poster" style="background-image: url('${profilePath}')"></div>
                    <div class="card-info">
                        <div class="card-title">${person.name}</div>
                        <div class="card-meta">${person.character}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Render similar movies/TV shows
    function renderSimilar(similarItems, itemType) {
        const similarGrid = document.getElementById('similarMoviesGrid');
        if (similarItems.length === 0) {
            similarGrid.innerHTML = '<p>No similar content available.</p>';
            return;
        }
        similarGrid.innerHTML = similarItems.slice(0, 8).map(item => {
            const posterUrl = item.poster_path ? API.TMDb.IMAGE_BASE + '/w500' + item.poster_path : '';
            const title = item.title || item.name;
            return `
                <div class="content-card" onclick="goToDetails('${itemType}', ${item.id})">
                    <div class="card-poster" style="background-image: url('${posterUrl}')"></div>
                    <div class="card-info">
                        <div class="card-title">${title}</div>
                        <div class="card-meta">${item.release_date ? new Date(item.release_date).getFullYear() : ''}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Toggle watchlist
    async function toggleWatchlist(contentType, contentId, title, posterPath, button) {
        if (!currentUser) {
            API.showToast('Please login to use watchlist', 'info');
            return;
        }

        // Disable button to prevent multiple clicks
        button.disabled = true;
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';

        try {
            // Check current status
            const status = await API.Watchlist.check(contentType, contentId);
            
            if (status.inWatchlist) {
                // Remove from watchlist
                await API.Watchlist.remove(contentType, contentId);
                button.innerHTML = '<i class="fas fa-bookmark"></i> Add to Watchlist';
                button.classList.remove('in-watchlist');
                API.showToast('Removed from watchlist', 'success');
            } else {
                // Add to watchlist
                await API.Watchlist.add(contentType, contentId, title, posterPath);
                button.innerHTML = '<i class="fas fa-bookmark"></i> Remove from Watchlist';
                button.classList.add('in-watchlist');
                API.showToast('Added to watchlist', 'success');

                // Clear recommendation cache
                try {
                    await API.Recommendations.clearCache();
                } catch (cacheError) {
                    console.warn('Failed to clear recommendation cache:', cacheError);
                    // Continue execution even if cache clearing fails
                }
            }
        } catch (error) {
            console.error('Watchlist toggle error:', error);
            // Restore original button state on error
            button.innerHTML = originalText;
            
            // Show specific error message based on error type
            if (error.message && error.message.includes('already in watchlist')) {
                API.showToast('This item is already in your watchlist', 'info');
            } else if (error.message && error.message.includes('not found in watchlist')) {
                API.showToast('This item is not in your watchlist', 'info');
                button.innerHTML = '<i class="fas fa-bookmark"></i> Add to Watchlist';
                button.classList.remove('in-watchlist');
            } else {
                API.showToast('Error updating watchlist. Please try again.', 'error');
            }
        } finally {
            // Re-enable button regardless of outcome
            button.disabled = false;
        }
    }

    // ============================================================
    // REVIEW FUNCTIONS
    // ============================================================

    // Setup review form
    async function setupReviewForm() {
        const reviewText = document.getElementById('reviewText');
        const charCount = document.getElementById('charCount');

        // Character counter
        if (reviewText) {
            reviewText.addEventListener('input', () => {
                charCount.textContent = reviewText.value.length;
            });
        }

        // Check if user is logged in, hide form if not
        if (!currentUser || currentUser.user.isGuest) {
            const formContainer = document.getElementById('reviewFormContainer');
            formContainer.innerHTML = `
                <div style="text-align:center;padding:40px;color:var(--text-muted);">
                    <p style="font-size:18px;margin-bottom:16px;">🔒 Login to share your review</p>
                    <a href="/login.html" class="btn btn-primary">Login Now</a>
                </div>
            `;
            return;
        }

        // Check if user has already reviewed this content
        try {
            const reviewsData = await API.Reviews.get(currentContentType, currentContentId);
            const reviews = reviewsData.reviews || [];
            
            // Find user's existing review
            const userReview = reviews.find(r => r.userId === currentUser.user.id);
            
            if (userReview) {
                existingReview = userReview;
                
                // Pre-populate form with existing review
                reviewText.value = userReview.reviewText;
                charCount.textContent = userReview.reviewText.length;
                
                // Pre-select rating if available
                if (userReview.rating) {
                    const ratingMap = {
                        1: 'trash',
                        2.5: 'mehhh',
                        4: 'viewable',
                        5: 'masterpiece'
                    };
                    const ratings = [1, 2.5, 4, 5];
                    const closest = ratings.reduce((prev, curr) => 
                        Math.abs(curr - userReview.rating) < Math.abs(prev - userReview.rating) ? curr : prev
                    );
                    selectedRating = ratingMap[closest];
                    if (selectedRating) {
                        document.querySelector(`.rating-option[data-rating="${selectedRating}"]`)?.classList.add('selected');
                    }
                }
                
                // Change button text and show cancel
                const submitBtn = document.getElementById('submitReviewBtn');
                const cancelBtn = document.getElementById('cancelReviewBtn');
                submitBtn.innerHTML = '<span>✏️ Update Review</span>';
                cancelBtn.style.display = 'inline-flex';
                
                // Add edit mode indicator
                const formContainer = document.getElementById('reviewFormContainer');
                const existingIndicator = formContainer.querySelector('.edit-mode-indicator');
                if (!existingIndicator) {
                    const indicator = document.createElement('div');
                    indicator.className = 'edit-mode-indicator';
                    indicator.innerHTML = '<span style="color:var(--border-accent);font-size:14px;font-weight:600;">✏️ Editing your existing review</span>';
                    formContainer.insertBefore(indicator, formContainer.firstChild);
                }
            }
        } catch (error) {
            console.warn('Error checking for existing review:', error);
        }
    }

    // Select rating
    window.selectRating = function(rating) {
        selectedRating = rating;
        
        // Update UI
        document.querySelectorAll('.rating-option').forEach(option => {
            option.classList.remove('selected');
        });
        document.querySelector(`.rating-option[data-rating="${rating}"]`).classList.add('selected');
    };

    // Submit review
    window.submitReview = async function() {
        if (!currentUser || currentUser.user.isGuest) {
            API.showToast('Please login to submit a review', 'info');
            return;
        }

        if (!selectedRating) {
            API.showToast('Please select a rating', 'warning');
            return;
        }

        const reviewText = document.getElementById('reviewText').value.trim();
        if (!reviewText) {
            API.showToast('Please write a review', 'warning');
            return;
        }

        if (reviewText.length < 10) {
            API.showToast('Review must be at least 10 characters', 'warning');
            return;
        }

        const submitBtn = document.getElementById('submitReviewBtn');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>⏳ Submitting...</span>';

        try {
            // Map rating to numeric value for API (0.5-5 scale)
            const ratingMap = {
                'trash': 1,
                'mehhh': 2.5,
                'viewable': 4,
                'masterpiece': 5
            };

            // First submit the rating
            await API.Ratings.rate(
                currentContentId,
                currentContentType,
                ratingMap[selectedRating]
            );

            // Then submit or update the review
            if (existingReview) {
                // Update existing review
                await API.Reviews.update(
                    existingReview.reviewId,
                    reviewText
                );
                API.showToast('Review updated successfully! 🎉', 'success');
            } else {
                // Create new review
                await API.Reviews.create(
                    currentContentType,
                    currentContentId,
                    reviewText
                );
                API.showToast('Review submitted successfully! 🎉', 'success');
            }
            
            // Clear form
            document.getElementById('reviewText').value = '';
            document.getElementById('charCount').textContent = '0';
            document.querySelectorAll('.rating-option').forEach(option => {
                option.classList.remove('selected');
            });
            selectedRating = null;
            
            // Reset edit mode
            const wasEditing = existingReview !== null;
            existingReview = null;
            
            // Remove edit mode indicator
            const indicator = document.querySelector('.edit-mode-indicator');
            if (indicator) {
                indicator.remove();
            }

            // Reload reviews and update rating display
            await loadReviews();
            await updateRatingDisplay();
            
            // Re-setup form to check for existing review again
            if (wasEditing) {
                await setupReviewForm();
            }

        } catch (error) {
            console.error('Error submitting review:', error);
            API.showToast('Error submitting review: ' + error.message, 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = existingReview ? '<span>✏️ Update Review</span>' : '<span>📝 Submit Review</span>';
        }
    };

    // Cancel review (clear form)
    window.cancelReview = function() {
        document.getElementById('reviewText').value = '';
        document.getElementById('charCount').textContent = '0';
        document.querySelectorAll('.rating-option').forEach(option => {
            option.classList.remove('selected');
        });
        selectedRating = null;
        
        // Reset edit mode
        existingReview = null;
        
        // Remove edit mode indicator
        const indicator = document.querySelector('.edit-mode-indicator');
        if (indicator) {
            indicator.remove();
        }
        
        // Reset button text
        const submitBtn = document.getElementById('submitReviewBtn');
        if (submitBtn) {
            submitBtn.innerHTML = '<span>📝 Submit Review</span>';
        }
        
        // Hide cancel button
        const cancelBtn = document.getElementById('cancelReviewBtn');
        if (cancelBtn) {
            cancelBtn.style.display = 'none';
        }
    };

    // Load reviews
    async function loadReviews() {
        const reviewsList = document.getElementById('reviewsList');
        
        try {
            const data = await API.Reviews.get(currentContentType, currentContentId);
            const reviews = data.reviews || [];

            if (reviews.length === 0) {
                reviewsList.innerHTML = `
                    <div class="no-reviews-message">
                        <div class="no-reviews-message-icon">💭</div>
                        <p>No reviews yet. Be the first to share your thoughts!</p>
                    </div>
                `;
                return;
            }

            // Map numeric ratings back to labels (0.5-5 scale)
            const ratingLabels = {
                1: { label: 'Trash', icon: '🗑️', class: 'trash' },
                2.5: { label: 'Mehhh', icon: '😐', class: 'mehhh' },
                4: { label: 'Viewable', icon: '👍', class: 'viewable' },
                5: { label: 'Masterpiece', icon: '🏆', class: 'masterpiece' }
            };

            // Find closest rating label
            function getRatingLabel(rating) {
                const ratings = [1, 2.5, 4, 5];
                const closest = ratings.reduce((prev, curr) => 
                    Math.abs(curr - rating) < Math.abs(prev - rating) ? curr : prev
                );
                return ratingLabels[closest];
            }

            // Filter out moderated/flagged reviews for regular users
            const visibleReviews = reviews.filter(review => {
                // Admins can see all reviews
                if (currentUser && currentUser.user && currentUser.user.role === 'admin') {
                    return true;
                }
                // Regular users can only see non-moderated reviews
                return !review.isModerated;
            });

            if (visibleReviews.length === 0) {
                reviewsList.innerHTML = `
                    <div class="no-reviews-message">
                        <div class="no-reviews-message-icon">💭</div>
                        <p>No reviews yet. Be the first to share your thoughts!</p>
                    </div>
                `;
                return;
            }

            reviewsList.innerHTML = visibleReviews.map(review => {
                const ratingInfo = review.rating ? getRatingLabel(review.rating) : { label: 'No Rating', icon: '⭐', class: 'viewable' };
                const username = review.username || 'Anonymous';
                const avatar = username.charAt(0).toUpperCase();
                const date = new Date(review.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                });

                // Show moderation badge for admins
                const moderationBadge = review.isModerated && currentUser && currentUser.user && currentUser.user.role === 'admin' 
                    ? '<span class="badge badge-flagged" style="margin-left:8px;font-size:11px;">Flagged</span>' 
                    : '';

                return `
                    <div class="review-card ${review.isModerated ? 'moderated-review' : ''}">
                        <div class="review-header">
                            <div class="review-user">
                                <div class="review-avatar">${avatar}</div>
                                <div class="review-user-info">
                                    <div class="review-username">${username}${moderationBadge}</div>
                                    <div class="review-date">${date}</div>
                                </div>
                            </div>
                            <div class="review-rating-badge ${ratingInfo.class}">
                                <span>${ratingInfo.icon}</span>
                                <span>${ratingInfo.label}</span>
                            </div>
                        </div>
                        <div class="review-text">${review.reviewText}</div>
                        ${review.canDelete ? `
                            <div class="review-actions-bar">
                                <button class="review-action-btn" onclick="deleteReview('${review.reviewId}')">
                                    🗑️ Delete
                                </button>
                            </div>
                        ` : ''}
                    </div>
                `;
            }).join('');

        } catch (error) {
            console.error('Error loading reviews:', error);
            reviewsList.innerHTML = `
                <div class="no-reviews-message">
                    <p style="color:#ff4d4d;">Error loading reviews. Please try again later.</p>
                </div>
            `;
        }
    }

    // Delete review
    window.deleteReview = async function(reviewId) {
        if (!confirm('Are you sure you want to delete this review?')) return;

        try {
            await API.Reviews.delete(reviewId);
            API.showToast('Review deleted successfully', 'success');
            await loadReviews();
            await updateRatingDisplay();
        } catch (error) {
            console.error('Error deleting review:', error);
            API.showToast('Error deleting review', 'error');
        }
    };

    // Update rating display in header
    async function updateRatingDisplay() {
        try {
            const userRatings = await API.Ratings.get(currentContentType, currentContentId);
            const ratingContainer = document.querySelector('.detail-rating');
            
            if (!ratingContainer) return;

            if (userRatings && userRatings.ratingCount > 0) {
                const userAvg = userRatings.avgRating.toFixed(1);
                const ratingIcons = {
                    '5.0': '🏆',
                    '4.0': '👍',
                    '2.5': '😐',
                    '1.0': '🗑️'
                };
                
                const ratingValues = [5.0, 4.0, 2.5, 1.0];
                const closestRating = ratingValues.reduce((prev, curr) => 
                    Math.abs(curr - userRatings.avgRating) < Math.abs(prev - userRatings.avgRating) ? curr : prev
                );
                const ratingIcon = ratingIcons[closestRating.toFixed(1)] || '⭐';
                
                ratingContainer.innerHTML = `
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:rgba(255,255,255,0.7);text-transform:uppercase;letter-spacing:0.5px;">TMDb</span>
                            <span class="rating-value">${tmdbRating}</span>
                            <span class="rating-max">/10</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:var(--border-accent);text-transform:uppercase;letter-spacing:0.5px;">Users</span>
                            <span class="rating-value" style="color:var(--border-accent);">${ratingIcon} ${userAvg}</span>
                            <span class="rating-max">/5</span>
                            <span style="font-size:11px;color:rgba(255,255,255,0.5);">(${userRatings.ratingCount})</span>
                        </div>
                    </div>
                `;
            } else {
                ratingContainer.innerHTML = `
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:rgba(255,255,255,0.7);text-transform:uppercase;letter-spacing:0.5px;">TMDb</span>
                            <span class="rating-value">${tmdbRating}</span>
                            <span class="rating-max">/10</span>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;">
                            <span style="font-size:12px;color:rgba(255,255,255,0.5);text-transform:uppercase;letter-spacing:0.5px;">Users</span>
                            <span style="font-size:13px;color:rgba(255,255,255,0.5);">No ratings yet</span>
                        </div>
                    </div>
                `;
            }
        } catch (error) {
            console.error('Error updating rating display:', error);
        }
    }

    // Initialize on load
    init();
});