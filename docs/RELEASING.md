# Releasing

1. Update the version in `extension/manifest.json` and record user-facing changes in [CHANGELOG](../CHANGELOG.md).
2. Run `npm test` with Chrome available, then build with `python3 scripts/package-release.py`.
3. Extract the ZIP, check that `manifest.json` and license notices are at the root, and load it in a clean Chrome profile.
4. Tag the tested commit as `v<manifest.version>`. Publish `media-saver-chrome.zip` and `SHA256SUMS.txt` through GitHub Releases with release notes. The stable ZIP filename lets the README link directly to the latest build.
5. Download the public assets, verify their checksum and verify the README's direct download link.

Builds and updates are distributed through GitHub Releases.
