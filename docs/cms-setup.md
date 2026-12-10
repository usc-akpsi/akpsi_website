# Content editor: one-time GitHub setup

After this, exec members edit the site at **https://www.usc-akpsi.com/keystatic**.
Each save is a commit to `main`, and Vercel puts it live in a minute or two.

Only the repo owner does this, once. It takes about 15 minutes.

## 1. Get the editor onto `main`

The editor reads and writes `main`, so the CMS branches must be merged first
(PR for `merge-prod-and-fixes`, then `cms-content-data`). Merging is safe before
the rest of this setup: without the variables below, the site builds as usual
and `/keystatic` just redirects to the home page.

## 2. Create the GitHub App (Keystatic does most of it)

1. In your checkout, create `.env.local` containing:

   ```
   NEXT_PUBLIC_KEYSTATIC_STORAGE=github
   ```

2. Restart `npm run dev`, then open **http://127.0.0.1:3000/keystatic**
   (use `127.0.0.1`, not `localhost`).
3. On the setup page, enter `https://www.usc-akpsi.com` as the deployed URL
   (with `www`: GitHub only lets editors sign in on the exact address
   registered here), then click **Create GitHub App**.
4. GitHub opens. Create the app under your own account. Keystatic then writes
   four variables to `.env` in the project folder. That file is gitignored.
   **Never commit it or paste it anywhere public.**
5. Follow the link to install the app. Choose **Only select repositories →
   akpsi_website**.

Your local `/keystatic` now saves to GitHub too. To go back to editing files
locally, delete the line from `.env.local` and restart `npm run dev`.

## 3. Give Vercel the same variables

Vercel → the project → **Settings → Environment Variables**, environment
**Production**. Add all five in one go:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_KEYSTATIC_STORAGE` | `github` |
| `KEYSTATIC_GITHUB_CLIENT_ID` | from `.env` |
| `KEYSTATIC_GITHUB_CLIENT_SECRET` | from `.env` |
| `KEYSTATIC_SECRET` | from `.env` |
| `NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` | from `.env` |

Then **Deployments → latest production → Redeploy**. Variables only apply to
new builds. If the build fails with "Missing required config in Keystatic", one
of the last four is missing or misspelled. The previous version stays live until
a build succeeds.

## 4. Add exec members

For each editor: repo **Settings → Collaborators → Add people**, role **Write**.
They need a GitHub account and must accept the email invite. The first time
they open `/keystatic`, GitHub asks them to authorize the app.

Write access also lets someone change code on GitHub directly, so add only
current exec. Remove people when their term ends; the same page does that.

## 5. Check it works

Open https://www.usc-akpsi.com/keystatic, change one word somewhere, and save.
A commit appears on `main`, and Vercel's Deployments page shows a new production
build. Change the word back the same way.

## If something goes wrong

- **Can't sign in / "redirect_uri mismatch".** The address you're on isn't
  registered with the app. Use `www.usc-akpsi.com`, or add the address under
  the app's settings at github.com/settings/apps → Callback URLs, ending in
  `/api/keystatic/github/oauth/callback`.
- **Saving fails with a permissions error.** The person isn't a collaborator
  with Write access, or the app isn't installed on the repo (step 2.5).
- **Saved, but the site didn't change.** Check Vercel → Deployments. A failed
  build shows the reason, usually a required field left empty, and names the file.
- **`main` gets branch protection that requires pull requests.** Direct saves
  will then fail. Editors can still use the branch picker at the top of the
  editor to save to a branch and open a PR.

## Importing a new pledge class

Exec can add a whole class from the new-member Google Form: in the editor, open
**Members** and press **Import from Google Form** (bottom right), or go to
`/keystatic-import`. Sign in at `/keystatic` first.

1. In Drive, set the form's uploads folder to **Anyone with the link → Viewer**.
2. In the response sheet, copy the header row and the new people's rows, then
   paste them on the import page with the pledge class.
3. Check the preview (real headshots appear as thumbnails), then press **Add**.
   Everyone lands in one commit; people already on the site are skipped.
4. Turn link sharing off again.

Emails and phone numbers in the paste are ignored and never saved. Anyone whose
headshot couldn't be downloaded shows a placeholder until a photo is uploaded in
the editor. With the local `.env.local` switch on, this page on your machine
also commits to `main`.

## Importing AZ heads

In the editor, open **AZ Mentors** and press **Import AZ heads** (or go to
`/keystatic-import/mentors`). Paste each person's name and short description
(a header row and an "AZ group" column are optional), then pick the AZ group.

New AZ heads are added to the end of their group's mentor list. Each name is matched to the member directory, and the LinkedIn and headshot are
copied from that member's profile. A name that fits one member exactly is
matched automatically ("Hannah Lee" also finds "Hannah Y Lee" when she's the only
one). When several members fit, or none, the preview asks you to choose or to
skip that person. People already on the AZ pages are skipped.

## AZ groups and their mentors

Each AZ group's page (under **AZ Groups**) has:

- **Hide from the careers page**: leaves the group in the editor but off the site.
- **Mentors teaching this group**: the mentors shown in that section, in order
  (drag to reorder). Pick from **AZ Mentors**; one person can teach several
  groups. A mentor who isn't listed in any group doesn't appear on the site.

## Who can edit

Anyone with write access to `usc-akpsi/akpsi_website` can sign in at `/keystatic`
and save. The **usc-akpsi** GitHub account (sc.akpsi@gmail.com) is the admin and
manages that list: sign in as usc-akpsi, open the editor's account menu (your GitHub picture,
the menu with **Log out**) and choose **Manage editors** (or go to `/keystatic-editors`). Invite people by GitHub
username; they accept the email from GitHub, then sign in. Removing someone
takes effect immediately.

The page needs one permission on the editor's GitHub app, set once by the app's
owner: github.com/settings/apps → **USC AKPsi Website Editor** → Permissions &
events → Repository permissions → **Administration: Read and write** → Save. Then
the usc-akpsi account approves the change at github.com/settings/installations.

## Changing many people at once

On the **Members**, **AZ Mentors** and **Alumni** lists in the editor, press **Select & edit**
(bottom right). Filter and sort the list, tick people (or a whole pledge class),
then choose an action. Each action asks to confirm and saves as one update.

- **Members** (sorted oldest pledge class first): move to Alumni, hide
  from or show on the website, set the pledge class, remove from the exec board,
  or delete (also deletes the photo).
- **Alumni**: move back to Members, or delete (also deletes the photo).
- **AZ Mentors**: add to or remove from an AZ group, or delete (also takes them
  out of every group and deletes the mentor photo; their member profile stays).

## Exec board roles

Pick a member's **Exec role** from the dropdown to put them on the exec board;
"Not on the exec board" takes them off. The board is shown in the dropdown's
order, and when two people hold the same position both show as "Co-<position>".

## Alumni

Alumni have their own list under **People → Alumni**. To move someone there,
open **Members → Select & edit**, tick them and press **Move to Alumni** (this
also clears any exec role). Alumni aren't shown anywhere on the site for now.
**Alumni → Select & edit → Move back to Members** undoes it.

## Hiding someone from the website

Tick **Hide from website** on a member (or use **Select & edit**) to keep their
entry but leave them off every page, exec board included.
Their photo isn't published either. This is how the VP of Membership stays
anonymous. Untick it to show them again.

The site's content lives in a public GitHub repository, so a hidden member's
entry can still be read there. Hiding only keeps them off the website.
