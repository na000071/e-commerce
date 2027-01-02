# Backups

The database holds everything that cannot be made again: orders, customers, stock, and the product photographs.
The code is on GitHub. Keys are in Vercel's settings.

| | Protects against | How far back |
|---|---|---|
| The database host's own history | A mistake noticed soon | Set in the host's settings. Neon: 6 hours on the free plan, up to 7 days on Launch. |
| Your own copy, weekly | Losing the account, or a mistake noticed late | As long as you keep copies |

Set the host's history to at least 7 days before launch. Also make a copy before any large change.

## Make a copy

Needs Docker Desktop running. Use a new PowerShell window. Paste the direct database address when asked.

    $folder = "$HOME\kanz-backups"
    New-Item -ItemType Directory -Force $folder
    $env:SHOP_DATABASE = Read-Host "Direct database address"
    docker run --rm -e SHOP_DATABASE -v "${folder}:/backups" postgres:17-alpine sh -c 'pg_dump $SHOP_DATABASE --format=custom --no-owner --file=/backups/shop-$(date +%F).dump'

Close the window afterwards. The file contains customers' names and addresses, so keep it on an encrypted disk, never
in this project or an email, and delete copies you no longer need.

## Check that a copy works

A backup counts only once it has been restored. Do this after the first copy and then every few months. It uses a
temporary database on your computer, so run `npm run db:up` first. Put the file's real name in the third line.

    $folder = "$HOME\kanz-backups"
    docker exec moroccan-kanz-db-1 createdb -U kanz restore_check
    docker run --rm -v "${folder}:/backups" postgres:17-alpine pg_restore --no-owner --exit-on-error --dbname=postgresql://kanz:local_dev_only@host.docker.internal:5433/restore_check /backups/shop-2027-01-31.dump
    docker exec moroccan-kanz-db-1 psql -U kanz -d restore_check -c 'SELECT (SELECT count(*) FROM \"Product\") AS products, (SELECT count(*) FROM \"Order\") AS orders, (SELECT count(*) FROM \"User\") AS accounts'
    docker exec moroccan-kanz-db-1 dropdb -U kanz restore_check

Compare the counts with the admin area. The last line removes the temporary database, which holds customers' data.

## If data is lost

1. Stop changes: in Vercel, pause the project.
2. **Noticed within the host's history:** restore to a moment just before the mistake, from the host's own page.
   First restore to a separate copy and check it there.
3. **Otherwise:** create a new, empty database, restore the newest copy into it with `pg_restore` as above, put its
   addresses in Vercel, and release again.
4. Compare the newest orders with the payments in Stripe. Stripe has every payment, including any made after the copy.
