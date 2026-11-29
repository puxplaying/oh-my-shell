#!/bin/sh
# In: TypeScript under src/. Out: the extension package in _build/.
set -ex

rm -rf _build

npx tsc

mkdir -p _build/schemas
cp metadata.json _build/
cp *.css _build/
cp -r icons _build/
cp schemas/*.gschema.xml _build/schemas/
glib-compile-schemas _build/schemas

# Compiled modules keep the src/ layout: extension.js at the top level, the
# dialog programs in their own directories.
find target -name '*.js' | while read -r src; do
    dest=$(echo "$src" | sed 's#^target##')
    mkdir -p "_build$(dirname "$dest")"
    cp "$src" "_build$dest"
done
