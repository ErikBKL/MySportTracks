# ==================================================================================== #
# HELPERS
# ==================================================================================== #

## help: print this help message
.PHONY: help
help:
	@echo 'Usage:'
	@sed -n 's/^##//p' ${MAKEFILE_LIST} | column -t -s ':' |  sed -e 's/^/ /'


# ==================================================================================== #
# QUALITY CONTROL
# ==================================================================================== #

## audit: run quality control checks
.PHONY: audit
audit: test
	go mod tidy -diff
	go mod verify
	test -z "$(shell gofmt -l .)" 
	go vet ./...
	go run honnef.co/go/tools/cmd/staticcheck@latest -checks=all,-ST1000,-U1000 ./...
	go run golang.org/x/vuln/cmd/govulncheck@latest ./...

## test: run all tests (Go + TypeScript)
.PHONY: test
test: test/go test/ui

## test/go: run Go tests
.PHONY: test/go
test/go:
	go test -v -race -buildvcs ./...

## test/ui: run TypeScript frontend tests
.PHONY: test/ui
test/ui:
	npx vitest run

## test/cover: run all tests and display coverage
.PHONY: test/cover
test/cover:
	go test -v -race -buildvcs -coverprofile=/tmp/coverage.out ./...
	go tool cover -html=/tmp/coverage.out

## upgradeable: list direct dependencies that have upgrades available
.PHONY: upgradeable
upgradeable:
	@go run github.com/oligot/go-mod-upgrade@latest

# ==================================================================================== #
# DEVELOPMENT
# ==================================================================================== #

## tidy: tidy modfiles and format .go files
.PHONY: tidy
tidy:
	go mod tidy -v
	go fmt ./...

## build/ui: compile TypeScript frontend
.PHONY: build/ui
build/ui:
	npx esbuild ui/src/app.ts --bundle --outfile=ui/static/js/app.js --sourcemap

## build: build everything (frontend + Go)
.PHONY: build
build: build/ui
	go build -o=/tmp/bin/api ./cmd/api

## run: build and run the application
.PHONY: run
run: build
	/tmp/bin/api

## watch: rebuild frontend on file changes (for development)
.PHONY: watch
watch:
	npx esbuild ui/src/app.ts --bundle --outfile=ui/static/js/app.js --sourcemap --watch
