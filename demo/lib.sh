#!/usr/bin/env bash
# Helpers shared by the demo scripts. Each script shows what goes in and
# what comes out, so the result can be read against its input.

API_URL="${API_URL:-http://localhost:3000}"
DEMO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

BOLD=$'\033[1m'
DIM=$'\033[2m'
RESET=$'\033[0m'

title() {
  printf '\n%s%s%s\n' "$BOLD" "$1" "$RESET"
}

label() {
  printf '\n%s%s%s\n' "$DIM" "$1" "$RESET"
}

# Prints the status code and the body of a response saved by curl.
show_response() {
  local status="$1" body_file="$2"
  label "Salida (código $status)"
  jq . "$body_file"
}

# Sends a payload to the classifier, as the intake agent would.
send_to_classifier() {
  local payload="$DEMO_DIR/payloads/$1"
  local body_file status
  body_file="$(mktemp)"

  label "Entrada: POST /classifier/messages"
  jq . "$payload"

  status="$(curl -s -o "$body_file" -w '%{http_code}' \
    -X POST "$API_URL/classifier/messages" \
    -H 'Content-Type: application/json' \
    --data @"$payload")"

  show_response "$status" "$body_file"

  # The reply is easier to read as the requester gets it than inside JSON.
  if jq -e '.reply' "$body_file" >/dev/null 2>&1; then
    label "Mensaje que recibe quien hizo el pedido ($(jq -r '.reply.channel' "$body_file"))"
    jq -r '.reply.text' "$body_file"
  fi
  rm -f "$body_file"
}

# Asks the permissions API for the status of a request as a given user.
read_status() {
  local email="$1" request_id="$2"
  local body_file status
  body_file="$(mktemp)"

  label "Entrada: GET /requests/$request_id/status"
  printf 'Quien consulta: %s\n' "$email"

  status="$(curl -s -o "$body_file" -w '%{http_code}' \
    "$API_URL/requests/$request_id/status" \
    -H "x-user-email: $email")"

  show_response "$status" "$body_file"
  rm -f "$body_file"
}
