#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"

title "3. La contraparte contesta sobre el pedido REQ-1003 y pide cambios de cláusulas"
send_to_classifier counterparty-asks-for-changes.json
