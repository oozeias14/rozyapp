import { supabase } from './supabase';

// Local storage keys for configuration
const STORAGE_KEY_URL = 'evolution_api_url';
const STORAGE_KEY_KEY = 'evolution_api_key';
const STORAGE_KEY_INSTANCE = 'evolution_api_instance';

export const DEFAULT_SERVER_URL = 'https://evolution-api-production-2522.up.railway.app';
export const DEFAULT_API_KEY = '6a76cbf204380d04e7ce897ac00e4f204cafea39bc9b7f74fd830a0fe74b8dec';
export const DEFAULT_INSTANCE_NAME = 'dr_candido';

export function getEvolutionConfig() {
  const storedKey = localStorage.getItem(STORAGE_KEY_KEY);
  let activeKey = DEFAULT_API_KEY;
  if (storedKey && storedKey.trim().length >= 60) {
    activeKey = storedKey.trim();
  } else {
    localStorage.setItem(STORAGE_KEY_KEY, DEFAULT_API_KEY);
  }

  const storedUrl = localStorage.getItem(STORAGE_KEY_URL);
  let activeUrl = (storedUrl || DEFAULT_SERVER_URL).trim().replace(/\/+$/, '');
  localStorage.setItem(STORAGE_KEY_URL, activeUrl);

  const storedInstance = localStorage.getItem(STORAGE_KEY_INSTANCE);
  let activeInstance = (storedInstance || DEFAULT_INSTANCE_NAME).trim();
  localStorage.setItem(STORAGE_KEY_INSTANCE, activeInstance);

  return {
    serverUrl: activeUrl,
    apiKey: activeKey,
    instanceName: activeInstance,
  };
}

export function setEvolutionConfig({ serverUrl, apiKey, instanceName }) {
  if (serverUrl !== undefined) {
    let cleanUrl = serverUrl.trim().replace(/\/+$/, '');
    if (cleanUrl && !cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = 'https://' + cleanUrl;
    }
    localStorage.setItem(STORAGE_KEY_URL, cleanUrl);
  }
  if (apiKey !== undefined) localStorage.setItem(STORAGE_KEY_KEY, apiKey.trim());
  if (instanceName !== undefined) localStorage.setItem(STORAGE_KEY_INSTANCE, (instanceName || DEFAULT_INSTANCE_NAME).trim());
}

// Carrega a configuração do Supabase para funcionar em todos os celulares/computadores
export async function loadEvolutionConfig() {
  const local = getEvolutionConfig();
  try {
    const { data } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle();
    if (data) {
      const serverUrl = data.evolution_api_url || local.serverUrl;
      let apiKey = data.evolution_api_key;
      // Se a chave no banco for a antiga truncada ou vazia, atualiza para a completa
      if (!apiKey || apiKey.trim().length < 60) {
        apiKey = DEFAULT_API_KEY;
        await supabase.from('app_settings').update({ evolution_api_key: DEFAULT_API_KEY }).eq('id', 1);
      }
      const instanceName = data.evolution_api_instance || local.instanceName;

      if (serverUrl) {
        setEvolutionConfig({ serverUrl, apiKey, instanceName });
        return {
          serverUrl: (serverUrl || '').replace(/\/+$/, ''),
          apiKey: apiKey || DEFAULT_API_KEY,
          instanceName: instanceName || DEFAULT_INSTANCE_NAME,
        };
      }
    }
  } catch (err) {
    console.log('Sync evolution config from Supabase:', err);
  }
  return local;
}

// Salva a configuração localmente e no Supabase
export async function saveEvolutionConfig({ serverUrl, apiKey, instanceName }) {
  setEvolutionConfig({ serverUrl, apiKey, instanceName });
  
  let cleanUrl = (serverUrl || '').trim().replace(/\/+$/, '');
  if (cleanUrl && !cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    cleanUrl = 'https://' + cleanUrl;
  }

  try {
    await supabase.from('app_settings').upsert({
      id: 1,
      evolution_api_url: cleanUrl,
      evolution_api_key: (apiKey || '').trim(),
      evolution_api_instance: (instanceName || DEFAULT_INSTANCE_NAME).trim(),
    });
  } catch (err) {
    console.log('Error updating app_settings for evolution:', err);
  }
}

export async function testEvolutionServerConnection(serverUrl, apiKey) {
  let cleanUrl = (serverUrl || '').trim().replace(/\/+$/, '');
  if (cleanUrl && !cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    cleanUrl = 'https://' + cleanUrl;
  }
  try {
    const res = await fetch(`${cleanUrl}/instance/fetchInstances`, {
      method: 'GET',
      headers: {
        'apikey': (apiKey || '').trim(),
        'Content-Type': 'application/json'
      }
    });
    if (res.ok) {
      return { success: true, message: 'Servidor conectado com sucesso!' };
    }
    return { success: false, message: `Servidor respondeu com código ${res.status}: ${res.statusText}` };
  } catch (e) {
    return { success: false, message: `Inacessível (${e.message}). Verifique a URL do Railway.` };
  }
}

// 🔒 RESTRIÇÃO ESTREITA DE SEGURANÇA: MODO SOMENTE LEITURA DO WHATSAPP (READ-ONLY)
// O sistema é estritamente proibido de excluir, apagar, revogar ou limpar mensagens, áudios, imagens ou conversas do WhatsApp.
export const WHATSAPP_READ_ONLY_GUARD = true;

// Generic Evolution API request fetcher
async function evolutionFetch(endpoint, options = {}) {
  // ⛔ TRAVA DE SEGURANÇA ABSOLUTA: Bloqueia qualquer tentativa de exclusão de mensagens ou conversas do WhatsApp
  const lowerEndpoint = (endpoint || '').toLowerCase();
  const method = (options.method || 'GET').toUpperCase();
  if (
    lowerEndpoint.includes('deletemessage') ||
    lowerEndpoint.includes('clearchat') ||
    lowerEndpoint.includes('chat/delete') ||
    lowerEndpoint.includes('messages/delete') ||
    (method === 'DELETE' && (lowerEndpoint.includes('/chat') || lowerEndpoint.includes('/message')))
  ) {
    console.error('⛔ OPERAÇÃO BLOQUEADA: A exclusão de mensagens, mídias ou conversas do WhatsApp é terminantemente proibida.');
    throw new Error('Operação bloqueada por restrição de segurança: O sistema opera estritamente em modo SOMENTE LEITURA e não tem permissão para apagar mensagens, áudios ou imagens do WhatsApp.');
  }

  const cfg = getEvolutionConfig();
  const serverUrl = (cfg.serverUrl || DEFAULT_SERVER_URL).trim().replace(/\/+$/, '');
  
  // Garante a chave oficial validada de 64 caracteres
  let cleanKey = (cfg.apiKey || '').trim().replace(/^["']|["']$/g, '');
  if (!cleanKey || cleanKey.length < 60) {
    cleanKey = DEFAULT_API_KEY;
  }

  const url = `${serverUrl}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
  
  const headers = {
    'apikey': cleanKey,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(url, { ...options, headers, signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) {
      let errMsg = `Erro ${res.status}: ${res.statusText}`;
      try {
        const json = await res.json();
        errMsg = json?.response?.message || json?.message || json?.error || errMsg;
        if (Array.isArray(errMsg)) errMsg = errMsg.join(', ');
      } catch (_) {}

      if (res.status === 401 || res.status === 403) {
        errMsg = `Chave de API não autorizada (401 Unauthorized). Verifique a chave no Railway.`;
      }

      throw new Error(errMsg);
    }

    return await res.json();
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error(`Tempo limite de resposta (15s) excedido no servidor da API (${endpoint})`);
    }
    if (err.message === 'Failed to fetch' || (err.message && err.message.toLowerCase().includes('failed to fetch'))) {
      throw new Error(`Servidor Evolution API inacessível em "${serverUrl}". O serviço no Railway pode estar suspenso, desligado ou mudou de endereço. Clique em "⚙️ Configurar Servidor" para atualizar.`);
    }
    throw err;
  }
}

// ── INSTÂNCIAS E CONEXÃO ───────────────────────────────────────────

export async function fetchInstanceStatus() {
  const { instanceName } = getEvolutionConfig();
  try {
    const data = await evolutionFetch(`/instance/connectionState/${instanceName}`);
    return {
      connected: data?.instance?.state === 'open',
      state: data?.instance?.state || 'close',
      data,
    };
  } catch (err) {
    return {
      connected: false,
      state: 'disconnected',
      error: err.message,
    };
  }
}

export async function createOrConnectInstance() {
  const { instanceName } = getEvolutionConfig();
  
  // Tenta conectar na instância existente
  try {
    const connectData = await evolutionFetch(`/instance/connect/${instanceName}`);
    return connectData;
  } catch (err) {
    // Se a instância não existir ou der erro, tenta criar
    try {
      const createData = await evolutionFetch(`/instance/create`, {
        method: 'POST',
        body: JSON.stringify({
          instanceName,
          token: '',
          qrcode: true,
          integration: 'WHATSAPP-BAILEYS',
          reject_call: false,
          sync_full_history: false,
        }),
      });
      return createData;
    } catch (createErr) {
      // Se já existir ("already in use"), chama o connect
      return await evolutionFetch(`/instance/connect/${instanceName}`);
    }
  }
}

export async function resetAndRecreateInstance() {
  const { instanceName } = getEvolutionConfig();
  
  // 1. Tenta logout da sessão travada
  try {
    await evolutionFetch(`/instance/logout/${instanceName}`, {
      method: 'DELETE',
    });
  } catch (e) {
    console.warn('Logout antes do reset ignorado:', e);
  }

  // 2. Tenta reiniciar o socket da instância
  try {
    await evolutionFetch(`/instance/restart/${instanceName}`, {
      method: 'POST',
    });
  } catch (e) {
    console.warn('Restart antes do reset ignorado:', e);
  }

  // 3. Tenta conectar novamente para obter QR Code ou estado limpo
  try {
    const connectData = await evolutionFetch(`/instance/connect/${instanceName}`);
    return connectData;
  } catch (err) {
    // Se a instância não existir, cria uma nova
    try {
      const createData = await evolutionFetch(`/instance/create`, {
        method: 'POST',
        body: JSON.stringify({
          instanceName,
          token: '',
          qrcode: true,
          integration: 'WHATSAPP-BAILEYS',
          reject_call: false,
          sync_full_history: false,
        }),
      });
      return createData;
    } catch (createErr) {
      // Se retornar que já existe, conecta diretamente
      return await evolutionFetch(`/instance/connect/${instanceName}`);
    }
  }
}

export async function getPairingCode(phone) {
  const { instanceName } = getEvolutionConfig();
  let cleanPhone = (phone || '').replace(/\D/g, '');
  if (cleanPhone.length === 10 || cleanPhone.length === 11) {
    cleanPhone = '55' + cleanPhone;
  }

  function extractCode(res) {
    if (!res) return null;
    const raw = res?.code || res?.pairingCode || res?.pairing_code || res?.instance?.pairingCode;
    if (raw && typeof raw === 'string') return raw;
    if (typeof res === 'string' && res.length >= 6 && res.length <= 14) return res;
    return null;
  }

  // Tentativa 1: GET /instance/connect/{instance}?number={phone}
  try {
    const res = await evolutionFetch(`/instance/connect/${instanceName}?number=${cleanPhone}`);
    const code = extractCode(res);
    if (code) return { code, pairingCode: code, raw: res };
  } catch (e) {
    console.warn('Tentativa 1 de pairing falhou:', e);
  }

  // Tentativa 2: POST /instance/connect/{instance} { number }
  try {
    const resPost = await evolutionFetch(`/instance/connect/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({ number: cleanPhone }),
    });
    const code = extractCode(resPost);
    if (code) return { code, pairingCode: code, raw: resPost };
    return resPost;
  } catch (e) {
    console.warn('Tentativa 2 de pairing falhou:', e);
    // Tentativa 3: Se der erro, tenta restart e connect com o número
    await evolutionFetch(`/instance/restart/${instanceName}`, { method: 'POST' }).catch(() => {});
    const resFinal = await evolutionFetch(`/instance/connect/${instanceName}?number=${cleanPhone}`);
    const code = extractCode(resFinal);
    if (code) return { code, pairingCode: code, raw: resFinal };
    return resFinal;
  }
}

export async function disconnectInstance() {
  const { instanceName } = getEvolutionConfig();
  
  // 1. Tenta logout formal da sessão do WhatsApp
  try {
    await evolutionFetch(`/instance/logout/${instanceName}`, {
      method: 'DELETE',
    });
  } catch (e) {
    console.warn('Logout antes do disconnect ignorado:', e);
  }

  // 2. Tenta deletar a instância e sua sessão salva no Evolution API
  try {
    await evolutionFetch(`/instance/delete/${instanceName}`, {
      method: 'DELETE',
    });
  } catch (e) {
    console.warn('Delete instance ignorado:', e);
  }

  // 3. Recria uma instância limpa pronta para nova leitura de QR Code ou Pairing
  try {
    const createData = await evolutionFetch(`/instance/create`, {
      method: 'POST',
      body: JSON.stringify({
        instanceName,
        token: '',
        qrcode: true,
        integration: 'WHATSAPP-BAILEYS',
        reject_call: false,
        sync_full_history: true,
      }),
    });
    return createData;
  } catch (e) {
    console.warn('Erro ao recriar instância após disconnect:', e);
    return { success: true };
  }
}

