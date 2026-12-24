# Changelog

All notable changes are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project follows
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `scripts/rename.sh --no-key` swaps in a keyless client with a retry and tests for the default network and timer, and removes the credentials code and the key from the manifest.
- A setup guide section on the edits the rename script cannot do, installing and testing from ClawHub, and what the `provenance-invalid` label means.

### Fixed

- `scripts/rename.sh` no longer writes invalid class names when the name starts with a digit. Found porting `101domain-mcp`.

### Changed

- The setup steps now run `npm run format` after renaming, because longer names change line wrapping.

## [0.1.0]

First release.

### Added

- `example_lookup`: a read-only example tool. Replace this entry.
