# Troubleshooting Guide

This README is meant be be a location that devs can come to in the future when troubleshooting issues related to this or other applications. It will act as a living document that records issues as they happen and resolutions for them to better aid future developers when they inevitable encounter the same issues.

## Table Of Contents (TOC)

- [Exit Codes](#exit-codes)
- [Issuing Certificate Authority Issues](#issuing-certificate-authority-issues)
  - [Client Error: Invalid Peer Certificate: Unknown Issuer](#client-error-invalid-peer-certificate-unknown-issuer)
- [Package Manager Install Issues](#package-manager-install-issues)
  - [Download request for repo:path: is forbidden for user:](#download-request-for-repopath-is-forbidden-for-user)

## Exit Codes

- `0`: Successful termination
- `1`: Catch-all for general errors

## Issuing Certificate Authority Issues

### Client Error Invalid Peer Certificate Unknown Issuer

When working on this project I encountered a pretty niche certificate error that stumped me for a while. I was eventually able to get it figured out, but not after bashing my head against the wall a few times first. I wanted to share my issue I was facing here and the steps I took that eventually solved it just in case anyone else runs into this problem.

#### The Problem

For context, the task I was working on was adding the node-oracledb npm package to our Deno project. While this was not the first package we added, it was the first from npm. So following the general steps to include an NPM package in a Deno project in Deno's documentation, I updated the deno.json file to include:

```json
{
  "imports": {
    "@std/assert": "jsr:@std/assert@1",
    "@std/path": "jsr:@std/path@^1.1.2",
    "@std/testing": "jsr:@std/testing@^1.0.15",
    "oracledb": "npm:oracledb"
  },
  "nodeModulesDir": "auto"
}
```

This does a few things, first it says to deno to use the oracledb package from the npm registry, and to store its contents in a node_modules directory. Now, since this project is developed internally at Boeing, the default registry for npm packages is NOT npm, actually its [sres](https://sres.web.boeing.com/ui/packages). When I ran the project with deno run, Deno attempted to fetch the npm package from the configured npm registry (our corporate Artifactory) and failed with a TLS error:

`error: Failed loading https://sres.web.boeing.com/... for package "oracledb"
Caused by: invalid peer certificate: UnknownIssuer`

The TLS failure means Deno did not trust the certificate chain presented by the Artifactory server. In our environment the corporate Artifactory is signed by an internal CA (corporate/intermediate root), which is not present in Deno’s default trusted root set.

This was not a problem beforehand when installing Deno's standard library tooling (thats the @std packages) because deno is pulling from the [javascript registry](https://jsr.io/), which deno owns, and therefore trusts the issuing CA. But when pulling in a package from a registry that deno did not recognize (the sres thing, which is configured in C:/Users/{user}/.npmrc), it panicked and said no way.

#### Failed Solutions

One solution to this problem that I had tried was to add the sres certificate to my Trusted Root Certification Authorities folder (in certlm.msc) and try again but with a new cert that I thought deno would respect. This turned out to not work.

Deno uses rustls and a built-in root store — it does not automatically read Windows’ certificate store. So importing the CA into Windows’ Trusted Root (certlm) alone did not make Deno trust that CA. Because Deno was contacting the corporate registry (Artifactory) rather than the public npm registry, the fetch failed during package resolution.

This lead me down a whole rabbit whole of CA spaghetti, system configuration, inSite knowledge seeking, and too much googling, but I eventually found a solution that worked.

#### The Solution

The TL;DR of it is that I used a specific command to register the npm package with Deno while explicitly providing the corporate CA. The command was: `deno install --cert='{cert_name}.pem' --allow-scripts=npm:oracledb`

#### Why did this work?

The `--cert='{cert_name}.pem'` flag tells Deno to trust the PEM file provided for TLS verification. Deno will then accept the Artifactory certificate chain signed by that CA.

Additionally, running deno install with `--allow-scripts=npm:oracledb` lets Deno run the package installation script that the oracledb npm package supplies (oracledb needs its npm install script). After running that install command with the --cert flag, the package was fetched successfully from our Artifactory and the module I was building's import statement `import oracledb from "oracledb";` was resolved.

#### So how do you do this if you have the issue?

Begin by exporting the corporate CA that signs Artifactory. (PEM / Base-64 .CER) (Windows 11 on MS Edge browser)

Open the Artifactory URL in a browser, then click on the padlock in the top left corner.

![SRES site info button](./images/sres_site_info_button.png)

Then click on the "Connection is secure" button.

![connection secure button](./images/connection_seure_button.png)

Then click on the "Show Certificates" button.

![show certificates button](./images/show_certificates_button.png)

Then click on the "Details" tab, click the Root CA to select it, and click export to save it.

![certificate export](./images/certificate_export.png)

Choose “Base-64 encoded”. Convert to `.pem` by replacing the filename's extension with `.pem` instead of `.crt`.

From:

![save crt change](./images/cert_save_crt_change.png)

To:

![cert pem change](./images/cert_save_pem_change.png)

Then you need to verify that you downloaded an actual `.pem` file. You can do this by opening the file in any text editor, I decided to just use notepad.

The file should start with "-----BEGIN CERTIFICATE-----" and end with "-----END CERTIFICATE-----". Below is mine as an example. I've blacked out the content for security purposes.

![pem verification](./images/pem_verification.png)

Place the PEM in your project (e.g., project root next to deno.json) — I named mine BBASRCAG2.pem because thats the acronym/shorthand for what the full certification was downloaded and saved as.

![cert in project root](./images/cert_in_project_root.png)

and now you should be okay to run the `deno install` command as long as you use the `--cert='{cert_name}.pem'` flag with your newly added certificate as the argument.

**!IMPORTANT**: PLEASE remember to add `*.pem` and `*.crt` to your `.gitignore` file, the sres CA (or any other CA on that note) might be publicly accessible within the web or a companies intranet, but that does not mean its okay to commit it to your repo. Treat your CA as a secret, because it IS a secret.

#### Extra troubleshooting tips

1. Make sure the PEM is actually a PEM (text) file that contains: -----BEGIN CERTIFICATE----- ... -----END CERTIFICATE-----
2. Confirm you exported the issuer CA (intermediate or root), not the server leaf certificate. If validation still fails, export the intermediate and the root and concatenate both into one PEM file (Deno accepts multiple PEM blocks in a single file).
3. Test the PEM with curl: `curl --cacert ./BBASRCAG2.pem https://sres.web.boeing.com -v` If curl validates, the PEM is correct for that host.
4. Check which npm registry Deno is using: npm config get registry If that points to Artifactory, Deno will attempt fetches from there — so the corporate CA must be trusted.
5. Avoid using `--unsafely-ignore-certificate-errors` except for short-term local debugging. Prefer providing the correct PEM via `--cert` or using a trusted CA.
6. Why we don’t just point Deno to public npm? Our environment is configured to use the corporate Artifactory (for caching, audit, and internal packages). Overriding this can break access to internal packages and may violate company policy — talk to the platform/IT team before changing registry config.

#### Short checklist for future devs

If you see UnknownIssuer:

- Verify registry: npm config get registry
- Export corporate CA (PEM) — make sure it’s the issuer CA
- Use --cert when running or installing with Deno
- If installing a package that runs npm scripts, use `deno install --cert="..." --allow-scripts=npm:<package>`
- Test with curl to confirm the PEM is correct

That’s it! Good luck to you, and if you're reading this i'm sorry you're encountering this error, I just hope my little write up might help you and make your day easier.

## Package Manager Install Issues

### Download request for repo:path: is forbidden for user:

#### Scope

- Environment:
  - Deno (with 'npm:' specifier support)
  - corporate Artifactory
  - Windows developer workstation (PowerShell shown)
  - Deno CLI commands.
- Problem: Deno failed to cache or install Puppeteer due to Artifactory access/resolution issues, initially returning 403 Forbidden and later “package does not exist” for a transitive dependency.

#### Summary (one-paragraph)

Deno reported a 403 Forbidden Error when attempting to fetch a package (puppeteer). After adding authentication (.npmrc) and correcting the registry target, Deno attempted to fetch @puppeteer/browsers@2.10.10, which did not exist in our Artifactory; the registry only had @puppeteer/browsers@2.10.9. The practical resolution was to select a Puppeteer version whose transitive resolutions existed in Artifactory (temporary). This writeup explains the timeline, exact commands, and the final remediation choices.

#### Symptoms

deno install (deno cache) failed while resolving npm packages for puppeteer.
Errors included:

- 403 Forbidden when attempting to download a transitive tarball.
- Later: “npm package '@puppeteer/browsers' does not exist”
- Or: “Could not find npm package tarball at: https://.../@puppeteer/browsers/-/browsers-2.10.10.tgz”

#### Key error messages (captured)

- Failed caching npm package 'webdriver-bidi-protocol@0.2.11' — 403 Forbidden
- Could not find npm package tarball at: https://.../@puppeteer/browsers/-/browsers-2.10.10.tgz
- npm package '@puppeteer/browsers' does not exist

#### Investigation steps

Reproduced the error with the deno install command to observe the exact failing URL and message.

- Command used:
  - deno install --cert='./[my-cert-here].pem' --allow-scripts
- Verified local network access and permissions by downloading the package tarball(s) via the browser.
  - Observation: the browser could download puppeteer tars manually, so the user account had read access through the browser session.
- Created a project-level .npmrc with registry and authentication token (token obtained from Artifactory web UI).
- Re-ran deno command; Deno progressed past authentication but then reported it could not find a specific @puppeteer/browsers tarball that Deno attempted to fetch.
- Inspected Artifactory UI (UI package view and “Set Me Up” instructions) to discover the correct registry endpoint and which repo contains the package.
- Tried different puppeteer versions to find one whose transitive dependencies resolved to versions actually present in Artifactory. Found a compatible version that worked.
- Verified that Deno sometimes requested a version not present in Artifactory (e.g., requested 2.10.10 while repo had 2.10.9). Confirmed this was likely a transitive/resolution mismatch on Deno/npm resolver side or Artifactory metadata mismatch.

#### Findings (root causes)

- Primary cause: Artifactory did not contain the specific transitive tarball that Deno attempted to download. Deno’s resolution led to a transitive version that was missing from the registry mirror.
- Contributing issues:
  - Deno (npm resolver) can select a transitive version compatible with ranges, and Artifactory may not have every version cached.
  - Browser download worked because the browser may use a different flow (session authentication, different URL) or the web UI exposes available versions; but Deno performs exact tarball requests.
  - Incorrect or incomplete registry selection (.npmrc) or use of a remote repo without the necessary cached tarballs can also cause failures.
  - Key observation: specifying an explicit transitive version sometimes did not force Deno to that exact tarball (Deno still attempted to fetch a different minor version) — this suggests Deno resolution plus Artifactory metadata interplay can be non-trivial.

#### Exact Steps Taken

- The first thing I did was create a new auth token in our artifactory to bypass the forbidden error.
  - Go to the package you want to install in the artifactory web app, for me this was at: https://sres.web.boeing.com/ui/packages/npm:%2F%2Fpuppeteer-core/24.20.0
  - Click on the "Set Me Up" button to establish a new auth token and access to the package.
  - Select the repo location (this can be found by looking at the location tab in the package screen), then click "Generate Token & Create Instructions" button.
  - Open your .npmrc file (likely in C:/Users/[yourUserHere]/`.npmrc`).
  - Add and save the newly created token and instructions to your `.npmrc` file.
- After updating my `.npmrc` file, i was able to get past the auth error, but then I encountered another error: `error: Failed caching npm package '@puppeteer/browsers@2.10.10' Caused by: Could not find npm package tarball at: https://sres.web.boeing.com/artifactory/api/npm/npm-remote/@puppeteer/browsers/-/browsers-2.10.10.tgz`
- I ended up finding that the version of the package Deno was trying to download did not exist in our artifactory.
- The solution was to change the downloaded version of my package from `24.20.0` to `24.18.0`, which had a dependency who's (lower) version DID exist in the artifactory.
- This let Deno properly install the package and complete successfully.

#### Final resolution, Short-term, working approach used in this case:

- Picked and pinned a Puppeteer version whose transitive dependencies resolved to versions actually present in Artifactory (e.g., use puppeteer@24.18.0 that resolved successfully against available @puppeteer/browsers versions).
- Verified deno install / deno cache succeeded with that pinned version.
- It avoids blocking development while waiting for Artifactory fixes or admin action.
- Request Artifactory admin to add the missing tarball(s) or enable the repo(s) to fetch/cache the missing versions from upstream (npmjs) so future installs are robust.

#### Developer notes / lessons learned

- Deno’s npm resolver can request transitive dependency versions that aren’t obvious from top-level package.json; Artifactory mirrors must have the exact tarballs available or proxy to npmjs.
- Browser download success does not guarantee that programmatic npm resolution (tarball path) will match; the programmatic resolver requests tarballs by path and version and will fail if that exact file is missing.
- When troubleshooting 403/404 npm fetches:
  - Confirm .npmrc is present in the same working directory and contains correct registry URL and auth token.
  - Verify the exact tarball URL (from the Deno error).
  - Check the repository type in Artifactory (remote vs virtual vs local vs cached).
  - If Deno requests a version that doesn’t exist, either pin to a version that works or ask the admin to add that tarball.

#### Example minimal .npmrc template (replace placeholders)

Save this in your project root (and/or in %USERPROFILE%/.npmrc) to let Deno use your corporate registry:

```
registry=https://sres.web.boeing.com/artifactory/api/npm/npm-releases/
//sres.web.boeing.com/artifactory/api/npm/:_auth=[yourAuthToken]
//sres.web.boeing.com/artifactory/api/npm/:email=[yourEmail]
//sres.web.boeing.com/artifactory/api/npm/:always-auth=true
cafile=C:\Users\bo816f\.ssl\certs\boeing-ca-bundle.pem
strict-ssl=true

registry=https://sres.web.boeing.com/artifactory/api/npm/npm-remote/
//sres.web.boeing.com/artifactory/api/npm/npm-remote/:_authToken=[yourAuthToken]
//sres.web.boeing.com/artifactory/api/npm/npm-remote/:email=[yourEmail]
//sres.web.boeing.com/artifactory/api/npm/npm-remote/:always-auth=true

registry=https://sres.web.boeing.com/artifactory/api/npm/npm-remote-cache/
//sres.web.boeing.com/artifactory/api/npm/npm-remote-cache/:_authToken=[yourAuthToken]
//sres.web.boeing.com/artifactory/api/npm/npm-remote-cache/:email=[yourEmail]
//sres.web.boeing.com/artifactory/api/npm/npm-remote-cache/:always-auth=true

registry=https://sres.web.boeing.com/artifactory/api/npm/npm-releases/
//sres.web.boeing.com/artifactory/api/npm/npm-releases/:_authToken=[yourAuthToken]
//sres.web.boeing.com/artifactory/api/npm/npm-releases/:email=[yourEmail]
//sres.web.boeing.com/artifactory/api/npm/npm-releases/:always-auth=true
```

#### Escalation checklist (what to include when contacting Artifactory admin)

- Exact Deno error output (copy/paste)
- The failing tarball URL (from the error)
- The repo name you think is appropriate (e.g., npm-remote-cache)
- Evidence that you can download other versions manually (screenshot or tarball)

#### Plain Text Summary

After some experimenting I've found a solution.
Basically, when I replaced the .npmrc file with an updated auth token, deno DID get past the auth and try to fetch the package, but remember we hit that error:

```
error: npm package '@puppeteer/browsers' does not exist. and error: Failed caching npm package '@puppeteer/browsers@2.10.10' Caused by: Could not find npm package tarball at: https://sres.web.boeing.com/artifactory/api/npm/npm-remote/@puppeteer/browsers/-/browsers-2.10.10.tgz
```

Well, I looked into the actual puppeteer package, (because I could download it from the artifactory web app directly to my downloads folder) and I saw that it was using @puppeteer/browsers@2.10.9. **BUT** what Deno was try to pull was @puppeteer/browsers@2.10.10, which does **not** exist in the artifactory, only 2.10.9!
So deno was trying to pull a version that did not exist, for whatever reason. Even though the puppeteer package actually explicitly says version 2.10.9 in the package's `package.json` file. I chalked it up to some small indexing or other error that could turn a 9 into a 10 but whatever.
What I ended up doing was checking our artifactory for older versions of puppeteer to see if they used different versions of the `@puppeteer/browsers` package, and sure enough, it did have 1 more version (24.18.0 instead of 24.20.0) that included a `@puppeteer/browsers` version 2.10.8.
This version also ended up download 1 small versions higher, even though the package.lock file specified 2.10.8 as the dependency version, it actually downloaded 2.10.9. This ended up working because that version actually existed in the artifactory. Also, specifying the explicit `@puppeteer/browsers` version in my `deno.json` file with @2.10.9 did not work either, that tried to download version 2.10.10 as well.

[Return To Top](#troubleshooting-guide)
