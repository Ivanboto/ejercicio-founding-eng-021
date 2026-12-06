#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"

title "1. Un pedido habitual, con todos los datos"
send_to_classifier standard-request.json
