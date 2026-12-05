#!/usr/bin/env bash
set -euo pipefail

# Encrypted manual PostgreSQL backup, authenticated integrity verification,
# and safe restoration tool ($0/month architecture).
#
# Confidentiality : OpenSSL AES-256-CBC with PBKDF2-HMAC-SHA256 (200,000 iters) + random salt.
# Integrity (EtM) : Keyed Encrypt-then-MAC HMAC-SHA256 tag (`.hmac`) derived with PBKDF2
#                   from BACKUP_PASSPHRASE and file salt, verified BEFORE decryption,
#                   plus a SHA-256 transport digest (`.sha256`).
#
# Usage:
#   DIRECT_DATABASE_URL="postgresql://..." BACKUP_PASSPHRASE="..." ./scripts/backup-encrypted.sh [output_dir]
#   BACKUP_PASSPHRASE="..." ./scripts/backup-encrypted.sh --verify <path-to-file.dump.enc>
#   BACKUP_PASSPHRASE="..." RESTORE_CONFIRM=YES ./scripts/backup-encrypted.sh --restore <path-to-file.dump.enc> <target_database_url>

for bin in pg_dump pg_restore openssl node; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "Error: $bin must be installed and on PATH." >&2
    exit 1
  fi
done

sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

get_passphrase() {
  if [[ -n "${BACKUP_PASSPHRASE:-}" ]]; then
    return 0
  fi
  if [[ -t 0 ]]; then
    read -r -s -p "Backup encryption passphrase: " BACKUP_PASSPHRASE
    echo >&2
    export BACKUP_PASSPHRASE
  else
    echo "Error: BACKUP_PASSPHRASE environment variable is required in non-interactive mode." >&2
    exit 1
  fi
}

compute_hmac_tag() {
  local enc_path="$1"
  node -e '
    const fs = require("node:fs");
    const crypto = require("node:crypto");
    const path = process.argv[1];
    const pass = process.env.BACKUP_PASSPHRASE || "";
    const bytes = fs.readFileSync(path);
    if (bytes.length < 16 || bytes.subarray(0, 8).toString("utf8") !== "Salted__") {
      console.error("Invalid encrypted archive header");
      process.exit(1);
    }
    const salt = bytes.subarray(8, 16);
    const macSalt = Buffer.concat([Buffer.from("vince-backup-mac-v1:", "utf8"), salt]);
    const macKey = crypto.pbkdf2Sync(pass, macSalt, 200000, 32, "sha256");
    const tag = crypto.createHmac("sha256", macKey).update(bytes).digest("hex");
    process.stdout.write(tag);
  ' "$enc_path"
}

verify_integrity_or_fail() {
  local enc_file="$1"
  if [[ ! -f "${enc_file}.sha256" ]]; then
    echo "Checksum file missing: ${enc_file}.sha256" >&2
    exit 1
  fi
  local expected_sum actual_sum
  expected_sum="$(awk '{print $1}' "${enc_file}.sha256")"
  actual_sum="$(sha256_file "$enc_file")"
  if [[ "$expected_sum" != "$actual_sum" ]]; then
    echo "Checksum verification FAILED for $enc_file" >&2
    exit 1
  fi

  if [[ ! -f "${enc_file}.hmac" ]]; then
    echo "Authenticated HMAC tag missing: ${enc_file}.hmac" >&2
    exit 1
  fi
  local expected_hmac actual_hmac
  expected_hmac="$(awk '{print $1}' "${enc_file}.hmac")"
  actual_hmac="$(compute_hmac_tag "$enc_file")"
  node -e '
    const crypto = require("node:crypto");
    const a = Buffer.from(process.argv[1], "utf8");
    const b = Buffer.from(process.argv[2], "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      console.error("HMAC authenticated integrity verification FAILED");
      process.exit(1);
    }
  ' "$expected_hmac" "$actual_hmac"
}

if [[ "${1:-}" == "--verify" ]]; then
  enc_file="${2:-}"
  if [[ -z "$enc_file" || ! -f "$enc_file" ]]; then
    echo "Usage: $0 --verify <path-to-file.dump.enc>" >&2
    exit 1
  fi
  get_passphrase
  verify_integrity_or_fail "$enc_file"
  tmp_dump="$(mktemp "${TMPDIR:-/tmp}/vw-verify-XXXXXX.dump")"
  trap 'rm -f "$tmp_dump"' EXIT
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 \
    -pass env:BACKUP_PASSPHRASE -in "$enc_file" -out "$tmp_dump"
  table_count="$(pg_restore --list "$tmp_dump" | grep -c 'TABLE DATA ' || true)"
  echo "Verified authenticated encrypted backup: $enc_file ($table_count table data entries readable)."
  exit 0
