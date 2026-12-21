# Smithworks CP versioning

## Releases

Tag each published release with an immutable version such as `v0.1.0`. Use [Semantic Versioning](https://semver.org/). A version is three numbers. The first is major, the second is minor, and the third is patch. A patch is a compatible fix. A minor version is a compatible addition. The next minor after 0.2.10 is 0.3.0. The next patch after 0.2.10 is 0.2.11. An eleventh patch is still a patch. The count of releases does not raise the minor version. If several changes ship together, the strongest change in the set decides the number. A major version means a customized theme, saved content, or a client package pinned to an older core may need attention. Optional, recommended, and critical describe why to install an update. They are separate from the version number. A patch can be critical. Each item keeps its own version. A module or an extension does not copy the core version.

The running install is recorded in `install/manifest.json` for core, in `theme.json` for the active theme, in `module.json` for each module, and in `extension.json` for each extension. Each one keeps its own version. A module or extension can move while the others stay. Before a version tag is created, the version inside that item's file is the release version. Publish stops when it is different. Another site keeps the old file until Update copies the published text. A client package declares the core version it supports and can move on its own.

While `install/published.json` says testing is on, a change that would be major is published as a minor or a patch. The release record can still store major.

## Channels

cp main is https://cp.smithworks.marketing. That name means this host. cp main is the development channel. It can show work that is not published. `developmentHosts` in `install/published.json` lists only that host.

A feature built on cp main is for every site. An example site does not become part of the product. Client-specific information never belongs in a cp main file. A release note, a document, and a shared screen are cp main files. A client's custom extension, custom module, or content stays in that site's custom folder and is not named in those files. The installer copies only the shared installer files. It leaves that custom folder alone and does not copy those files onto another site. A content type, a tab, an instruction, or a sentence that names one site's subject does not belong in a shared feature. Recipe is one site. It does not get its own file, tab, or exception in a feature other sites install.

A module, extension, theme, or core change in development belongs to the one unpublished release for that item in `releases/held`, and that file is deployed to cp main in the same task. The next change for that item goes into the open release. Before a new version is added, look at the Development list. If that item already has a row, that row is the open release. A second version is only when the request names that change as its own update. A release is closed only when its file is in `releases/published`. A tag does not close it. The same step that publishes the release moves the file. The Development page lists the files on that server. A release that stays in the working tree is not on the page, so it cannot be tested. Leave it off cp main only when that exception is in the request. A client site does not receive that deploy.

https://cp-starter.smithworks.marketing is the client site that new sites copy. The public install is https://github.com/smithworks-marketing/smithworks-cp-install. A new site deploys that repository, then setup copies the published cp-starter seed. After that copy, the new site is a client site of its own, and nothing continues to connect it to cp-starter. Another client site is a seed only when that install is given a seed address. A snapshot of cp main is not a client seed, because that site is running work that is not published.

The manual on a site is the documentation of the core, the active theme, the installed modules, and the extensions that are on. Updated documentation rolls out with the item it belongs to. An item that is off, removed, or not installed does not add its section.

Publishing and applying an update stays simple for the person running the site. The screen finishes the action or names the one reason it stopped. A failure that has already happened is fixed before the next publish, and the fix does not add a step for that person. Publish compares the files under app, components, lib, core, migrations, themes, and packages with the version tag. The Next.js config, the lockfile, and the other files at the project root are not that test. Update for a published core build is offered when a newer published core is waiting. The click builds that published tag on this site and restarts it. The recorded version changes when that build is serving. A failed build leaves the site and the recorded version as they are.

Do not add cp-starter to `developmentHosts`. Every client site stays on the published channel and only sees published releases. A release is not offered until it is published. Publishing is a deliberate tag. A security fix is a patch of the client branch, which is the snapshot that client sites are running. It is not a patch of the files running on cp main. The branch is `client`. Each client site deploys that branch on its own. A core build records `runtime.next` as the Next.js version that build runs. Update is offered when a newer published core is waiting. The click builds that published tag on this site and restarts it. The recorded version changes when that build is serving. A failed build leaves the site and the recorded version as they are. Hosting and database login locations are in [Smithworks CP Sites - Process](https://docs.google.com/document/d/1emqIxiyVQSK2doyfAt3Tx4soyt-bXP_W5-JRUfju1x4/edit).

Published release notes live in `releases/published`. A release that is recorded as major during testing lives in `releases/held` until it is offered. Other sites read the published list from cp main. The published release includes the text of that item's files, and a client copies that text. It does not need a repository token. A site with a repository token can read the same files from the repository. `GITHUB_RELEASES_TOKEN` on cp main expires on March 27, 2027. When Publish fails because cp main cannot read the repository, replace that token, leave the other environment variables in place, and redeploy cp main.

## Updates

The status screen lists the installed core, the active theme, each module, and each enabled extension. A package that is not installed is left off the list. Details name the files and the documentation for an update. The next update is the one whose required version is already installed. A later update waits. An optional update that nothing else needs can be skipped.

Update saves a backup on that server first. A file backup restores those files and leaves the database. A backup taken for a database change restores the files and the database together, and saved content returns to that backup. The screen can restore any backup it saved.

An update whose files are modules, theme files, extension files, the manifest, or a migration can be applied from the screen. The click copies the published file text and then records that version. Status shows the recorded version, so the development site can already be running the new file and still offer Update until the click records it. A client that still has the older file receives that file from the click. A core build records the Next.js version it runs. Update is offered when a newer published core is waiting. The click builds that published tag on this site and restarts it. The recorded version changes when that build is serving. A failed build leaves the site and the recorded version as they are.

## Client releases

An independently shipped client extension or theme has its own release version and declares its supported core version. Keep saved-data and placement identifiers stable across updates.

A custom module or a custom extension starts at 0.1.0. It keeps its own version. A core update leaves that version as it is. A compatible fix raises the patch. A compatible addition raises the minor version. A change that needs attention to saved content, placement, or the core version it requires raises the major version. Each custom item moves on its own.

## Site custom files

A site's own modules, theme files, and extensions live in the `custom` directory beside that site, outside the application. A new site starts with empty `custom/modules`, `custom/themes`, and `custom/extensions` folders. Update core replaces the published application. It does not write this directory. A module file is read from `custom/modules` first, then the theme, then `core/modules`. The site stylesheet is `custom/themes/<theme>/css/custom-styles.css` when that file is there. The copy inside the theme stays the comment a client does not edit. Custom extensions live in `custom/extensions`.

Daily, weekly, and manual backups copy `modules`, `themes`, and `extensions` from that directory. Restore puts those three folders back. Restore does not put the published application back. A backup taken before this directory existed leaves the current custom directory in place.

Recipe is one site. Its template and its stylesheet live in that site's custom directory. They are not part of a core other sites install.
