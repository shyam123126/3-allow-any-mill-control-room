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

## Mixing rule (several into one, or one into several)

In place on Issue to Dryer, Issue to Cooker and Issue to Boiler; dryer, cooker and boiler unloads already split one machine over several places.

- [ ] Save a real split (one silo into two dryers, and into two cookers or boilers) once a silo holds stock — only picking was checked, on the dryer screen; no silo held grain to issue.
- [ ] Silos transfer window still moves one place into one place — waits on the owner saying whether it should also combine and split there.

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

Built: cookers and boilers unload from the Silos tab (completed in Plant); Sales loads from any place chosen in Settings with "Loaded from" on every record; Settings has two lists like Allowed destinations: the places Sales may load from and the places Issue to Production may load into. Every list (and Allowed destinations) offers Godowns, all silos, dryers, cookers and boilers, never Batti or Polisher. The "Sell unpolished rice" switch was removed: whatever is in an allowed place can be sold. Godowns have their own tab in Silos and work like godown silos.

- [ ] Try each of these while signed in with real stock — none could be exercised here (no account or stock in this copy).
- [ ] To move rice into a godown or godown silo, first allow that destination in Settings — Allowed destinations.
- [ ] Paddy put in a Godown at intake is still counted as an intake batch, so it does not show as a lot to sell or move from the Godown until it has been moved there from another place.
- [ ] A load started in Sales is still kept only on the device that started it.
- [ ] Issue to Production into a dryer, cooker or boiler: check once that the load shows in Plant as ready to start after Complete.
- [ ] A sale loaded straight from a dryer, cooker or boiler lowers what the machine holds, but a batch running in it keeps its original quantity in Plant — check once with a real load.

## Mill Batches (MB1, MB2…)

One issue from a Mill paddy silo is one Mill Batch; its rice is stored from Mill → Going to mill into the places allowed "From Mill" in Settings; stock keeps the MB name and opens a report of the paddy batches inside it.

- [ ] Polishing still picks up rice only from the Production Output screen — rice stored as an MB is not offered for polishing yet. Waits on the owner saying whether polishing should take MBs.
- [ ] Production Output no longer receives new batches from the Silos "To the mill" transfer (it now makes an MB). Bran, broken rice and husk quantities are not recorded for an MB — waits on the owner saying whether they should be.

## Deductions and additions on transfers (23 Dec 2026)

Every active batch (Issue to Production, Plant issue and unload for dryers, cookers and boilers, Mill → Going to mill) and the Silos transfer window take deductions and additions per destination, as % or ton, each entry marked Deduction or Addition, with reasons edited in Settings → Deduction and addition reasons. The destination receives what was sent minus deductions plus additions, and the entries show in batch history and the Mill Batch report. Checked with a trial run in the database (undone afterwards) and, in the app, the Settings card and the boxes on a sample Mill Batch.

- [ ] Try the boxes on a real active batch in Issue to Production, Plant and Silos — this copy holds no stock, so those screens had nothing to show.
- [ ] A paddy silo that already holds another lot: a deduction on a new load comes off the oldest lot in that silo.
- [ ] A move from Silos into or out of a dryer, cooker or boiler takes its deductions and additions on the active batch in Plant, not in the Silos window.
- [ ] Sales loads do not take deductions and additions — waits on the owner saying whether they should.
- [x] Units (kg in intake weight boxes, qtl for payable and payments, ton from Issue to Production onward): every screen opened signed in with no errors; Pending Unload deduction boxes tried on a sample truck. The Addition / Deduction selector on a live transfer is still unchecked (no stock).
- [x] Issue to Unload: a running number that never repeats, shown on the New Paddy Intake box and on Pending Unloads (issuing a real truck with it not tried)
