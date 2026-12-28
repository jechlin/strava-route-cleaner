# Strava route cleaner

A bookmarklet for deleting saved Strava routes several at a time. Strava's own site and
app delete them one by one, and its API can't delete routes at all.

On your My Routes page it puts a tick box on each route and a small panel in the corner.
Tick the routes you don't want, press **Delete ticked**, confirm, and it removes them
one after another.

## Install

1. Open [bookmarklet.txt](bookmarklet.txt) and copy the whole of it (one long line
   starting `javascript:`).
2. Add a bookmark in your browser, on the bookmarks bar, and paste that as its address.
   Name it "Tidy Strava routes".

If you have the files on your computer, opening `install.html` is easier: it has a link
to drag to the bookmarks bar.

## Use

1. Open <https://www.strava.com/athlete/routes>, signed in, on a computer.
2. Click the bookmark.
3. Tick routes, then **Delete ticked**. It lists what it is about to delete and asks
   first. **Deleting can't be undone.**

Routes you have only starred, made by someone else, are not yours to delete; they are
reported as not deleted.

## What it does, and doesn't

- It runs in your own browser, as you, and talks only to strava.com. It sends the same
  request the site's own Delete button sends (`DELETE /routes/<id>`), with a short pause
  between routes. Nothing is sent anywhere else, and it never sees your password.
- It is not made or approved by Strava, and it relies on how their site happens to work
  today. If they change the page it may stop working; if it can't work safely it says so
  and deletes nothing.
- Strava's terms restrict automated use of the site. This is for tidying your own
  routes; use it at your own discretion.

## Changing it

The source is [src/route-cleaner.js](src/route-cleaner.js). `node build.mjs` turns it
into `bookmarklet.txt` and `install.html` (commit those too: they are what people
install). Use `/* */` comments only in the source, since it becomes a single address.

To try changes without reinstalling, run `node dev.mjs` and use the second bookmark on
`install.html`, "Tidy routes (dev)": it loads the source as it is now each time it is
clicked.
