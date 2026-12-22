# Release Paste & Shop

## Before your first push from each clone

Use the no-reply address shown in [GitHub email settings](https://github.com/settings/emails). Enable **Keep my email addresses private** for commits and merges made on GitHub. Set the same address for this clone and enable the privacy hook after reviewing it. Check for existing hooks first if you already use a hook manager.

```sh
git config --local user.email "YOUR_ID+YOUR_USERNAME@users.noreply.github.com"
git config --local core.hooksPath .githooks
npm run privacy
```

The hook needs Node.js and a full clone. It checks outgoing history, including files deleted in later commits. Use `git show <object-id>` locally to inspect a finding. Never paste that output into a public issue. Fix every affected commit before pushing. If a credential was published, revoke it immediately.

GitHub push protection covers supported secrets. The local hook also checks commit identities, private IPv4 addresses, personal paths, emails and common credential formats. Use loopback addresses and example.com for examples. CI checks pull requests and release history but runs after upload. Inspect screenshots and binary files manually. Neither check guarantees that private data will be caught.

Marketplace and HACS read public GitHub repositories. Publish from a clean checkout. Never merge an old copy of the history back into the repository.

Set a GitHub description such as **Bulk paste import for Home Assistant to-do lists** and add the topics `home-assistant`, `hacs`, `lovelace`, and `todo`. Keep Issues enabled. The [Marketplace validation workflow](../.github/workflows/marketplace.yml) runs on public repositories. [Repository requirements](https://contributors.home-assistant.io/marketplace/reference/repository-structure/)

## Publish a release

1. Set the next version in `package.json` and `package-lock.json` with `npm version <version> --no-git-tag-version`. Merge the version and release changes to `main` through a pull request after privacy and quality checks pass.
2. Tag that commit with the matching version using `git tag vX.Y.Z` and `git push origin vX.Y.Z`. Replace X.Y.Z with the package version.
3. The **Release** workflow runs the CI checks on that commit, verifies the tag matches the build, and publishes the standalone JS and SHA-256 checksum. GitHub generates release notes from the changes. The workflow uploads both assets to a draft before publishing it. A successful run triggers Marketplace validation when the repository is public.
4. Check the release's JS and checksum assets. To recover an interrupted run, rerun the failed job or run **Release** from the Actions tab: choose **Use workflow from → Tags → vX.Y.Z**, enter that same tag, and run. Dispatching from a branch with only the tag input is ignored.

## Verify distribution

Use a disposable Home Assistant instance or test dashboard with a Local To-do list and sample data.

- Install the release through **Settings → Marketplace → Add from link**. Verify the dashboard resource and configure the intake card through the visual editor. Paste, confirm, and check off items through the native list. Test at phone width and with a keyboard.
- Once there are two tagged releases, install the earlier one, add a few sample items, then update in Marketplace. Reload the frontend and confirm it uses the updated resource URL, the existing card loads, and the to-do items are still present.
- Repeat with an existing manual resource for each supported card type using the [migration guide](DEPLOYMENT_HOME_ASSISTANT_OS.md).

## Submit to the default catalog

After the stable release and install checks, run the Marketplace validation workflow on the public repository. Once it passes, add the repository alphabetically to `plugin` in a fork of `hacs/default` and open a pull request from the owner's account. Include links to the published release and the passing validation run. [Catalog submission guide](https://contributors.home-assistant.io/marketplace/guides/catalog/)
