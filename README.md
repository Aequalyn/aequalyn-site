# aequalyn-site

The Aequalyn website: the desktop, its news, and the whole Market (plugins, themes,
wallpapers, apps, cursors and looks), each item with a page of its own. It looks like the
shell's Control Center and Store, and every built-in theme, night or day, can dress the site
from the palette button in the bar; the choice stays on from page to page.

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

The site is static HTML, CSS and JavaScript, plus two small PHP scripts on the host: one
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

## Put it online (EasyHost, or any cPanel host)

The site needs Apache or LiteSpeed (for `.htaccess`) and PHP 8.0 or newer (for the counters
and the contact form). Nothing else: no database, no Node.

1. **The domain.** In EasyHost's client area, attach `aequalyn.com` to the hosting package.
   If the domain was bought elsewhere, point its nameservers to the ones in EasyHost's welcome
   email (or its `A` record, and `www`'s, to the server's IP address). DNS can take a few hours.
2. **https first.** cPanel, *SSL/TLS Status*: run AutoSSL for `aequalyn.com` and
   `www.aequalyn.com` and wait until both have a certificate. `.htaccess` sends every visit to
   https and `www` to the bare domain, and tells browsers to keep to https for a year (HSTS).
3. **PHP.** cPanel, *MultiPHP Manager*: PHP 8.1 or newer for the domain (`mbstring` and `json`
   are on by default).
4. **An FTP account.** cPanel, *FTP Accounts*: one for the deploy, with a strong password. The
   upload uses FTPS (FTP over TLS) on port 21.
5. **GitHub.** In this repository, *Settings, Secrets and variables, Actions*:
   - secrets `FTP_SERVER` (the FTP host cPanel shows, e.g. `ftp.aequalyn.com`), `FTP_USERNAME`,
     `FTP_PASSWORD`;
   - variable `FTP_DIR`: `./public_html/` when the account opens at the home folder (the
     default), `./` when the FTP account itself is rooted in `public_html`;
   - variable `SITE_URL` only to build for another address than `site.json`'s `https://aequalyn.com`;
   - variable `SITE_MODE` = `coming-soon` to put up only the coming-soon page for now.

   Then *Actions, Deploy the site, Run workflow*. Every push to `main` deploys again, and so
   does each night (the docs follow the repositories) and each Market approval.
6. **The contact form.** In cPanel's *File Manager*, copy `public_html/api/config.example.php`
   to `config.php` in the same folder and fill in where messages go and the sender
   (`no-reply@aequalyn.com`). Under *Email Deliverability*, repair SPF and DKIM for the domain
   so the messages are not marked as spam. `config.php` is never deployed from git.
7. **Check it.**
   - `https://aequalyn.com/` and `/market/` load, `http://` and `www.` end up there;
   - `https://aequalyn.com/api/stats.php` answers `{"items":{}}` (then the counters work);
   - `https://aequalyn.com/api/data/stats.json` and `/.htaccess` are refused (403, shown as the
     site's "not found" page);
   - <https://securityheaders.com> rates the site A or A+.

Without Actions: `python3 tools/build.py --themes ../aequalyn-themes`, then upload what is in
`public/` (its hidden `.htaccess` files too) into `public_html/` with cPanel's File Manager.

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
- The deploy keeps the FTP password in GitHub's secrets and its upload action pinned to a commit.
