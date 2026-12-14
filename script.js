/* =========================================
   MOVIENEST - MAIN JAVASCRIPT
========================================= */

const API = "/api/tmdb";
const IMG = "https://image.tmdb.org/t/p/";
const POSTER = IMG + "w500";
const BACKDROP = IMG + "original";
const PROFILE = IMG + "w185";

const state = {
    heroMovies: [],
    heroIndex: 0,
    heroTimer: null,
    currentMovie: null,
    searchPage: 1,
    moviePage: 1,
    trendingType: "day"
};

const $ = (selector) => document.querySelector(selector);

const $$ = (selector) => [...document.querySelectorAll(selector)];

/* =========================================
   API HELPER
========================================= */

async function api(endpoint) {
    try {
        const separator = endpoint.includes("?") ? "&" : "?";
        const response = await fetch(API + endpoint + separator + "_=" + Date.now());

        if (!response.ok) {
            throw new Error("API request failed: " + response.status);
        }

        return await response.json();

    } catch (error) {
        console.error("MovieNest API Error:", error);
        showToast("Unable to load data. Please try again.");
        return null;
    }
}

/* =========================================
   HELPERS
========================================= */

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function image(path, size = POSTER) {
    return path ? size + path : "";
}

function getTitle(movie) {
    return movie.title || movie.name || "Untitled";
}

function getYear(movie) {
    const date = movie.release_date || movie.first_air_date || "";
    return date ? date.slice(0, 4) : "N/A";
}

function getType(movie) {
    return movie.media_type ||
        (movie.first_air_date ? "tv" : "movie");
}

function rating(movie) {
    return Number(movie.vote_average || 0).toFixed(1);
}

function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}

/* =========================================
   MOVIE CARD
========================================= */

function createMovieCard(movie) {
    const title = escapeHTML(getTitle(movie));
    const poster = image(movie.poster_path);
    const type = getType(movie);
    const year = getYear(movie);

    const card = document.createElement("article");
    card.className = "movie-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", "Open " + title);

    card.innerHTML = `
        <div class="poster-wrap">
            <img
                src="${poster || ""}"
                alt="${title}"
                loading="lazy"
                onerror="this.style.opacity='0';"
            >

            <div class="poster-overlay"></div>

            <div class="rating-badge">
                <i class="fas fa-star"></i> ${rating(movie)}
            </div>

            <div class="type-badge">
                ${type === "tv" ? "TV SHOW" : "MOVIE"}
            </div>
        </div>

        <div class="card-info">
            <h3>${title}</h3>
            <p>${year}<span>•</span>${type === "tv" ? "TV Series" : "Movie"}</p>
        </div>
    `;

    card.addEventListener("click", () => openMovie(movie.id, type));

    card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openMovie(movie.id, type);
        }
    });

    return card;
}

function renderMovies(container, movies) {
    if (!container) return;

    container.innerHTML = "";

    if (!movies || movies.length === 0) {
        container.innerHTML =
            '<div class="empty-state">No titles found.</div>';
        return;
    }

    movies.forEach(movie => {
        container.appendChild(createMovieCard(movie));
    });
}

/* =========================================
   LOAD MOVIE SECTIONS
========================================= */

async function loadTrending(type = "day") {
    state.trendingType = type;

    const container = $("#trendingMovies");

    if (container) {
        container.innerHTML = '<div class="loading-state">Loading trending titles...</div>';
    }

    const data = await api(`/trending/all/${type}?language=en-US`);

    if (!data) return;

    renderMovies(container, data.results);

    if (type === "day" && data.results?.length) {
        state.heroMovies = data.results.filter(movie => movie.backdrop_path).slice(0, 5);
        setupHero();
    }
}

async function loadPopularMovies(page = 1) {
    state.moviePage = page;

    const container = $("#popularMovies");

    if (container) {
        container.innerHTML = '<div class="loading-state">Loading movies...</div>';
    }

    const data = await api(`/movie/popular?language=en-US&page=${page}`);

    if (!data) return;

    renderMovies(container, data.results);

    renderPagination(
        $("#moviesPagination"),
        data.page,
        data.total_pages,
        loadPopularMovies
    );
}

