# Roadmap

## Set up in this project (22 Dec 2026)

Brought over from the GitHub repository dvdvsdAz/silos-and-process-trigger-og-mill-control-room with a new, empty database.

- [ ] Create the Owner account on the sign-in page — the first account becomes the Owner, so it must be the owner's own.
- [ ] Walk through the signed-in screens once the Owner exists — none were exercised here yet. Settings (processes, transfer rules, mismatch and route alerts) and batch history run on database pieces rebuilt from the app's code, so check those first.
- [ ] Staff must press ENABLE ALARM NOTIFICATIONS again in this app — it has its own notification key.

## Carried over from the repository

The notes below were written in the project this was copied from; tests they mention were run there, not here.

Open items from the original GitHub import. Each waits on something only the owner can supply.

- [ ] Import existing records — waits on CSV/JSON exports of the application tables from the old database.
- [ ] Import existing staff accounts — waits on a users export (email/username and original user id). Old passwords cannot be moved; the Owner sets a new password for each person on the Users page.
- [ ] Import existing godown photos and payment proofs — waits on the files from the old storage.
- [ ] Confirm alarm notifications arrive on a real phone or desktop browser after publishing (cannot be exercised in the test browser).
- [ ] Decide when to switch over from the old site (mill-operationss.vercel.app).

## Plant and Silos

Tested in the preview on 19 Dec 2026 with one load taken through dry → cook → dry again; drying and cooking times and analysis stayed with the batch at every step.

- [ ] Verify Loading/Unloading on a live transfer — this remix has no open transfer or PB4 record to check.
- [ ] Polishing, Mill and Production Output screens have not been taken through the same hands-on test.
- [ ] Godown lots: unloading a dryer or cooker into the Godown (with a lot number) was not exercised in the test.

## Boilers

Cookers only steam; boilers boil. Boilers reuse the cooker steps (Issue to Boiler, BOILER, Unload to Silo) and appear in Silos and Storage.

- [ ] Add the boilers in Storage (type "Boiler") — the owner chose to create them.
- [ ] Take one load through Issue to Boiler → BOILER → Unload to Silo once a boiler exists; not exercised yet.
- [ ] Unloading a dryer or a cooker straight into a boiler (without a silo in between) is not offered yet.

## Phone layout

Tab bars scroll sideways on a phone and cards keep their size on VIEW BATCH (checked at phone width on every screen, 20 Dec 2026).

- [ ] Other phone layout problems the owner has noticed — waits on screenshots or the screen names.

## Quick badges and Settings

Badges for Moisture %, Deduction %, Bag Size and the +quantity steps are edited in the Settings tab (up to 4 each, or none). Settings can be given to any user.

- [ ] Telugu wording for the Settings screen and the new badge labels.

## Rate and amount on Pending Unloads

Pending Unloads has an optional Rate / qtl box (carried from New Paddy Intake) with the amount beside it; the saved rate fills Pending Amounts.

## Selling rice and unloading from Silos (22 Dec 2026)

Built: cookers and boilers unload from the Silos tab (completed in Plant); Sales loads rice from final rice silos, rice silos and godown silos with "Loaded from" on every record; Settings has a switch for selling unpolished rice, and two lists like Allowed destinations: the places Sales may load from (any silo, down to single units) and the places Issue to Production may load into (every kind, machines included).

- [ ] Try each of these while signed in with real stock — none could be exercised here (no account or stock in this copy).
- [ ] To sell finished rice from a godown silo, first allow Final rice silos → Godown silos in Settings, then move it there from Silos.
- [ ] The plain "Godown" used at paddy intake is not a place rice can be moved into or sold from yet.
- [ ] A load started in Sales is still kept only on the device that started it.
- [ ] VAPID_KEY_SEED and PUSH_CRON_SECRET still need new values in this copy before alarm notifications work.
- [ ] Issue to Production into a dryer, cooker or boiler: check once that the load shows in Plant as ready to start after Complete.
- [ ] Sales cannot load straight from a dryer, cooker or boiler; it must be unloaded into a silo first.