fi

if [[ "${1:-}" == "--restore" ]]; then
  enc_file="${2:-}"
  target_url="${3:-${DIRECT_DATABASE_URL:-${DATABASE_URL:-}}}"
  if [[ -z "$enc_file" || ! -f "$enc_file" || -z "$target_url" ]]; then
    echo "Usage: RESTORE_CONFIRM=YES BACKUP_PASSPHRASE=... $0 --restore <path-to-file.dump.enc> <target_database_url>" >&2
    exit 1
  fi
  if [[ "${RESTORE_CONFIRM:-}" != "YES" ]]; then
    echo "Error: Set RESTORE_CONFIRM=YES to authorize database restore." >&2
    exit 1
  fi
  if [[ "${ALLOW_REMOTE_RESTORE:-}" != "YES" ]] && ! printf '%s' "$target_url" | grep -qE '@(localhost|127\.0\.0\.1|\[::1\])[:/]'; then
    echo "Error: Refusing non-local restore target without ALLOW_REMOTE_RESTORE=YES." >&2
    exit 1
  fi
  if command -v psql >/dev/null 2>&1; then
    existing_tables="$(psql "$target_url" -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';" 2>/dev/null || echo "0")"
    if [[ "${existing_tables:-0}" -gt 0 && "${ALLOW_DESTRUCTIVE_RESTORE:-}" != "YES" ]]; then
      echo "Error: Target database already has $existing_tables table(s). Set ALLOW_DESTRUCTIVE_RESTORE=YES only for manual break-glass overwrite." >&2
      exit 1
    fi
  fi
  get_passphrase
  verify_integrity_or_fail "$enc_file"
  tmp_dump="$(mktemp "${TMPDIR:-/tmp}/vw-restore-XXXXXX.dump")"
  trap 'rm -f "$tmp_dump"' EXIT
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 \
    -pass env:BACKUP_PASSPHRASE -in "$enc_file" -out "$tmp_dump"
  restore_args=(--no-owner --no-privileges)
  if [[ "${ALLOW_DESTRUCTIVE_RESTORE:-}" == "YES" ]]; then
    restore_args+=(--clean --if-exists)
  fi
  pg_restore "${restore_args[@]}" --dbname="$target_url" "$tmp_dump"
  echo "Restored authenticated encrypted backup cleanly from $enc_file (re-run 'pnpm db:harden' if restoring to a fresh database to ensure vw_app role grants)."
  exit 0
fi

db_url="${DIRECT_DATABASE_URL:-${DATABASE_URL:-}}"
if [[ -z "$db_url" ]]; then
  echo "Error: Set DIRECT_DATABASE_URL (preferred) or DATABASE_URL before running backup." >&2
  exit 1
fi

out_dir="${1:-./backups}"
mkdir -p "$out_dir"
chmod 700 "$out_dir"

get_passphrase

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
tmp_raw="$(mktemp "${TMPDIR:-/tmp}/vw-raw-XXXXXX.dump")"
trap 'rm -f "$tmp_raw"' EXIT

pg_dump --format=custom --no-owner --no-privileges --dbname="$db_url" --file="$tmp_raw"

enc_path="${out_dir}/vince-workforce-${timestamp}.dump.enc"
openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 -salt \
  -pass env:BACKUP_PASSPHRASE -in "$tmp_raw" -out "$enc_path"
chmod 600 "$enc_path"

sha256_file "$enc_path" > "${enc_path}.sha256"
chmod 600 "${enc_path}.sha256"

compute_hmac_tag "$enc_path" > "${enc_path}.hmac"
chmod 600 "${enc_path}.hmac"

verify_integrity_or_fail "$enc_path"

tmp_check="$(mktemp "${TMPDIR:-/tmp}/vw-check-XXXXXX.dump")"
trap 'rm -f "$tmp_raw" "$tmp_check"' EXIT
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 \
  -pass env:BACKUP_PASSPHRASE -in "$enc_path" -out "$tmp_check"
pg_restore --list "$tmp_check" >/dev/null

echo "Encrypted & HMAC-authenticated backup created and verified: $enc_path"
