@echo off
chcp 65001 >nul
title Orbita Forense - Transcricao de Audios em Segundo Plano
cls
echo ==============================================================================
echo   ORBITA FORENSE - TRANSCRIÇÃO DE AUDIOS EM SEGUNDO PLANO (GROQ WHISPER)
echo ==============================================================================
echo.
echo Executando no seu computador fora do navegador para zero travamentos...
echo O progresso e salvo a cada audio. Se fechar ou cair a luz, continua de onde parou.
echo.

node transcrever_pasta_audios.js %*

echo.
pause
