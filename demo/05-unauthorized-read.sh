#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"

title "5. Martín, que no tiene relación con ese pedido, consulta su estado"
read_status martin.ruiz@empresa.example REQ-1003

title "   Y consulta un pedido que no existe"
read_status martin.ruiz@empresa.example REQ-9999
