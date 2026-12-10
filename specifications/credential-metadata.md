# Credential Metadata

This document defines the shared **credential metadata**: fields that are common to all credential types, and how they are mapped into each credential type.

It is intended to be used alongside the [Credential Type Folder Structure](credential-type-structure.md), which describes how individual credential types are structured.

## Purpose

Some information does not depend on the credential type, for example details about the parties involved in issuing a credential (such as the issuer and the awarding body). Instead of repeating these fields in every credential type, they are defined once in the [`credential-metadata/`](../credential-metadata) folder and shared across all credential types.

The set of metadata fields is not fixed. New fields can be added over time.

Each credential type only defines **where** these fields are placed in its credentials, using a metadata mapping file in each format.

## Folder Structure

```text
/credential-metadata/
  ├── translations/
  │     └── en.json
  ├── example.json
  ├── schema.json
  └── README.md
```

### schema.json

`schema.json` defines the JSON Schema for the metadata fields, specifying their structure, rules, and validation constraints.

Multilingual values are defined as language maps (`"x-format": "languageMap"`). A language map is an object whose keys are ISO 639-1 language codes (e.g. `en`, `sl`) and whose values are the text in that language:

```json
"issuerName": {
  "en": "University of Ljubljana",
  "sl": "Univerza v Ljubljani"
}
```

### example.json

`example.json` provides example metadata that conforms to the schema. It is used for reference and testing.

### translations/

The `translations` folder contains translations for **metadata field labels** used in user interfaces.

* `en.json` MUST always exist and defines the canonical key set.
* Additional languages can be added using ISO 639-1 language codes, and must contain the same keys as `en.json`.

## Mapping Metadata to a Credential

Each format of each credential type includes a `metadata-fields-to-credential-map.json` file, placed next to `input-fields-to-credential-map.json`:

```text
/credential-definitions/<credential-type>/<version>/<profile>/<format>/
  ├── examples/
  ├── input-fields-to-credential-map.json
  ├── metadata-fields-to-credential-map.json
  ├── schema.json
  └── README.md
```

The file is a JSON object where:

* each **key** is a metadata field defined in `credential-metadata/schema.json`;
* each **value** is the path of the corresponding attribute in the credential
  
>The mapping does not need to include every field defined in the metadata schema. Include only the fields that the format uses. If a field is not needed, or the format has no attribute for it, leave it out of the file. Do not add it with an empty value, null or a placeholder. A field that is not in the mapping is not written to the credential.
  
Example (EDC, W3C VC):

```json
{
  "issuerName": "$.issuer.legalName",
  "country": "$.issuer.location.address.countryCode.prefLabel",
  "locationDescription": "$.issuer.location.description"
}
```

Example (Open Badge, W3C VC), with a field that has no equivalent:

```json
{
  "issuerName": "$.issuer.name",
  "country": "$.issuer.address.addressCountry",
}
```

When a credential is generated, the metadata mapping is applied together with `input-fields-to-credential-map.json`. The input fields provide the credential-specific data and the metadata fields provide the shared data.

## Rules

* Fields defined in credential metadata MUST NOT be redefined in a credential type's `input-fields/`.
* Every format MUST include a `metadata-fields-to-credential-map.json`.
* Mapping keys MUST NOT contain fields that are not defined in `credential-metadata/schema.json`.
* A mapping MAY include only a subset of the metadata fields. Fields that are not used by the format MUST be omitted rather than mapped to an empty value or placeholder.
  