async function loadPopularTV() {
    const data = await api("/tv/popular?language=en-US&page=1");

    if (!data) return;

    renderMovies($("#popularTV"), data.results);
}

async function loadIndianMovies() {
    const data = await api(
        "/discover/movie?include_adult=false&sort_by=popularity.desc&with_original_language=hi&region=IN&page=1"
    );

    if (!data) return;

    renderMovies($("#indianMovies"), data.results);
}

/* =========================================
   HERO SLIDER
========================================= */

function setupHero() {
    const indicators = $("#heroIndicators");

    if (!state.heroMovies.length) return;

    if (indicators) {
        indicators.innerHTML = "";

        state.heroMovies.forEach((movie, index) => {
            const button = document.createElement("button");

            button.setAttribute("aria-label", "Slide " + (index + 1));

            if (index === 0) button.classList.add("active");

            button.addEventListener("click", () => {
                state.heroIndex = index;
                displayHero();
                restartHeroTimer();
            });

            indicators.appendChild(button);
        });
    }

    state.heroIndex = 0;
    displayHero();
    restartHeroTimer();
}

function displayHero() {
    const movie = state.heroMovies[state.heroIndex];

    if (!movie) return;

    const title = getTitle(movie);

    const hero = $(".hero");

    if (hero) {
        hero.style.backgroundImage =
            `url("${BACKDROP + movie.backdrop_path}")`;
    }

    $("#heroTitle").textContent = title;

    $("#heroDescription").textContent =
        movie.overview || "Discover this popular title on MovieNest.";

    $("#heroMeta").innerHTML = `
        <span><i class="fas fa-star"></i> ${rating(movie)} / 10</span>
        <span><i class="fas fa-calendar"></i> ${getYear(movie)}</span>
        <span><i class="fas fa-film"></i> ${getType(movie) === "tv" ? "TV Show" : "Movie"}</span>
    `;

    $$("#heroIndicators button").forEach((button, index) => {
        button.classList.toggle("active", index === state.heroIndex);
    });

    $("#heroDetails").onclick = () => openMovie(movie.id, getType(movie));
}

function restartHeroTimer() {
    clearInterval(state.heroTimer);

    state.heroTimer = setInterval(() => {
        if (!state.heroMovies.length) return;

        state.heroIndex =
            (state.heroIndex + 1) % state.heroMovies.length;

        displayHero();

    }, 6000);
}

/* =========================================
   PAGINATION
========================================= */

function renderPagination(container, current, total, callback) {
    if (!container) return;

    container.innerHTML = "";

    const maxPages = Math.min(total || 1, 500);

    if (maxPages <= 1) return;

    const createButton = (label, page, active = false) => {
        const button = document.createElement("button");

        button.textContent = label;

        if (active) button.classList.add("active");

        button.addEventListener("click", () => {
            callback(page);
            window.scrollTo({
                top: container.getBoundingClientRect().top + window.scrollY - 110,
                behavior: "smooth"
            });
        });

        container.appendChild(button);
    };

    if (current > 1) {
        createButton("‹", current - 1);
    }

    const start = Math.max(1, current - 2);
    const end = Math.min(maxPages, current + 2);

    for (let page = start; page <= end; page++) {
        createButton(String(page), page, page === current);
    }

    if (current < maxPages) {
        createButton("›", current + 1);
    }
}

/* =========================================
   SEARCH
========================================= */

let searchTimer;

async function searchMovies(query, page = 1) {
    if (!query.trim()) return;

    state.searchPage = page;

    const section = $("#searchResultsSection");
    const container = $("#searchResults");

    section.classList.remove("hidden");

    $("#searchResultText").textContent =
        `Results for "${query}"`;

    container.innerHTML =
        '<div class="loading-state">Searching...</div>';

    const data = await api(
        `/search/multi?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=${page}`
    );

    if (!data) return;

    const results = (data.results || []).filter(movie =>
        ["movie", "tv"].includes(movie.media_type) &&
        movie.poster_path
    );

    renderMovies(container, results);

    renderPagination(
        $("#searchPagination"),
        data.page,
        data.total_pages,
        nextPage => searchMovies(query, nextPage)
    );

    section.scrollIntoView({ behavior: "smooth" });
}

