    async function loadWatchlist() {
        const watchlistGrid = document.getElementById('watchlistGrid');
        const emptyMessage = document.getElementById('emptyWatchlistMessage');
        if (!watchlistGrid) return;

        watchlistGrid.innerHTML = ''; // Clear previous content

        // Display skeleton loaders
        for (let i = 0; i < 8; i++) {
            const skeletonCard = document.createElement('div');
            skeletonCard.className = 'movie-card skeleton';
            skeletonCard.innerHTML = `
                <div class="skeleton-poster"></div>
                <div class="skeleton-title"></div>
                <div class="skeleton-rating"></div>
            `;
            watchlistGrid.appendChild(skeletonCard);
        }

        try {
            // Fetch actual watchlist data from API
            let watchlistItems = [];
            
            try {
                // Try to get the real watchlist from the API
                const response = await API.Watchlist.getWatchlist();
                watchlistItems = response || [];
            } catch (error) {
                console.error('Error fetching watchlist, using demo data:', error);
                // Use demo data if API fails
                watchlistItems = [
                    { contentId: 550, contentType: 'movie', title: 'Fight Club', posterPath: '/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg', addedAt: new Date(), isRecommendation: false },
                    { contentId: 238, contentType: 'movie', title: 'The Godfather', posterPath: '/3bhkrj58Vtu7enYsRolD1fZdja1.jpg', addedAt: new Date(), isRecommendation: false },
                    { contentId: 680, contentType: 'movie', title: 'Pulp Fiction', posterPath: '/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg', addedAt: new Date(), isRecommendation: false },
                    { contentId: 13, contentType: 'tv', title: 'Breaking Bad', posterPath: '/ggFHVNu6YYI5L9pCfOacjizRGt.jpg', addedAt: new Date(), isRecommendation: false }
                ];
            }
            
            watchlistGrid.innerHTML = ''; // Clear skeletons

            if (watchlistItems.length === 0) {
                watchlistGrid.innerHTML = '<p class="info-message">Your watchlist is empty. Add some movies or TV shows!</p>';
                return;
            }

            watchlistItems.forEach(item => {
                const movieCard = document.createElement('div');
                movieCard.className = 'movie-card';
                movieCard.setAttribute('data-id', item.contentId);
                movieCard.setAttribute('data-type', item.contentType);

                const posterUrl = item.posterPath ? `${API.TMDb.IMAGE_BASE}/w500${item.posterPath}` : 'https://via.placeholder.com/200x300?text=No+Image';
                const typeIcon = item.contentType === 'movie' ? '🎬' : '📺';
                const typeLabel = item.contentType === 'movie' ? 'Movie' : 'TV Show';

                movieCard.innerHTML = `
                    <div class="movie-poster" style="background-image: url(${posterUrl});">
                        <div class="movie-type-badge">${typeIcon} ${typeLabel}</div>
                        ${item.isRecommendation ? '<div class="recommendation-badge">Recommended</div>' : ''}
                    </div>
                    <div class="movie-card-content">
                        <h4 class="movie-title">${item.title}</h4>
                        <div class="movie-meta">
                            <span class="added-date">${item.isRecommendation ? 'Trending Now' : `Added: ${new Date(item.addedAt).toLocaleDateString()}`}</span>
                        </div>
                        ${item.isRecommendation ? 
                            `<button class="add-to-watchlist-btn" data-content-id="${item.contentId}" data-content-type="${item.contentType}">Add to Watchlist</button>` : 
                            `<button class="remove-from-watchlist-btn" data-content-id="${item.contentId}" data-content-type="${item.contentType}">Remove</button>`
                        }
                        <button class="view-details-btn" data-content-id="${item.contentId}" data-content-type="${item.contentType}">View Details</button>
                    </div>
                `;
                watchlistGrid.appendChild(movieCard);

                // Make the entire card clickable to go to details
                movieCard.addEventListener('click', (event) => {
                    // Don't navigate if clicking on the remove button
                    if (!event.target.classList.contains('remove-from-watchlist-btn')) {
                        window.location.href = `/movie-details.html?type=${item.contentType}&id=${item.contentId}`;
                    }
                });

                // Add specific click handler for the view details button
                movieCard.querySelector('.view-details-btn').addEventListener('click', (event) => {
                    event.stopPropagation(); // Prevent the card click event
                    window.location.href = `/movie-details.html?type=${item.contentType}&id=${item.contentId}`;
                });
            });

            // Add event listeners for remove buttons
            document.querySelectorAll('.remove-from-watchlist-btn').forEach(button => {
                button.addEventListener('click', async (event) => {
                    event.stopPropagation(); // Prevent card click event
                    const contentId = event.target.dataset.contentId;
                    const contentType = event.target.dataset.contentType;
                    await API.Watchlist.remove(contentType, contentId);
                    API.showToast('Removed from watchlist', 'success');
                    loadWatchlist(); // Reload watchlist after removal
                });
            });
            
            // Add event listeners for add to watchlist buttons
            document.querySelectorAll('.add-to-watchlist-btn').forEach(button => {
                button.addEventListener('click', async (event) => {
                    event.stopPropagation(); // Prevent card click event
                    const contentId = event.target.dataset.contentId;
                    const contentType = event.target.dataset.contentType;
                    
                    try {
                        // Check if user is logged in
                        if (currentUser && currentUser.user.isGuest) {
                            window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname);
                            return;
                        }
                        
                        await API.Watchlist.add(contentType, contentId, item.title, item.posterPath);
                        API.showToast('Added to watchlist', 'success');
                        loadWatchlist(); // Reload watchlist after addition
                    } catch (error) {
                        console.error('Error adding to watchlist:', error);
                        API.showToast('Failed to add to watchlist', 'error');
                    }
                });
            });

        } catch (error) {
            console.error('Error loading watchlist:', error);
            watchlistGrid.innerHTML = '<p class="error-message">Failed to load watchlist. Please try again later.</p>';
        }
    }

