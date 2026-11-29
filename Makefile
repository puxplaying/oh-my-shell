# Retrieve the UUID and the display version from ``metadata.json``
UUID = $(shell grep -E '^[ ]*"uuid":' ./metadata.json | sed 's@^[ ]*"uuid":[ ]*"\(.\+\)",[ ]*@\1@')
VERSION = $(shell grep -E '"version-name":' ./metadata.json | awk -F\" '{print $$4}')

ifeq ($(XDG_DATA_HOME),)
XDG_DATA_HOME = $(HOME)/.local/share
endif

ifeq ($(strip $(DESTDIR)),)
INSTALLBASE = $(XDG_DATA_HOME)/gnome-shell/extensions
else
INSTALLBASE = $(DESTDIR)/usr/share/gnome-shell/extensions
endif
INSTALLNAME = $(UUID)

sources = src/*.ts src/*/*.ts *.css metadata.json schemas/*.xml icons/*

.DEFAULT_GOAL := all

.PHONY: all help check test compile clean install local-install uninstall zip-file enable disable debug listen

define HELP
make targets:
  check            Type-checks src against the GNOME introspection types.
  test             Runs the unit tests of the shell-independent logic.
  compile          Builds the extension into _build/.
  zip-file         Compiles and produces an installable zip.
  local-install    Builds and installs into the user extension directory.
  install          Installs into DESTDIR, for packagers.
  uninstall        Removes the installed extension.
  enable disable   Enables or disables the extension.
  debug            Builds, installs, and starts a nested GNOME session.
  listen           Follows the gnome-shell journal output.
  clean            Deletes target/ and _build/.
endef
export HELP

help:
	@echo "$$HELP"

all: check test compile

# Unit tests of the shell-independent logic (key handling, geometry decisions)
test:
	node --test tests/

# The type check is the API gate: it fails on any mutter or St call that no
# longer exists in the running GNOME version.
check: node_modules/.package-lock.json
	npx tsc --noEmit --incremental false

node_modules/.package-lock.json: package.json package-lock.json
	npm ci --no-audit --no-fund

compile: $(sources) clean
	./scripts/transpile.sh

clean:
	rm -rf _build target tsconfig.tsbuildinfo

install:
	rm -rf $(INSTALLBASE)/$(INSTALLNAME)
	mkdir -p $(INSTALLBASE)/$(INSTALLNAME)
	cp -r _build/* $(INSTALLBASE)/$(INSTALLNAME)/

uninstall:
	rm -rf $(INSTALLBASE)/$(INSTALLNAME)

enable:
	gnome-extensions enable "$(UUID)"

disable:
	gnome-extensions disable "$(UUID)"

local-install: compile install enable

# Nested compositor, so the extension can be exercised without touching the session
debug: local-install
	dbus-run-session gnome-shell --devkit --wayland

listen:
	journalctl -o cat -n 0 -f "$$(which gnome-shell)" | grep -v warning

zip-file: compile
	cd _build && zip -qr "../$(UUID)_$(VERSION).zip" .
