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

    // Initialize page
    async function init() {
        // Check auth status
        try {
            try {
                currentUser = await API.Auth.getCurrentUser();
                
                // If no user is logged in, use demo user
                if (!currentUser) {
                    throw new Error('No user found');
                }
            } catch (error) {
                console.warn('Error getting current user, using demo user:', error);
                // Create a demo user if authentication fails or backend is not running
                currentUser = { user: { id: 'demo-user', username: 'Demo User', role: 'user', isGuest: false } };
            }
        } catch (error) {
            console.warn('Unexpected error in init:', error);
            // Fallback to demo user in case of any other errors
            currentUser = { user: { id: 'demo-user', username: 'Demo User', role: 'user', isGuest: false } };
        }

        // Render header
        renderHeader();

        // Setup search
        setupSearch();

        // Load movie/TV show details
        loadDetails(type, id);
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

            renderMovieDetails(details, itemType);
            renderCast(credits.cast);
            renderSimilar(similar.results, itemType);

        } catch (error) {
            console.error(`Error loading ${itemType} details:`, error);
            document.getElementById('movieDetailsHero').innerHTML = `<p>Error loading details. Please try again later.</p>`;
        }
    }

    // Render movie/TV show details
    async function renderMovieDetails(details, itemType) {
        const heroSection = document.getElementById('movieDetailsHero');
        const posterPath = details.poster_path ? `https://image.tmdb.org/t/p/w500${details.poster_path}` : '';
        const backdropPath = details.backdrop_path ? `https://image.tmdb.org/t/p/original${details.backdrop_path}` : '';

        const title = details.title || details.name;
        const releaseDate = details.release_date || details.first_air_date;
        const overview = details.overview;
        const voteAverage = details.vote_average ? details.vote_average.toFixed(1) : 'N/A';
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
        heroSection.innerHTML = `
            <div class="backdrop-image" style="background-image: url('${backdropPath}')"></div>
            <div class="detail-content-wrapper">
                <div class="detail-poster" style="background-image: url('${posterPath}')"></div>
                <div class="detail-info">
                    <div class="detail-header">
                        <h1 class="detail-title">${title}</h1>
                        <div class="detail-rating">
                            <span class="rating-value">${voteAverage}</span>
                            <span class="rating-max">/10</span>
                        </div>
                    </div>
                    
                    <div class="detail-meta">
                        <span class="meta-item">${formattedDate}</span>
                        <span class="meta-separator">•</span>
                        <span class="meta-item">${genres}</span>
                        <span class="meta-separator">•</span>
                        <span class="meta-item">${runtime}</span>
                    </div>
                    
                    <div class="detail-actions">
                        <button class="play-btn"><i class="fas fa-play"></i> Play Trailer</button>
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

    // Initialize on load
    init();
});