# Contributing

Use Node.js 22 or later and run `npm test` from the repository root. Set `YTMS_CHROME` to a local Chrome executable to include the browser scenario. Load `extension/` unpacked in a separate Chrome profile for manual development.

- For UI changes, update the English and Russian keys in `extension/i18n.mjs` and verify both languages.
- For quality, transfer or file handling changes, add a focused regression using the local fixtures.
- For permission or storage changes, update [privacy](PRIVACY.md) and [architecture](docs/ARCHITECTURE.md) in the same change.

Include the behavior change and checks in your PR. [Testing](docs/TESTING.md) · [Releasing](docs/RELEASING.md)
