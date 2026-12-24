# Setting up a new plugin from this template

Delete this file when you are done.

## 1. Create the repository

Click **Use this template** on GitHub, or run:

```sh
gh repo create OWNER/my-plugin --template palewire/openclaw-plugin-template --public --clone
```

## 2. Rename the placeholders

```sh
scripts/rename.sh my-plugin "My Plugin" MYPLUGIN OWNER
npm install
npm run format
npm run plugin:build
npm run check
```

This replaces `example-plugin`, `example_lookup`, `EXAMPLE_API_KEY` and the class names, and renames the files. The format step matters: longer names change how the formatter wraps lines, and `npm run check` fails without it.

If the service you wrap needs no API key, add `--no-key` first: `scripts/rename.sh --no-key my-plugin "My Plugin" MYPLUGIN OWNER`. It swaps in a keyless client (retry on rate limits and server errors, tests for the default network and timer), deletes the credentials code, and removes the key from the manifest and `AGENTS.md`.

Then delete `scripts/rename.sh`. Also set the copyright holder in `LICENSE`, the author in `package.json`, and the names in `.github/CODEOWNERS`.

A name or slug that starts with a digit, such as `101domain-mcp`, works: the script puts `Plugin` in front of class names so they stay valid (`Plugin101domainMCPClient`). Tool names and file names keep the digit. If you would rather have a different class name, rename it by hand after the script runs.

## 3. Write the plugin

- Put every HTTP call in the client class in `src/<slug>-client.ts`. Keep `src/index.ts` as wiring.
- Write the tests with fake responses only. Never touch the network or a real key.
- Rewrite `skills/<slug>/SKILL.md`. Keep it about judgment, not plumbing.
- After changing a tool, run `npm run plugin:build` and commit the manifest.

### Edits the script cannot do for you

Renaming only swaps names. Expect to edit these by hand:

- `README.md` and `skills/<slug>/SKILL.md`: rewrite both for your service.
- `openclaw.plugin.json`: the starter prompts, and a `toolMetadata` entry with `replaySafe: true` for every extra read-only tool. These fields survive `plugin:build`; `contracts.tools` is regenerated.
- `vitest.config.ts`: add every new source file to `coverage.include`, or the 90% floors will not see it.
- Tests for every new tool, and for each default fallback in your client. Vitest 5 counts a default `fetch` or timer as a function, so an uncovered one drops function coverage below the floor.
- Make a tool throw on failure. Never return an empty list for an error, and give the agent a flag such as `moreResults` whenever a limit stops a search with results left unread. Test that case. The first Bluesky release said "no more" when a limit stopped partway down a page.
- `CHANGELOG.md`: the first release's entry, with the version in `package.json`.

## 4. Set the listing

- **Icon.** Replace `assets/icon.png` with a square PNG, 512×512 recommended, that still reads at 16 px. Use a mark you have the right to use. It is picked up with no manifest field.
- **Category.** Set `categories` in `openclaw.plugin.json` to the best fit. New publishes accept `research` and `data-analytics`; check ClawHub for the current list.
- **Prompts.** Write three `recommendedPrompts`, each under 128 characters.
- **Tool metadata.** Keep `replaySafe: true` on read-only tools.
- **Description.** Write one plain sentence in `package.json`, with no "OpenClaw plugin:" prefix. ClawHub reads it from there, and it updates only when you publish a new version.

## 5. Check the version floor

`openclaw plugins build` never lowers `openclaw.compat.pluginApi`, `openclaw.build.openclawVersion` or `install.minHostVersion`, and a `latest` dev dependency can raise them past the version you actually run. Pin the dev dependency to a version you tested, and set all three floors to it. If they are too high, your plugin will refuse to install on older hosts.

## 6. Publish

1. Create a ClawHub token and add it as the `CLAWHUB_TOKEN` repository secret. A person does this, never an agent.
2. Open a pull request. The dry-run publish must pass.
3. Merge. Set the version in `package.json` and a matching `## [x.y.z]` section in `CHANGELOG.md`.
4. Push a tag that matches: `git tag vx.y.z && git push origin vx.y.z`.
5. Watch the release run. ClawHub scans the package before it goes public. The publish step has taken 10 to 25 minutes, and the workflow gives up at 30. Do not cancel or rerun it; check the listing first.
6. The last job creates a GitHub release with the changelog entry and the archive. A tag pushed before that job existed gets no release.
7. Test an install from ClawHub on a clean OpenClaw before you tell anyone (next section).

## 6b. Install and test it

- On a headless host: `openclaw plugins install clawhub:@OWNER/my-plugin --accept-capabilities`. Without the flag it stops and asks for consent.
- From inside a chat session, use the `plugins` tool instead. The CLI cannot reach a Gateway whose token is a secret reference. To change versions, uninstall then install, and check that the plugin is on `plugins.allow`.
- `plugins update` needs the Gateway stopped. A plugin that is already loaded drains in-flight work before it is replaced, so reload from a turn that is not using it.
- Do not trust a direct call to the client as proof. Run a fresh agent turn, or an isolated scheduled job, that has to call each tool, and read the tool names from the run record. Scheduled isolated sessions do see plugin tools.

### About the `provenance-invalid` label

`openclaw plugins list` shows `provenance-invalid` for a community plugin installed from ClawHub, even with a clean install record. It does not mean your package is broken. OpenClaw marks a plugin `trusted-official` only if its package is in the official plugin catalog. In the 2026.12.18 build, a community ClawHub install is not a documented case, so it falls to the catch-all reason. The tools work. It only matters for trust-gated capabilities such as hook agent turns and conversation access, which a read-only tool plugin does not use. Reinstalling does not change it. Check whether a newer release adds a clearer reason.

## 7. Repository settings

Squash merges only, delete branches on merge, wiki and projects off, Dependabot security updates and secret scanning on, and Actions tokens read-only. Add topics `openclaw`, `openclaw-plugin` and `openclaw-skill`.

## Lessons built into this template

- `openclaw plugins pack` leaves out the icon, README and license, so `scripts/pack-clawpack.sh` adds them.
- ClawHub's reusable workflow needs `actions: read` in the calling job, or GitHub refuses to start the run.
- The release job does not cache dependencies, so a poisoned cache cannot reach a published archive.
- Skills cannot publish keylessly yet, so a token is needed. Packages can use GitHub OIDC after a first token-based publish. Check whether that has changed.
- `plugins build` never lowers the version floors, so pin the `openclaw` dev dependency to a tested version. The first published releases of the earlier plugins were uninstallable on the host they were written on.
- Dependabot's security-update jobs fail on sub-dependencies of the `openclaw` dev dependency, which have no direct fix. That is not a problem with your workflows.
- Vitest 5 is the current floor. Keep the default-fetch and default-timer tests.
- New repositories get Dependabot PRs on their first day. Merge one group update, close the duplicates.
- The plugin API is experimental. Check OpenClaw's release notes when you bump the floor.
