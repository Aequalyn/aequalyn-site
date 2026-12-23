#!/usr/bin/env python3
"""Put the newest released ISO on the host, joined into one file: GitHub Releases -> /iso/.

    DEPLOY_KEY=... [ISO_URL=https://.../api/iso.php] tools/host-iso.py [--work DIR] [--check]

Reads aequalyn-iso's latest release, and stops there when the host has that ISO already.
Otherwise it downloads the parts, joins them, compares the whole with the release's .sha256 and
sends it to src/api/iso.php in signed chunks. A broken upload goes on where it stopped. The host's
copy is then read back in ranges and compared, and only a copy that is byte for byte the same goes
live; the ISO before it is removed. --check only says what it would do.
Only Python's standard library is used; the servers' certificates are verified.
"""
import argparse, hashlib, hmac, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

REPO = os.environ.get("ISO_REPO", "Aequalyn/aequalyn-iso")
API = os.environ.get("GITHUB_API_URL", "https://api.github.com")
NAME = re.compile(r"^aequalyn-(\d+(?:\.\d+){3})-x86_64\.iso$")
BIG, SMALL = 7 * 1024 * 1024, 700 * 1024   # a chunk: big first, as small as deploys use if refused
RANGE, LEAST = 512 * 1024 * 1024, 32 * 1024 * 1024   # read back at once: few requests, less if it takes too long
PAUSE = float(os.environ.get("ISO_PAUSE", "60"))     # seconds, after the web server itself refused
FATAL = {"signature", "time", "not found", "name", "sha256", "size", "op", "mkdir", "unlink"}


def stop(msg):
    sys.exit(f"::error::{msg}")


def get(url, token=None):
    req = urllib.request.Request(url, headers={"User-Agent": "aequalyn-iso"})
    if token:
        req.add_unredirected_header("Authorization", f"Bearer {token}")
    return urllib.request.urlopen(req, timeout=120)


def newest():
    """(name, sha256, size, [(url, size), ...]) of the latest release, None when it has no ISO"""
    with get(f"{API}/repos/{REPO}/releases/latest", os.environ.get("GITHUB_TOKEN")) as r:
        rel = json.load(r)
    files = {a["name"]: a for a in rel["assets"] if a.get("state", "uploaded") == "uploaded"}
    sums = [n for n in files if n.endswith(".sha256") and NAME.match(n[:-7])]
    if not sums:
        print(f"{rel['tag_name']} has no ISO")
        return None
    if len(sums) > 1:
        stop(f"{rel['tag_name']} has more than one ISO: {', '.join(sums)}")
    name = sums[0][:-7]
    parts = [files[name]] if name in files else [files[n] for n in sorted(files) if re.fullmatch(re.escape(name) + r"\.\d{3}", n)]
    if not parts:
        stop(f"{rel['tag_name']} has {sums[0]} and no ISO")
    if len(parts) > 1 or parts[0]["name"] != name:
        if [p["name"] for p in parts] != [f"{name}.{i:03d}" for i in range(1, len(parts) + 1)]:
            stop(f"{rel['tag_name']} lacks a part of {name}")
    with get(files[sums[0]]["browser_download_url"]) as r:
        sha = r.read(200).decode("ascii", "replace").split()[0].lower()
    if not re.fullmatch(r"[0-9a-f]{64}", sha):
        stop(f"{sums[0]} is not a checksum")
    return name, sha, sum(p["size"] for p in parts), [(p["browser_download_url"], p["size"]) for p in parts]


def fetch(parts, dst):
    """the parts one after another into dst, each tried a few times; the whole's SHA-256"""
    with open(dst, "wb+") as f:
        at = 0
        for url, size in parts:
            for attempt in range(4):
                try:
                    f.seek(at); f.truncate()
                    with get(url) as r:
                        while chunk := r.read(4 << 20):
                            f.write(chunk)
                    if f.tell() - at == size:
                        break
                    print(f"{url}: {f.tell() - at} of {size} bytes, again")
                except OSError as e:
                    print(f"{url}: {e}, again")
                time.sleep(5 * (attempt + 1))
            else:
                stop(f"could not download {url}")
            at += size
        f.seek(0)
        h = hashlib.sha256()
        while chunk := f.read(4 << 20):
            h.update(chunk)
    return h.hexdigest()


