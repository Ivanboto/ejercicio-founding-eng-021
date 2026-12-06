#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"

title "4. Laura consulta el estado del pedido que hizo"
read_status laura.gomez@empresa.example REQ-1003
