# Smithworks CP versioning

## Releases

Tag each published release with an immutable version such as `v0.1.0`. Use [Semantic Versioning](https://semver.org/). A patch is a compatible fix. A minor version is a compatible addition. A major version means a customized theme, saved content, or a client package pinned to an older core may need attention. Optional, recommended, and critical describe why to install an update. They are separate from the version number. A patch can be critical.

The running install is recorded in `install/manifest.json` for core, in `theme.json` for the active theme, in `module.json` for each module, and in `extension.json` for each extension. Each one keeps its own version. A module or extension can move while the others stay. Before a version tag is created, the version inside that item's file is the release version. Publish stops when it is different. Another site keeps the old file until Update copies the published text. A client package declares the core version it supports and can move on its own.

While `install/published.json` says testing is on, a change that would be major is published as a minor or a patch. The release record can still store major.

## Channels

cp main is https://cp.smithworks.marketing. That name means this host. cp main is the development channel. It can show work that is not published. `developmentHosts` in `install/published.json` lists only that host.

https://cp-starter.smithworks.marketing is the client site that new sites copy. The public install is https://github.com/smithworks-marketing/smithworks-cp-install. A new site deploys that repository, then setup copies the published cp-starter seed. After that copy, the new site is a client site of its own, and nothing continues to connect it to cp-starter. Another client site is a seed only when that install is given a seed address. A snapshot of cp main is not a client seed, because that site is running work that is not published.

The manual on a site is the documentation of the core, the active theme, the installed modules, and the extensions that are on. Updated documentation rolls out with the item it belongs to. An item that is off, removed, or not installed does not add its section.

Publishing and applying an update stays simple for the person running the site. The screen finishes the action or names the one reason it stopped. A failure that has already happened is fixed before the next publish, and the fix does not add a step for that person. Publish compares the files under app, components, lib, core, migrations, themes, and packages with the version tag. The Next.js config, the lockfile, and the other files at the project root are not that test. Update for a published core build is offered when this server is already on that Next.js version and its application files are the files in the release. The click records the installed version. It does not rebuild the site. A client receives that build by deploying the client build before the click.

Do not add cp-starter to `developmentHosts`. Every client site stays on the published channel and only sees published releases. A release is not offered until it is published. Publishing is a deliberate tag. A security fix is a patch of the client branch, which is the snapshot that client sites are running. It is not a patch of the files running on cp main. The branch is `client`. Each client site deploys that branch on its own. A core build records `runtime.next` as the Next.js version that build runs. Update is offered when this server's `package.json` depends on that version and every other file in that release is the file on this server. A release whose only file is `package.json` is offered from that version. The click records the installed core version. It does not rebuild the site. Hosting and database login locations are in [Smithworks CP Sites - Process](https://docs.google.com/document/d/1emqIxiyVQSK2doyfAt3Tx4soyt-bXP_W5-JRUfju1x4/edit).

Published release notes live in `releases/published`. A release that is recorded as major during testing lives in `releases/held` until it is offered. Other sites read the published list from cp main. The published release includes the text of that item's files, and a client copies that text. It does not need a repository token. A site with a repository token can read the same files from the repository. `GITHUB_RELEASES_TOKEN` on cp main expires on March 27, 2027. When Publish fails because cp main cannot read the repository, replace that token, leave the other environment variables in place, and redeploy cp main.

## Updates

The status screen lists the installed core, the active theme, each module, and each enabled extension. A package that is not installed is left off the list. Details name the files and the documentation for an update. The next update is the one whose required version is already installed. A later update waits. An optional update that nothing else needs can be skipped.

Update saves a backup on that server first. A file backup restores those files and leaves the database. A backup taken for a database change restores the files and the database together, and saved content returns to that backup. The screen can restore any backup it saved.

An update whose files are modules, theme files, extension files, the manifest, or a migration can be applied from the screen. The click copies the published file text and then records that version. Status shows the recorded version, so the development site can already be running the new file and still offer Update until the click records it. A client that still has the older file receives that file from the click. A core build records the Next.js version it runs. Update is offered only when this server already depends on that version and the application files in the release are the files on this server. The click records the installed core version and does not rebuild the site. A client site receives that build by deploying the client build.

## Client releases

An independently shipped client extension or theme has its own release version and declares its supported core version. Keep saved-data and placement identifiers stable across updates.