// 🔄 Desconecta a sessão antiga e rotaciona o nome da instância para eliminar definitivamente qualquer sessão fantasma/travada
export async function disconnectAndRotateInstance() {
  const cfg = getEvolutionConfig();
  const oldInstance = cfg.instanceName || DEFAULT_INSTANCE_NAME;

  // 1. Tenta logout e delete da instância anterior
  try {
    await evolutionFetch(`/instance/logout/${oldInstance}`, { method: 'DELETE' });
  } catch (e) {}
  try {
    await evolutionFetch(`/instance/delete/${oldInstance}`, { method: 'DELETE' });
  } catch (e) {}

  // 2. Calcula novo nome de instância limpo (ex: dr_candido -> dr_candido_2 -> dr_candido_3)
  let base = oldInstance.replace(/_\d+$/, '');
  if (!base) base = 'dr_candido';
  const match = oldInstance.match(/_(\d+)$/);
  const nextNum = match ? parseInt(match[1], 10) + 1 : 2;
  const newInstance = `${base}_${nextNum}`;

  // 3. Atualiza localmente e no Supabase
  await saveEvolutionConfig({
    serverUrl: cfg.serverUrl,
    apiKey: cfg.apiKey,
    instanceName: newInstance,
  });

  // 4. Cria a nova instância limpa no Evolution API com qrcode: true
  try {
    const createData = await evolutionFetch(`/instance/create`, {
      method: 'POST',
      body: JSON.stringify({
        instanceName: newInstance,
        token: '',
        qrcode: true,
        integration: 'WHATSAPP-BAILEYS',
        reject_call: false,
        sync_full_history: true,
      }),
    });
    return { ...createData, newInstanceName: newInstance };
  } catch (err) {
    // Se por acaso já existir, conecta diretamente para puxar o QR Code
    const connectData = await evolutionFetch(`/instance/connect/${newInstance}`);
    return { ...connectData, newInstanceName: newInstance };
  }
}

// ── ENVIO DE MENSAGENS ─────────────────────────────────────────────

export async function sendWhatsAppMessage(number, text) {
  const { instanceName } = getEvolutionConfig();
  let cleanNumber = (number || '').toString().trim();
  
  // Se não for um JID com @ (ex: broadcast ou grupo), formata como número internacional brasileiro
  if (!cleanNumber.includes('@')) {
    let digits = cleanNumber.replace(/\D/g, '');
    if (digits.length === 10 || digits.length === 11) {
      digits = '55' + digits;
    }
    cleanNumber = digits;
  }

  // Delay de digitação humano (1.5s a 3.0s)
  const typingDelay = Math.floor(Math.random() * (3000 - 1500 + 1)) + 1500;

  return await evolutionFetch(`/message/sendText/${instanceName}`, {
    method: 'POST',
    body: JSON.stringify({
      number: cleanNumber,
      text: text,
      options: {
        delay: typingDelay,
        presence: 'composing',
      }
    }),
  });
}

export async function sendWhatsAppMedia(number, mediaUrlOrBase64, caption = '', mediatype = 'image') {
  const { instanceName } = getEvolutionConfig();
  let cleanNumber = (number || '').toString().trim();
  
  if (!cleanNumber.includes('@')) {
    let digits = cleanNumber.replace(/\D/g, '');
    if (digits.length === 10 || digits.length === 11) {
      digits = '55' + digits;
    }
    cleanNumber = digits;
  }

  const typingDelay = Math.floor(Math.random() * (2500 - 1000 + 1)) + 1000;

  return await evolutionFetch(`/message/sendMedia/${instanceName}`, {
    method: 'POST',
    body: JSON.stringify({
      number: cleanNumber,
      mediaMessage: {
        mediatype: mediatype || 'image',
        caption: caption || '',
        media: mediaUrlOrBase64
      },
      options: {
        delay: typingDelay,
        presence: 'composing',
      }
    }),
  });
}

export async function scanChatsForVoteConfirmation(keyword = 'candido', maxHours = 120) {
  const cleanKeyword = normalizeText(keyword);
  const confirmedMap = new Map();

  try {
    const chats = await fetchWhatsAppChats().catch(() => []);
    const lidToPhone = await buildLidPhoneMapping(chats, []);

    for (const c of chats) {
      const rawR = (c.remoteJid || c.id || '').toLowerCase();
      if (rawR.includes('@g.us')) continue;

      const altR = c.lastMessage?.key?.remoteJidAlt || c.lastMessage?.key?.participantAlt || '';
      const jids = [altR, rawR].filter(Boolean);

      let cleanP = '';
      for (const j of jids) {
        let p = extractCleanPhone(j);
        if (lidToPhone.has(p)) p = lidToPhone.get(p);
        if (p) { cleanP = p; break; }
      }

      if (!cleanP) continue;

      const lastMsg = c.lastMessage;
      if (!lastMsg) continue;

      const fromMe = lastMsg.key?.fromMe ?? false;
      if (!fromMe) {
        const msgText = extractActualMessageText(lastMsg);
        if (doesMessageContainPhrase(lastMsg, cleanKeyword) || normalizeText(msgText).includes(cleanKeyword)) {
          const sigs = getPhoneSignatures(cleanP);
          const time = lastMsg.messageTimestamp ? new Date(lastMsg.messageTimestamp * 1000) : new Date();
          const info = {
            phone: cleanP,
            name: c.name || c.pushName || 'Contato WhatsApp',
            text: msgText,
            timestamp: time.toISOString(),
            formattedTime: time.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
          };
          sigs.forEach(s => confirmedMap.set(s, info));
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao escanear confirmação de votos:', err);
  }

  return confirmedMap;
}

// ── CONSULTA E STATUS DE MENSAGENS (1 TRAÇO VS 2 TRAÇOS) ───────────

export async function fetchWhatsAppMessages(params = {}) {
  const { instanceName } = getEvolutionConfig();
  try {
    const data = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({
        where: params.where || {},
        limit: params.limit || 100,
      }),
    });
    const records = data?.messages?.records || (Array.isArray(data) ? data : []);
    return records;
  } catch (err) {
    console.warn('Erro ao buscar mensagens do WhatsApp:', err);
    return [];
  }
}

// ── VALIDAÇÃO DE TELEFONES BRASILEIROS REAIS VS IDENTIFICADORES LID ──────────────

export const VALID_BRAZILIAN_DDDS = new Set([
  '11','12','13','14','15','16','17','18','19',
  '21','22','24','27','28',
  '31','32','33','34','35','37','38',
  '41','42','43','44','45','46','47','48','49',
  '51','53','54','55',
  '61','62','63','64','65','66','67','68','69',
  '71','73','74','75','77','79',
  '81','82','83','84','85','86','87','88','89',
  '91','92','93','94','95','96','97','98','99'
]);

export function isValidBrazilianDdd(ddd) {
  return VALID_BRAZILIAN_DDDS.has(String(ddd || ''));
}

export function isRealBrazilianPhone(p) {
  if (!p) return false;
  let str = String(p);
  if (str.includes('@lid')) return false; // NUNCA é telefone
  let clean = str.replace(/\D/g, '');
  if (clean.startsWith('55') && clean.length >= 12) {
    clean = clean.substring(2);
  } else if (clean.startsWith('0') && clean.length >= 11) {
    clean = clean.substring(1);
  }
  if (clean.length !== 10 && clean.length !== 11) return false;
  const ddd = clean.substring(0, 2);
  return isValidBrazilianDdd(ddd);
}

// Normaliza celular brasileiro garantindo o 9º dígito (ex: 61 9320-9444 -> 5561993209444)
export function normalizeBrazilianPhoneWith9(raw) {
  if (!raw) return '';
  let clean = String(raw).replace(/\D/g, '');
  if (clean.startsWith('55') && clean.length >= 12) {
    clean = clean.substring(2);
  } else if (clean.startsWith('0') && clean.length >= 11) {
    clean = clean.substring(1);
  }
  // Se tiver 10 dígitos (DDD + 8 dígitos) e for celular (começando com 6, 7, 8 ou 9), adiciona o '9'
  if (clean.length === 10) {
    const ddd = clean.substring(0, 2);
    const firstDigit = clean.charAt(2);
    if (['6', '7', '8', '9'].includes(firstDigit)) {
      clean = `${ddd}9${clean.substring(2)}`;
    }
  }
  return clean.length === 11 ? `55${clean}` : (clean.length === 10 ? `55${clean}` : clean);
}

// Helper para mapear LIDs (@lid) para números de telefone reais (@s.whatsapp.net)
export async function buildLidPhoneMapping(chats = [], messages = [], contacts = [], statusRecords = []) {
  const lidToPhone = new Map();

  function register(candA, candB) {
    if (!candA || !candB) return;
    const strA = String(candA || '');
    const strB = String(candB || '');

    let lidCandidate = '';
    let phoneCandidate = '';

    if (strA.includes('@lid') && !strB.includes('@lid')) {
      lidCandidate = extractCleanPhone(strA);
      phoneCandidate = extractCleanPhone(strB);
    } else if (strB.includes('@lid') && !strA.includes('@lid')) {
      lidCandidate = extractCleanPhone(strB);
      phoneCandidate = extractCleanPhone(strA);
    } else {
      const cA = extractCleanPhone(strA);
      const cB = extractCleanPhone(strB);
      if (isRealBrazilianPhone(cA) && !isRealBrazilianPhone(cB)) {
        phoneCandidate = cA;
        lidCandidate = cB;
      } else if (isRealBrazilianPhone(cB) && !isRealBrazilianPhone(cA)) {
        phoneCandidate = cB;
        lidCandidate = cA;
      }
    }

    if (lidCandidate && phoneCandidate && isRealBrazilianPhone(phoneCandidate)) {
      lidToPhone.set(lidCandidate, phoneCandidate);
    }
  }

  // 1. Mapeamento a partir dos contatos salvos da agenda
  (contacts || []).forEach(ct => {
    const id = ct.id || ct.remoteJid || '';
    const lid = ct.lid || (id.includes('@lid') ? id : '');
    const phoneCandidates = [
      ct.phoneNumber,
      ct.number,
      ct.phone,
      ct.remoteJidAlt,
      ct.wuid,
      ct.user,
      ct.jid,
      ct.remoteJid,
      id
    ];
    const realP = phoneCandidates.find(p => p && !String(p).includes('@lid') && isRealBrazilianPhone(extractCleanPhone(p)));
    if (lid && realP) register(lid, realP);
  });

  // 2. Mapeamento a partir das conversas do WhatsApp (chats)
  (chats || []).forEach(c => {
    const rawR = c.remoteJid || c.id || '';
    const lid = c.lid || (rawR.includes('@lid') ? rawR : '');
    const phoneCandidates = [
      c.remoteJidAlt,
      c.phoneNumber,
      c.number,
      c.phone,
      c.lastMessage?.key?.remoteJidAlt,
      c.lastMessage?.key?.participantAlt,
      c.lastMessage?.participant,
      c.lastMessage?.key?.participant,
      c.remoteJid,
      c.id
    ];
    const realP = phoneCandidates.find(p => p && !String(p).includes('@lid') && isRealBrazilianPhone(extractCleanPhone(p)));
    if (lid && realP) register(lid, realP);
  });

  // 3. Mapeamento a partir das mensagens recentes
  (messages || []).forEach(m => {
    const rJid = m.key?.remoteJid || m.remoteJid || '';
    const rAlt = m.key?.remoteJidAlt || m.remoteJidAlt || '';
    const part = m.key?.participant || m.participant || '';
    const partAlt = m.key?.participantAlt || m.participantAlt || '';

    if (rJid.includes('@lid') && rAlt) register(rJid, rAlt);
    if (rAlt.includes('@lid') && rJid) register(rAlt, rJid);
    if (part.includes('@lid') && partAlt) register(part, partAlt);
    if (partAlt.includes('@lid') && part) register(partAlt, part);

    if (m.message?.reactionMessage?.key) {
      const rk = m.message.reactionMessage.key;
      if (rk.participant && rAlt) register(rk.participant, rAlt);
      if (rk.participant && rk.remoteJidAlt) register(rk.participant, rk.remoteJidAlt);
      if (rJid && rk.participant && !rJid.includes('@g.us') && !rJid.includes('@broadcast')) {
        register(rk.participant, rJid);
      }
    }
  });

  // 4. Resolve LIDs não mapeados consultando mensagens reais do chat correspondente
  const unmappedLids = new Set();
  (chats || []).forEach(c => {
    const rawR = (c.remoteJid || c.id || '');
    if (rawR.includes('@lid')) unmappedLids.add(extractCleanPhone(rawR));
  });
  (contacts || []).forEach(ct => {
    const rawR = (ct.id || ct.remoteJid || '');
    if (rawR.includes('@lid')) unmappedLids.add(extractCleanPhone(rawR));
  });

  const pendingLids = Array.from(unmappedLids).filter(l => l && !lidToPhone.has(l));
  if (pendingLids.length > 0) {
    try {
      const { instanceName } = getEvolutionConfig();
      await Promise.all(pendingLids.slice(0, 15).map(async (lid) => {
        const qRes = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
          method: 'POST',
          body: JSON.stringify({ where: { key: { remoteJid: lid + '@lid' } }, limit: 5 }),
        }).catch(() => null);
        const qRecs = qRes?.messages?.records || (Array.isArray(qRes) ? qRes : []);
        qRecs.forEach(qm => {
          const altCandidates = [
            qm.key?.remoteJidAlt,
            qm.key?.participantAlt,
            qm.remoteJidAlt,
            qm.participantAlt,
            qm.participant,
            qm.key?.participant
          ];
          for (const cand of altCandidates) {
            if (cand && !String(cand).includes('@lid')) {
              register(lid, cand);
              break;
            }
          }
        });
      }));
    } catch (e) {}
  }

  return lidToPhone;
}

