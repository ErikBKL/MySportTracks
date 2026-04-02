package main

import (
	"net/http"

	"github.com/julienschmidt/httprouter"
)

func (app *application) routes() http.Handler {
	mux := httprouter.New()

	mux.NotFound = http.HandlerFunc(app.notFound)
	mux.MethodNotAllowed = http.HandlerFunc(app.methodNotAllowed)

	// Strava OAuth2
	mux.HandlerFunc("GET", "/strava/login", app.Login)
	mux.HandlerFunc("GET", "/strava/callback", app.Callback)
	mux.HandlerFunc("GET", "/strava/athlete", app.GetAthlete)
	mux.HandlerFunc("GET", "/strava/activities", app.GetActivities)
	mux.HandlerFunc("GET", "/strava/activities/:id", app.GetActivityByID)

	// Frontend API
	mux.HandlerFunc("GET", "/api/activities/:id/detail", app.GetActivityDetail)

	// Serve static frontend files
	mux.ServeFiles("/static/*filepath", http.Dir("ui/static"))

	return app.recoverPanic(mux)
}
