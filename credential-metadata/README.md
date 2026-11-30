# Credential Metadata

This directory defines the metadata fields that are common to all credential types, in a format-agnostic way.
Metadata fields are structured as key-value pairs and are shared across credential types. Each credential type maps them to its credential attributes in `<profile>/<format>/metadata-fields-to-credential-map.json`.

## Contents

- [translations](translations) – Translated metadata field labels organised by language
- [example.json](example.json) – Example metadata for reference and testing
- [schema.json](schema.json) – JSON Schema defining the structure and constraints of metadata fields

## References

For the list of metadata fields and the mapping rules, see the [credential metadata specification](../specifications/credential-metadata.md).