/* =========================================
   GENRE FILTER
========================================= */

async function loadGenre(genreId, button) {
    $$(".genre-btn").forEach(item => item.classList.remove("active"));

    button.classList.add("active");

    const container = $("#genreMovies");

    container.innerHTML =
        '<div class="loading-state">Loading genre...</div>';

    const data = await api(
        `/discover/movie?with_genres=${genreId}&sort_by=popularity.desc&include_adult=false&page=1`
    );

    if (!data) return;

    renderMovies(container, data.results);

    container.scrollIntoView({ behavior: "smooth", block: "center" });
}

/* =========================================
   MOVIE DETAILS
========================================= */

async function openMovie(id, type = "movie") {
    const modal = $("#movieModal");

    modal.classList.add("show");
    document.body.style.overflow = "hidden";

    $("#modalTitle").textContent = "Loading...";
    $("#modalOverview").textContent = "Loading movie information...";
    $("#castList").innerHTML = "";
    $("#providerList").innerHTML = "";
    $("#galleryGrid").innerHTML = "";
    $("#similarMovies").innerHTML = "";
    $("#detailFacts").innerHTML = "";

    $("#trailerButton").disabled = true;

    const details = await api(
        `/${type}/${id}?language=en-US&append_to_response=credits,videos,images,similar,watch/providers`
    );

    if (!details) {
        closeMovie();
        return;
    }

    state.currentMovie = {
        ...details,
        media_type: type
    };

    displayMovieDetails(details, type);
}

function displayMovieDetails(movie, type) {
    $("#modalTitle").textContent = getTitle(movie);

    $("#modalType").textContent =
        type === "tv" ? "TELEVISION SERIES" : "FEATURE FILM";

    $("#modalOverview").textContent =
        movie.overview || "No overview is currently available.";

    $("#modalHero").style.backgroundImage =
        movie.backdrop_path
            ? `url("${BACKDROP + movie.backdrop_path}")`
            : "none";

    const runtime = movie.runtime
        ? `${movie.runtime} min`
        : movie.episode_run_time?.length
            ? `${movie.episode_run_time[0]} min per episode`
            : "N/A";

    const year = getYear(movie);

    $("#modalMeta").innerHTML = `
        <span><i class="fas fa-star"></i> ${rating(movie)} / 10</span>
        <span>${year}</span>
        <span>${type === "tv" ? "TV Series" : "Movie"}</span>
    `;

    $("#detailFacts").innerHTML = `
        <div class="fact-item">Release Date<strong>${escapeHTML(movie.release_date || movie.first_air_date || "N/A")}</strong></div>
        <div class="fact-item">Runtime<strong>${escapeHTML(runtime)}</strong></div>
        <div class="fact-item">Language<strong>${escapeHTML((movie.original_language || "N/A").toUpperCase())}</strong></div>
        <div class="fact-item">Status<strong>${escapeHTML(movie.status || "N/A")}</strong></div>
    `;

    displayCast(movie.credits?.cast || []);
    displayProviders(movie["watch/providers"]);
    displayGallery(movie.images);
    displaySimilar(movie.similar?.results || [], type);

    const trailer = movie.videos?.results?.find(video =>
        video.site === "YouTube" &&
        video.type === "Trailer" &&
        video.key
    );

    const trailerButton = $("#trailerButton");

    trailerButton.disabled = !trailer;

    trailerButton.onclick = () => {
        if (trailer) openTrailer(trailer.key);
    };
}

/* =========================================
   CAST
========================================= */

