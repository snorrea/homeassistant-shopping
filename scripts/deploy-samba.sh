#!/usr/bin/env bash
# Build household-list-intake-card.js and copy it to Home Assistant OS over Samba.
#
# Default target: smb://homeassistant.local/config/www/
#
# Credentials are never stored in this repo. Prefer an already-mounted
# /Volumes/config share, or set SMB_USER / SMB_PASSWORD for mount_smbfs.
#
# Usage:
#   ./scripts/deploy-samba.sh
#   HA_SMB_HOST=homeassistant.local ./scripts/deploy-samba.sh
#   ./scripts/deploy-samba.sh --skip-build
#   ./scripts/deploy-samba.sh --skip-tests
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

HA_SMB_HOST="${HA_SMB_HOST:-homeassistant.local}"
HA_SMB_SHARE="${HA_SMB_SHARE:-config}"
HA_SMB_WWW_SUBDIR="${HA_SMB_WWW_SUBDIR:-www}"
ARTIFACT_NAME="${ARTIFACT_NAME:-household-list-intake-card.js}"
MOUNT_POINT="${HA_SMB_MOUNT:-/Volumes/${HA_SMB_SHARE}}"
REMOTE_WWW="${MOUNT_POINT}/${HA_SMB_WWW_SUBDIR}"
REMOTE_FILE="${REMOTE_WWW}/${ARTIFACT_NAME}"
LOCAL_FILE="${ROOT}/dist/${ARTIFACT_NAME}"

SKIP_BUILD=0
SKIP_TESTS=0
KEEP_MOUNT=0

usage() {
  cat <<'EOF'
Build and deploy dist/household-list-intake-card.js to Home Assistant via Samba.

Options:
  --skip-build    Reuse existing dist/ artifact (still verifies it exists)
  --skip-tests    Skip lint/typecheck/unit tests before build
  --keep-mount    Do not unmount the share if this script mounted it
  -h, --help      Show this help

Environment:
  HA_SMB_HOST         Samba host (default: homeassistant.local)
  HA_SMB_SHARE        Share name (default: config)
  HA_SMB_WWW_SUBDIR   Path under the share (default: www)
  HA_SMB_MOUNT        Local mount point (default: /Volumes/<share>)
  SMB_USER            Username for mount_smbfs (optional)
  SMB_PASSWORD        Password for mount_smbfs (optional; prefer Keychain/Finder)
EOF
}

for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=1 ;;
    --skip-tests) SKIP_TESTS=1 ;;
    --keep-mount) KEEP_MOUNT=1 ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      usage >&2
      exit 2
      ;;
  esac
done

VERSION="$(node -p "require('./package.json').version")"
DID_MOUNT=0

log() { printf '==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "required command not found: $1"
}

is_mounted() {
  mount | grep -q " on ${MOUNT_POINT} "
}

ensure_mount() {
  if [[ -d "${REMOTE_WWW}" ]] || is_mounted; then
    log "Using mounted share at ${MOUNT_POINT}"
    mkdir -p "${REMOTE_WWW}"
    return
  fi

  require_cmd mount_smbfs
  mkdir -p "${MOUNT_POINT}"

  if [[ -n "${SMB_USER:-}" ]]; then
    local auth="${SMB_USER}"
    if [[ -n "${SMB_PASSWORD:-}" ]]; then
      auth="${SMB_USER}:${SMB_PASSWORD}"
    fi
    log "Mounting //${HA_SMB_HOST}/${HA_SMB_SHARE} → ${MOUNT_POINT}"
    # URL-encode is intentionally not applied; use simple Samba usernames.
    if ! mount_smbfs "//${auth}@${HA_SMB_HOST}/${HA_SMB_SHARE}" "${MOUNT_POINT}"; then
      die "mount_smbfs failed. Connect once in Finder (Cmd+K → smb://${HA_SMB_HOST}/${HA_SMB_SHARE}) then retry."
    fi
  else
    log "Opening smb://${HA_SMB_HOST}/${HA_SMB_SHARE} (approve credentials if prompted)"
    open "smb://${HA_SMB_HOST}/${HA_SMB_SHARE}"
    local waited=0
    while (( waited < 60 )); do
      if [[ -d "${MOUNT_POINT}" ]] && { [[ -d "${REMOTE_WWW}" ]] || [[ -d "${MOUNT_POINT}" ]]; }; then
        # Share root may exist before www/; wait until mount appears.
        if is_mounted || [[ -e "${MOUNT_POINT}/." ]]; then
          break
        fi
      fi
      sleep 1
      waited=$((waited + 1))
    done
    if ! is_mounted && [[ ! -d "${MOUNT_POINT}" ]]; then
      die "Timed out waiting for ${MOUNT_POINT}. Mount smb://${HA_SMB_HOST}/${HA_SMB_SHARE} in Finder and retry."
    fi
  fi

  DID_MOUNT=1
  mkdir -p "${REMOTE_WWW}"
}

