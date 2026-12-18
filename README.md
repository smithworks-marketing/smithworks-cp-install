# Install Smithworks CP

This repository is the application for a new Smithworks CP site. It matches the application running on https://cp-starter.smithworks.marketing. After you connect an empty database, setup copies that site's pages and files. The new site then stands on its own.

## What you need

- A host that runs Node.js 22
- An empty MySQL database on that same host
- This repository

The database has to exist before setup. Setup does not create it.

## Deploy

Deploy this repository to the host. The host runs `npm install` and `npm run build`, then starts the application with `npm start`. The database login is not in this repository. Put it on the host the way that host stores environment values.

## Set up the site

Open the site. Choose **New site**. Enter the empty database. The site downloads the current cp-starter seed and copies its pages and files. Create the first account.

Setup also creates three empty folders beside the application: `custom/modules`, `custom/themes`, and `custom/extensions`. Those folders are placeholders for this site's own files. A core update replaces the application and leaves the folders in place. The same empty folders are in this repository so the install always carries them.

Later updates are offered on Status. They are not taken from this repository.

## A different seed

One install can use a different seed. Set `SETUP_SEED_URL` on that host to an https address of a zip that contains `database.sql` and `files`, then open setup. Remove the variable after the site is set up.