function displayCast(cast) {
    const container = $("#castList");

    container.innerHTML = "";

    if (!cast.length) {
        container.innerHTML =
            '<p>Cast information unavailable.</p>';
        return;
    }

    cast.slice(0, 12).forEach(person => {
        const card = document.createElement("div");
        card.className = "cast-card";

        const photo = image(person.profile_path, PROFILE);

        card.innerHTML = `
            <img
                src="${photo}"
                alt="${escapeHTML(person.name)}"
                onerror="this.style.opacity='0.2'"
                loading="lazy"
            >
            <h4>${escapeHTML(person.name)}</h4>
            <p>${escapeHTML(person.character || "")}</p>
        `;

        container.appendChild(card);
    });
}

/* =========================================
   STREAMING PROVIDERS
========================================= */

function displayProviders(providerData) {
    const container = $("#providerList");
    container.innerHTML = "";

    const regionData = providerData?.results?.IN;

    if (!regionData) {
        container.innerHTML =
            '<p>Streaming availability is not currently listed in India.</p>';
        return;
    }

    const categories = [
        { key: "flatrate", title: "STREAM" },
        { key: "rent", title: "RENT" },
        { key: "buy", title: "BUY" },
        { key: "free", title: "FREE" },
        { key: "ads", title: "FREE WITH ADS" }
    ];

    let hasProviders = false;

    categories.forEach(category => {
        const providers = regionData[category.key] || [];

        if (!providers.length) return;

        hasProviders = true;

        const heading = document.createElement("h3");
        heading.textContent = category.title;
        heading.style.cssText =
            "margin:20px 0 12px;color:#b78aff;font-size:16px;";

        container.appendChild(heading);

        const grid = document.createElement("div");
        grid.className = "provider-grid";

        const uniqueProviders = [
            ...new Map(
                providers.map(p => [p.provider_id, p])
            ).values()
        ];

        uniqueProviders.forEach(provider => {
            const card = document.createElement("div");
            card.className = "provider-card";

            const logo = image(provider.logo_path, IMG + "w92");

            const link = regionData.link ||
                "https://www.justwatch.com/in/search?q=" +
                encodeURIComponent(provider.provider_name);

            card.innerHTML = `
                <img
                    src="${logo}"
                    alt="${escapeHTML(provider.provider_name)}"
                    loading="lazy"
                >

                <div>
                    <strong>${escapeHTML(provider.provider_name)}</strong>
                    <br>
                    <a href="${escapeHTML(link)}"
                       target="_blank"
                       rel="noopener noreferrer">
                       Watch Now ↗
                    </a>
                </div>
            `;

            grid.appendChild(card);
        });

        container.appendChild(grid);
    });

    if (!hasProviders) {
        container.innerHTML =
            '<p>No streaming options currently listed for India.</p>';
    }

    const attribution = document.createElement("p");
    attribution.style.cssText =
        "font-size:12px;color:#999;margin-top:18px;";

    attribution.textContent =
        "Streaming availability powered by JustWatch via TMDB.";

    container.appendChild(attribution);
}

/* =========================================
   GALLERY
========================================= */

function displayGallery(images) {
    const container = $("#galleryGrid");

    container.innerHTML = "";

    const backdrops = images?.backdrops || [];

    if (!backdrops.length) {
        container.innerHTML =
            '<p>No photos currently available.</p>';
        return;
    }

    backdrops.slice(0, 9).forEach(photo => {
        const img = document.createElement("img");

        img.src = image(photo.file_path, IMG + "w500");
        img.alt = "Movie screenshot";
        img.loading = "lazy";

        img.addEventListener("click", () => {
            $("#viewerImage").src =
                image(photo.file_path, BACKDROP);

            $("#imageViewer").classList.add("show");
        });

        container.appendChild(img);
    });
}

/* =========================================
   SIMILAR MOVIES
========================================= */

function displaySimilar(movies, type) {
    const container = $("#similarMovies");

    container.innerHTML = "";

    if (!movies.length) {
        container.innerHTML =
            '<p>No similar titles available.</p>';
        return;
    }

    movies.slice(0, 5).forEach(movie => {
        const card = document.createElement("div");
        card.className = "similar-card";

        const poster = image(movie.poster_path);

        card.innerHTML = `
            <img
                src="${poster}"
                alt="${escapeHTML(getTitle(movie))}"
                loading="lazy"
            >
            <h4>${escapeHTML(getTitle(movie))}</h4>
        `;

        card.addEventListener("click", () => {
            openMovie(movie.id, type);
        });

        container.appendChild(card);
    });
}