cleanup_mount() {
  if (( DID_MOUNT == 1 && KEEP_MOUNT == 0 )); then
    if is_mounted; then
      log "Unmounting ${MOUNT_POINT}"
      diskutil unmount "${MOUNT_POINT}" >/dev/null || umount "${MOUNT_POINT}" || true
    fi
  fi
}

trap cleanup_mount EXIT

require_cmd npm
require_cmd node
require_cmd shasum
require_cmd cp

if (( SKIP_BUILD == 0 )); then
  if (( SKIP_TESTS == 0 )); then
    log "lint + typecheck + unit tests"
    npm run lint
    npm run typecheck
    npm test
  else
    log "Skipping tests (--skip-tests)"
  fi
  log "Building v${VERSION}"
  npm run build
else
  log "Skipping build (--skip-build)"
fi

[[ -f "${LOCAL_FILE}" ]] || die "Missing ${LOCAL_FILE} — run without --skip-build"
LOCAL_SHA="$(shasum -a 256 "${LOCAL_FILE}" | awk '{print $1}')"
LOCAL_SIZE="$(wc -c < "${LOCAL_FILE}" | tr -d ' ')"
log "Local artifact ${LOCAL_SIZE} bytes sha256=${LOCAL_SHA}"

ensure_mount
[[ -d "${REMOTE_WWW}" ]] || die "Remote www dir missing: ${REMOTE_WWW}"

if [[ -f "${REMOTE_FILE}" ]]; then
  backup="${REMOTE_FILE%.js}.previous.js"
  log "Backing up existing card → ${backup}"
  cp -f "${REMOTE_FILE}" "${backup}"
fi

log "Copying → ${REMOTE_FILE}"
cp -f "${LOCAL_FILE}" "${REMOTE_FILE}"
REMOTE_SHA="$(shasum -a 256 "${REMOTE_FILE}" | awk '{print $1}')"
REMOTE_SIZE="$(wc -c < "${REMOTE_FILE}" | tr -d ' ')"

if [[ "${LOCAL_SHA}" != "${REMOTE_SHA}" ]]; then
  die "Checksum mismatch after copy (local ${LOCAL_SHA} vs remote ${REMOTE_SHA})"
fi

cat <<EOF

Deployed ${ARTIFACT_NAME} v${VERSION}
  Host:     smb://${HA_SMB_HOST}/${HA_SMB_SHARE}/${HA_SMB_WWW_SUBDIR}/
  Size:     ${REMOTE_SIZE} bytes
  SHA-256:  ${REMOTE_SHA}

Next (in Home Assistant UI — this script does not change dashboards):
  1. Resources → /local/${ARTIFACT_NAME}?v=${VERSION}  (JavaScript module)
  2. Hard-refresh / reopen Companion app if the old card is cached
  3. Optional: enable examples/nightly-cleanup-automation.yaml

EOF