class Host:
    def __init__(self, url, key, name, size, sha):
        self.url, self.key = url, key.encode()
        self.about = {"name": name, "size": size, "sha256": sha}

    def call(self, op, body=b"", **more):
        """(HTTP status, answer); (0, {}) when there was none to read"""
        query = urllib.parse.urlencode({"op": op, **self.about, **more})
        ts = str(int(time.time()))
        text = f"iso\n{ts}\n{query}\n{hashlib.sha256(body).hexdigest()}"
        req = urllib.request.Request(f"{self.url}?{query}", data=body, method="POST", headers={
            "Content-Type": "application/octet-stream", "User-Agent": "aequalyn-deploy", "X-Aequalyn-Time": ts,
            "X-Aequalyn-Signature": hmac.new(self.key, text.encode(), hashlib.sha256).hexdigest()})
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                code, raw = r.status, r.read()
        except urllib.error.HTTPError as e:
            code, raw = e.code, e.read()
        except OSError as e:
            print(f"{op}: {e}")
            return 0, {}
        try:
            ans = json.loads(raw)
        except ValueError:
            # not iso.php's answer but the web server's own: say what it says
            ans = {}
            text = re.sub(r"\s+", " ", re.sub(r"<(style|script).*?</\1>|<[^>]*>", " ", raw.decode("utf-8", "replace"), flags=re.S)).strip()
            print(f"{op}: {code} from the web server itself: {text[:300]}")
        if not isinstance(ans, dict):
            ans = {}
        if ans.get("error") in FATAL and not (code == 413):
            stop(f"{op}: the host answered {code}: {ans['error']}")
        return code, ans

    def sure(self, op, body=b""):
        """a call that has to work, tried a few times"""
        for attempt in range(6):
            code, ans = self.call(op, body)
            if code == 200 and ans.get("ok"):
                return ans
            # refused by the web server (403, 429): it blocks an address for minutes, not seconds
            wait = PAUSE * 2 ** attempt if code in (403, 429) else min(60, 3 * 2 ** attempt)
            print(f"{op}: the host answered {code} {ans or ''}" + (f", again in {wait:.0f} s" if attempt < 5 else ""), flush=True)
            if attempt < 5:
                time.sleep(wait)
        stop(f"{op}: the host does not answer as it should")


def send(host, path, size):
    have, chunk, fails, shown, t0 = host.sure("status")["have"], BIG, 0, -1, time.time()
    if have:
        print(f"going on at {have / size:.0%}")
    with open(path, "rb") as f:
        while have < size:
            f.seek(have)
            body = f.read(chunk)
            code, ans = host.call("append", body, offset=have)
            if code == 200 and ans.get("ok"):
                have, fails = ans["have"], 0
                if int(have * 20 / size) != shown:
                    shown = int(have * 20 / size)
                    print(f"{have / size:4.0%}  {have >> 20} MiB  {time.time() - t0:.0f} s", flush=True)
                continue
            if code == 507:
                stop("the host could not write: its disk is probably full")
            fails += 1
            if fails > 8:
                stop(f"append: the host answered {code} {ans or ''} again and again")
            if ans.get("error") != "offset":
                if chunk > SMALL:
                    chunk = max(SMALL, chunk // 2)
                    print(f"append: {code or 'no answer'}, going on with chunks of {chunk >> 10} KiB")
                elif fails > 1:      # one lost answer is no reason to wait
                    time.sleep(min(120, 5 * 2 ** (fails - 1)))
            have = host.sure("status")["have"]   # what arrived, even if its answer did not


def same(host, path, size):
    """whether the host's copy, read back there in ranges, is this file"""
    at, step = 0, RANGE
    with open(path, "rb") as f:
        while at < size:
            n = min(step, size - at)
            code, ans = host.call("check", b"%d %d" % (at, n))
            if code != 200 and code not in (403, 429) and step > LEAST:
                step //= 2            # too much to read in one request
                print(f"check: {code or 'no answer'}, going on with {step >> 20} MiB at once")
                time.sleep(PAUSE / 20)
                continue
            if code != 200:
                time.sleep(PAUSE)
                ans = host.sure("check", b"%d %d" % (at, n))
            f.seek(at)
            h, left = hashlib.sha256(), n
            while left:
                data = f.read(min(left, 4 << 20))
                h.update(data)
                left -= len(data)
            if ans.get("sha256") != h.hexdigest():
                print(f"the host's copy differs at {at >> 20} MiB")
                return False
            at += n
            print(f"checked {at >> 20} MiB", flush=True)
            time.sleep(PAUSE / 30)    # no burst of requests: web servers take it for an attack
    return True


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--work", default=".", help="a folder with room for the ISO")
    ap.add_argument("--check", action="store_true", help="only say what would be done")
    a = ap.parse_args()
    key = os.environ.get("DEPLOY_KEY", "").strip()
    if len(key) < 32:
        stop("DEPLOY_KEY is missing or too short")
    url = os.environ.get("ISO_URL") or (
        json.loads((Path(__file__).resolve().parents[1] / "src/site.json").read_text())["url"].rstrip("/") + "/api/iso.php")
    if not url.startswith("https://") and not re.match(r"http://127\.0\.0\.1[:/]", url):
        stop("ISO_URL must be an https address")

    found = newest()
    if not found:
        return
    name, sha, size, parts = found
    host = Host(url, key, name, size, sha)
    if host.sure("status")["live"]:
        print(f"the host has {name} already")
        return
    print(f"{name}: {size / 2**30:.2f} GiB in {len(parts)} parts")
    if a.check:
        return
    path = Path(a.work) / name
    got = fetch(parts, path)
    if got != sha:
        stop(f"the joined parts are {got}, the release says {sha}")
    print("joined, and its checksum is the release's")
    for attempt in range(2):
        send(host, path, size)
        if same(host, path, size):
            break
        host.sure("reset")
    else:
        stop("the host's copy is not the same twice; nothing went live")
    ans = host.sure("finish")
    print(f"live: {name}" + (f", removed {', '.join(ans['removed'])}" if ans.get("removed") else ""))


if __name__ == "__main__":
    main()
