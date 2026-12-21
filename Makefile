# "make" lists the targets. The tests only use throwaway Thunderbird profiles, never your own.
# To test with another Thunderbird: make test-e2e TB=/path/to/thunderbird
# To see the windows during the tests: make test-e2e TB_ARGS=

TB_ARGS ?= -headless
export TB_ARGS
ifdef TB
export TB
endif

.PHONY: help build lint test test-unit test-e2e test-perf screenshots clean

help: ## List the targets
	@awk -F ':.*## ' '/^[a-z0-9-]+:.*## / { printf "  %-12s %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

build: ## Build the add-on: dist/colorizer-<version>-tb.xpi
	node tools/build.mjs

lint: build ## Validate the XPI as addons.thunderbird.net does (its addons-linter version, via npx)
	node tools/lint.mjs

test: test-unit test-e2e ## Run all tests

test-unit: ## Run the unit tests (fast, without Thunderbird)
	npm test

test-e2e: ## Run the end-to-end tests in a throwaway Thunderbird (takes minutes)
	python3 test/e2e/test_colors.py
	python3 test/e2e/test_perf.py

test-perf: ## Only the test with 20,000 messages
	python3 test/e2e/test_perf.py

screenshots: ## Retake the screenshots for the listing
	python3 test/e2e/screenshots.py

clean: ## Delete the built add-on
	rm -rf dist
