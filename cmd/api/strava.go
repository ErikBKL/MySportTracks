package main

import (
	"encoding/json"
	"fmt"
	"net/http"

	"erikberman.mysportstrack.net/internal/response"
	"golang.org/x/oauth2"
)

// stravaLogin redirects the user to Strava's authorization page.
func (app *application) stravaLogin(w http.ResponseWriter, r *http.Request) {
	url := app.stravaOAuth.AuthCodeURL("state", oauth2.AccessTypeOffline)
	http.Redirect(w, r, url, http.StatusTemporaryRedirect)
}

// stravaCallback handles the OAuth2 callback from Strava, exchanges
// the authorization code for a token, and fetches the athlete profile.
func (app *application) stravaCallback(w http.ResponseWriter, r *http.Request) {
	code := r.URL.Query().Get("code")
	if code == "" {
		app.badRequest(w, r, fmt.Errorf("missing authorization code"))
		return
	}

	token, err := app.stravaOAuth.Exchange(r.Context(), code)
	if err != nil {
		app.serverError(w, r, err)
		return
	}

	app.logger.Info("strava token obtained",
		"access_token_expiry", token.Expiry,
		"token_type", token.TokenType,
	)

	// Store an HTTP client that automatically manages token refresh.
	app.stravaClient = app.stravaOAuth.Client(r.Context(), token)

	err = response.JSON(w, http.StatusOK, map[string]string{"status": "authenticated"})
	if err != nil {
		app.serverError(w, r, err)
	}
}

func (app *application) stravaGetAthlete(w http.ResponseWriter, r *http.Request) {
	if app.stravaClient == nil {
		app.badRequest(w, r, fmt.Errorf("not authenticated with Strava"))
		return
	}

	resp, err := app.stravaClient.Get("https://www.strava.com/api/v3/athlete")
	if err != nil {
		app.serverError(w, r, err)
		return
	}
	defer resp.Body.Close()

	var athlete map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&athlete); err != nil {
		app.serverError(w, r, err)
		return
	}

	err = response.JSON(w, http.StatusOK, athlete)
	if err != nil {
		app.serverError(w, r, err)
	}
}
