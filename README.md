# aequalyn-site

The Aequalyn website: the desktop, its news, and the whole Market (plugins, themes,
wallpapers, apps, cursors and looks), each item with a page of its own. It looks like the
shell's Control Center and Store, and every built-in theme, night or day, can dress the site
from the palette button in the bar; the choice stays on from page to page.

The season has themes of its own, **Christmas** (snow) and **New Year 2027** (fireworks), each with a
Day variant: `src/data/season-themes.json` lists them and `src/assets/js/season.js` moves them. They
dress only this site, so they are in its picker but not in the Market.

## How it fits together

```
aequalyn-market  ── an item is approved ──▶  db/market.json   (the catalog)
       │                                          │
       └─ repository_dispatch "market-updated" ──▶ aequalyn-site Actions: tools/build.py
                                                      │  + aequalyn-themes (built-in themes, wallpapers)
                                                      │  + the docs of every repository
                                                      ▼
                                                   public/  ──▶  the web host
```

The site is static HTML, CSS and JavaScript, plus a few small PHP scripts on the host: one
for the counters (views, hearts, copies of an install command, star ratings) and one for
the contact form. No database.

## The Market on the site

- Nine items to a page: three by three on a computer, one on a phone.
- Five views: **grid** and **list**, and three after Aequalyn's own
  pickers: **carousel** (the theme picker), **filmstrip** (the wallpaper picker) and
  **spotlight** (the layout picker's large preview beside its list).
- Filters for the kind, built in or community, night or day, and a search; sorting by
  featured, best rated, newest, hearts, copies, views or name. The address keeps
  the filters, so a filtered page can be shared.
- Ratings: one to five stars, one rating per IP address that can be changed or taken back, shown
  as an average with the count and how many gave each number of stars. "Best rated" uses a
  Bayesian average, so one five-star vote does not outrank twenty fours.
- Counters: a view and a copy count once a day per item, a heart once per item, for a visitor
  (a cookie) and an address alike, and writes are limited per minute for both, so throwing the
  cookie away does not count again. Addresses and cookies are kept only as salted hashes.

## News

Each post is an entry in `src/data/news.json` (`date`, `title`, a one- or two-sentence
`body`, and an optional `link`) and gets a page of its own at `/news/<slug>/`, the slug made
from its title unless the entry gives a `slug`. A longer post goes in `src/news/<slug>.md`,
in Markdown, shown on its page under the short text. The home page and `/news/` list the
posts and link to their pages.

## Languages

The site speaks twelve languages: English, Romanian, Dutch, French, Spanish, German, Portuguese,
Polish, Swedish, Norwegian, Danish and Finnish. English is built at `/`; `tools/i18n.py` then
writes every page again under `/ro/`, `/de/` and so on from the English one: the texts found in
the tables of `src/i18n/` are put in that language, links to
the site's pages stay in its folder, and `<html lang>`, the canonical address and the
hreflang links name it (Norwegian is `no` in the address and `nb` for the browser). One button
in the bar, with the current code, opens a list of the languages by name, on a computer as on a
phone (a `<details>`, so it works without a script).

The tables are one row per text, separated by tabs. `src/i18n/*.tsv` hold English, then
Romanian, Dutch, French and Spanish; every later language has a folder of its own,
`src/i18n/<lang>/*.tsv`, with English and that language. A row holds a text as the page's HTML has it, so a paragraph with a link in it is one
row and can change its word order. A text with no row stays English. The news posts' bodies and
the privacy and terms pages are in `src/i18n/news.tsv`, the same way: a post or a legal text
whose English changes shows in English until its row is updated, and the translated legal pages
say that the English text prevails. The docs are in `src/i18n/docs.tsv`: every paragraph, list
item, table cell and heading of the docs pages as the built page has it (links and code kept),
plus each heading as plain text for the "On this page" list. The docs are made from the
repositories' own files, so a paragraph whose English changes there shows in English until its
row is updated. `%1`, `%2` stand for what a script puts
in. The scripts' own texts are listed in `src/i18n/js-keys.json` and reach them as
`window.AE_T` (from `/assets/js/lang-<lang>.js`, a file because the site's Content-Security-Policy allows no inline script), with the language's folder in `window.AE_BASE`: a script that writes a link to
a page puts `AE_BASE` in front of it. The build stops on a bad row (a missing language, an
empty cell, or other `%` marks than the English).

## Build it

```bash
git clone --depth 1 https://github.com/Aequalyn/aequalyn-themes ../aequalyn-themes
python3 tools/build.py --themes ../aequalyn-themes        # writes public/
cd public && php -S 127.0.0.1:8080                        # a local preview, counters included
```

`--market` takes another catalog (a path or a URL), `--sources`
reads the documentation from a folder of Aequalyn checkouts instead of GitHub, `SITE_URL`
sets the address used in links and the sitemap, and `THEMES_CDN` replaces jsDelivr for the
theme pictures. Only Python's standard library is needed.

## Put it online

The site needs Apache or LiteSpeed (for `.htaccess`) and PHP 8.0 or newer with the `zip`
extension. No database, no Node. aequalyn.com is on EasyHost (easyhost.be, Combell's panel),
in the folder `/aequalyn/www` of a Webhosting Small package that is shared with another site.

**How it gets there.** EasyHost's FTP has no encryption, so GitHub Actions does not use it: it
sends the built site over HTTPS to the site's own receiver, `api/deploy.php`, in batches under
1 MB, each signed with a secret key (HMAC-SHA256), only good for ten minutes and never twice.
The receiver writes nothing outside the site's folder and never touches what lives only on
the host. A host with FTP over TLS can use that instead (`tools/deploy-ftp.sh`; it refuses
unencrypted FTP unless the variable `FTP_ALLOW_PLAIN` is `yes`).

**Setting it up once**

1. **https.** In the panel, *Websites & SSL*: aequalyn.com with its Let's Encrypt certificate.
   `.htaccess` sends every visit to https and `www.` to the bare domain.
2. **PHP.** *PHP-instellingen*: 8.4 (8.0 or newer).
3. **The key.** Make one (`openssl rand -hex 32`) and put it in two places:
   - on GitHub, *Settings, Secrets and variables, Actions*: the secret `DEPLOY_KEY`;
   - on the host, in `/aequalyn/www/api/config.php` (from `src/api/config.example.php`), with
     the contact form's addresses.
4. **The first upload, by hand.** In the panel's *File Manager*, put `api/config.php`,
   `api/deploy.php` and `api/data/.htaccess` into `/aequalyn/www/`. From then on every deploy
   brings `deploy.php` up to date itself; `config.php` is never uploaded or changed by one.
5. **Deploy.** *Actions, Deploy the site, Run workflow*. Every push to `main` deploys again, and
   so does each night (the docs follow the repositories) and each Market approval.
6. **Check it.**
   - `https://aequalyn.com/` and `/market/` load, `http://` and `www.` end up there;
   - `https://aequalyn.com/api/stats.php` answers `{"items":{}}` (then the counters work);
   - `https://aequalyn.com/api/data/stats.json` and `/.htaccess` are refused;
   - <https://securityheaders.com> rates the site A or A+.

**The ISO.** `https://aequalyn.com/iso/latest` is the newest released ISO as one file, and
`/iso/latest.sha256` its checksum. The workflow *The ISO on the host* (`tools/host-iso.py`) takes
the parts of [aequalyn-iso](https://github.com/Aequalyn/aequalyn-iso/releases)'s latest release,
joins them, checks the whole against the release's checksum and sends it to `api/iso.php` in
signed chunks, with the same key as a deploy. A broken upload goes on where it stopped. The ISO
goes live only once the host's copy has been read back and is the same, and only then is the one
before it removed, so the host needs room for two (about 13 GB). GitHub keeps every release.

- **By hand:** *Actions, The ISO on the host, Run workflow*.
- **If it fails:** run it again. What was sent stays, so it only finishes the rest.
- **By itself:** the repository variable `ISO_ON_HOST` set to `yes` makes it look twice a day.
- **To stop:** remove the variable, and the folder `/aequalyn/www/iso` in the File Manager. The
  link then leads to GitHub's newest release, as it does before the first upload.
- Deploys of the site never touch `/iso/`. `python3 tests/test_host_iso.py` tests all of it on
  your own machine (it needs `php`).

To change the key: a new one in both places, `config.php` first. Without Actions, build with
`python3 tools/build.py --themes ../aequalyn-themes` and upload `public/` (its hidden `.htaccess`
files too) into the site's folder with the File Manager.

## Security

- No script runs inline: the Content-Security-Policy in `src/.htaccess` lets pages run only the
  site's own files and load pictures only from the site, jsDelivr and GitHub. A new outside
  source has to be added there, or the browser refuses it.
- Markdown from the repositories (the docs) and the Market's catalog are untrusted input: raw
  HTML in Markdown is rebuilt from an allow-list of tags and attributes (`tools/docs.py`), and
  links and pictures keep only web, mail and relative addresses, there and in community items.
- The PHP never shows errors, keeps addresses and cookies only as salted hashes, counts an IPv6
  client by its /64, limits writes per visitor and per address, and lets the contact form send
  one message a minute per address and fifty a day in all. Its data folder is never served.
- Deploys are signed (HMAC-SHA256, a ten-minute window, never accepted twice) and go over
  HTTPS; the key lives only in GitHub's secrets and the host's `config.php`. The ISO comes the
  same way, and its receiver can only write ISOs of Aequalyn's name into `/iso/`.
