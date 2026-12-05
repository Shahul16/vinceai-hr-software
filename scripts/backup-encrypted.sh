#!/usr/bin/env bash
set -euo pipefail

# Encrypted manual PostgreSQL backup & verification tool ($0/month architecture).
# Uses PostgreSQL custom dump format (`pg_dump --format=custom`) encrypted with
# OpenSSL AES-256-CBC + PBKDF2-SHA256, plus a SHA-256 checksum sidecar.
#
# Usage:
#   DIRECT_DATABASE_URL="postgresql://..." BACKUP_PASSPHRASE="..." ./scripts/backup-encrypted.sh [output_dir]
#   BACKUP_PASSPHRASE="..." ./scripts/backup-encrypted.sh --verify <path-to-file.dump.enc>
#   BACKUP_PASSPHRASE="..." RESTORE_CONFIRM=YES ./scripts/backup-encrypted.sh --restore <path-to-file.dump.enc> <target_database_url>

if ! command -v pg_dump >/dev/null 2>&1 || ! command -v pg_restore >/dev/null 2>&1; then
  echo "Error: pg_dump and pg_restore must be installed and on PATH." >&2
  exit 1
fi
if ! command -v openssl >/dev/null 2>&1; then
  echo "Error: openssl must be installed and on PATH." >&2
  exit 1
fi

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

if [[ "${1:-}" == "--verify" ]]; then
  enc_file="${2:-}"
  if [[ -z "$enc_file" || ! -f "$enc_file" ]]; then
    echo "Usage: $0 --verify <path-to-file.dump.enc>" >&2
    exit 1
  fi
  if [[ -f "${enc_file}.sha256" ]]; then
    expected_sum="$(awk '{print $1}' "${enc_file}.sha256")"
    actual_sum="$(sha256_file "$enc_file")"
    if [[ "$expected_sum" != "$actual_sum" ]]; then
      echo "Checksum verification FAILED for $enc_file" >&2
      exit 1
    fi
  fi
  get_passphrase
  tmp_dump="$(mktemp "${TMPDIR:-/tmp}/vw-verify-XXXXXX.dump")"
  trap 'rm -f "$tmp_dump"' EXIT
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 \
    -pass env:BACKUP_PASSPHRASE -in "$enc_file" -out "$tmp_dump"
  table_count="$(pg_restore --list "$tmp_dump" | grep -c 'TABLE DATA ' || true)"
  echo "Verified encrypted backup: $enc_file ($table_count table data entries readable)."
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
  if [[ -f "${enc_file}.sha256" ]]; then
    expected_sum="$(awk '{print $1}' "${enc_file}.sha256")"
    actual_sum="$(sha256_file "$enc_file")"
    if [[ "$expected_sum" != "$actual_sum" ]]; then
      echo "Checksum verification FAILED for $enc_file" >&2
      exit 1
    fi
  fi
  get_passphrase
  tmp_dump="$(mktemp "${TMPDIR:-/tmp}/vw-restore-XXXXXX.dump")"
  trap 'rm -f "$tmp_dump"' EXIT
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 \
    -pass env:BACKUP_PASSPHRASE -in "$enc_file" -out "$tmp_dump"
  pg_restore --no-owner --no-privileges --clean --if-exists --dbname="$target_url" "$tmp_dump"
  echo "Restored encrypted backup cleanly from $enc_file (re-run 'pnpm db:harden' if restoring to a fresh database to ensure vw_app role grants)."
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

# Immediately verify archive readability so corrupt backups are caught at creation time.
tmp_check="$(mktemp "${TMPDIR:-/tmp}/vw-check-XXXXXX.dump")"
trap 'rm -f "$tmp_raw" "$tmp_check"' EXIT
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -md sha256 \
  -pass env:BACKUP_PASSPHRASE -in "$enc_path" -out "$tmp_check"
pg_restore --list "$tmp_check" >/dev/null

echo "Encrypted backup created and verified: $enc_path"
