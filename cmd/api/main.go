package main

import (
	"flag"
	"fmt"
	"log/slog"
	"os"
	"runtime/debug"
	"sync"

	"github.com/joho/godotenv"

	"erikberman.mysportstrack.net/internal/env"
	"erikberman.mysportstrack.net/internal/version"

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

	err = run(logger)
	if err != nil {
		trace := string(debug.Stack())
		logger.Error(err.Error(), "trace", trace)
		os.Exit(1)
	}
}

type config struct {
	baseURL  string
	httpPort int
	strava   stravaConfig
}

type stravaConfig struct {
	clientID     string
	clientSecret string
}

type application struct {
	config      config
	logger      *slog.Logger
	wg          sync.WaitGroup
	stravaOAuth *oauth2.Config
}

func run(logger *slog.Logger) error {

	cfg := loadConfig()

	showVersion := flag.Bool("version", false, "display version and exit")

	flag.Parse()

	if *showVersion {
		fmt.Printf("version: %s\n", version.Get())
		return nil
	}

	app := &application{
		config: cfg,
		logger: logger,
		stravaOAuth: loadStravaOAuth(cfg),
	}

	return app.serveHTTP()
}

func loadConfig() config {
	return config{
		baseURL: env.GetString("BASE_URL", "http://localhost:6699"),
		httpPort: env.GetInt("HTTP_PORT", 6699),
		strava: stravaConfig{
			clientID: env.GetString("STRAVA_CLIENT_ID", ""),
			clientSecret: env.GetString("STRAVA_CLIENT_SECRET", ""),
		},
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