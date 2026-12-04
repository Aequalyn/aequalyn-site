#!/usr/bin/env python3
"""Send the built site to the host over HTTPS, signed, to src/api/deploy.php.

    DEPLOY_KEY=... [DEPLOY_URL=https://.../api/deploy.php] tools/deploy-https.py <built site dir>

For hosts whose FTP has no encryption. The site goes in batches of at most BATCH bytes zipped
(the web server in front of a host often refuses bodies over 1 MB); the last batch also carries
.deploy-manifest.json, the list of all the site's files, so the host can remove what the site
no longer has. Each batch is signed with HMAC-SHA256 over "time\\nbatch\\nsha256(body)" with
DEPLOY_KEY, the key in the host's config.php. DEPLOY_URL defaults to site.json's address.
Only Python's standard library is used; the server's certificate is verified.
"""
import hashlib, hmac, io, json, os, sys, time, urllib.error, urllib.request, zipfile
from pathlib import Path

BATCH = 700 * 1024


def main(src):
    key = os.environ.get("DEPLOY_KEY", "").strip()   # a pasted key often brings a newline along
    if len(key) < 32:
        sys.exit("::error::DEPLOY_KEY is missing or too short")
    url = os.environ.get("DEPLOY_URL") or (
        json.loads((Path(__file__).resolve().parents[1] / "src/site.json").read_text())["url"].rstrip("/") + "/api/deploy.php")
    if not url.startswith("https://"):
        sys.exit("::error::DEPLOY_URL must be an https address")

    root = Path(src)
    names = sorted(str(p.relative_to(root)) for p in root.rglob("*") if p.is_file() and ".git" not in p.parts)

    # batches of whole files, each zipped to at most BATCH (a file bigger than that goes alone)
    batches, cur, buf, z = [], [], None, None
    def close():
        nonlocal buf, z, cur
        if z:
            z.close(); batches.append(buf.getvalue())
        buf, z, cur = None, None, []
    for name in names:
        if z is None:
            buf = io.BytesIO(); z = zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED, compresslevel=9)
        z.write(root / name, name)
        cur.append(name)
        if buf.tell() >= BATCH:
            close()
    if z is None:
        buf = io.BytesIO(); z = zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED, compresslevel=9)
    z.writestr(".deploy-manifest.json", json.dumps(names))
    close()

    ts = str(int(time.time()))
    total = len(batches)
    print(f"{len(names)} files in {total} batches to {url}")
    for i, body in enumerate(batches, 1):
        batch = f"{i}/{total}"
        sig = hmac.new(key.encode(), f"{ts}\n{batch}\n{hashlib.sha256(body).hexdigest()}".encode(), hashlib.sha256).hexdigest()
        req = urllib.request.Request(url, data=body, method="POST", headers={
            "Content-Type": "application/zip", "User-Agent": "aequalyn-deploy",
            "X-Aequalyn-Time": ts, "X-Aequalyn-Batch": batch, "X-Aequalyn-Signature": sig})
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                answer = r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            sys.exit(f"::error::batch {batch}: the host answered {e.code}: {e.read().decode('utf-8', 'replace')[:300]}")
        except urllib.error.URLError as e:
            sys.exit(f"::error::batch {batch}: {e.reason}")
        print(f"batch {batch} ({len(body) // 1024} KB): {answer}")
        if '"ok":true' not in answer:
            sys.exit(f"::error::batch {batch}: unexpected answer")
    print("done")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