// Avalia se uma mensagem individual tem 2 traços (entregue/lida) ou 1 traço (apenas servidor)
export function evaluateMessageDelivery(msg) {
  if (!msg) return { has2Checks: false, status: 'NOT_FOUND', label: 'Não enviada' };

  const updates = Array.isArray(msg.MessageUpdate) ? msg.MessageUpdate : [];
  const directStatus = (msg.status || '').toUpperCase();

  // Verifica se há recibo de entrega (DELIVERY_ACK) ou leitura (READ / PLAYED)
  const isRead = updates.some(u => (u.status || '').toUpperCase() === 'READ' || (u.status || '').toUpperCase() === 'PLAYED') ||
                 directStatus === 'READ' || directStatus === 'PLAYED';

  const isDelivered = isRead || updates.some(u => (u.status || '').toUpperCase() === 'DELIVERY_ACK') ||
                      directStatus === 'DELIVERY_ACK';

  const isServerAck = updates.some(u => (u.status || '').toUpperCase() === 'SERVER_ACK') ||
                      directStatus === 'SERVER_ACK';

  if (isRead) {
    return { has2Checks: true, isRead: true, status: 'READ', label: '2 Traços Azuis (Lido)', checks: 2 };
  }
  if (isDelivered) {
    return { has2Checks: true, isRead: false, status: 'DELIVERY_ACK', label: '2 Traços Cinzas (Entregue / Salvo)', checks: 2 };
  }
  if (isServerAck) {
    return { has2Checks: false, isRead: false, status: 'SERVER_ACK', label: '1 Traço (Apenas Servidor / Não Salvo)', checks: 1 };
  }

  return { has2Checks: false, isRead: false, status: directStatus || 'PENDING', label: '1 Traço (Pendente)', checks: 1 };
}

// Consulta direta e determinística do status de entrega na conversa individual do contato
export async function getContactDeliveryStatusDirect(phone, maxHours = 1) {
  const clean = extractCleanPhone(phone);
  if (!clean) return { has2Checks: false, checks: 1, label: '✓ 1 Traço (Sem número)', status: 'PENDING' };

  const sigs = getPhoneSignatures(clean);

  try {
    const chats = await fetchWhatsAppChats().catch(() => []);
    const lidToPhone = await buildLidPhoneMapping(chats, []);

    for (const c of chats) {
      const rawR = (c.remoteJid || c.id || '').toLowerCase();
      if (rawR.includes('@g.us')) continue; // ignora grupos

      const altR = c.lastMessage?.key?.remoteJidAlt || c.lastMessage?.key?.participantAlt || '';
      const jids = [altR, rawR].filter(Boolean);

      for (const j of jids) {
        let pClean = extractCleanPhone(j);
        if (lidToPhone.has(pClean)) pClean = lidToPhone.get(pClean);

        if (pClean && sigs.includes(pClean)) {
          const isRecent = isMessageWithinHours(c.lastMessage, maxHours) || isMessageWithinHours(c, maxHours);
          if (isRecent) {
            const fromMe = c.lastMessage?.key?.fromMe ?? false;
            const status = (c.lastMessage?.status || '').toUpperCase();
            const hasReaction = Boolean(c.lastMessage?.message?.reactionMessage);
            const updates = Array.isArray(c.lastMessage?.MessageUpdate) ? c.lastMessage.MessageUpdate : [];
            const is2Checks = !fromMe || status === 'DELIVERY_ACK' || status === 'READ' || status === 'PLAYED' ||
                              hasReaction || updates.some(u => (u.status || '').toUpperCase() === 'DELIVERY_ACK' || (u.status || '').toUpperCase() === 'READ');

            if (is2Checks) {
              return {
                has2Checks: true,
                checks: 2,
                status: status || 'DELIVERY_ACK',
                label: !fromMe ? '✓✓ 2 Traços (Mensagem Recebida / Interagiu)' : '✓✓ 2 Traços (Entregue no WhatsApp)'
              };
            }
          }
        }
      }
    }

    // Se não localizou nos chats carregados, consulta diretamente mensagens para o número (com e sem 55)
    const { instanceName } = getEvolutionConfig();
    const candidateJids = [
      clean + '@s.whatsapp.net',
      (clean.startsWith('55') ? clean : '55' + clean) + '@s.whatsapp.net',
      (clean.startsWith('55') ? clean.substring(2) : clean) + '@s.whatsapp.net'
    ];

    for (const cJid of candidateJids) {
      const dMsgs = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ where: { key: { remoteJid: cJid } }, limit: 5 }),
      }).catch(() => null);
      const dRecs = dMsgs?.messages?.records || (Array.isArray(dMsgs) ? dMsgs : []);
      for (const m of dRecs) {
        if (isMessageWithinHours(m, maxHours)) {
          const fromMe = m.key?.fromMe ?? false;
          const status = (m.status || '').toUpperCase();
          const hasReaction = Boolean(m.message?.reactionMessage);
          const updates = Array.isArray(m.MessageUpdate) ? m.MessageUpdate : [];
          const is2Checks = !fromMe || status === 'DELIVERY_ACK' || status === 'READ' || status === 'PLAYED' ||
                            hasReaction || updates.some(u => (u.status || '').toUpperCase() === 'DELIVERY_ACK' || (u.status || '').toUpperCase() === 'READ');
          if (is2Checks) {
            return {
              has2Checks: true,
              checks: 2,
              status: status || 'DELIVERY_ACK',
              label: !fromMe ? '✓✓ 2 Traços (Mensagem Recebida / Interagiu)' : '✓✓ 2 Traços (Entregue no WhatsApp)'
            };
          }
        }
      }
    }

  } catch (e) {
    console.warn('Erro ao checar status direto:', e);
  }

  return { has2Checks: false, checks: 1, label: '✓ 1 Traço (Sem entrega individual recente)', status: 'NOT_FOUND' };
}

// Helper para extrair apenas o texto legível e relevante de uma mensagem (evita falsos positivos em chaves técnicas de JSON)
export function extractActualMessageText(m) {
  if (!m) return '';
  const textParts = [];

  function add(t) {
    if (typeof t === 'string' && t.trim()) {
      textParts.push(t.trim().toLowerCase());
    }
  }

  // Conversa direta e texto estendido
  add(m.message?.conversation);
  add(m.message?.extendedTextMessage?.text);
  add(m.message?.ephemeralMessage?.message?.conversation);
  add(m.message?.ephemeralMessage?.message?.extendedTextMessage?.text);

  // Mídias com legenda
  add(m.message?.imageMessage?.caption);
  add(m.message?.videoMessage?.caption);
  add(m.message?.documentMessage?.caption);
  add(m.message?.documentMessage?.fileName);
  add(m.message?.documentMessage?.title);

  // Botões e reações
  add(m.message?.templateButtonReplyMessage?.selectedDisplayText);
  add(m.message?.buttonsResponseMessage?.selectedDisplayText);
  add(m.message?.listResponseMessage?.title);
  add(m.message?.reactionMessage?.text);

  // Campos diretos de texto
  if (typeof m.body === 'string') add(m.body);
  if (typeof m.text === 'string') add(m.text);
  if (typeof m.content === 'string') add(m.content);

  // Se for chat, extrai de lastMessage
  if (m.lastMessage) {
    const subText = extractActualMessageText(m.lastMessage);
    if (subText) textParts.push(subText);
  }

  return textParts.filter(Boolean).join(' ');
}

