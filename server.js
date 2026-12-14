const express = require("express");
const path = require("path");
const dotenv = require("dotenv");
const dns = require("node:dns");

dns.setDefaultResultOrder("ipv4first");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Support common environment variable names
const TMDB_API_KEY =
    process.env.TMDB_API_KEY ||
    process.env.TMDB_KEY ||
    process.env.API_KEY;

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

app.disable("x-powered-by");
// Google Search Console verification
app.get("/google5b23e1f8ad3a62bd.html", (req, res) => {
    res.type("text/plain").send(
        "google-site-verification: google5b23e1f8ad3a62bd.html"
    );
});
app.use(express.static(path.join(__dirname)));

// Health check
app.get("/api/health", (req, res) => {
    res.json({
        status: "ok",
        website: "MovieNest",
        apiConfigured: Boolean(TMDB_API_KEY)
    });
});

// TMDB API proxy
app.get("/api/tmdb/*", async (req, res) => {
    if (!TMDB_API_KEY) {
        return res.status(500).json({
            success: false,
            error: "TMDB API key missing. Check your .env file."
        });
    }

    try {
        const endpoint = req.params[0];

        if (!endpoint || endpoint.includes("..")) {
            return res.status(400).json({
                success: false,
                error: "Invalid API endpoint."
            });
        }

        const url = new URL(
            `${TMDB_BASE_URL}/${endpoint}`
        );

        // Forward query parameters except internal cache buster
        for (const [key, value] of Object.entries(req.query)) {
            if (key !== "_") {
                url.searchParams.set(key, value);
            }
        }

        // Use API key as server-side authentication
        url.searchParams.set("api_key", TMDB_API_KEY);

        const response = await fetch(url, {
            headers: {
                accept: "application/json"
            },
            signal: AbortSignal.timeout(15000)
        });

        const data = await response.json();

        res.status(response.status).json(data);

    } catch (error) {
        console.error("TMDB request failed:", error.message);

        res.status(502).json({
            success: false,
            error: "Unable to connect to TMDB. Please try again."
        });
    }
});

// Fallback to homepage
app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// Start server
app.listen(PORT, () => {
    console.log("----------------------------------");
    console.log("       MOVIENEST SERVER");
    console.log("----------------------------------");
    console.log(`Website: http://localhost:${PORT}`);
    console.log(`TMDB API: ${TMDB_API_KEY ? "Configured" : "Missing"}`);
    console.log("----------------------------------");
});
