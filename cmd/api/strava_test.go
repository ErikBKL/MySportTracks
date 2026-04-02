package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/julienschmidt/httprouter"
)

// newTestApp creates an application wired to a fake Strava API server.
func newTestApp(t *testing.T, fakeStravaURL string) *application {
	t.Helper()
	return &application{
		logger: slog.New(slog.NewTextHandler(io.Discard, nil)),
		config: config{
			stravaBaseURL: fakeStravaURL,
		},
		stravaClient: &http.Client{},
	}
}

// serveDetail routes a request through httprouter so that :id is populated.
func serveDetail(app *application, activityID string) *httptest.ResponseRecorder {
	router := httprouter.New()
	router.HandlerFunc("GET", "/api/activities/:id/detail", app.GetActivityDetail)
	req := httptest.NewRequest("GET", "/api/activities/"+activityID+"/detail", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

// fakeStrava spins up a test server that serves canned activity + streams responses.
func fakeStrava(t *testing.T, activityJSON, streamsJSON string) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case strings.HasSuffix(r.URL.Path, "/streams"):
			if streamsJSON == "" {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			w.Write([]byte(streamsJSON))
		default:
			if activityJSON == "" {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			w.Write([]byte(activityJSON))
		}
	}))
}

func TestGetActivityDetail_Success(t *testing.T) {
	activityJSON := `{
		"name": "Morning Run",
		"map": {
			"polyline": "_p~iF~ps|U",
			"summary_polyline": "short"
		}
	}`
	streamsJSON := `{
		"altitude": {"data": [100, 110, 120]},
		"distance": {"data": [0, 50, 100]},
		"latlng":   {"data": [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]},
		"time":     {"data": [0, 10, 20]}
	}`
	srv := fakeStrava(t, activityJSON, streamsJSON)
	defer srv.Close()

	app := newTestApp(t, srv.URL)
	rec := serveDetail(app, "12345")

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d: %s", rec.Code, rec.Body.String())
	}

	var result map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &result); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}

	if result["name"] != "Morning Run" {
		t.Errorf("expected name 'Morning Run', got %v", result["name"])
	}
	if result["polyline"] != "_p~iF~ps|U" {
		t.Errorf("expected polyline '_p~iF~ps|U', got %v", result["polyline"])
	}

	streams, ok := result["streams"].(map[string]any)
	if !ok {
		t.Fatal("expected 'streams' to be an object")
	}

	altitude, ok := streams["altitude"].([]any)
	if !ok || len(altitude) != 3 {
		t.Errorf("expected altitude to have 3 elements, got %v", streams["altitude"])
	}

	timeArr, ok := streams["time"].([]any)
	if !ok || len(timeArr) != 3 {
		t.Errorf("expected time to have 3 elements, got %v", streams["time"])
	}
}

func TestGetActivityDetail_MissingID(t *testing.T) {
	srv := fakeStrava(t, "{}", "")
	defer srv.Close()

	app := newTestApp(t, srv.URL)

	// Request with empty id — httprouter won't match the route, so we call directly.
	router := httprouter.New()
	router.HandlerFunc("GET", "/api/activities/:id/detail", app.GetActivityDetail)
	req := httptest.NewRequest("GET", "/api/activities//detail", nil)
	rec := httptest.NewRecorder()
	// httprouter won't match this, test via direct handler call without params.
	app.GetActivityDetail(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Errorf("expected 400, got %d: %s", rec.Code, rec.Body.String())
	}
}

func TestGetActivityDetail_NoPolyline(t *testing.T) {
	activityJSON := `{
		"name": "Indoor Ride",
		"map": {
			"polyline": "",
			"summary_polyline": ""
		}
	}`
	srv := fakeStrava(t, activityJSON, "")
	defer srv.Close()

	app := newTestApp(t, srv.URL)
	rec := serveDetail(app, "99999")

	if rec.Code != http.StatusBadRequest {
		t.Errorf("expected 400 for missing polyline, got %d: %s", rec.Code, rec.Body.String())
	}
}

func TestGetActivityDetail_StreamsFailGracefully(t *testing.T) {
	activityJSON := `{
		"name": "Run With No Streams",
		"map": {
			"polyline": "_p~iF~ps|U"
		}
	}`
	// Streams endpoint returns 404
	srv := fakeStrava(t, activityJSON, "")
	defer srv.Close()

	app := newTestApp(t, srv.URL)
	rec := serveDetail(app, "11111")

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 even when streams fail, got %d: %s", rec.Code, rec.Body.String())
	}

	var result map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &result); err != nil {
		t.Fatalf("failed to decode: %v", err)
	}

	streams, ok := result["streams"].(map[string]any)
	if !ok {
		t.Fatal("expected streams object")
	}

	// Streams should be present but with empty arrays
	for _, key := range []string{"altitude", "distance", "latlng", "time"} {
		arr, ok := streams[key].([]any)
		if !ok || len(arr) != 0 {
			t.Errorf("expected empty array for streams.%s, got %v", key, streams[key])
		}
	}
}
