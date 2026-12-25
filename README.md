# failab-feed

Data branch for the FAILAB dashboard on Render. The hourly cloud refresh writes
`feed/status.json`, `feed/calendar.json` and `feed/todo.json` here; the dashboard
reads them every 15 minutes (server/feed.ts, FEED_URL). Posting status, the
posting calendar and the owner's to-do list only: no revenue, commission or cost figures.
Render does not deploy from this branch.
