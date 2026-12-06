#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"

title "2. Un pedido al que le faltan datos"
send_to_classifier missing-information.json