// Helper para normalizar texto removendo acentos e pontuações para buscas estritas e tolerantes a acentuação
export function normalizeText(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// Helper para verificar se uma mensagem contém a frase buscada (com suporte inteligente a espaçamento, pontuação e palavras)
export function doesMessageContainPhrase(m, targetPhrase) {
  if (!m || !targetPhrase) return false;
  const cleanTarget = normalizeText(targetPhrase).replace(/^["']|["']$/g, '');
  if (!cleanTarget) return false;

  const rawText = extractActualMessageText(m);
  if (!rawText) return false;

  const text = normalizeText(rawText);
  if (!text) return false;

  // 1. Match direto
  if (text.includes(cleanTarget)) return true;

  // 2. Match compacto (ignora espaços e pontuações: "furia 2" coincide com "furia2")
  const compactedText = text.replace(/[\s\-_.,!?:;]+/g, '');
  const compactedTarget = cleanTarget.replace(/[\s\-_.,!?:;]+/g, '');
  if (compactedTarget.length >= 2 && compactedText.includes(compactedTarget)) return true;

  // 3. Match por todas as palavras da frase buscada
  const words = cleanTarget.split(/[\s\-_.,!?:;]+/).filter((w) => w.length >= 1);
  if (words.length > 0 && words.every((w) => text.includes(w) || compactedText.includes(w))) {
    return true;
  }

  return false;
}

// Helper para extrair apenas dígitos numéricos de um telefone ou JID
export function extractCleanPhone(p) {
  if (!p) return '';
  let str = typeof p === 'string' ? p : String(p || '');
  if (str.includes('@')) str = str.split('@')[0];
  if (str.includes(':')) str = str.split(':')[0];
  const digits = str.replace(/\D/g, '');
  return digits;
}

// Helper universal para gerar todas as assinaturas possíveis de um telefone brasileiro (8, 9, 10, 11 dígitos, com/sem DDD 61, com/sem 55)
export function getPhoneSignatures(p) {
  let clean = extractCleanPhone(p);
  if (!clean) return [];
  const sigs = new Set();
  sigs.add(clean);
  if (clean.startsWith('0')) sigs.add(clean.substring(1));
  if (clean.startsWith('55') && clean.length >= 12) sigs.add(clean.substring(2));

  let num = clean;
  if (num.startsWith('55') && num.length >= 12) num = num.substring(2);
  if (num.length === 8 || num.length === 9) num = '61' + num;

  if (num.length === 11) {
    const ddd = num.substring(0, 2);
    const rest8 = num.substring(3); // 8 dígitos finais
    const rest9 = num.substring(2); // 9 dígitos finais
    sigs.add('55' + num);
    sigs.add(num);
    sigs.add('55' + ddd + rest8);
    sigs.add(ddd + rest8);
    sigs.add(rest8);
    sigs.add(rest9);
  } else if (num.length === 10) {
    const ddd = num.substring(0, 2);
    const rest8 = num.substring(2); // 8 dígitos finais
    sigs.add('55' + num);
    sigs.add(num);
    sigs.add('55' + ddd + '9' + rest8);
    sigs.add(ddd + '9' + rest8);
    sigs.add(rest8);
    sigs.add('9' + rest8);
  }

  if (clean.length >= 8) sigs.add(clean.slice(-8));
  if (clean.length >= 9) sigs.add(clean.slice(-9));

  return Array.from(sigs);
}

// Helper para extrair todos os telefones envolvidos numa mensagem (inclui destinatários de transmissão userReceipt e MessageUpdate)
export function extractPhonesFromMessage(m, lidToPhone = new Map()) {
  const phones = new Set();
  if (!m) return phones;

  function addJid(jid) {
    if (!jid || typeof jid !== 'string') return;
    if (jid.includes('@g.us') || jid.includes('@broadcast')) return; // ignora grupos e broadcasts
    let raw = jid.includes('@') ? jid.split('@')[0] : jid;
    if (raw.includes(':')) raw = raw.split(':')[0];
    let clean = extractCleanPhone(raw);
    if (lidToPhone && lidToPhone.has(clean)) {
      phones.add(lidToPhone.get(clean));
    }
    if (clean && clean.length >= 8 && clean.length <= 15) {
      phones.add(clean);
    }
  }

  addJid(m.key?.remoteJid || m.remoteJid);
  addJid(m.key?.remoteJidAlt || m.remoteJidAlt);
  addJid(m.key?.participant || m.participant);
  addJid(m.key?.participantAlt || m.participantAlt);

  if (Array.isArray(m.userReceipt)) {
    m.userReceipt.forEach((ur) => {
      addJid(ur.userJid || ur.jid || ur.user);
      addJid(ur.userJidAlt || ur.jidAlt);
    });
  }

  if (Array.isArray(m.MessageUpdate)) {
    m.MessageUpdate.forEach((mu) => {
      addJid(mu.participant || mu.fromMeJid || mu.key?.participant || mu.key?.remoteJidAlt || mu.key?.participantAlt);
    });
  }

  return phones;
}

// Helper para verificar se a mensagem foi enviada/recebida dentro da janela especificada (padrão 3h / maxHours = 3)
export function isMessageWithinHours(msg, maxHours = 3) {
  if (!msg) return false;
  
  let ts = msg.messageTimestamp || msg.createdAt || msg.updatedAt;
  if (!ts && msg.lastMessage) ts = msg.lastMessage.messageTimestamp || msg.lastMessage.createdAt || msg.lastMessage.updatedAt;
  if (!ts) return false; // Se não houver timestamp disponível, não considera recente

  if (typeof ts === 'object' && ts !== null && ts.low) {
    ts = ts.low;
  }
  if (typeof ts === 'string') {
    if (ts.includes('-') || ts.includes('T')) {
      const dt = new Date(ts);
      if (!isNaN(dt.getTime())) {
        ts = Math.floor(dt.getTime() / 1000);
      }
    } else {
      ts = parseInt(ts, 10);
    }
  }

  if (ts > 10000000000) {
    ts = Math.floor(ts / 1000);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const diffSec = nowSec - ts;
  // Janela de auditoria de 3 horas (10800s).
  // Se a mensagem foi enviada há mais de 3 horas,
  // retorna estritamente false para que o sistema se mantenha limpo.
  const baseSec = Math.round((maxHours || 3) * 3600);
  const maxSec = baseSec;

  return diffSec >= -60 && diffSec <= maxSec;
}

// ── RASTREADOR DE CONVERSAS POR FRASE DA TRANSMISSÃO ────

export async function scanAllChatsForPhrase(phraseText = '', maxHours = 3) {
  const targetPhrase = (phraseText || '').toLowerCase().trim().replace(/^["']|["']$/g, '');
  const matchedSigs = new Set();

  try {
    const { instanceName } = getEvolutionConfig();

    // 1. Busca contatos salvos e conversas ativas no WhatsApp
    const [contacts, chats] = await Promise.all([
      fetchWhatsAppContacts().catch(() => []),
      fetchWhatsAppChats().catch(() => [])
    ]);

    // 2. Busca mensagens do WhatsApp (gerais, reações e transmissões)
    const allMsgsList = [];
    
    // 2a. Busca mensagens recentes gerais (páginas 1 e 2)
    for (let p = 1; p <= 2; p++) {
      const msgsP = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ limit: 100, page: p }),
      }).catch(() => null);
      const recs = msgsP?.messages?.records || (Array.isArray(msgsP) ? msgsP : []);
      if (Array.isArray(recs) && recs.length > 0) {
        allMsgsList.push(...recs);
      }
    }

    // 2b. Busca reações a mensagens (captura reações a listas de transmissão, como Rozy Costa)
    const rxRes = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({ where: { messageType: 'reactionMessage' }, limit: 100 }),
    }).catch(() => null);
    const rxRecs = rxRes?.messages?.records || (Array.isArray(rxRes) ? rxRes : []);
    if (Array.isArray(rxRecs) && rxRecs.length > 0) {
      allMsgsList.push(...rxRecs);
    }

    // 3. Descobre dinamicamente todos os JIDs de listas de transmissão (@broadcast)
    const broadcastJids = new Set(['1788673682@broadcast']);
    (chats || []).forEach(c => {
      const rj = c.remoteJid || c.id || '';
      if (rj.includes('@broadcast') && !rj.includes('status@broadcast')) broadcastJids.add(rj);
    });
    allMsgsList.forEach(m => {
      const rj = m.key?.remoteJid || m.remoteJid || '';
      if (rj.includes('@broadcast') && !rj.includes('status@broadcast')) broadcastJids.add(rj);
    });

    // 3b. Busca mensagens específicas dentro de cada lista de transmissão (@broadcast)
    for (const bjId of broadcastJids) {
      const bSpecificRes = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ where: { key: { remoteJid: bjId } }, limit: 100 }),
      }).catch(() => null);
      const bSpecRecs = bSpecificRes?.messages?.records || (Array.isArray(bSpecificRes) ? bSpecificRes : []);
      if (Array.isArray(bSpecRecs) && bSpecRecs.length > 0) {
        allMsgsList.push(...bSpecRecs);
      }
    }

    // 4. Busca recibos de entrega em tempo real (statusMessage) para cada lista de transmissão (@broadcast)
    const statusRecords = [];
    for (const bjId of broadcastJids) {
      const sRes = await evolutionFetch(`/chat/findStatusMessage/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ where: { remoteJid: bjId }, limit: 500 }),
      }).catch(() => null);
      const sList = Array.isArray(sRes) ? sRes : (sRes?.records || []);
      if (Array.isArray(sList) && sList.length > 0) {
        statusRecords.push(...sList);
      }
    }

    // 4b. Busca também recibos gerais da tabela statusMessage (até 500 registros)
    const sResGeneral = await evolutionFetch(`/chat/findStatusMessage/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({ limit: 500 }),
    }).catch(() => null);
    const sGenList = Array.isArray(sResGeneral) ? sResGeneral : (sResGeneral?.records || []);
    if (Array.isArray(sGenList) && sGenList.length > 0) {
      statusRecords.push(...sGenList);
    }

    // Deduplica mensagens
    const msgMap = new Map();
    allMsgsList.forEach((m) => {
      const kId = m?.key?.id || m?.id;
      if (kId && !msgMap.has(kId)) {
        msgMap.set(kId, m);
      }
    });
    const allMsgs = Array.from(msgMap.values());

    // Identifica o próprio número / LID do robô conectado para nunca marcar o próprio bot
    const ownerPhones = new Set(['556193106490', '176033647087799', '6193106490']);
    try {
      const instData = await fetchInstanceStatus();
      const oJid = instData?.data?.instance?.ownerJid;
      if (oJid) {
        const cleanO = extractCleanPhone(oJid);
        if (cleanO) ownerPhones.add(cleanO);
      }
    } catch (e) {}

    // 5. Constrói dicionário completo de tradução LID <-> Telefone real
    const lidToPhone = await buildLidPhoneMapping(chats, allMsgs, contacts, statusRecords);

    // Helper universal para cadastrar números confirmados
    function addConfirmedJid(jid) {
      if (!jid || typeof jid !== 'string') return;
      if (jid.includes('@g.us') || jid.includes('@broadcast')) return;
      let clean = extractCleanPhone(jid);
      if (!clean || ownerPhones.has(clean)) return;
      if (lidToPhone.has(clean)) clean = lidToPhone.get(clean);
      if (clean && clean.length >= 8 && !ownerPhones.has(clean)) {
        getPhoneSignatures(clean).forEach((sig) => matchedSigs.add(sig));
      }
    }

    // 6. Detecta mensagens de transmissão correspondentes
    const activeBroadcastJids = new Set();
    const matchingMessageIds = new Set();

    allMsgs.forEach((m) => {
      const rJid = m.key?.remoteJid || m.remoteJid || '';
      const isBroadcast = (rJid.includes('@broadcast') && !rJid.includes('status@broadcast')) || m.broadcast;
      const matches = targetPhrase ? doesMessageContainPhrase(m, targetPhrase) : true;
      if (isBroadcast && matches && isMessageWithinHours(m, maxHours)) {
        activeBroadcastJids.add(rJid);
        if (m.key?.id) matchingMessageIds.add(m.key.id);
        if (m.id) matchingMessageIds.add(m.id);
      }
    });

    (chats || []).forEach((c) => {
      const rJid = c.remoteJid || c.id || '';
      const isBroadcast = rJid.includes('@broadcast') && !rJid.includes('status@broadcast');
      const isRecent = isMessageWithinHours(c.lastMessage, maxHours) || isMessageWithinHours(c, maxHours);
      const matches = targetPhrase 
        ? (doesMessageContainPhrase(c, targetPhrase) || doesMessageContainPhrase(c.lastMessage, targetPhrase))
        : true;
      if (isBroadcast && isRecent && matches) {
        activeBroadcastJids.add(rJid);
        if (c.lastMessage?.key?.id) matchingMessageIds.add(c.lastMessage.key.id);
        if (c.lastMessage?.id) matchingMessageIds.add(c.lastMessage.id);
      }
    });

    // 7. Processa recibos de status (statusMessage)
    // CRUCIAL: Só processa recibos se houver transmissão ativa detectada nos últimos 10 minutos!
    // E apenas vinculando às mensagens e listas de transmissão ativas na janela de tempo.
    if (activeBroadcastJids.size > 0 || matchingMessageIds.size > 0) {
      statusRecords.forEach((sr) => {
        if (sr.updatedAt || sr.createdAt) {
          if (!isMessageWithinHours(sr, maxHours)) return;
        }

        const st = (sr.status || '').toUpperCase();
        const isDelivered = st === 'DELIVERY_ACK' || st === 'READ' || st === 'PLAYED' || st === 'SERVER_ACK' || !st;
        if (!isDelivered) return;

        const belongsToActiveBcast = activeBroadcastJids.has(sr.remoteJid);
        const matchesKey = (sr.keyId && matchingMessageIds.has(sr.keyId)) || (sr.messageId && matchingMessageIds.has(sr.messageId));

        if (matchesKey || belongsToActiveBcast) {
          const jids = [
            sr.participant,
            sr.remoteJid,
            sr.fromMeJid,
            sr.participantAlt,
            sr.remoteJidAlt,
            sr.key?.participant,
            sr.key?.remoteJid
          ].filter(Boolean);

          jids.forEach(addConfirmedJid);
        }
      });
    }

    // 8. Processa mensagens das transmissões (MessageUpdate e userReceipt) e mensagens diretas
    allMsgs.forEach((m) => {
      const rJid = m.key?.remoteJid || m.remoteJid || '';
      const isBroadcast = (rJid.includes('@broadcast') && !rJid.includes('status@broadcast')) || m.broadcast;

      if (isBroadcast) {
        const matches = targetPhrase ? doesMessageContainPhrase(m, targetPhrase) : true;
        if (matches && isMessageWithinHours(m, maxHours)) {
          // Destinatários confirmados em MessageUpdate
          (m.MessageUpdate || []).forEach((mu) => {
            const st = (mu.status || '').toUpperCase();
            if (st === 'DELIVERY_ACK' || st === 'READ' || st === 'PLAYED' || !st) {
              addConfirmedJid(mu.participant);
              addConfirmedJid(mu.fromMeJid);
              addConfirmedJid(mu.key?.participant);
              addConfirmedJid(mu.key?.remoteJidAlt);
            }
          });
          // Destinatários confirmados em userReceipt
          (m.userReceipt || []).forEach((ur) => {
            addConfirmedJid(ur.userJid);
            addConfirmedJid(ur.jid);
            addConfirmedJid(ur.user);
            addConfirmedJid(ur.userJidAlt);
          });
          // Reações a transmissões
          const rKey = m.message?.reactionMessage?.key;
          if (rKey) {
            addConfirmedJid(rKey.participant);
            addConfirmedJid(m.key?.remoteJidAlt);
          }
        }
      } else {
        // Mensagens diretas 1:1 (ignora grupos @g.us)
        if (!rJid.includes('@g.us')) {
          const hasPhrase = targetPhrase ? doesMessageContainPhrase(m, targetPhrase) : true;
          const matchesId = (m.key?.id && matchingMessageIds.has(m.key.id)) || (m.id && matchingMessageIds.has(m.id));

          if ((hasPhrase || matchesId) && isMessageWithinHours(m, maxHours)) {
            const st = (m.status || '').toUpperCase();
            const fromMe = m.key?.fromMe ?? true;
            const is2Checks = !fromMe || st === 'DELIVERY_ACK' || st === 'READ' || st === 'PLAYED';
            if (is2Checks) {
              const jids = [m.key?.remoteJid, m.key?.remoteJidAlt, m.remoteJid, m.remoteJidAlt].filter(Boolean);
              jids.forEach(addConfirmedJid);
            }
          }
        }
      }
    });

    // 9. Processa conversas diretas 1:1 ativas no WhatsApp (ignora grupos @g.us)
    (chats || []).forEach((c) => {
      const rJid = c.remoteJid || c.id || '';
      if (rJid.includes('@g.us') || rJid.includes('@broadcast')) return;

      const hasPhrase = targetPhrase ? (doesMessageContainPhrase(c, targetPhrase) || doesMessageContainPhrase(c.lastMessage, targetPhrase)) : true;
      const matchesId = (c.lastMessage?.key?.id && matchingMessageIds.has(c.lastMessage.key.id)) || (c.lastMessage?.id && matchingMessageIds.has(c.lastMessage.id));
      const isRecent = isMessageWithinHours(c.lastMessage, maxHours) || isMessageWithinHours(c, maxHours);

      if ((hasPhrase || matchesId) && isRecent) {
        const fromMe = c.lastMessage?.key?.fromMe ?? false;
        const st = (c.lastMessage?.status || '').toUpperCase();
        const hasReaction = Boolean(c.lastMessage?.message?.reactionMessage);
        const updates = Array.isArray(c.lastMessage?.MessageUpdate) ? c.lastMessage.MessageUpdate : [];
        const is2Checks = !fromMe || st === 'DELIVERY_ACK' || st === 'READ' || st === 'PLAYED' ||
                          hasReaction || updates.some(u => (u.status || '').toUpperCase() === 'DELIVERY_ACK' || (u.status || '').toUpperCase() === 'READ');

        if (is2Checks) {
          const jids = [rJid, c.remoteJidAlt, c.lastMessage?.key?.remoteJidAlt].filter(Boolean);
          jids.forEach(addConfirmedJid);
        }
      }
    });

  } catch (e) {
    console.warn('Erro ao escanear conversas por frase:', e);
  }

  return matchedSigs;
}

