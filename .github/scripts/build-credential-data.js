const fs = require("fs");

const path = require("path");

const outputDir = ".autogen";

// credentialTypeToDirectory function
function getCredentialTypePath(credentialType) {
    return `credential-definitions/${credentialType}`
}

// Paths 
const userConsentResourcePath = `resources/user-consent`
const userConsentTranslationsPath = userConsentResourcePath + "/translations"
function getUserConsentTranslationPath(lang) {
    return userConsentTranslationsPath + `/${lang}.json`
}

const userConsentGroupsPath = userConsentResourcePath + "/consent-groups.json"
const credentialTypesPath = outputDir + "/credential-types.json"
function getCredentialTypeTranslationPath(credentialType, lang) {
    if(lang) {
        return `${getCredentialTypePath(credentialType)}/translations/${lang}.json`
    }
    return `${getCredentialTypePath(credentialType)}/translations`
}
function getCredentialTypeUserConsentPath(credentialType) {
    return `${getCredentialTypePath(credentialType)}/user-consent/user-consent-map.json`
}
function getCredentialTypeInputFieldsTranslationPath(credentialType, lang) {
    return `${getCredentialTypePath(credentialType)}/input-fields/translations/${lang}.json`
}
function getCredentialTypeChangelogPath(credentialType) {
    return `${getCredentialTypePath(credentialType)}/changelog.md`
}

// Shared credential metadata (fields common to all credential types)
const credentialMetadataPath = "credential-metadata";
const metadataTranslationsPath = credentialMetadataPath + "/translations";
const metadataUserConsentPath = credentialMetadataPath + "/user-consent/user-consent-map.json";

function getCredentialTypeVersions(credentialType){
    const entries = fs.readdirSync(`./${getCredentialTypePath(credentialType)}`, {withFileTypes: true});
    return entries.filter((e) => {
        // get directories
        return e.isDirectory();
    }).map((dir) => dir.name)
}

// make sure folder exists
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}


// Check if file path exist and read data from file as json
function readFileOrThrow(filePath){

    // Validate that path folders exist
    if (!fs.existsSync(filePath)) {
        console.error(`Missing folder: ${filePath}`);
        process.exit(1); // exit with error → GitHub Action fails
    }
  
    const data = JSON.parse(
        fs.readFileSync(filePath, "utf8")
    );

    return data;
}

// Check if property exist
function validatePropertyExists(filePath, obj, searchProperties){

    if(searchProperties.length === 0){
        return
    }

    if(!obj){
        console.error(`File is corrupted or empty ${filePath}`);
        process.exit(1);
    }
    if (!obj[searchProperties[0]]) {
        console.error(`Missing ${searchProperties[0]} in ${filePath}`);
        process.exit(1);
    }
    const newObj = obj[searchProperties[0]];
    searchProperties.shift();
    validatePropertyExists(filePath,newObj,searchProperties)
}

// get all the languages available
function loadTranslations(path){
    // returns array of file names
    const files = fs.readdirSync(path);
    const jsonFiles = files.filter(f => f.endsWith(".json")).map(f => f.replace(/\.json$/, ""));
    return jsonFiles;
}

const data = {
    "consent_groups":{},
    "credential_types": {}
};

// Getting the date of version file creation

const { execFileSync } = require("child_process");

function getGitCreationDate(filePath) {
    try {
        const date = execFileSync(
            "git",
            [
                "log",
                "--diff-filter=A",
                "--follow",
                "--reverse",
                "--format=%aI",
                "--",
                filePath
            ],
            { encoding: "utf8" }
        )
            .trim()
            .split("\n")[0];

        if (!date) {
            return "";
        }

        const match = date.match(
            /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/
        );

        if (!match) {
            return "";
        }

        const [, year, month, day, hour, minute] = match;

        return `${year}.${month}.${day} ${hour}:${minute}`;
    } catch {
        return "";
    }
}

// Builds a claim { label, group } from a consent entry and its translations.
// Structured entries (e.g. learningOutcomes) keep a string label/group and get nested "claims".
// Nested fields without their own consent group inherit the parent group.
function buildClaim(consentEntry, translationEntries, langs, parentGroup) {
    const isStructured = consentEntry !== null && typeof consentEntry === "object";
    const group = isStructured ? (consentEntry.mapsTo ?? parentGroup) : (consentEntry ?? parentGroup);
    const claim = { "label": {}, "group": group };
    const childKeys = new Set();

    if (isStructured) {
        Object.keys(consentEntry).forEach(k => { if (k !== "mapsTo") childKeys.add(k); });
    }
    langs.forEach(lang => {
        const t = translationEntries[lang];
        if (t !== null && typeof t === "object") {
            claim.label[lang] = t.title;
            Object.keys(t).forEach(k => { if (k !== "title") childKeys.add(k); });
        } else {
            claim.label[lang] = t;
        }
    });

    if (childKeys.size > 0) {
        claim.claims = {};
        childKeys.forEach(childKey => {
            const childTranslations = {};
            langs.forEach(lang => {
                const t = translationEntries[lang];
                childTranslations[lang] = (t !== null && typeof t === "object") ? t[childKey] : undefined;
            });
            claim.claims[childKey] = buildClaim(isStructured ? consentEntry[childKey] : undefined, childTranslations, langs, group);
        });
    }
    return claim;
}

