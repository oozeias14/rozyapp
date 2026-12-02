@echo off
chcp 65001 >nul
title Orbita Forense - Analise de Comprovantes (Somente Stellamar Horrana Alves Feitosa Vilardi)
cls
echo ==============================================================================
echo   ORBITA FORENSE - AUDITORIA DE COMPROVANTES (PASTA PAGAMENTOS)
echo   FILTRO ATIVO: SOMENTE "Stellamar Horrana Alves Feitosa Vilardi"
echo ==============================================================================
echo.
echo Pasta de comprovantes:
echo   %~dp0pagamentos
echo.
echo O que este script faz automaticamente:
echo   1. Reaproveita o cache dos comprovantes ja lidos (zero retrabalho)
echo   2. Reprocessa automaticamente comprovantes que deram erro temporario de OCR
echo   3. Analisa qualquer novo print, imagem ou PDF adicionado na pasta
echo   4. RETIRA 100%% dos pagamentos feitos para outras pessoas/empresas do JSON
echo   5. Bloqueia duplicados em 3 camadas (SHA-256, Codigo E2E e Data+Hora+Valor)
echo   6. Recalcula o total liquido pago exclusivamente a Stellamar Horrana
echo.

node "%~dp0analisar_pasta_pagamentos.js" "%~dp0pagamentos" %*

echo.
pause
