#!/usr/bin/env python3
"""The ISO's way to the host: tools/host-iso.py against the real src/api/iso.php (needs php).

GitHub is a small local server, and the host sits behind a proxy that refuses bodies over 1 MB,
as many web servers do, and now and then loses an answer.
"""
import hashlib, hmac, http.client, http.server, json, os, random, shutil, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KEY = "k" * 64
bad = 0


def ok(cond, what):
    global bad
    bad += not cond
    print(("ok   " if cond else "FAIL ") + what)


tmp = Path(tempfile.mkdtemp(prefix="host-iso-"))
www, gh, work = tmp / "www", tmp / "gh", tmp / "work"
for d in (www / "api", gh, work):
    d.mkdir(parents=True)
shutil.copy(ROOT / "src/api/iso.php", www / "api")
(www / "api/config.php").write_text(f"<?php return ['deploy_key' => '{KEY}'];")

release, lose, refuse = {}, [0], [0, 0]


class Quiet(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def answer(self, code, body, **h):
        self.send_response(code)
        for k, v in h.items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class GitHub(Quiet):
    def do_GET(self):
        if self.path.endswith("/releases/latest"):
            return self.answer(200, json.dumps(release).encode())
        self.answer(200, (gh / self.path.split("/")[-1]).read_bytes())


class Proxy(Quiet):
    seen = 0
    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        if len(body) > 1024 * 1024:
            return self.answer(413, b"<html>too large</html>")
        for i, code in enumerate((504, 403)):
            if refuse[i] and "op=check" in self.path:
                refuse[i] -= 1
                return self.answer(code, b"<html><style>p{}</style><p>Refused by the server</p></html>")
        c = http.client.HTTPConnection("127.0.0.1", php_port, timeout=60)
        c.request("POST", self.path, body, {k: v for k, v in self.headers.items() if k.lower().startswith("x-") or k.lower() == "content-type"})
        r = c.getresponse()
        data = r.read()
        Proxy.seen += 1
        if lose[0] and "op=append" in self.path and Proxy.seen % lose[0] == 0:
            self.close_connection = True      # it arrived, and the answer is lost
            return self.connection.close()
        self.answer(r.status, data)


def serve(h):
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_address[1]


gh_port, px_port = serve(GitHub), serve(Proxy)
php_port = 20000 + random.randrange(20000)
php = subprocess.Popen(["php", "-S", f"127.0.0.1:{php_port}", "-t", str(www)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)


def publish(version, mb, part_mb=20):
    """a release with an ISO of random bytes, in parts"""
    for f in gh.iterdir():
        f.unlink()
    name, data = f"aequalyn-{version}-x86_64.iso", os.urandom(mb * 1024 * 1024 + 12345)
    n = part_mb * 1024 * 1024
    files = {f"{name}.{i // n + 1:03d}": data[i:i + n] for i in range(0, len(data), n)}
    files[name + ".sha256"] = f"{hashlib.sha256(data).hexdigest()}  {name}\n".encode()
    for k, v in files.items():
        (gh / k).write_bytes(v)
    release.clear()
    release.update(tag_name="v" + version, assets=[{"name": k, "size": len(v), "state": "uploaded", "browser_download_url": f"http://127.0.0.1:{gh_port}/f/{k}"} for k, v in files.items()])
    return name, data


def run(key=KEY):
    p = subprocess.run([sys.executable, str(ROOT / "tools/host-iso.py"), "--work", str(work)], capture_output=True, text=True, timeout=170,
                       env={**os.environ, "DEPLOY_KEY": key, "GITHUB_API_URL": f"http://127.0.0.1:{gh_port}", "ISO_URL": f"http://127.0.0.1:{px_port}/api/iso.php", "no_proxy": "127.0.0.1", "ISO_PAUSE": "0.2"})
    return p.returncode, p.stdout + p.stderr


def post(query, body=b"", key=KEY, ts=None):
    ts = str(ts or int(time.time()))
    sig = hmac.new(key.encode(), f"iso\n{ts}\n{query}\n{hashlib.sha256(body).hexdigest()}".encode(), hashlib.sha256).hexdigest()
    c = http.client.HTTPConnection("127.0.0.1", php_port)
    c.request("POST", "/api/iso.php?" + query, body, {"X-Aequalyn-Time": ts, "X-Aequalyn-Signature": sig, "Content-Type": "application/octet-stream"})
    r = c.getresponse()
    return r.status, json.loads(r.read())


def location(q=""):
    c = http.client.HTTPConnection("127.0.0.1", php_port)
    c.request("GET", "/api/iso.php" + q)
    r = c.getresponse()
    return r.status, r.getheader("Location")


iso = www / "iso"
try:
    ok(location() == (302, "https://github.com/Aequalyn/aequalyn-iso/releases/latest"), "no ISO here yet: GitHub's newest release")
    one, data = publish("0.1.13.0", 50)
    rc, out = run("x" * 64)
    ok(rc != 0 and "signature" in out and not iso.exists(), "another key is refused, and nothing is written")
    lose[0] = 9
    rc, out = run()
    ok(rc == 0 and (iso / one).read_bytes() == data, "the parts arrive as one ISO, byte for byte, through a 1 MB limit and lost answers" + ("" if rc == 0 else "\n" + out))
    ok(location() == (302, f"/iso/{one}") and location("?what=sha256")[1] == f"/iso/{one}.sha256", "/iso/latest is it, and its checksum")
    ok(subprocess.run(["sha256sum", "-c", one + ".sha256"], cwd=iso, capture_output=True).returncode == 0, "sha256sum -c agrees")
    rc, out = run()
    ok(rc == 0 and "already" in out, "a second run sends nothing")

    two, data = publish("0.1.14.0", 30)
    sha = hashlib.sha256(data).hexdigest()
    about = f"name={two}&size={len(data)}&sha256={sha}"
    ok(post(f"op=append&{about}&offset=0", data[:5000])[0] == 200 and location()[1] == f"/iso/{one}", "while the next one arrives, the old one stays")
    ok(post(f"op=append&{about}&offset=0", data[:5000]) == (409, {"error": "offset", "have": 5000}), "a chunk sent twice is not written twice")
    ok(post(f"op=finish&{about}")[0] == 409, "half an ISO never goes live")
    rc, out = run()
    ok(rc == 0 and "going on at" in out and (iso / two).read_bytes() == data, "a broken upload goes on where it stopped")
    ok(sorted(p.name for p in iso.iterdir() if p.name != ".lock") == [two, two + ".sha256", "latest.json"], "only the newest stays")

    three, data = publish("0.1.14.1", 21)
    refuse[:] = [1, 3]
    rc, out = run()
    ok(rc == 0 and "Refused by the server" in out and "256 MiB at once" in out and (iso / three).read_bytes() == data, "a check the web server refuses or times out is done again")
    refuse[:] = [0, 99]
    four, data = publish("0.1.14.2", 21)
    rc, out = run()
    ok(rc != 0 and location()[1] == f"/iso/{three}", "a check that never works puts nothing live")
    refuse[:] = [0, 0]
    rc, out = run()
    ok(rc == 0 and "going on at 100%" in out and (iso / four).read_bytes() == data, "and the next run only has to check, not to send")

    three, data = publish("0.1.15.0", 21)
    sha = hashlib.sha256(data).hexdigest()
    about = f"name={three}&size={len(data)}&sha256={sha}"
    post(f"op=append&{about}&offset=0", b"\0" * 5000)
    rc, out = run()
    ok(rc == 0 and "differs" in out and (iso / three).read_bytes() == data, "a damaged copy is found and sent again")

    publish("0.1.16.0", 21)
    part = next(gh.glob("*.002"))
    part.write_bytes(b"\0" * part.stat().st_size)
    rc, out = run()
    ok(rc != 0 and "the release says" in out and location()[1] == f"/iso/{three}", "parts that do not make the ISO are not sent")
    release["assets"] = [a for a in release["assets"] if not a["name"].endswith(".001")]
    rc, out = run()
    ok(rc != 0 and "lacks a part" in out, "a missing part is said")

    for name in ("../api/x.php", "x.php", "aequalyn-0.1.0.0-x86_64.iso/../../a", "aequalyn-0.1.0.0-x86_64.iso%0A"):
        ok(post(f"op=append&name={name}&size=10&sha256={sha}&offset=0", b"x")[0] == 400, f"refused as a name: {name}")
    ok(post(f"op=status&{about}", ts=int(time.time()) - 700) == (403, {"error": "time"}), "an old signature is refused")
finally:
    php.terminate()
    shutil.rmtree(tmp)
print("all ok" if not bad else f"{bad} failed")
sys.exit(bool(bad))