// 1. Get user consent groups

const translations = loadTranslations(userConsentTranslationsPath);
const claimsGroups = readFileOrThrow(userConsentGroupsPath);

data["consent_groups"] = {
    "available_languages": translations,
    "groups":{}
}

Object.keys(claimsGroups).map((group => {

    data["consent_groups"]["groups"][group]= {};


    translations.forEach(lang => {

        const groupTrans = readFileOrThrow(getUserConsentTranslationPath(lang));

        validatePropertyExists(getUserConsentTranslationPath(lang), groupTrans, [group,"title"]);
        validatePropertyExists(getUserConsentTranslationPath(lang), groupTrans, [group,"description"]);

        data["consent_groups"]["groups"][group]["label"] = {[lang]:groupTrans[group].title}
        data["consent_groups"]["groups"][group]["description"] = {[lang]:groupTrans[group].description}

    });

    validatePropertyExists(userConsentGroupsPath, claimsGroups, [group,"icon"]);

    if(claimsGroups[group].icon.startsWith("./")) {
        claimsGroups[group].icon = claimsGroups[group].icon.replace(".", userConsentResourcePath)
    }
    data["consent_groups"]["groups"][group]["icon"] = claimsGroups[group].icon
    
}));

// 2. Get shared metadata translations and consent groups
const metadataTranslationLangs = loadTranslations(metadataTranslationsPath);
const metadataTranslations = {};
metadataTranslationLangs.forEach(lang => {
    metadataTranslations[lang] = readFileOrThrow(`${metadataTranslationsPath}/${lang}.json`);
});
const metadataConsentMap = readFileOrThrow(metadataUserConsentPath);

// Metadata fields used by a credential version = union of keys of all its metadata-fields-map entries
function getMappedMetadataKeys(versionTypes) {
    const keys = new Set();
    Object.values(versionTypes?.profiles || {}).forEach(profile => {
        Object.values(profile.formats || {}).forEach(format => {
            Object.keys(format["metadata-fields-map"] || {}).forEach(k => keys.add(k));
        });
    });
    return [...keys];
}

// 3. Get all credential types
const credentialTypes = readFileOrThrow(credentialTypesPath);

Object.keys(credentialTypes).forEach(credentialType => {

    // a) Get all versions in credential type folder
    const versions = getCredentialTypeVersions(credentialType); 

    data.credential_types[credentialType] = {};

    for (const version of versions){

        const key = credentialType + "/" + version;

        // b) Get all translations for credential type
        const translations = loadTranslations(getCredentialTypeTranslationPath(key));

        // c) Get version metadata - changelog link if exists
        const  hasChangelog = fs.existsSync(getCredentialTypeChangelogPath(key));

        const versionMetadata = {
            "changelogs":  hasChangelog ? ("/"+ getCredentialTypeChangelogPath(key)) : "",
            "created_at": getGitCreationDate(key),
        }

        data.credential_types[credentialType][version] = {
            "label": {},
            "available_languages": translations,
            "version_metadata": versionMetadata,
            "claims":{},
            "metadata_claims":{}
        };

        // d) Get credential type label for each language 
        translations.forEach(lang => {
            const label = readFileOrThrow(getCredentialTypeTranslationPath(key, lang));

            validatePropertyExists(getCredentialTypeTranslationPath(key, lang), label, ["credential","title"]);
            data.credential_types[credentialType][version]["label"][lang] = label.credential.title;
        });

         // e) Get claims in human-readable translation.
        //    Structured entries (e.g. learningOutcomes) keep a string label/group and get nested "claims".
        //    Nested fields without their own consent group inherit the parent group.
        const claims = readFileOrThrow(getCredentialTypeUserConsentPath(key));

        const inputFieldTranslations = {};
        translations.forEach(lang => {
            inputFieldTranslations[lang] = readFileOrThrow(getCredentialTypeInputFieldsTranslationPath(key, lang));
        });

        Object.keys(claims).forEach(claim => {
            const claimTranslations = {};
            translations.forEach(lang => {
                claimTranslations[lang] = inputFieldTranslations[lang][claim];
            });
            data.credential_types[credentialType][version]["claims"][claim] = buildClaim(claims[claim], claimTranslations, translations);
        });

         // f) Get metadata claims: only metadata fields mapped by this version's formats (see credential-types.json).
        getMappedMetadataKeys(credentialTypes[credentialType][version]).forEach(metadataKey => {
            if (metadataConsentMap[metadataKey] === undefined) {
                console.error(`Missing consent group for metadata field ${metadataKey} in ${metadataUserConsentPath}`);
                process.exit(1);
            }
            const metadataClaimTranslations = {};
            metadataTranslationLangs.forEach(lang => {
                metadataClaimTranslations[lang] = metadataTranslations[lang][metadataKey];
            });
            data.credential_types[credentialType][version]["metadata_claims"][metadataKey] =
                buildClaim(metadataConsentMap[metadataKey], metadataClaimTranslations, metadataTranslationLangs);
        });

        //console.log(`✔ Processed ${key}`);
    }
})

fs.writeFileSync( path.join(outputDir, "credentials.json"), JSON.stringify(data)); // (data, null, 2)); for pretty JSON