export async function checkContactHasBroadcastPhrase(phone, phraseText = '', preScannedSigs = null, maxHours = 3) {
  const cleanPhone = extractCleanPhone(phone);
  if (!cleanPhone) {
    return { has2Checks: false, checks: 1, label: '✓ 1 Traço (Sem telefone)', status: 'PENDING' };
  }

  const sigs = getPhoneSignatures(cleanPhone);
  const timeDesc = maxHours <= 0.17 ? '10 min' : maxHours <= 0.25 ? '15 min' : maxHours <= 0.5 ? '30 min' : `${maxHours}h`;

  // 1. Checa se o número foi pré-confirmado com a frase ou transmissão recente
  if (preScannedSigs && preScannedSigs instanceof Set) {
    const hasMatch = sigs.some((sig) => preScannedSigs.has(sig));
    if (hasMatch) {
      return {
        has2Checks: true,
        checks: 2,
        status: 'DELIVERY_ACK',
        label: phraseText 
          ? `✓✓ 2 Traços (Frase "${phraseText}" entregue nos últimos ${timeDesc}!)`
          : `✓✓ 2 Traços (Transmissão recebida nos últimos ${timeDesc}!)`
      };
    } else {
      return {
        has2Checks: false,
        checks: 1,
        status: 'NOT_FOUND',
        label: phraseText
          ? `✓ 1 Traço (Frase "${phraseText}" não recebida nos últimos ${timeDesc})`
          : `✓ 1 Traço (Transmissão não recebida nos últimos ${timeDesc})`
      };
    }
  }

  return { has2Checks: false, checks: 1, label: '✓ 1 Traço (Pendente)', status: 'PENDING' };
}

// ── CHECAGEM PRÉVIA DE NÚMEROS NO WHATSAPP ─────────────────────────

export async function checkWhatsAppNumbers(numbersArray) {
  const { instanceName } = getEvolutionConfig();
  const cleanNumbers = numbersArray.map(n => {
    let clean = extractCleanPhone(n);
    if (clean.length === 10 || clean.length === 11) clean = '55' + clean;
    return clean;
  }).filter(Boolean);

  if (!cleanNumbers.length) return [];

  try {
    const data = await evolutionFetch(`/chat/whatsappNumbers/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({ numbers: cleanNumbers }),
    });
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error('Erro ao checar números no WhatsApp:', err);
    return null;
  }
}

export async function fetchWhatsAppContacts() {
  const { instanceName } = getEvolutionConfig();
  try {
    const data = await evolutionFetch(`/chat/findContacts/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.contacts)) return data.contacts;
    if (Array.isArray(data?.records)) return data.records;
    if (Array.isArray(data?.data)) return data.data;
    return [];
  } catch (err) {
    try {
      const dataGet = await evolutionFetch(`/chat/findContacts/${instanceName}`);
      if (Array.isArray(dataGet)) return dataGet;
      if (Array.isArray(dataGet?.contacts)) return dataGet.contacts;
      if (Array.isArray(dataGet?.records)) return dataGet.records;
      if (Array.isArray(dataGet?.data)) return dataGet.data;
      return [];
    } catch (e) {
      console.warn('Erro ao buscar contatos do WhatsApp:', e);
      return [];
    }
  }
}

// Busca rápida de histórico recente para garantir que conversas ativas apareçam mesmo se findChats estiver incompleto
export async function fetchRecentMessagesSummary(limit = 120) {
  const { instanceName } = getEvolutionConfig();
  try {
    const data = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({ limit, page: 1 }),
    });
    const recs = data?.messages?.records || (Array.isArray(data) ? data : (data?.records || []));
    return Array.isArray(recs) ? recs : [];
  } catch (e) {
    return [];
  }
}

// ── ORGANIZAÇÃO DAS LISTAS DE TRANSMISSÃO T1, T2, T3... ────────────

export function generateTransmissionBatches(users, maxPerBatch = 250) {
  // Filtra apenas membros com telefone válido
  const validUsers = users.filter((u) => {
    const phone = extractCleanPhone(u.whatsapp || u.phone);
    return phone.length >= 8;
  });

  const batches = [];
  const totalBatches = Math.ceil(validUsers.length / maxPerBatch) || 1;

  for (let i = 0; i < totalBatches; i++) {
    const chunk = validUsers.slice(i * maxPerBatch, (i + 1) * maxPerBatch);
    const listIndex = i + 1;
    const tag = listIndex === 10 ? 'T10X' : (listIndex < 10 ? `T0${listIndex}` : `T${listIndex}X`);
    batches.push({
      id: tag,
      name: `Candido lista ${tag}`,
      count: chunk.length,
      users: chunk,
      startNumber: i * maxPerBatch + 1,
      endNumber: i * maxPerBatch + chunk.length,
    });
  }

  return batches;
}

// ── AUDITORIA DE TODAS AS LISTAS DE TRANSMISSÃO E MENSAGENS ────────

export async function fetchWhatsAppChats() {
  const { instanceName } = getEvolutionConfig();
  try {
    const data = await evolutionFetch(`/chat/findChats/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({ limit: 500 }),
    });
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.chats)) return data.chats;
    if (Array.isArray(data?.records)) return data.records;
    if (Array.isArray(data?.data)) return data.data;
    return [];
  } catch (err) {
    try {
      const dataGet = await evolutionFetch(`/chat/findChats/${instanceName}`);
      if (Array.isArray(dataGet)) return dataGet;
      if (Array.isArray(dataGet?.chats)) return dataGet.chats;
      if (Array.isArray(dataGet?.records)) return dataGet.records;
      if (Array.isArray(dataGet?.data)) return dataGet.data;
      return [];
    } catch (e) {
      console.warn('Erro ao buscar chats do WhatsApp:', e);
      return [];
    }
  }
}

export async function searchBroadcastLists(tag = '') {
  const chats = await fetchWhatsAppChats();
  const cleanTag = (tag || '').toLowerCase().trim();

  const broadcastChats = (chats || []).filter((c) => {
    const id = (c.id || c.jid || '').toLowerCase();
    const name = (c.name || c.subject || c.pushName || '').toLowerCase();
    const isBroadcast = c.isBroadcast || id.includes('@broadcast');
    
    if (cleanTag) {
      const matchesTag = name.includes(cleanTag) || id.includes(cleanTag);
      return isBroadcast || matchesTag;
    }
    return isBroadcast;
  });

  return broadcastChats;
}

// 📡 Varredura Geral de TODAS as Transmissões e Recibos de Mensagens do WhatsApp
export async function fetchAllWhatsAppTransmissionReceipts(maxHours = 1) {
  const { instanceName } = getEvolutionConfig();
  const receiptsMap = new Map(); // signature -> { checks: 1 | 2, status, label, source, timestamp }
  let totalMessagesAnalyzed = 0;
  let contactsWith2ChecksCount = 0;

  try {
    // 1. Busca conversas ativas no WhatsApp (findChats)
    const chats = await fetchWhatsAppChats().catch(() => []);

    // 2. Consulta múltiplas páginas de mensagens recentes do banco
    const allMsgsList = [];
    for (let p = 1; p <= 4; p++) {
      const msgsP = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ limit: 100, page: p }),
      }).catch(() => null);
      const recs = msgsP?.messages?.records || (Array.isArray(msgsP) ? msgsP : []);
      if (Array.isArray(recs) && recs.length > 0) {
        allMsgsList.push(...recs);
      }
    }

    // 3. Busca mensagens específicas dentro de cada lista de transmissão (@broadcast) encontrada
    const broadcastChats = (chats || []).filter(c => (c.remoteJid || c.id || '').includes('@broadcast'));
    for (const bc of broadcastChats) {
      const bjId = bc.remoteJid || bc.id;
      const bMsgsRes = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ where: { key: { remoteJid: bjId } }, limit: 50 }),
      }).catch(() => null);
      const bRecords = bMsgsRes?.messages?.records || (Array.isArray(bMsgsRes) ? bMsgsRes : []);
      if (Array.isArray(bRecords) && bRecords.length > 0) {
        allMsgsList.push(...bRecords);
      }
    }

    // 4. Busca recibos de status (findStatusMessage) para capturar confirmações de entrega em tempo real de cada transmissão
    const statusRecords = [];
    for (const bc of broadcastChats) {
      const bjId = bc.remoteJid || bc.id;
      const sRes = await evolutionFetch(`/chat/findStatusMessage/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ where: { remoteJid: bjId } }),
      }).catch(() => null);
      const sList = Array.isArray(sRes) ? sRes : (sRes?.records || []);
      if (Array.isArray(sList) && sList.length > 0) {
        statusRecords.push(...sList);
      }
    }

    const msgMap = new Map();
    allMsgsList.forEach((m) => m?.id && msgMap.set(m.id, m));
    const allMsgs = Array.from(msgMap.values());
    totalMessagesAnalyzed = allMsgs.length;

    // 5. Constrói dicionário de tradução LID <-> Telefone real
    const lidToPhone = buildLidPhoneMapping(chats, allMsgs);

    // 6. Processa conversas ativas no WhatsApp (findChats)
    chats.forEach((c) => {
      const rawR = (c.remoteJid || c.id || '').toLowerCase();
      if (rawR.includes('@g.us')) return; // ignora grupos

      const altR = c.lastMessage?.key?.remoteJidAlt || c.lastMessage?.key?.participantAlt || '';
      const targetJids = [altR, rawR].filter(Boolean);

      const isRecent = isMessageWithinHours(c.lastMessage, maxHours) || isMessageWithinHours(c, maxHours);
      if (!isRecent) return;

      targetJids.forEach((j) => {
        if (j.includes('@g.us') || j.includes('@broadcast')) return;
        let clean = extractCleanPhone(j);
        if (lidToPhone.has(clean)) clean = lidToPhone.get(clean);

        if (clean && clean.length >= 8 && clean.length <= 15) {
          const fromMe = c.lastMessage?.key?.fromMe ?? false;
          const status = (c.lastMessage?.status || '').toUpperCase();
          const hasReaction = Boolean(c.lastMessage?.message?.reactionMessage);
          const updates = Array.isArray(c.lastMessage?.MessageUpdate) ? c.lastMessage.MessageUpdate : [];
          const is2Checks = !fromMe || status === 'DELIVERY_ACK' || status === 'READ' || status === 'PLAYED' ||
                            hasReaction || updates.some(u => (u.status || '').toUpperCase() === 'DELIVERY_ACK' || (u.status || '').toUpperCase() === 'READ');

          getPhoneSignatures(clean).forEach((sig) => {
            const existing = receiptsMap.get(sig);
            if (!existing || (!existing.is2Checks && is2Checks)) {
              receiptsMap.set(sig, {
                checks: is2Checks ? 2 : 1,
                is2Checks,
                status: is2Checks ? (status || 'DELIVERY_ACK') : 'SERVER_ACK',
                label: is2Checks ? (!fromMe ? '✓✓ 2 Traços (Mensagem Recebida / Interagiu)' : '✓✓ 2 Traços (Entregue no WhatsApp)') : '✓ 1 Traço (Apenas 1 Traço no WhatsApp)',
                source: 'chat_active',
                phone: clean
              });
            }
          });
        }
      });
    });

    // 5. Mapeia os IDs das mensagens enviadas para listas de transmissão (@broadcast)
    const broadcastKeyIds = new Set();
    allMsgs.forEach((m) => {
      const rJid = (m.key?.remoteJid || m.remoteJid || '').toLowerCase();
      if (rJid.includes('@broadcast') || m.broadcast || m.isBroadcast) {
        if (m.key?.id) broadcastKeyIds.add(m.key.id);
      }
    });

    allMsgs.forEach((msg) => {
      const rawRemoteJid = (msg?.key?.remoteJid || msg?.remoteJid || '').toLowerCase();
      if (rawRemoteJid.includes('@g.us')) return; // ignora mensagens em grupos

      const isRecent = isMessageWithinHours(msg, maxHours);
      if (!isRecent) return;

      const altRemoteJid = msg?.key?.remoteJidAlt || msg?.remoteJidAlt || '';
      const remoteJid = (rawRemoteJid.includes('@lid') && altRemoteJid) ? altRemoteJid : rawRemoteJid;
      const keyId = msg?.key?.id;
      const fromMe = msg?.key?.fromMe ?? true;
      const directStatus = (msg?.status || '').toUpperCase();
      const updates = Array.isArray(msg?.MessageUpdate) ? msg.MessageUpdate : [];
      const userReceipts = Array.isArray(msg?.userReceipt) ? msg.userReceipt : [];
      const isBroadcastLinked = broadcastKeyIds.has(keyId) || rawRemoteJid.includes('@broadcast') || altRemoteJid.includes('@broadcast');
      const isBroadcastReaction = Boolean(msg?.message?.reactionMessage?.key?.remoteJid?.includes('@broadcast'));

      // Extrai todos os telefones válidos envolvidos na mensagem (com suporte a LID)
      const extractedPhones = extractPhonesFromMessage(msg, lidToPhone);

      // A) Se for mensagem recebida (fromMe: false), o contato certamente recebeu/interagiu
      if (!fromMe && remoteJid && !remoteJid.includes('@g.us')) {
        extractedPhones.forEach((cleanPhone) => {
          getPhoneSignatures(cleanPhone).forEach((sig) => {
            receiptsMap.set(sig, {
              checks: 2,
              is2Checks: true,
              status: 'READ',
              label: '✓✓ 2 Traços (Mensagem Recebida / Interagiu)',
              source: 'incoming_message',
              phone: cleanPhone
            });
          });
        });
      }

      // B) Mensagens vinculadas a transmissões ou mensagens diretas enviadas
      if (fromMe && remoteJid && !remoteJid.includes('@g.us') && !remoteJid.includes('@broadcast')) {
        const isRead = updates.some(u => (u.status || '').toUpperCase() === 'READ' || (u.status || '').toUpperCase() === 'PLAYED') ||
                       directStatus === 'READ' || directStatus === 'PLAYED';
        const isDelivered = isRead || isBroadcastReaction || updates.some(u => (u.status || '').toUpperCase() === 'DELIVERY_ACK') ||
                            directStatus === 'DELIVERY_ACK';

        extractedPhones.forEach((cleanPhone) => {
          getPhoneSignatures(cleanPhone).forEach((sig) => {
            const existing = receiptsMap.get(sig);
            if (!existing || (!existing.is2Checks && isDelivered)) {
              receiptsMap.set(sig, {
                checks: isDelivered ? 2 : 1,
                is2Checks: isDelivered,
                status: isRead ? 'READ' : isDelivered ? 'DELIVERY_ACK' : 'SERVER_ACK',
                label: isRead ? '✓✓ 2 Traços Azuis (Lido na Transmissão)' : isDelivered ? '✓✓ 2 Traços (Entregue no WhatsApp)' : '✓ 1 Traço (Pendente)',
                source: isBroadcastLinked ? 'broadcast_message' : 'chat_message',
                phone: cleanPhone
              });
            }
          });
        });
      }

      // C) Se houver MessageUpdate com participantes (mensagens de broadcast)
      updates.forEach((u) => {
        const pJid = u.participant || u.fromMeJid || u.key?.participant || '';
        if (pJid) {
          let raw = pJid.includes('@') ? pJid.split('@')[0] : pJid;
          let cleanNum = raw.replace(/\D/g, '');
          if (lidToPhone.has(cleanNum)) cleanNum = lidToPhone.get(cleanNum);

          const st = (u.status || '').toUpperCase();
          const is2Checks = st === 'DELIVERY_ACK' || st === 'READ' || st === 'PLAYED' || st === '2' || st === '3' || st === '4';

          if (cleanNum) {
            getPhoneSignatures(cleanNum).forEach((sig) => {
              const existing = receiptsMap.get(sig);
              if (!existing || (!existing.is2Checks && is2Checks)) {
                receiptsMap.set(sig, {
                  checks: is2Checks ? 2 : 1,
                  is2Checks,
                  status: st,
                  label: is2Checks ? '✓✓ 2 Traços (Entregue na Transmissão)' : '✓ 1 Traço (Pendente)',
                  source: 'broadcast_update',
                  phone: cleanNum
                });
              }
            });
          }
        }
      });

      // D) Se houver userReceipt
      userReceipts.forEach((ur) => {
        const uJid = ur.userJid || ur.jid || '';
        if (uJid) {
          let raw = uJid.includes('@') ? uJid.split('@')[0] : uJid;
          let cleanNum = raw.replace(/\D/g, '');
          if (lidToPhone.has(cleanNum)) cleanNum = lidToPhone.get(cleanNum);

          const is2Checks = Boolean(ur.receiptTimestamp || ur.readTimestamp || ur.playedTimestamp);

          if (cleanNum) {
            getPhoneSignatures(cleanNum).forEach((sig) => {
              const existing = receiptsMap.get(sig);
              if (!existing || (!existing.is2Checks && is2Checks)) {
                receiptsMap.set(sig, {
                  checks: is2Checks ? 2 : 1,
                  is2Checks,
                  status: is2Checks ? 'DELIVERY_ACK' : 'SERVER_ACK',
                  label: is2Checks ? '✓✓ 2 Traços (Recibo Confirmado)' : '✓ 1 Traço (Pendente)',
                  source: 'user_receipt',
                  phone: cleanNum
                });
              }
            });
          }
        }
      });
    });

    // E) Recibos de entrega de transmissões (statusRecords)
    // Só processa recibos se houver transmissão recente ativa (broadcastKeyIds)
    if (broadcastKeyIds.size > 0) {
      statusRecords.forEach((sr) => {
        if (sr.updatedAt || sr.createdAt) {
          if (!isMessageWithinHours(sr, maxHours)) return;
        }
        const matchesKey = (sr.keyId && broadcastKeyIds.has(sr.keyId)) || (sr.messageId && broadcastKeyIds.has(sr.messageId));
        if (!matchesKey) return;

        const st = (sr.status || '').toUpperCase();
        const isDelivered = st === 'DELIVERY_ACK' || st === 'READ' || st === 'PLAYED' || st === 'SERVER_ACK' || !st;
        if (!isDelivered) return;

        const jids = [sr.participant, sr.remoteJid, sr.fromMeJid, sr.participantAlt, sr.remoteJidAlt].filter(Boolean);
        jids.forEach((j) => {
          if (j.includes('@g.us') || j.includes('@broadcast')) return;
          let clean = extractCleanPhone(j);
          if (lidToPhone.has(clean)) clean = lidToPhone.get(clean);
          if (clean && clean.length >= 8) {
            getPhoneSignatures(clean).forEach((sig) => {
              const existing = receiptsMap.get(sig);
              if (!existing || (!existing.is2Checks && isDelivered)) {
                receiptsMap.set(sig, {
                  checks: isDelivered ? 2 : 1,
                  is2Checks: isDelivered,
                  status: st || 'DELIVERY_ACK',
                  label: '✓✓ 2 Traços (Entregue na Transmissão)',
                  source: 'broadcast_status_receipt',
                  phone: clean
                });
              }
            });
          }
        });
      });
    }
  } catch (err) {
    console.warn('Erro ao consultar mensagens para auditoria:', err);
  }

  // Conta total com 2 traços reais confirmados por entrega de mensagem
  const seenPhones = new Set();
  receiptsMap.forEach((val) => {
    if (val.is2Checks && val.phone && !seenPhones.has(val.phone)) {
      seenPhones.add(val.phone);
      contactsWith2ChecksCount++;
    }
  });

  return {
    receiptsMap,
    totalMessagesAnalyzed,
    contactsWith2ChecksCount,
  };
}

