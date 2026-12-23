#!/usr/bin/env bash
# Upload the built site to the host over FTP with TLS, and only with TLS.
#
#   FTP_SERVER FTP_USERNAME FTP_PASSWORD [FTP_DIR] [FTP_ALLOW_PLAIN] tools/deploy-ftp.sh <dir>
#
# Hosts differ in how they speak TLS, so both ways are tried: explicit (FTPS, AUTH TLS on port
# 21), then implicit (port 990). The server's certificate must be valid for FTP_SERVER. When
# neither works the upload stops and says what the server offers; unencrypted FTP, which sends
# the password as plain text, is used only when FTP_ALLOW_PLAIN is "yes".
#
# What lives only on the host is never uploaded, overwritten or deleted: the counters' store,
# its salt, the contact form's rate file, its config.php and the ISO (iso/). Everything else in FTP_DIR is
# made the same as <dir> (files that are no longer built are removed).
set -euo pipefail
SRC=${1:?usage: deploy-ftp.sh <built site dir>}
: "${FTP_SERVER:?}" "${FTP_USERNAME:?}" "${FTP_PASSWORD:?}"
DIR=${FTP_DIR:-./public_html/}
command -v lftp >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq lftp >/dev/null; }

# the password reaches lftp through its environment, never on a command line
export LFTP_PASSWORD="$FTP_PASSWORD"
COMMON="set net:timeout 20; set net:max-retries 2; set net:reconnect-interval-base 5; set ftp:passive-mode true;"
TLS="set ssl:verify-certificate true; set ssl:check-hostname true;"

try() {  # try <name> <settings> <url>: can we log in and list the folder this way?
    echo "trying $1 ..."
    if lftp -c "$COMMON $2 open --env-password -u '$FTP_USERNAME' '$3'; cd '$DIR'; cls -1 >/dev/null" 2>/tmp/lftp.err; then
        echo "  $1 works"; return 0
    fi
    echo "  $1 failed: $(tail -n 2 /tmp/lftp.err | tr '\n' ' ')"; return 1
}

MODE="" SET="" URL=""
if try "explicit TLS (port 21)" "$TLS set ftp:ssl-force true; set ftp:ssl-protect-data true;" "ftp://$FTP_SERVER"; then
    MODE=explicit SET="$TLS set ftp:ssl-force true; set ftp:ssl-protect-data true;" URL="ftp://$FTP_SERVER"
elif try "implicit TLS (port 990)" "$TLS set ftp:ssl-protect-data true;" "ftps://$FTP_SERVER"; then
    MODE=implicit SET="$TLS set ftp:ssl-protect-data true;" URL="ftps://$FTP_SERVER"
elif [[ ${FTP_ALLOW_PLAIN:-} == yes ]]; then
    echo "::warning::no TLS on $FTP_SERVER: uploading over plain FTP because FTP_ALLOW_PLAIN is yes (the password crosses the internet unencrypted)"
    if try "plain FTP (port 21)" "set ftp:ssl-allow false;" "ftp://$FTP_SERVER"; then
        MODE=plain SET="set ftp:ssl-allow false;" URL="ftp://$FTP_SERVER"
    fi
fi

if [[ -z $MODE ]]; then
    echo "--- what $FTP_SERVER offers on port 21:"
    timeout 15 openssl s_client -starttls ftp -connect "$FTP_SERVER:21" -servername "$FTP_SERVER" </dev/null 2>&1 \
        | grep -E "subject=|issuer=|Verify return|CONNECTED|errno|error" | head -n 6 || true
    echo "--- and on port 990:"
    timeout 15 openssl s_client -connect "$FTP_SERVER:990" -servername "$FTP_SERVER" </dev/null 2>&1 \
        | grep -E "subject=|issuer=|Verify return|CONNECTED|errno|error" | head -n 6 || true
    echo "::error::no secure way to upload to $FTP_SERVER (see above). Set the repository variable FTP_ALLOW_PLAIN to yes only if you accept unencrypted FTP."
    exit 1
fi

echo "uploading over $MODE to $FTP_SERVER:$DIR"
lftp -c "$COMMON $SET open --env-password -u '$FTP_USERNAME' '$URL'; \
  mirror --reverse --delete --verbose=1 --parallel=4 \
    --exclude-glob .git* \
    --exclude '^api/data/stats\.json$' --exclude '^api/data/salt\.txt$' \
    --exclude '^api/data/contact-rate\.json$' --exclude '^api/config\.php$' --exclude '^iso/' \
    '$SRC' '$DIR'"
echo "done"
