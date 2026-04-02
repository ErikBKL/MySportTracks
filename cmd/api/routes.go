package main

import (
	"net/http"

	"github.com/julienschmidt/httprouter"
)

func (app *application) routes() http.Handler {
	mux := httprouter.New()

	mux.NotFound = http.HandlerFunc(app.notFound)
	mux.MethodNotAllowed = http.HandlerFunc(app.methodNotAllowed)

	mux.HandlerFunc("GET", "/status", app.status)

	// Strava OAuth2
	mux.HandlerFunc("GET", "/strava/login", app.stravaLogin)
	mux.HandlerFunc("GET", "/strava/callback", app.stravaCallback)
	mux.HandlerFunc("GET", "/strava/athlete", app.stravaGetAthlete)

	return app.recoverPanic(mux)
}
