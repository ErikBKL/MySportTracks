package main

import (
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"sync"

	"github.com/joho/godotenv"

	"erikberman.mysportstrack.net/internal/env"

	"github.com/lmittmann/tint"
	"golang.org/x/oauth2"
)

func main() {
	logger := slog.New(tint.NewHandler(os.Stdout, &tint.Options{Level: slog.LevelDebug}))

	err := godotenv.Load()
	if err != nil {
		logger.Error("error loading .env file", "error", err)
		os.Exit(1)
	}

	app := newApp(logger, loadConfig())

	if err := app.run(); err != nil {
		logger.Error(err.Error())
		os.Exit(1)
	}
}

type config struct {
	baseURL       string
	httpPort      int
	strava        stravaConfig
	stravaBaseURL string // Strava API base URL (overridden in tests)
}

type stravaConfig struct {
	clientID     string
	clientSecret string
}

type application struct {
	config       config
	logger       *slog.Logger
	wg           sync.WaitGroup
	stravaOAuth  *oauth2.Config
	stravaClient *http.Client
}

func (app *application) run() error {
	return app.serveHTTP()
}

func newApp(logger *slog.Logger, cfg config) *application {
	return &application{
		config:      cfg,
		logger:      logger,
		stravaOAuth: loadStravaOAuth(cfg),
	}
}

func loadConfig() config {
	return config{
		baseURL:  env.GetString("BASE_URL", "http://localhost:6699"),
		httpPort: env.GetInt("HTTP_PORT", 6699),
		strava: stravaConfig{
			clientID:     env.GetString("STRAVA_CLIENT_ID", ""),
			clientSecret: env.GetString("STRAVA_CLIENT_SECRET", ""),
		},
		stravaBaseURL: env.GetString("STRAVA_BASE_URL", "https://www.strava.com/api/v3"),
	}
}

func loadStravaOAuth(cfg config) *oauth2.Config {
	return &oauth2.Config{
		ClientID:     cfg.strava.clientID,
		ClientSecret: cfg.strava.clientSecret,
		RedirectURL:  fmt.Sprintf("%s/strava/callback", cfg.baseURL),
		Scopes:       []string{"activity:read_all"},
		Endpoint: oauth2.Endpoint{
			AuthURL:   "https://www.strava.com/oauth/authorize",
			TokenURL:  "https://www.strava.com/oauth/token",
			AuthStyle: oauth2.AuthStyleInParams,
		},
	}
}
