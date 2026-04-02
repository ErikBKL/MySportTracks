package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sync"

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

// activityDetailResponse is the JSON structure returned by GetActivityDetail.
type activityDetailResponse struct {
	Name     string         `json:"name"`
	Polyline string         `json:"polyline"`
	Streams  streamsPayload `json:"streams"`
}

type streamsPayload struct {
	Altitude  []any `json:"altitude"`
	Distance  []any `json:"distance"`
	LatLng    []any `json:"latlng"`
	Time      []any `json:"time"`
	HeartRate []any `json:"heartrate,omitempty"`
	Watts     []any `json:"watts,omitempty"`
}

// GetActivityDetail returns a combined JSON payload with activity metadata
// and stream data (altitude, distance, latlng, heartrate, watts).
func (app *application) GetActivityDetail(w http.ResponseWriter, r *http.Request) {
	id := httprouter.ParamsFromContext(r.Context()).ByName("id")
	if id == "" {
		app.badRequest(w, r, fmt.Errorf("missing activity ID"))
		return
	}

	baseURL := app.config.stravaBaseURL

	// Fetch activity details and streams concurrently.
	var (
		activity map[string]any
		streams  map[string]any
		actErr   error
		strErr   error
		wg       sync.WaitGroup
	)

	wg.Add(2)

	go func() {
		defer wg.Done()
		resp, err := app.stravaClient.Get(fmt.Sprintf("%s/activities/%s", baseURL, id))
		if err != nil {
			actErr = err
			return
		}
		defer resp.Body.Close()
		actErr = json.NewDecoder(resp.Body).Decode(&activity)
	}()

	go func() {
		defer wg.Done()
		resp, err := app.stravaClient.Get(
			fmt.Sprintf("%s/activities/%s/streams?keys=altitude,distance,latlng,heartrate,watts,time&key_by_type=true", baseURL, id),
		)
		if err != nil {
			strErr = err
			return
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			// Streams not available — not an error, just no data.
			return
		}
		strErr = json.NewDecoder(resp.Body).Decode(&streams)
	}()

	wg.Wait()

	if actErr != nil {
		app.serverError(w, r, actErr)
		return
	}

	// Extract polyline.
	mapData, ok := activity["map"].(map[string]any)
	if !ok {
		app.badRequest(w, r, fmt.Errorf("activity has no map data"))
		return
	}

	polyline, _ := mapData["polyline"].(string)
	if polyline == "" {
		polyline, _ = mapData["summary_polyline"].(string)
	}
	if polyline == "" {
		app.badRequest(w, r, fmt.Errorf("no polyline data — likely an indoor/trainer activity"))
		return
	}

	activityName, _ := activity["name"].(string)

	// Build streams payload, defaulting to empty slices.
	sp := streamsPayload{
		Altitude:  []any{},
		Distance:  []any{},
		LatLng:    []any{},
		Time:      []any{},
		HeartRate: []any{},
		Watts:     []any{},
	}

	if strErr == nil && streams != nil {
		extractStreamData(streams, "altitude", &sp.Altitude)
		extractStreamData(streams, "distance", &sp.Distance)
		extractStreamData(streams, "latlng", &sp.LatLng)
		extractStreamData(streams, "time", &sp.Time)
		extractStreamData(streams, "heartrate", &sp.HeartRate)
		extractStreamData(streams, "watts", &sp.Watts)
	}

	result := activityDetailResponse{
		Name:     activityName,
		Polyline: polyline,
		Streams:  sp,
	}

	if err := response.JSON(w, http.StatusOK, result); err != nil {
		app.serverError(w, r, err)
	}
}

// extractStreamData pulls the "data" array from a keyed stream object.
func extractStreamData(streams map[string]any, key string, target *[]any) {
	stream, ok := streams[key].(map[string]any)
	if !ok {
		return
	}
	data, ok := stream["data"].([]any)
	if !ok {
		return
	}
	*target = data
}
