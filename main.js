const API_KEY = '58c6e0f50e114a9ed31c9e0a5865f12c'; // Replace with your TMDb API key
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

document.addEventListener('DOMContentLoaded', () => {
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