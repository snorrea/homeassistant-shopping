# Release Household List Intake

## Prepare the repository

Marketplace and HACS read public GitHub repositories. Before changing visibility, review the Git history and issue and pull request content. Earlier revisions of this project contain a private LAN address and local-machine commit metadata. A clean public copy can be used if the existing history needs to stay private. Update the repository links before publishing from a different URL.

Set a GitHub description such as **Bulk paste import for Home Assistant to-do lists** and add the topics `home-assistant`, `hacs`, `lovelace`, and `todo`. Keep Issues enabled. The [Marketplace validation workflow](../.github/workflows/marketplace.yml) runs on public repositories. [Repository requirements](https://contributors.home-assistant.io/marketplace/reference/repository-structure/)

## Publish a release

1. Set the next version in `package.json` and `package-lock.json` with `npm version <version> --no-git-tag-version`. Merge the version and release changes to `main`.
2. Tag that commit and push the tag. For the first release, use `git tag v0.4.0` and `git push origin v0.4.0`.
3. The **Release** workflow runs the CI checks on that commit, verifies the tag matches the build, and publishes the standalone JS and SHA-256 checksum. GitHub generates release notes from the changes. The workflow uploads both assets to a draft before publishing it. A successful run triggers Marketplace validation when the repository is public.
4. Check the release's JS and checksum assets. To recover an interrupted run, rerun the failed job or run **Release** from the Actions tab: choose **Use workflow from → Tags → vX.Y.Z**, enter that same tag, and run. Dispatching from a branch with only the tag input is ignored.

## Verify distribution

Use a disposable Home Assistant instance or test dashboard with a Local To-do list and sample data.

- Install the release through **Settings → Marketplace → Add from link**. Verify the dashboard resource and configure the intake card through the visual editor. Paste, confirm, and check off items through the native list. Test at phone width and with a keyboard.
- Once there are two tagged releases, install the earlier one, add a few sample items, then update in Marketplace. Reload the frontend and confirm it uses the updated resource URL, the existing card loads, and the to-do items are still present.
- Repeat with an existing manual resource for each supported card type using the [migration guide](DEPLOYMENT_HOME_ASSISTANT_OS.md).

## Submit to the default catalog

After the stable release and install checks, run the Marketplace validation workflow on the public repository. Once it passes, add the repository alphabetically to `plugin` in a fork of `hacs/default` and open a pull request from the owner's account. Include links to the published release and the passing validation run. [Catalog submission guide](https://contributors.home-assistant.io/marketplace/guides/catalog/)