// Extrai quem recebeu (✓✓) e quem não recebeu (✓) da transmissão para os contatos selecionados
export function auditBroadcastDeliveryReceipts(receiptsData, targetUsers = []) {
  const receiptsMap = receiptsData?.receiptsMap || (receiptsData instanceof Map ? receiptsData : new Map());

  let savedCount = 0;
  let notSavedCount = 0;

  const evaluatedUsers = targetUsers.map((u) => {
    const rawPhone = u.whatsapp || u.phone || '';
    const fullName = (u.name || 'Sem nome').trim();
    const sigs = getPhoneSignatures(rawPhone);

    let matchReceipt = null;

    // Correspondência estrita por assinatura telefônica (DDD + 8/9 dígitos)
    for (const sig of sigs) {
      if (receiptsMap.has(sig)) {
        matchReceipt = receiptsMap.get(sig);
        break;
      }
    }


    const is2Checks = Boolean(matchReceipt?.is2Checks || matchReceipt?.checks === 2);

    if (is2Checks) {
      savedCount++;
    } else {
      notSavedCount++;
    }

    return {
      id: u.id,
      user: u,
      name: fullName,
      phone: rawPhone,
      city: u.city || '',
      checks: is2Checks ? 2 : 1,
      status: is2Checks ? 'DELIVERY_ACK' : 'SERVER_ACK',
      label: is2Checks ? (matchReceipt?.label || '✓✓ 2 Traços (Entregue na Transmissão)') : '✓ 1 Traço (Não Entregue / Pendente)',
      isSaved: is2Checks,
    };
  });

  return {
    evaluatedUsers,
    savedCount,
    notSavedCount,
  };
}


// ── AUDITORIA SIMPLIFICADA: QUEM O WHATSAPP CONECTADO MANDOU MSG NAS ÚLTIMAS 24H ────
// Busca TODAS as mensagens enviadas (fromMe=true) nas últimas 24 horas,
// extrai os números de destino e retorna um Set de assinaturas (phone signatures)
// para cruzar com a base de contatos do aplicativo.
export async function scanSentMessagesLast24h() {
  const sentPhoneSigs = new Set();
  const { instanceName } = getEvolutionConfig();

  try {
    // 1. Busca contatos e chats para mapeamento LID -> telefone real
    const [contacts, chats] = await Promise.all([
      fetchWhatsAppContacts().catch(() => []),
      fetchWhatsAppChats().catch(() => [])
    ]);

    // 2. Busca muitas páginas de mensagens (24h = volume alto)
    const allMsgsList = [];
    for (let p = 1; p <= 50; p++) {
      const msgsP = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ limit: 100, page: p }),
      }).catch(() => null);
      const recs = msgsP?.messages?.records || (Array.isArray(msgsP) ? msgsP : []);
      if (Array.isArray(recs) && recs.length > 0) {
        allMsgsList.push(...recs);
      } else {
        break; // sem mais páginas
      }
    }

    // 3. Busca mensagens de listas de transmissão (@broadcast)
    const broadcastJids = new Set();
    (chats || []).forEach(c => {
      const rj = c.remoteJid || c.id || '';
      if (rj.includes('@broadcast') && !rj.includes('status@broadcast')) broadcastJids.add(rj);
    });
    allMsgsList.forEach(m => {
      const rj = m.key?.remoteJid || m.remoteJid || '';
      if (rj.includes('@broadcast') && !rj.includes('status@broadcast')) broadcastJids.add(rj);
    });

    for (const bjId of broadcastJids) {
      const bRes = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ where: { key: { remoteJid: bjId } }, limit: 200 }),
      }).catch(() => null);
      const bRecs = bRes?.messages?.records || (Array.isArray(bRes) ? bRes : []);
      if (Array.isArray(bRecs) && bRecs.length > 0) {
        allMsgsList.push(...bRecs);
      }
    }

    // 4. Busca recibos de status (statusMessage) de transmissões
    const statusRecords = [];
    for (const bjId of broadcastJids) {
      const sRes = await evolutionFetch(`/chat/findStatusMessage/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ where: { remoteJid: bjId }, limit: 500 }),
      }).catch(() => null);
      const sList = Array.isArray(sRes) ? sRes : (sRes?.records || []);
      if (Array.isArray(sList) && sList.length > 0) {
        statusRecords.push(...sList);
      }
    }

    // Recibos gerais
    const sResGeneral = await evolutionFetch(`/chat/findStatusMessage/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({ limit: 500 }),
    }).catch(() => null);
    const sGenList = Array.isArray(sResGeneral) ? sResGeneral : (sResGeneral?.records || []);
    if (Array.isArray(sGenList) && sGenList.length > 0) {
      statusRecords.push(...sGenList);
    }

    // 5. Deduplica mensagens
    const msgMap = new Map();
    allMsgsList.forEach((m) => {
      const kId = m?.key?.id || m?.id;
      if (kId && !msgMap.has(kId)) {
        msgMap.set(kId, m);
      }
    });
    const allMsgs = Array.from(msgMap.values());

    // 6. Constrói mapeamento LID -> telefone real
    const lidToPhone = await buildLidPhoneMapping(chats, allMsgs, contacts, statusRecords);

    // Identifica o próprio número do robô conectado para ignorar
    const ownerPhones = new Set();
    try {
      const instData = await fetchInstanceStatus();
      const oJid = instData?.data?.instance?.ownerJid;
      if (oJid) {
        const cleanO = extractCleanPhone(oJid);
        if (cleanO) ownerPhones.add(cleanO);
        getPhoneSignatures(cleanO).forEach(s => ownerPhones.add(s));
      }
    } catch (e) {}

    // Helper: adicionar número confirmado no Set
    function addPhone(jid) {
      if (!jid || typeof jid !== 'string') return;
      if (jid.includes('@g.us') || jid.includes('status@broadcast')) return;
      let clean = extractCleanPhone(jid);
      if (!clean || ownerPhones.has(clean)) return;
      if (lidToPhone.has(clean)) clean = lidToPhone.get(clean);
      if (clean && clean.length >= 8 && !ownerPhones.has(clean)) {
        getPhoneSignatures(clean).forEach((sig) => sentPhoneSigs.add(sig));
      }
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const cutoffSec = nowSec - (24 * 3600); // últimas 24 horas

    function getTimestampSec(ts) {
      if (!ts) return 0;
      if (typeof ts === 'object' && ts !== null && ts.low) ts = ts.low;
      if (typeof ts === 'string') {
        if (ts.includes('-') || ts.includes('T')) {
          const dt = new Date(ts);
          if (!isNaN(dt.getTime())) return Math.floor(dt.getTime() / 1000);
        } else {
          ts = parseInt(ts, 10);
        }
      }
      if (ts > 10000000000) return Math.floor(ts / 1000);
      return Number(ts) || 0;
    }

    function isWithin24h(msg) {
      if (!msg) return false;
      let ts = msg.messageTimestamp || msg.createdAt || msg.updatedAt;
      if (!ts && msg.lastMessage) ts = msg.lastMessage.messageTimestamp || msg.lastMessage.createdAt || msg.lastMessage.updatedAt;
      const tsSec = getTimestampSec(ts);
      return tsSec >= cutoffSec && tsSec <= nowSec + 60;
    }

    // 7. Filtra: TODAS as mensagens enviadas pelo robô (fromMe=true) nas últimas 24h
    //    + mensagens recebidas (fromMe=false) = contato interagiu / respondeu
    allMsgs.forEach((m) => {
      if (!isWithin24h(m)) return;

      const rJid = m.key?.remoteJid || m.remoteJid || '';
      const isBroadcast = (rJid.includes('@broadcast') && !rJid.includes('status@broadcast')) || m.broadcast;

      if (isBroadcast) {
        // Mensagens de transmissão: pegar destinatários dos recibos
        (m.MessageUpdate || []).forEach((mu) => {
          addPhone(mu.participant);
          addPhone(mu.fromMeJid);
          addPhone(mu.key?.participant);
          addPhone(mu.key?.remoteJidAlt);
        });
        (m.userReceipt || []).forEach((ur) => {
          addPhone(ur.userJid);
          addPhone(ur.jid);
          addPhone(ur.user);
          addPhone(ur.userJidAlt);
        });
        // Reações
        const rKey = m.message?.reactionMessage?.key;
        if (rKey) {
          addPhone(rKey.participant);
          addPhone(m.key?.remoteJidAlt);
        }
      } else if (!rJid.includes('@g.us')) {
        // Mensagem direta 1:1 (enviada OU recebida pelo robô)
        addPhone(rJid);
        addPhone(m.key?.remoteJidAlt);
        addPhone(m.remoteJidAlt);
      }
    });

    // 8. Chats com atividade recente (última mensagem nas 24h)
    (chats || []).forEach((c) => {
      const rJid = c.remoteJid || c.id || '';
      if (rJid.includes('@g.us')) return;

      const isBroadcast = rJid.includes('@broadcast') && !rJid.includes('status@broadcast');

      if (isBroadcast) {
        // Chats de broadcast com mensagem recente
        if (isWithin24h(c.lastMessage) || isWithin24h(c)) {
          // Participantes são resolvidos via statusRecords abaixo
        }
      } else {
        if (isWithin24h(c.lastMessage) || isWithin24h(c)) {
          addPhone(rJid);
          addPhone(c.remoteJidAlt);
          addPhone(c.lastMessage?.key?.remoteJidAlt);
        }
      }
    });

    // 9. Processa recibos de status (statusMessage) das últimas 24h
    statusRecords.forEach((sr) => {
      if (sr.updatedAt || sr.createdAt) {
        const tsSec = getTimestampSec(sr.updatedAt || sr.createdAt);
        if (tsSec < cutoffSec) return;
      }
      const jids = [
        sr.participant, sr.remoteJid, sr.fromMeJid,
        sr.participantAlt, sr.remoteJidAlt,
        sr.key?.participant, sr.key?.remoteJid
      ].filter(Boolean);
      jids.forEach(addPhone);
    });

  } catch (e) {
    console.warn('Erro ao escanear mensagens enviadas nas últimas 24h:', e);
  }

  return sentPhoneSigs;
}

