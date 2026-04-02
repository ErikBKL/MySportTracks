package main

import (
	"encoding/json"
	"fmt"
	"html/template"
	"net/http"

	"erikberman.mysportstrack.net/internal/response"
	"github.com/julienschmidt/httprouter"
	"golang.org/x/oauth2"
)

// stravaLogin redirects the user to Strava's authorization page.
func (app *application) Login(w http.ResponseWriter, r *http.Request) {
	url := app.stravaOAuth.AuthCodeURL("state", oauth2.AccessTypeOffline)
	http.Redirect(w, r, url, http.StatusTemporaryRedirect)
}

// stravaCallback handles the OAuth2 callback from Strava, exchanges
// the authorization code for a token, and fetches the athlete profile.
func (app *application) Callback(w http.ResponseWriter, r *http.Request) {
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

func (app *application) GetAthlete(w http.ResponseWriter, r *http.Request) {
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

func (app *application) GetActivities(w http.ResponseWriter, r *http.Request) {
	resp, err := app.stravaClient.Get("https://www.strava.com/api/v3/activities")
	if err != nil {
		app.serverError(w, r, err)
		return
	}
	defer resp.Body.Close()

	var activities []map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&activities); err != nil {
		app.serverError(w, r, err)
	}

	err = response.JSON(w, http.StatusOK, activities)
	if err != nil {
		app.serverError(w, r, err)
	}

	data, err := json.MarshalIndent(activities, "", "\t")
	if err != nil {
		app.serverError(w, r, err)
		return
	}

	writeToFile("activities.json", data)
}

func (app *application) GetActivityByID(w http.ResponseWriter, r *http.Request) {
	id := httprouter.ParamsFromContext(r.Context()).ByName("id")
	if id == "" {
		app.badRequest(w, r, fmt.Errorf("missing activity ID"))
		return
	}

	var activity map[string]any
	resp, err := app.stravaClient.Get(fmt.Sprintf("https://www.strava.com/api/v3/activities/%s", id))
	if err != nil {
		app.serverError(w, r, err)
		return
	}
	defer resp.Body.Close()

	if err := json.NewDecoder(resp.Body).Decode(&activity); err != nil {
		app.serverError(w, r, err)
		return
	}

	err = response.JSON(w, http.StatusOK, activity)
	if err != nil {
		app.serverError(w, r, err)
	}
}

func (app *application) GetActivityMap(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("id")
	if id == "" {
		app.badRequest(w, r, fmt.Errorf("missing activity ID"))
		return
	}

	resp, err := app.stravaClient.Get(fmt.Sprintf("https://www.strava.com/api/v3/activities/%s", id))
	if err != nil {
		app.serverError(w, r, err)
		return
	}
	defer resp.Body.Close()

	var activity map[string]any
	if err := json.NewDecoder(resp.Body).Decode(&activity); err != nil {
		app.serverError(w, r, err)
		return
	}

	// Extract polyline from the detailed activity response
	mapData, ok := activity["map"].(map[string]any)
	if !ok {
		app.badRequest(w, r, fmt.Errorf("activity has no map data"))
		return
	}

	// Prefer the detailed polyline, fall back to summary_polyline
	polyline, _ := mapData["polyline"].(string)
	if polyline == "" {
		polyline, _ = mapData["summary_polyline"].(string)
	}
	if polyline == "" {
		app.badRequest(w, r, fmt.Errorf("no polyline data — likely an indoor/trainer activity"))
		return
	}

	activityName, _ := activity["name"].(string)

	tmpl := template.Must(template.New("map").Parse(mapPageHTML))
	w.Header().Set("Content-Type", "text/html")
	tmpl.Execute(w, map[string]string{
		"Polyline":     polyline,
		"ActivityName": activityName,
	})
}
