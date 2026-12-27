#!/bin/zsh
# Liga a IA do Cais: pede a chave da Z.AI, grava no Fly e confere. A chave não aparece na tela.
clear
echo "=== Ligar a IA do Cais ==="
echo "Cole a chave da Z.AI e toque em Enter."
ZAI=""
while [ ${#ZAI} -lt 20 ]; do
  read -rs "ZAI?Chave: "; echo
  ZAI="${ZAI//[[:space:]]/}"
  if [ -n "$ZAI" ] && [ ${#ZAI} -lt 20 ]; then echo "Isso não parece a chave (${#ZAI} caracteres). Cole de novo."; fi
done
echo "Recebi ${#ZAI} caracteres. Gravando no Fly…"
fly secrets set ZAI_API_KEY="$ZAI" --app cais-desktop >/dev/null 2>&1 && echo "Gravado." || echo "Falhou ao gravar."
unset ZAI
fly secrets unset caisapi --app cais-desktop >/dev/null 2>&1
sleep 5
if curl -s https://cais-desktop.fly.dev/api/ia | grep -q '"ligada":true'; then echo "PRONTO: a IA do Cais está ligada."; else echo "Ainda não ligou. Avise o Claude."; fi