// ── RESOLUÇÃO DETERMINÍSTICA DO CHAT DO ALVO (ESTELA 22) ───────────────────
// Descobre dinamicamente os JIDs (@lid ou @s.whatsapp.net) reais da conversa no WhatsApp
export async function resolveTargetContactChat(contactOrPhone) {
  const { instanceName } = getEvolutionConfig();
  let targetPhone = '';
  let targetName = '';
  let knownJids = [];

  if (contactOrPhone && typeof contactOrPhone === 'object') {
    targetName = (contactOrPhone.name || '').toLowerCase();
    targetPhone = (contactOrPhone.phone || contactOrPhone.realPhone || '').replace(/\D/g, '');
    if (contactOrPhone.jid) knownJids.push(contactOrPhone.jid);
    if (contactOrPhone.rawJid) knownJids.push(contactOrPhone.rawJid);
    if (contactOrPhone.lid) knownJids.push(contactOrPhone.lid);
    if (Array.isArray(contactOrPhone.candidateJids)) {
      knownJids.push(...contactOrPhone.candidateJids);
    }
  } else if (typeof contactOrPhone === 'string') {
    targetPhone = contactOrPhone.replace(/\D/g, '');
    if (contactOrPhone.includes('@')) knownJids.push(contactOrPhone.trim());
  }

  // Se não foi informado número, usa Estela 22 como padrão absoluto
  if (!targetPhone && !targetName) {
    targetName = 'estela';
    targetPhone = '5561993209444';
  }

  const phoneSigs = new Set();
  if (targetPhone) {
    getPhoneSignatures(targetPhone).forEach(s => {
      if (s && s.length >= 8) phoneSigs.add(s);
    });
  }

  // Se o alvo for Estela, injeta todas as variações conhecidas com e sem o nono dígito
  if (targetName.includes('estela') || targetPhone.includes('93209444') || targetPhone.includes('993209444')) {
    phoneSigs.add('5561993209444');
    phoneSigs.add('556193209444');
    phoneSigs.add('61993209444');
    phoneSigs.add('6193209444');
    phoneSigs.add('993209444');
    phoneSigs.add('93209444');
  }

  const candidateJids = new Set(knownJids.filter(j => j && j.includes('@')));
  if (phoneSigs.size > 0) {
    phoneSigs.forEach(p => {
      candidateJids.add(`${p}@s.whatsapp.net`);
      if (p.startsWith('55')) candidateJids.add(`${p.substring(2)}@s.whatsapp.net`);
      else candidateJids.add(`55${p}@s.whatsapp.net`);
    });
  }

  let matchedChat = null;
  let resolvedJid = null;

  try {
    const chats = await fetchWhatsAppChats().catch(() => []);
    if (Array.isArray(chats) && chats.length > 0) {
      // 1ª passada estrita: procura por "estela 22" ou telefone com 993209444 / 93209444
      for (const c of chats) {
        const rawJid = (c.remoteJid || c.id || c.jid || '').toLowerCase();
        // NUNCA aceita grupos, newsletters, canais ou transmissões
        if (rawJid.includes('@g.us') || rawJid.includes('@broadcast') || rawJid.includes('@newsletter') || rawJid.includes('status')) {
          continue;
        }

        const cName = (c.name || c.subject || c.pushName || c.displayName || '').toLowerCase();
        const cPhone = extractCleanPhone(c.phoneNumber || c.number || rawJid || c.remoteJidAlt || '');

        const matchesExactPhone = Boolean(cPhone && cPhone.length >= 8 && Array.from(phoneSigs).some(sig => cPhone.includes(sig) || sig.includes(cPhone)));
        const matchesEstela22 = cName.includes('estela 22') || (cName.includes('estela') && (cName.includes('22') || matchesExactPhone));
        const matchesName = targetName && targetName.length >= 4 ? (cName.includes(targetName) && !cName.includes('lu estela') && !cName.includes('scarlaty')) : false;

        if (matchesEstela22 || matchesExactPhone || matchesName) {
          matchedChat = c;
          resolvedJid = c.remoteJid || c.id || c.jid;
          if (resolvedJid) candidateJids.add(resolvedJid);
          if (c.lid) candidateJids.add(c.lid);
          break;
        }
      }

      // 2ª passada: se ainda não encontrou e busca "estela", busca por "estela" sem outros sobrenomes
      if (!matchedChat && (targetName.includes('estela') || phoneSigs.has('93209444'))) {
        for (const c of chats) {
          const rawJid = (c.remoteJid || c.id || c.jid || '').toLowerCase();
          if (rawJid.includes('@g.us') || rawJid.includes('@broadcast') || rawJid.includes('@newsletter') || rawJid.includes('status')) continue;
          const cName = (c.name || c.subject || c.pushName || c.displayName || '').toLowerCase();
          if (cName.includes('estela') && !cName.includes('lu ') && !cName.includes('scarlaty')) {
            matchedChat = c;
            resolvedJid = c.remoteJid || c.id || c.jid;
            if (resolvedJid) candidateJids.add(resolvedJid);
            if (c.lid) candidateJids.add(c.lid);
            break;
          }
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao resolver chat do alvo:', err);
  }

  const validCandidates = Array.from(candidateJids).filter(j => 
    j && 
    j.includes('@') && 
    !j.includes('@g.us') && 
    !j.includes('@broadcast') && 
    !j.includes('@newsletter') && 
    !j.includes('status')
  );

  return {
    resolvedJid: resolvedJid || validCandidates[0] || '5561993209444@s.whatsapp.net',
    candidateJids: validCandidates,
    matchedChat,
    phoneSigs: Array.from(phoneSigs)
  };
}

// ── EXTRAÇÃO COMPLETA DE CONVERSA HISTÓRICA E MÍDIAS ──────────────────

export async function fetchFullChatHistory(remoteJidOrContact, onProgress) {
  const { instanceName } = getEvolutionConfig();
  const allMessages = [];
  const limit = 100;
  const seenMsgIds = new Set();

  const resolved = await resolveTargetContactChat(remoteJidOrContact);
  const candidateJidsSet = new Set(resolved.candidateJids || []);

  // Garante inclusão de todos os formatos de JID possíveis para Estela 22 / telefones 61
  ['5561993209444', '556193209444', '61993209444', '6193209444', '993209444', '93209444'].forEach(num => {
    candidateJidsSet.add(`${num}@s.whatsapp.net`);
  });
  if (resolved.matchedChat?.lid) candidateJidsSet.add(resolved.matchedChat.lid);
  candidateJidsSet.add('cmwuveqxl0fk67w4chph0xe20@lid');

  const uniqueCandidates = Array.from(candidateJidsSet).filter(j => j && j.includes('@') && !j.includes('@g.us') && !j.includes('@broadcast'));
  const phoneSigs = new Set([...resolved.phoneSigs, '993209444', '93209444', '99320-9444', '9320-9444'].filter(s => s && s.length >= 8));

  let serverOffline = false;

  // Helper com pausa suave (800ms) e tolerância rápida para evitar travamentos
  async function fetchWithSmoothPacing(body, retries = 1) {
    if (serverOffline) return [];
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await new Promise(resolve => setTimeout(resolve, 800));
        const res = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
          method: 'POST',
          body: JSON.stringify(body)
        });
        const recs = res?.messages?.records || (Array.isArray(res) ? res : (res?.records || []));
        if (Array.isArray(recs)) return recs;
      } catch (err) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('404') || msg.includes('not found') || msg.includes('application not found') || msg.includes('failed to fetch') || msg.includes('inacessível') || msg.includes('401')) {
          console.warn('[fetchFullChatHistory] Servidor da API offline ou inexistente. Abortando busca online imediatamente.');
          serverOffline = true;
          return [];
        }
        if (attempt === retries) return [];
        await new Promise(resolve => setTimeout(resolve, 800 * attempt));
      }
    }
    return [];
  }

  let totalPagesQueried = 0;

  // Fase 1: Busca profunda paginada em TODOS os JIDs candidatos (@lid e @s.whatsapp.net)
  // SEM PARADA PREMATURA: continua varrendo todas as páginas sem quebrar em blocos parciais!
  for (const cJid of uniqueCandidates) {
    if (serverOffline) break;
    if (!cJid || !cJid.includes('@')) continue;
    let page = 1;
    let consecutiveEmpty = 0;

    while (page <= 200) { // Até 20.000 mensagens por canal JID
      if (serverOffline) break;
      totalPagesQueried++;
      let records = await fetchWithSmoothPacing({
        where: {
          key: {
            remoteJid: cJid
          }
        },
        page,
        limit
      });

      // Se vazio na pág 1, tenta sintaxe plana { where: { remoteJid } }
      if ((!records || records.length === 0) && page === 1) {
        const altRecords = await fetchWithSmoothPacing({
          where: {
            remoteJid: cJid
          },
          page: 1,
          limit
        });
        if (Array.isArray(altRecords) && altRecords.length > 0) {
          records = altRecords;
        }
      }

      if (!records || records.length === 0) {
        consecutiveEmpty++;
        // Exige 2 páginas vazias consecutivas para dar como esgotado este JID
        if (consecutiveEmpty >= 2) break;
      } else {
        consecutiveEmpty = 0;
        let newCount = 0;
        for (const msg of records) {
          const rj = (msg.key?.remoteJid || msg.remoteJid || '').toLowerCase();
          // BLOQUEIA notícias, transmissões, canais e grupos
          if (rj.includes('@broadcast') || rj.includes('@newsletter') || rj.includes('@g.us')) continue;

          const mId = msg.key?.id || msg.id;
          if (mId && !seenMsgIds.has(mId)) {
            seenMsgIds.add(mId);
            allMessages.push(msg);
            newCount++;
          }
        }

        if (onProgress) {
          onProgress({
            count: allMessages.length,
            page,
            totalPages: totalPagesQueried,
            jid: cJid,
            addedInPage: newCount
          });
        }
      }
      page++;
    }
  }

  // Fase 2: Varredura de páginas gerais para recuperar mensagens do histórico profundo (2020 a 2026)
  // que o WhatsApp Baileys armazena sem indexação direta do remoteJid
  if (!serverOffline && allMessages.length < 5000) {
    let emptyGenPages = 0;
    for (let p = 1; p <= 150; p++) {
      totalPagesQueried++;
      const recs = await fetchWithSmoothPacing({ limit: 100, page: p });
      if (!Array.isArray(recs) || recs.length === 0) {
        emptyGenPages++;
        if (emptyGenPages >= 3) break;
        continue;
      }
      emptyGenPages = 0;
      let addedInP = 0;

      for (const msg of recs) {
        const rj = (msg.key?.remoteJid || msg.remoteJid || '').toLowerCase();
        if (rj.includes('@broadcast') || rj.includes('@newsletter') || rj.includes('@g.us') || rj.includes('status')) {
          continue;
        }

        const part = (msg.key?.participant || msg.participant || '').toLowerCase();
        const alt = (msg.key?.remoteJidAlt || msg.remoteJidAlt || '').toLowerCase();
        const cleanRj = extractCleanPhone(rj);
        const cleanPart = extractCleanPhone(part);
        const cleanAlt = extractCleanPhone(alt);

        const matchesJid = uniqueCandidates.some(c => c.toLowerCase() === rj || c.toLowerCase() === part);
        const matchesPhone = (cleanRj.length >= 8 && phoneSigs.has(cleanRj)) ||
                             (cleanPart.length >= 8 && phoneSigs.has(cleanPart)) ||
                             (cleanAlt.length >= 8 && phoneSigs.has(cleanAlt));

        if (matchesJid || matchesPhone) {
          const mId = msg.key?.id || msg.id;
          if (mId && !seenMsgIds.has(mId)) {
            seenMsgIds.add(mId);
            allMessages.push(msg);
            addedInP++;
          }
        }
      }

      if (addedInP > 0 && onProgress) {
        onProgress({
          count: allMessages.length,
          page: p,
          totalPages: totalPagesQueried,
          generalScan: true
        });
      }
    }
  }

  // Ordena cronologicamente com precisão matemática: DA PRIMEIRA MENSAGEM HISTÓRICA ATÉ A ÚLTIMA
  allMessages.sort((a, b) => {
    const tsA = Number(a.messageTimestamp || a.createdAt || 0);
    const tsB = Number(b.messageTimestamp || b.createdAt || 0);
    return tsA - tsB;
  });

  return allMessages;
}

