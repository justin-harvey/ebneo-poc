# EBNEO CMS — editor guide (Supabase Studio)

The site is edited through **EBNEO Studio**, a simple web form at **`/studio`**
(e.g. `https://ebneo.org/studio`). You log in with your email, no password to
remember and no GitHub account needed. Everything you write is saved to a secure
database (Supabase); when you publish, the live website rebuilds on its own a
minute or two later.

- Editor app: **`/studio`**
- You need to be **invited** first (invite-only). Ask an admin to add your email.
- Commentaries are stored in the database and rebuilt into the site at build time.

> This replaces the older Decap / Netlify Identity CMS. If you remember logging in
> at `/admin/` with a password, that system is gone; use `/studio` now.

---

## Logging in

1. Go to **`/studio`**.
2. Type the email address you were invited with and press **Send magic link**.
3. Check your inbox for an email from EBNEO / Supabase and click the link. It
   brings you straight back into Studio, signed in.
4. If the link does not arrive, wait a minute and try again, or ask an admin to
   re-send the invite. (The email allowance is small on our current plan; a
   handful of logins per hour.)

Only invited editors can see or change anything. If someone who was not invited
signs in, they see nothing.

---

## Writing or editing a commentary

1. From the list, click an existing commentary to edit it, or click
   **+ New commentary** to start a fresh one.
2. Fill in the fields:
   - **Title** (the slug / web address fills in automatically from the title; you
     can edit it, but once a commentary is live, changing the slug changes its URL).
   - **Publish date**, **Type of investigation** (suggestions like Treatment,
     Prevention, Diagnosis appear as you type), **PMID** / **DOI** (optional),
     **Reviewer email**.
   - **Needs review** checkbox: tick this to flag a commentary for a second pair of
     eyes. It does not stop publishing; it is just a marker shown in the list.
3. **Commentary text** opens pre-filled with the nine standard section headings:
   Citation, Reviewed By, Investigation, Question, Methods, Main Results,
   Conclusion, Commentary, References. Write under each `## Heading` and keep the
   headings. The checklist above the box ticks green as each section is present.
4. **Upload figure** adds an image to the end of the text. Cut and paste the line
   it inserts to wherever you want the figure to sit.
5. The **Live preview** on the right shows roughly how it will read. The real site
   styles it to match EBNEO.

### Saving vs publishing

- **Save draft** keeps your work in the database but does **not** show it on the
  public site. Drafts are safe to leave half-finished.
- **Publish** makes it public. A site rebuild starts automatically and the page is
  live in a minute or two.
- **Delete** removes a commentary for good (you get a confirmation prompt first).

---

## Pushing a rebuild yourself

Publishing already triggers a rebuild. If you ever need to force one (for example
after several quick edits), use **↻ Deploy site now** at the top of the list. One
rebuild covers everything saved up to that point.

---

## The website's own text

The wording of Home, About, Team, Reviews, Vote, Article of the Year, the author pages, Contact, and the bottom of every
page is edited under the **Pages** tab. Reviews, people, votes and comments have their own tabs.

1. Choose the page. **Shared text** holds wording that appears on more than one page.
2. Change the text. The buttons add bold, links, lists and headings, and the **Preview** shows the result.
3. Click **Save**. The website updates in a minute or two.

- **Use the original wording** brings back the text the site started with, for that field.
- An empty line starts a new paragraph. A link on its own line becomes a button.
- `{count}` is replaced by the number of reviews, so leave it as it is.
- Menus, button labels and the design are fixed.

## The people on the Team page

Edited under the **People** tab. People are shown in groups, such as the Executive Board.

1. Change a person's name, role or title, affiliation, X handle or LinkedIn. You can type any role or title.
2. Use the **↑ / ↓** buttons to reorder people, **+ Add person** to add one, and **Remove** to drop one.
3. To move someone to another group, choose it in their **Group** menu.
4. Use **+ Add group** for a new group, and type over a group's name to rename it. A group with nobody in it stays hidden
   on the website.
5. Click **Save** at the top. It saves the whole page, and the website updates in a minute or two.

If someone else saved while you were editing, Studio tells you instead of overwriting their work.

## The monthly articles

The articles EBNEO posts each month are kept under the **Articles** tab and shown on the Articles page, by year and month.

1. Choose the **Month**. You can fill in earlier months too.
2. Search PubMed for each article and click **+ Add**, or use **+ Add an article by hand**.
3. Click **Save**. Everything saved is public; the website updates in a minute or two.

- The page joins the website's menu once it has its first article.
- If EBNEO has reviewed an article, a link to the review appears by itself.
- When you put a vote together, you can pick studies from this list.

## The monthly vote

Votes are put together under the **Votes** tab, which shows what is open now, what is coming up, and past results.

1. Click **+ New vote** and choose the month. The opening and closing dates fill in; change them if you like.
2. **Find each study on PubMed.** Type words from the title, or paste a PubMed link, PMID or DOI, then click **+ Add**.
   The title, authors, journal, date and link fill in. If a study isn't on PubMed, use **+ Add a study by hand**.
3. Check the **Preview** and the **Still to do** list.
4. Click **Save draft** to finish later (only editors see drafts), **Schedule** to have it open by itself on its date, or
   **Open now**.

Only one vote is open at a time. When a new one opens, the previous one closes and its final count is saved. A vote also
closes by itself after its last day. Dates use UTC, and changes happen within the hour, plus a minute or two for the site to update.

- **Once someone has voted**, you can correct wording but not add, remove or reorder studies.
- **Add a past result** records an earlier month's vote with its final counts.
- **Deleting** a vote also deletes its votes.

People vote without signing in, once per browser. That is not fraud-proof.

---

## Readers' comments

Readers can comment under any review without an account. **Nothing appears until an editor approves it.**

1. Open the **Comments** tab. The number on the tab is how many are waiting.
2. Read each comment. Look for patient details, advertising and abuse.
3. Click **Approve** to publish it, or **Reject** to keep it off the site. Both take effect within about a minute.
4. **Delete** removes it permanently. Use this if a comment contains patient details or someone asks for theirs to be removed.

You can take down an approved comment later: choose **Approved**, then **Reject** or **Delete**. You can't edit a
reader's wording. Studio does not send an email when a comment arrives, so check the tab regularly.

## For admins / developers

- **Invite an editor** (needs the Supabase service-role key in your shell):
  ```
  SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
  node scripts/invite-editor.mjs <email> [editor|admin]
  ```
  `admin` can also manage the editor roster; `editor` can write commentaries.
- **How publishing reaches the live site:** Studio writes to Supabase; a database
  trigger calls the Netlify build hook; Netlify runs `npm run materialize`, which
  pulls the published rows back into `src/content/commentaries/*.md`, then builds the
  static site. Nothing the public sees is served live from the database.
- Full operational detail (coordinates, keys, schema, RLS, the publish pipeline) is
  in **`SUPABASE-SETUP.md`**. The milestone plan and handoff live one level up, outside
  this deploy repo.
- **Local dev:** `nvm use 22 && npm run dev`. The public site builds without any
  database access; only `npm run materialize` (and the Netlify build) touch Supabase.
