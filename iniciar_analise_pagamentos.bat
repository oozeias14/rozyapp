@echo off
chcp 65001 >nul
title Orbita Forense - Analise de Comprovantes de Pagamento (Prints, Imagens e PDFs)
cls
echo ==============================================================================
echo   ORBITA FORENSE - AUDITORIA DE COMPROVANTES (PASTA PAGAMENTOS)
echo ==============================================================================
echo.
echo Coloque todos os seus comprovantes (prints .jpg/.png/.webp e .pdf) na pasta:
echo   %~dp0pagamentos
echo.
echo O sistema extrai Data, Hora, Minutos, Segundos, Valor e Codigo E2E,
echo bloqueia comprovantes duplicados automaticamente e cruza com o WhatsApp!
echo O progresso e salvo a cada comprovante. Se fechar, retoma de onde parou.
echo.

node "%~dp0analisar_pasta_pagamentos.js" "%~dp0pagamentos" %*

echo.
pause
