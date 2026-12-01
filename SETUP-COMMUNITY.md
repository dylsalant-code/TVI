# Turning on the TVI Hoops community (about 5 minutes)

Until you do this, the Community page runs in **preview mode**: everything works, but posts and votes only save in the browser of whoever made them.

## 1. Create the database
1. Go to https://supabase.com and sign up (free plan is plenty).
2. **New project** → name it `tvi-hoops` → pick any password → create.

## 2. Load the tables and security rules
1. In your project, open **SQL Editor** → **New query**.
2. Paste the entire contents of `supabase/schema.sql` from this repo → **Run**. It should say "Success."

## 3. Turn on email sign-in
1. **Authentication → Providers → Email**: make sure it's enabled ("magic link" sign-in works out of the box).
2. **Authentication → URL Configuration → Site URL**: set it to `https://dylsalant-code.github.io/TVI/`
   and add the same address under **Redirect URLs**.

## 4. Connect the site
1. **Project Settings → API**. Copy the **Project URL** and the **anon public** key.
2. Open `docs/config.js` in this repo and paste them:
   ```js
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi...",
   ```
3. Commit. The site switches to live mode on the next page load.

The anon key is meant to be public. The row-level security rules in `schema.sql` decide who can read and write what.

## 5. Make yourself the admin
1. Sign in on the site and pick your handle.
2. In Supabase → **Table Editor → profiles**, find your row and set `is_admin` to `true`.

Now the Community page shows you a **Moderation** box with every report, plus Hide and Delete buttons.

## What's protected
- Only signed-in people can post, comment, vote or report. Everyone can read.
- You can only delete your own posts (admins can delete anything).
- Limits: 5 posts and 30 comments per person per hour.
- Anything 3 different people report gets hidden automatically until an admin reviews it.
- Basic language filter on posts and comments; titles up to 140 characters, comments up to 1,000.
- Banned users (`profiles.banned = true`) can still read but can't post.
