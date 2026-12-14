import React, { useEffect, useState } from 'react';

export default function DesktopForensicWorkspace({
  onBack,
  status,
  children
}) {
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(
    typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );

  useEffect(() => {
    document.body.classList.add('forensic-desktop-active');
    const onFsChange = () => {
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.body.classList.remove('forensic-desktop-active');
      document.removeEventListener('fullscreenchange', onFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  async function handleToggleBrowserFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Navegador sem suporte ou bloqueado por política
    }
  }

  function handleExitWorkspace() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    if (typeof onBack === 'function') onBack();
  }

  const isConnected = Boolean(status?.connected);

  return (
    <div className="forensic-desktop-shell">
      {/* BARRA SUPERIOR FIXA ESTILO ESTAÇÃO DE TRABALHO DESKTOP */}
      <header className="forensic-desktop-topbar">
        <div className="forensic-desktop-topbar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleExitWorkspace}
              className="forensic-desktop-back-btn"
            >
              <span>←</span>
              <span>Voltar às Opções</span>
            </button>

            <div className="forensic-desktop-divider" />

            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <div className="forensic-desktop-logo-badge">⚖️</div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 15.5, fontWeight: 900, color: '#F8FAFC', letterSpacing: '-0.2px' }}>
                    Órbita Forense — Perícia Financeira &amp; Amortizações (IA)
                  </span>
                  <span className="forensic-desktop-env-pill">
                    🖥️ MODO DESKTOP WIDESCREEN
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 1 }}>
                  Central Pericial em Tela Cheia • Taxas Reais Individuais por Contrato • Amortização Progressiva • Dossiê Ano a Ano &amp; Comprovantes
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '6px 12px',
              borderRadius: 99,
              fontSize: 11.5,
              fontWeight: 800,
              background: isConnected ? 'rgba(16, 185, 129, 0.14)' : 'rgba(148, 163, 184, 0.12)',
              border: `1px solid ${isConnected ? 'rgba(16, 185, 129, 0.45)' : 'rgba(148, 163, 184, 0.25)'}`,
              color: isConnected ? '#34D399' : '#CBD5E1'
            }}>
              <span style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: isConnected ? '#10B981' : '#94A3B8',
                boxShadow: isConnected ? '0 0 8px #10B981' : 'none'
              }} />
              {isConnected ? 'WhatsApp Conectado' : 'Modo Backup / Offline'}
            </div>

            <button
              type="button"
              onClick={handleToggleBrowserFullscreen}
              className="forensic-desktop-fs-btn"
              title="Alternar tela cheia do navegador (F11)"
            >
              <span>{isBrowserFullscreen ? '🗗' : '⛶'}</span>
              <span>{isBrowserFullscreen ? 'Sair Tela Cheia' : 'Tela Cheia'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* PALCO CENTRAL WIDESCREEN (ATÉ 1520PX DE LARGURA) */}
      <main className="forensic-desktop-main">
        <div className="forensic-desktop-stage">
          {children}
        </div>
      </main>
    </div>
  );
}