/* =========================================
   TRAILER
========================================= */

function openTrailer(key) {
    const modal = $("#trailerModal");

    $("#trailerFrame").src =
        `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&rel=0`;

    modal.classList.add("show");
}

function closeTrailer() {
    $("#trailerModal").classList.remove("show");
    $("#trailerFrame").src = "";
}

/* =========================================
   CLOSE MOVIE DETAILS
========================================= */

function closeMovie() {
    $("#movieModal").classList.remove("show");
    document.body.style.overflow = "";
    closeTrailer();
}

/* =========================================
   EVENT LISTENERS
========================================= */

function setupEvents() {

    // Search panel
    $("#searchToggle").addEventListener("click", () => {
        $("#searchPanel").classList.toggle("show");

        if ($("#searchPanel").classList.contains("show")) {
            $("#searchInput").focus();
        }
    });

    // Search input
    $("#searchInput").addEventListener("input", event => {
        clearTimeout(searchTimer);

        const query = event.target.value.trim();

        if (!query) {
            $("#searchResultsSection").classList.add("hidden");
            return;
        }

        searchTimer = setTimeout(() => {
            searchMovies(query);
        }, 500);
    });

    // Clear search
    $("#clearSearch").addEventListener("click", () => {
        $("#searchInput").value = "";
        $("#searchResultsSection").classList.add("hidden");
        $("#searchInput").focus();
    });

    // Mobile menu
    $("#menuToggle").addEventListener("click", () => {
        $(".nav-links").classList.toggle("show");
    });

    // Close mobile menu after clicking link
    $$(".nav-links a").forEach(link => {
        link.addEventListener("click", () => {
            $(".nav-links").classList.remove("show");
        });
    });

    // Trending filter
    $$("[data-trending]").forEach(button => {
        button.addEventListener("click", () => {
            $$("[data-trending]").forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");

            loadTrending(button.dataset.trending);
        });
    });

    // Genre buttons
    $$(".genre-btn").forEach(button => {
        button.addEventListener("click", () => {
            loadGenre(button.dataset.genre, button);
        });
    });

    // Modal close
    $("#modalClose").addEventListener("click", closeMovie);
    $("#modalBackdrop").addEventListener("click", closeMovie);

    // Trailer close
    $("#trailerClose").addEventListener("click", closeTrailer);

    $("#trailerModal").addEventListener("click", event => {
        if (event.target === $("#trailerModal")) {
            closeTrailer();
        }
    });

    // Image viewer close
    $("#imageViewerClose").addEventListener("click", () => {
        $("#imageViewer").classList.remove("show");
    });

    $("#imageViewer").addEventListener("click", event => {
        if (event.target === $("#imageViewer")) {
            $("#imageViewer").classList.remove("show");
        }
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeMovie();
            $("#imageViewer").classList.remove("show");
        }

        if (
            event.key === "/" &&
            !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
        ) {
            event.preventDefault();
            $("#searchPanel").classList.add("show");
            $("#searchInput").focus();
        }
    });

    // Hero button
    $("#heroExplore").addEventListener("click", () => {
        $("#trending").scrollIntoView({ behavior: "smooth" });
    });

    // Popular movies view all
    $("#popularMoviesMore").addEventListener("click", event => {
        event.preventDefault();
        loadPopularMovies(1);
        $("#movies").scrollIntoView({ behavior: "smooth" });
    });
}

/* =========================================
   START WEBSITE
========================================= */

async function initMovieNest() {

    $("#currentYear").textContent = new Date().getFullYear();

    setupEvents();

    await Promise.all([
        loadTrending("day"),
        loadPopularMovies(1),
        loadPopularTV(),
        loadIndianMovies()
    ]);

    console.log("MovieNest initialized successfully.");
}

document.addEventListener("DOMContentLoaded", initMovieNest);