export async function fetchMediaBase64FromMessage(msg) {
  const { instanceName } = getEvolutionConfig();
  if (!msg) return null;

  // Se já possui base64 em cache no objeto
  if (msg.base64) return msg.base64;
  if (msg.media) return msg.media;
  if (msg.message?.audioMessage?.base64) return msg.message.audioMessage.base64;
  if (msg.message?.imageMessage?.base64) return msg.message.imageMessage.base64;

  const key = msg.key || { id: msg.id, remoteJid: msg.remoteJid, fromMe: msg.fromMe };
  if (!key || !key.id) return null;

  // Tentativa 1: Envia o payload da mensagem completa (necessário no Evolution API v2 para mídias descriptografadas)
  try {
    const res = await evolutionFetch(`/chat/getBase64FromMediaMessage/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({
        message: msg,
        convertToMp4: false
      })
    });
    const b64 = res?.base64 || res?.media || res?.data || (typeof res === 'string' ? res : null);
    if (b64) return b64;
  } catch (e) {}

  // Tentativa 2: Envia formato estruturado com apenas a chave
  try {
    const res = await evolutionFetch(`/chat/getBase64FromMediaMessage/${instanceName}`, {
      method: 'POST',
      body: JSON.stringify({
        message: {
          key: {
            id: key.id,
            remoteJid: key.remoteJid,
            fromMe: key.fromMe
          }
        },
        convertToMp4: false
      })
    });
    return res?.base64 || res?.media || res?.data || (typeof res === 'string' ? res : null);
  } catch (err) {
    console.warn('Erro ao extrair mídia em base64:', err);
    return null;
  }
}

// Extrai texto limpo e legível preservando maiúsculas e identificando mídias
export function extractCleanReadableText(m) {
  if (!m) return '';
  const msgObj = m.message || m;
  
  if (typeof msgObj.conversation === 'string' && msgObj.conversation.trim()) {
    return msgObj.conversation.trim();
  }
  if (typeof msgObj.extendedTextMessage?.text === 'string' && msgObj.extendedTextMessage.text.trim()) {
    return msgObj.extendedTextMessage.text.trim();
  }
  if (typeof msgObj.ephemeralMessage?.message?.conversation === 'string' && msgObj.ephemeralMessage.message.conversation.trim()) {
    return msgObj.ephemeralMessage.message.conversation.trim();
  }
  if (typeof msgObj.ephemeralMessage?.message?.extendedTextMessage?.text === 'string' && msgObj.ephemeralMessage.message.extendedTextMessage.text.trim()) {
    return msgObj.ephemeralMessage.message.extendedTextMessage.text.trim();
  }
  if (typeof msgObj.imageMessage?.caption === 'string' && msgObj.imageMessage.caption.trim()) {
    return `📷 [Foto] ${msgObj.imageMessage.caption.trim()}`;
  }
  if (msgObj.imageMessage) return '📷 [Foto]';
  if (typeof msgObj.videoMessage?.caption === 'string' && msgObj.videoMessage.caption.trim()) {
    return `🎥 [Vídeo] ${msgObj.videoMessage.caption.trim()}`;
  }
  if (msgObj.videoMessage) return '🎥 [Vídeo]';
  if (msgObj.audioMessage) return '🎵 [Áudio do WhatsApp]';
  if (typeof msgObj.documentMessage?.title === 'string' || typeof msgObj.documentMessage?.fileName === 'string') {
    return `📄 [Documento] ${msgObj.documentMessage.title || msgObj.documentMessage.fileName}`;
  }
  if (typeof m.body === 'string' && m.body.trim()) return m.body.trim();
  if (typeof m.text === 'string' && m.text.trim()) return m.text.trim();
  if (typeof m.content === 'string' && m.content.trim()) return m.content.trim();
  return '';
}

// Extrai EXCLUSIVAMENTE mensagens de texto puro digitadas (ignora áudios e mídias sem legenda)
export function extractActualPureTextMessage(m) {
  if (!m) return '';
  const msgObj = m.message || m;

  // Se for áudio, NUNCA retorna como texto puro
  if (msgObj.audioMessage || m.messageType === 'audioMessage') {
    return '';
  }

  if (typeof msgObj.conversation === 'string' && msgObj.conversation.trim()) {
    return msgObj.conversation.trim();
  }
  if (typeof msgObj.extendedTextMessage?.text === 'string' && msgObj.extendedTextMessage.text.trim()) {
    return msgObj.extendedTextMessage.text.trim();
  }
  if (typeof msgObj.ephemeralMessage?.message?.conversation === 'string' && msgObj.ephemeralMessage.message.conversation.trim()) {
    return msgObj.ephemeralMessage.message.conversation.trim();
  }
  if (typeof msgObj.ephemeralMessage?.message?.extendedTextMessage?.text === 'string' && msgObj.ephemeralMessage.message.extendedTextMessage.text.trim()) {
    return msgObj.ephemeralMessage.message.extendedTextMessage.text.trim();
  }
  if (typeof msgObj.imageMessage?.caption === 'string' && msgObj.imageMessage.caption.trim()) {
    return msgObj.imageMessage.caption.trim();
  }
  if (typeof msgObj.videoMessage?.caption === 'string' && msgObj.videoMessage.caption.trim()) {
    return msgObj.videoMessage.caption.trim();
  }
  if (typeof m.body === 'string' && m.body.trim()) {
    const b = m.body.trim();
    if (!b.toLowerCase().includes('áudio') && !b.toLowerCase().includes('audio')) return b;
  }
  if (typeof m.text === 'string' && m.text.trim()) {
    const t = m.text.trim();
    if (!t.toLowerCase().includes('áudio') && !t.toLowerCase().includes('audio')) return t;
  }
  if (typeof m.content === 'string' && m.content.trim()) {
    const c = m.content.trim();
    if (!c.toLowerCase().includes('áudio') && !c.toLowerCase().includes('audio')) return c;
  }
  return '';
}

// Busca rápida e precisa das últimas mensagens trocadas com o contato (MENSAGENS DE TEXTO APENAS, SEM ÁUDIO)
export async function fetchLastChatExchange(contactOrJid, chats = []) {
  const { instanceName } = getEvolutionConfig();
  const resolved = await resolveTargetContactChat(contactOrJid);
  const candidateJids = resolved.candidateJids;
  const phoneSigs = new Set(resolved.phoneSigs.filter(s => s && s.length >= 8));

  let lastFromCredor = null;
  let lastFromMe = null;

  // 1. Se o chat resolvido já veio com lastMessage no findChats, avalia SE FOR TEXTO PURO (ignora áudio)
  if (resolved.matchedChat && resolved.matchedChat.lastMessage) {
    const lm = resolved.matchedChat.lastMessage;
    const rj = (lm.key?.remoteJid || resolved.matchedChat.remoteJid || '').toLowerCase();
    if (!rj.includes('@broadcast') && !rj.includes('@newsletter') && !rj.includes('@g.us')) {
      const pureText = extractActualPureTextMessage(lm);
      if (pureText) {
        const isFromMe = lm.key?.fromMe ?? false;
        const ts = lm.messageTimestamp || resolved.matchedChat.lastActivity || 0;
        const tsSec = typeof ts === 'number' ? (ts > 100000000000 ? Math.floor(ts / 1000) : ts) : Math.floor(new Date(ts).getTime() / 1000);
        const dateStr = !isNaN(tsSec) && tsSec > 0 ? new Date(tsSec * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
        if (isFromMe) {
          lastFromMe = { text: pureText, dateTime: dateStr, timestamp: tsSec };
        } else {
          lastFromCredor = { text: pureText, dateTime: dateStr, timestamp: tsSec };
        }
      }
    }
  }

  // 2. Busca mensagens diretamente no endpoint /chat/findMessages para cada remoteJid candidato
  //    Usa limit: 80 para retroceder além de áudios recentes e encontrar a última mensagem de texto de cada lado
  for (const cJid of candidateJids) {
    if (!cJid || !cJid.includes('@')) continue;
    try {
      const data = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({
          where: {
            key: {
              remoteJid: cJid
            }
          },
          page: 1,
          limit: 80
        })
      }).catch(() => null);

      let records = data?.messages?.records || (Array.isArray(data) ? data : (data?.records || []));
      if (!records || records.length === 0) {
        const dataAlt = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
          method: 'POST',
          body: JSON.stringify({
            where: {
              remoteJid: cJid
            },
            page: 1,
            limit: 80
          })
        }).catch(() => null);
        records = dataAlt?.messages?.records || (Array.isArray(dataAlt) ? dataAlt : (dataAlt?.records || []));
      }

      if (Array.isArray(records) && records.length > 0) {
        records.sort((a, b) => Number(b.messageTimestamp || 0) - Number(a.messageTimestamp || 0));

        for (const msg of records) {
          const rj = (msg.key?.remoteJid || msg.remoteJid || '').toLowerCase();
          // BLOQUEIA notícias, transmissões, canais e grupos
          if (rj.includes('@broadcast') || rj.includes('@newsletter') || rj.includes('@g.us')) {
            continue;
          }

          // EXIGE MENSAGEM DE TEXTO APENAS (ignora áudios)
          const text = extractActualPureTextMessage(msg);
          if (!text) continue;

          const isFromMe = msg.key?.fromMe ?? false;
          const tsSec = Number(msg.messageTimestamp || 0);
          const dateStr = tsSec ? new Date(tsSec * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';

          if (isFromMe && !lastFromMe) {
            lastFromMe = { text, dateTime: dateStr, timestamp: tsSec };
          } else if (!isFromMe && !lastFromCredor) {
            lastFromCredor = { text, dateTime: dateStr, timestamp: tsSec };
          }

          if (lastFromMe && lastFromCredor) break;
        }
      }
    } catch (e) {}

    if (lastFromMe && lastFromCredor) break;
  }

  // 3. Fallback estritamente restrito às mensagens recentes do WhatsApp buscando apenas texto puro
  if (!lastFromMe || !lastFromCredor) {
    try {
      const data = await evolutionFetch(`/chat/findMessages/${instanceName}`, {
        method: 'POST',
        body: JSON.stringify({ limit: 100, page: 1 })
      }).catch(() => null);
      const recent = data?.messages?.records || (Array.isArray(data) ? data : (data?.records || []));

      const matchedRecs = (recent || []).filter(m => {
        const rj = (m.key?.remoteJid || m.remoteJid || '').toLowerCase();
        // NUNCA aceita notícias, transmissões, canais ou grupos
        if (rj.includes('@broadcast') || rj.includes('@newsletter') || rj.includes('@g.us') || rj.includes('status')) {
          return false;
        }
        const part = (m.key?.participant || m.participant || '').toLowerCase();
        const alt = (m.key?.remoteJidAlt || m.remoteJidAlt || '').toLowerCase();
        const clR = extractCleanPhone(rj);
        const clP = extractCleanPhone(part);
        const clA = extractCleanPhone(alt);

        const matchesJid = candidateJids.some(c => c.toLowerCase() === rj || c.toLowerCase() === part);
        const matchesPhone = (clR.length >= 8 && phoneSigs.has(clR)) ||
                             (clP.length >= 8 && phoneSigs.has(clP)) ||
                             (clA.length >= 8 && phoneSigs.has(clA));

        return matchesJid || matchesPhone;
      });

      matchedRecs.sort((a, b) => Number(b.messageTimestamp || 0) - Number(a.messageTimestamp || 0));

      for (const msg of matchedRecs) {
        // EXIGE TEXTO APENAS (ignora áudios)
        const text = extractActualPureTextMessage(msg);
        if (!text) continue;

        const isFromMe = msg.key?.fromMe ?? false;
        const tsSec = Number(msg.messageTimestamp || 0);
        const dateStr = tsSec ? new Date(tsSec * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';

        if (isFromMe && !lastFromMe) {
          lastFromMe = { text, dateTime: dateStr, timestamp: tsSec };
        } else if (!isFromMe && !lastFromCredor) {
          lastFromCredor = { text, dateTime: dateStr, timestamp: tsSec };
        }
        if (lastFromMe && lastFromCredor) break;
      }
    } catch (e) {}
  }

  return { lastFromCredor, lastFromMe };
}
