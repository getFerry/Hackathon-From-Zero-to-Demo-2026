.DEFAULT_GOAL := help
.PHONY: help doctor setup install env up down reset logs psql migrate seed generate studio \
	start dev web api worker typecheck build ci clean

COMPOSE := docker compose
VENV := apps/worker/.venv

help:
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z_-]+:.*## / {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

doctor: ## Check required tools
	@for tool in node npm python3 docker; do command -v $$tool >/dev/null || echo "MISSING: $$tool"; done
	@docker info >/dev/null 2>&1 || echo "WARNING: the Docker daemon is not running"
	@echo "doctor done"

setup: install env up migrate seed ## First-time setup
	@echo ""
	@echo "Ready. Start the apps with: make dev"

install: ## Install node + python deps
	npm install
	python3 -m venv $(VENV)
	$(VENV)/bin/pip install -q -r apps/worker/requirements.txt

env: ## Create .env from .env.example if missing
	@if [ -s .env ]; then echo ".env already exists, leaving it alone"; else cp .env.example .env && echo "Created .env"; fi

up: ## Start postgres + minio and create the bucket
	$(COMPOSE) up -d --wait db minio
	$(COMPOSE) up --no-deps create-bucket

down: ## Stop containers
	$(COMPOSE) down

reset: ## Delete local database and uploaded files
	@printf "This deletes the local database and all uploaded files. Continue? [y/N] "; \
	read answer; [ "$$answer" = "y" ] || { echo "Aborted"; exit 1; }
	$(COMPOSE) down -v

logs: ## Follow container logs
	$(COMPOSE) logs -f

psql: ## Open psql in the db container
	$(COMPOSE) exec db sh -c 'psql -U $$POSTGRES_USER -d $$POSTGRES_DB'

seed: ## Create the dev user (dev@getferry.eu / password123)
	npm run seed -w @app/api

migrate: ## Apply drizzle migrations
	npm run migrate -w @app/db

generate: ## Generate drizzle migration from schema changes
	npm run generate -w @app/db

studio: ## Open drizzle studio
	npm run studio -w @app/db

start: up migrate dev ## Infra + migrate + apps

dev: ## Run api + web
	$(MAKE) -j2 api web

web: ## Run web
	npm run dev:web

api: ## Run api
	npm run dev:api

worker: ## Run python worker
	cd apps/worker && .venv/bin/python main.py

typecheck: ## Typecheck all workspaces
	npm run typecheck

build: ## Build web
	npm run build -w @app/web

ci: typecheck build ## What CI runs

clean: ## Remove build output and venv
	rm -rf apps/*/dist $(VENV)
