'use client';

import React, { useState, useEffect, useRef, useCallback, use, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Send, 
  Image as ImageIcon, 
  Phone, 
  MessageCircle,
  Calendar, 
  CircleDollarSign, 
  TrendingUp, 
  CheckCircle,
  Loader2,
  Lock,
  X,
  MessageSquare,
  Plus,
  Check,
  Bell,
} from 'lucide-react';
import { getChatRoomDetails, sendMessageAction } from '@/app/actions/chat';
import { getCurrentUserAction } from '@/app/actions/auth';
import { updateOrderPriceAction } from '@/app/actions/orders';
import { Button } from '@/components/ui/button';
import AppointmentModal from '@/components/chat/AppointmentModal';

interface MessageItem {
  id: string;
  senderId: string;
  senderName: string;
  type: 'texto' | 'imagem' | 'sistema';
  content: string;
  createdAt: Date | string;
  isMe: boolean;
  status?: 'sending' | 'sent' | 'read';
}

interface InterlocutorDetails {
  name: string;
  role: string;
  phone: string;
  hasWhatsapp: boolean;
  contactReleased: boolean;
  email: string;
  avatar: string;
}

interface ChatRoomDetails {
  orderId: string;
  serviceType: string;
  status: 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDO' | 'CANCELADO';
  agreedPrice: string;
  scheduledAt: string;
  interlocutor: InterlocutorDetails;
  myRole: 'client' | 'professional';
  clientName: string;
  professionalName: string;
}

interface AppointmentData {
  id: string;
  scheduledAt: string;
  status: string;
}

// ─── Store externa para permissão de notificações (SSR-safe, sem hydration mismatch) ──
const notifyListeners = new Set<() => void>();
function notifyPermissionChanged() {
  notifyListeners.forEach((cb) => cb());
}
function subscribeNotification(callback: () => void) {
  notifyListeners.add(callback);
  return () => {
    notifyListeners.delete(callback);
  };
}
function getNotificationSnapshot(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}
function getServerNotificationSnapshot(): NotificationPermission | 'unsupported' {
  return 'default';
}

export default function ChatRoomPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = use(params);
  const router = useRouter();

  const [details, setDetails] = useState<ChatRoomDetails | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLoading, setUserLoading] = useState(true);
  const [isLogged, setIsLogged] = useState(false);
  
  const [textInput, setTextInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Lightbox Modal para fotos
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // "+" actions menu
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  // Agendamento
  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false);
  const [suggestedAt, setSuggestedAt] = useState<string | null>(null);
  const [existingAppointment, setExistingAppointment] = useState<AppointmentData | null>(null);

  // Preço
  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [priceInput, setPriceInput] = useState('');
  const [priceSubmitting, setPriceSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Controle de concorrência e sobreposição do polling
  const pollingInFlightRef = useRef<boolean>(false);
  const pollingRequestIdRef = useRef<number>(0);
  const pollingAbortRef = useRef<AbortController | null>(null);

  // Controle de envios em andamento (para evitar duplicar mensagens com polling)
  const sendingCountRef = useRef<number>(0);
  // Timestamp do término do último envio (para descartar consultas iniciadas antes)
  const lastSendCompletedAtRef = useRef<number>(0);

  // Fila de envios otimistas locais ativos para reconciliação com SSE sem duplicar bolhas
  const pendingSendsRef = useRef<{ tempId: string; type: 'texto' | 'imagem' }[]>([]);

  // Controle de notificações de mensagens recebidas (por ID, evitando duplicatas e histórico)
  const notifiedMsgIdsRef = useRef<Set<string>>(new Set());
  const initialHistoryLoadedRef = useRef<boolean>(false);

  // Reinicia o controle de envios e notificações ao trocar de pedido
  useEffect(() => {
    notifiedMsgIdsRef.current = new Set();
    initialHistoryLoadedRef.current = false;
    pendingSendsRef.current = [];
  }, [orderId]);

  // Função segura para disparar notificação única
  const notifyIncomingMessage = useCallback((msg: { id: string; senderName?: string; type?: string; content?: string; isMe?: boolean }) => {
    if (!msg || msg.isMe) return;
    if (notifiedMsgIdsRef.current.has(msg.id)) return;
    notifiedMsgIdsRef.current.add(msg.id);

    if (typeof window === 'undefined' || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return;
    }

    try {
      const body = msg.type === 'imagem'
        ? '📷 Imagem enviada'
        : (msg.content || '').substring(0, 80);
      new Notification(`Nova mensagem — ${msg.senderName || 'ClickServiço'}`, {
        body,
        icon: '/imgs/misc/logo.png',
      });
    } catch (err) {
      console.error('Falha ao exibir notificação:', err);
    }
  }, []);

  // Permissão de notificação do browser sincronizada via external store (elimina hydration mismatch)
  const notificationPermission = useSyncExternalStore(
    subscribeNotification,
    getNotificationSnapshot,
    getServerNotificationSnapshot
  );

  useEffect(() => {
    return () => {
      pollingAbortRef.current?.abort();
    };
  }, []);

  const handleRequestNotification = async () => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      alert('Seu navegador não possui suporte a notificações de desktop.');
      return;
    }
    if (Notification.permission === 'denied') {
      alert('As notificações estão bloqueadas nas configurações do seu navegador. Clique no ícone de cadeado/permissões na barra de endereço para permitir.');
      return;
    }
    if (Notification.permission === 'granted') {
      alert('As notificações já estão ativadas para este chat.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      notifyPermissionChanged();
      if (perm === 'granted') {
        new Notification('Notificações ativadas!', {
          body: 'Você será avisado quando receber novas mensagens neste chat.',
          icon: '/imgs/misc/logo.png',
        });
      }
    } catch (err) {
      console.error('Erro ao solicitar permissão de notificação:', err);
    }
  };

  const formatBRLMask = (value: string) => {
    const cleanValue = value.replace(/\D/g, '');
    if (!cleanValue) return 'R$ 0,00';
    const numberValue = parseFloat(cleanValue) / 100;
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(numberValue);
  };

  const getNumericPrice = (formattedPrice: string) => {
    const clean = formattedPrice.replace(/[^\d]/g, '');
    return parseFloat(clean) / 100;
  };

  const scrollToBottom = useCallback((behavior: 'smooth' | 'instant' = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  }, []);

  // Fecha o menu de ações ao clicar fora
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setActionMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);


  // Verifica a sessão do usuário
  useEffect(() => {
    async function checkAuth() {
      setUserLoading(true);
      const user = await getCurrentUserAction();
      if (!user) {
        setIsLogged(false);
        router.push(`/login?callbackUrl=/chat/${orderId}`);
        setUserLoading(false);
        return;
      }
      setIsLogged(true);
      setUserLoading(false);
    }
    checkAuth();
  }, [router, orderId]);

  // Carrega os detalhes do chat/pedido
  const loadDetails = useCallback(async () => {
    try {
      const roomDetails = await getChatRoomDetails(orderId);
      setDetails(roomDetails as ChatRoomDetails);
    } catch (err: unknown) {
      console.error('Erro ao carregar detalhes do chat:', err);
      alert(err instanceof Error ? err.message : 'Erro ao carregar a conversa');
      router.push('/chats');
    }
  }, [orderId, router]);

  // Carrega as mensagens e dados de agendamento
  const loadMessages = useCallback(async (isInitial = false, isPriority = false) => {
    // Evita requisições sobrepostas durante o polling contínuo (requisições prioritárias podem prosseguir)
    if (pollingInFlightRef.current && !isInitial && !isPriority) return;
    pollingInFlightRef.current = true;

    // Aborta requisição de polling anterior se ainda estiver aberta
    if (pollingAbortRef.current) {
      pollingAbortRef.current.abort();
    }
    const abortController = new AbortController();
    pollingAbortRef.current = abortController;
    const currentRequestId = ++pollingRequestIdRef.current;
    const requestStartedAt = Date.now();

    // Timeout de 8s no fetch para evitar travamentos de rede
    const timeoutId = setTimeout(() => {
      abortController.abort();
    }, 8000);

    try {
      const res = await fetch(`/api/chat/${orderId}/messages`, {
        signal: abortController.signal,
      });
      if (!res.ok) throw new Error('Falha ao consultar mensagens');
      const data = await res.json();

      // 1. Descarta se uma consulta mais nova foi disparada
      if (currentRequestId < pollingRequestIdRef.current) return;

      // 2. Descarta consultas iniciadas antes do fim de algum envio (para não sumir mensagem recém-enviada)
      if (requestStartedAt < lastSendCompletedAtRef.current) return;

      const serverMsgs: MessageItem[] = data.messages || [];

      // 3. Se houver envio em andamento (qualquer envio simultâneo), NÃO aplica a lista de mensagens do polling
      // para não duplicar com mensagens otimistas locais
      if (sendingCountRef.current === 0) {
        setMessages(serverMsgs);
      }

      // 4. Controle de notificação fora do updater do React (evita duplo disparo e histórico inicial)
      if (!initialHistoryLoadedRef.current) {
        // Primeira carga com sucesso: marca histórico inteiro como visto para não notificar mensagens antigas
        serverMsgs.forEach((m) => {
          notifiedMsgIdsRef.current.add(m.id);
        });
        initialHistoryLoadedRef.current = true;
      } else {
        // Polling subsequente: notifica novas mensagens do outro participante que ainda não foram notificadas
        serverMsgs.forEach((m) => {
          if (!m.isMe && !notifiedMsgIdsRef.current.has(m.id)) {
            notifyIncomingMessage(m);
          }
        });
      }

      // Atualiza o status e preço do pedido se mudou na polling
      setDetails(prev => {
        if (!prev) return prev;
        const nextStatus = data.orderStatus ?? prev.status;
        const nextPrice = data.agreedPrice ?? prev.agreedPrice;
        if (prev.status === nextStatus && prev.agreedPrice === nextPrice) return prev;
        return { ...prev, status: nextStatus, agreedPrice: nextPrice };
      });

      // Atualiza dados de agendamento vindos da API
      if (data.suggestedAt !== undefined) setSuggestedAt(data.suggestedAt);
      if (data.appointment !== undefined) setExistingAppointment(data.appointment);

      if (isInitial) {
        setTimeout(() => scrollToBottom('instant'), 100);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        // Se a requisição foi cancelada por ter sido substituída por outra mais nova, ignora
        if (currentRequestId < pollingRequestIdRef.current) {
          return;
        }
        // Timeout ou abort da própria requisição mais nova: registra aviso e prossegue para liberar o loading
        console.warn('Timeout na requisição de mensagens do chat');
      } else {
        console.error('Erro no polling do chat:', err);
      }
    } finally {
      clearTimeout(timeoutId);
      // A requisição mais nova sempre encerra o loading (seja inicial ou não) e libera o controle
      if (currentRequestId === pollingRequestIdRef.current) {
        pollingInFlightRef.current = false;
        setLoading(false);
      }
    }
  }, [orderId, scrollToBottom, notifyIncomingMessage]);

  // Polling automático periódico (fallback robusto para garantir sincronização entre usuários)
  useEffect(() => {
    if (!isLogged) return;
    const interval = setInterval(() => {
      loadMessages();
    }, 3000);
    return () => clearInterval(interval);
  }, [isLogged, loadMessages]);

  useEffect(() => {
    if (!isLogged) return;

    const init = async () => {
      await loadDetails();
      await loadMessages(true, true);
    };

    void init();
  }, [isLogged, orderId, loadDetails, loadMessages]);

  // Subscrever ao SSE em tempo real
  useEffect(() => {
    if (!isLogged) return;

    const eventSource = new EventSource('/api/sse');

    eventSource.addEventListener('message', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (data.orderId === orderId && data.message && data.message.id) {
          const msg = data.message as MessageItem;

          // Notificação imediata para mensagens de outro participante (se histórico inicial já foi carregado)
          if (!msg.isMe && initialHistoryLoadedRef.current) {
            notifyIncomingMessage(msg);
          }

          let replaceTempId: string | null = null;
          if (msg.isMe) {
            const pendingIdx = pendingSendsRef.current.findIndex(p => p.type === msg.type);
            if (pendingIdx !== -1) {
              replaceTempId = pendingSendsRef.current[pendingIdx].tempId;
              pendingSendsRef.current.splice(pendingIdx, 1);
            }
          }

          setMessages(prev => {
            if (prev.some(m => m.id === msg.id)) return prev;
            if (replaceTempId) {
              return prev.map(m => m.id === replaceTempId ? { ...msg, status: 'sent' as const } : m);
            }
            return [...prev, msg];
          });

          setTimeout(() => scrollToBottom('smooth'), 50);
        }
      } catch (err) {
        console.error('Erro ao processar mensagem via SSE:', err);
      }
    });

    eventSource.addEventListener('order', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (data.orderId === orderId) {
          loadDetails();
          loadMessages(false, true);
        }
      } catch (err) {
        console.error('Erro ao processar atualização de pedido via SSE:', err);
      }
    });

    eventSource.addEventListener('appointment', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (data.orderId === orderId) {
          loadMessages(false, true);
        }
      } catch (err) {
        console.error('Erro ao processar agendamento via SSE:', err);
      }
    });

    return () => {
      eventSource.close();
    };
  }, [isLogged, orderId, loadDetails, loadMessages, scrollToBottom, notifyIncomingMessage]);

  // Auto-scroll sempre que novas mensagens chegarem
  useEffect(() => {
    if (messages.length > 0) {
      scrollToBottom('smooth');
    }
  }, [messages.length, scrollToBottom]);

  // Trata envio de texto com atualização otimista instantânea
  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || sending) return;

    const content = textInput.trim();
    setTextInput('');
    setSending(true);
    sendingCountRef.current += 1;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    pendingSendsRef.current.push({ tempId, type: 'texto' });

    const optimisticMsg: MessageItem = {
      id: tempId,
      senderId: 'me',
      senderName: 'Você',
      type: 'texto',
      content,
      createdAt: new Date(),
      isMe: true,
      status: 'sending',
    };

    setMessages(prev => [...prev, optimisticMsg]);
    setTimeout(() => scrollToBottom('smooth'), 50);

    try {
      const newMsg = await sendMessageAction(orderId, 'texto', content);
      lastSendCompletedAtRef.current = Date.now();
      pendingSendsRef.current = pendingSendsRef.current.filter(p => p.tempId !== tempId);
      setMessages(prev => {
        // Se a mensagem temporária ainda existir (SSE ainda não a substituiu), substitui agora
        const hasTemp = prev.some(m => m.id === tempId);
        let next: MessageItem[];
        if (hasTemp) {
          next = prev.map(m => m.id === tempId ? { ...(newMsg as MessageItem), status: 'sent' as const } : m);
        } else {
          // Se o SSE já substituiu, garante que a mensagem real está na lista
          next = prev.some(m => m.id === newMsg.id)
            ? prev
            : [...prev, { ...(newMsg as MessageItem), status: 'sent' as const }];
        }
        // Deduplica estritamente por ID sem perder mensagens
        const seen = new Set<string>();
        return next.filter(m => {
          if (seen.has(m.id)) return false;
          seen.add(m.id);
          return true;
        });
      });
      setTimeout(() => scrollToBottom('smooth'), 50);
    } catch (err: unknown) {
      pendingSendsRef.current = pendingSendsRef.current.filter(p => p.tempId !== tempId);
      alert(err instanceof Error ? err.message : 'Erro ao enviar mensagem');
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setTextInput(content);
    } finally {
      sendingCountRef.current = Math.max(0, sendingCountRef.current - 1);
      setSending(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      if (sendingCountRef.current === 0) {
        loadMessages(false, true);
      }
    }
  };

  // Trata envio de imagem
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || uploading) return;

    setUploading(true);
    sendingCountRef.current += 1;
    setActionMenuOpen(false);

    const tempId = `temp-img-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    pendingSendsRef.current.push({ tempId, type: 'imagem' });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('orderId', orderId);

    try {
      const uploadRes = await fetch('/api/chat/upload', {
        method: 'POST',
        body: formData,
      });

      if (!uploadRes.ok) {
        const errData = await uploadRes.json();
        throw new Error(errData.error || 'Erro ao carregar arquivo no servidor');
      }

      const uploadData = await uploadRes.json();
      const newMsg = await sendMessageAction(orderId, 'imagem', uploadData.url);
      lastSendCompletedAtRef.current = Date.now();
      pendingSendsRef.current = pendingSendsRef.current.filter(p => p.tempId !== tempId);
      setMessages(prev => {
        const hasTemp = prev.some(m => m.id === tempId);
        let next: MessageItem[];
        if (hasTemp) {
          next = prev.map(m => m.id === tempId ? { ...(newMsg as MessageItem), status: 'sent' as const } : m);
        } else {
          next = prev.some(m => m.id === newMsg.id)
            ? prev
            : [...prev, { ...(newMsg as MessageItem), status: 'sent' as const }];
        }
        const seen = new Set<string>();
        return next.filter(m => {
          if (seen.has(m.id)) return false;
          seen.add(m.id);
          return true;
        });
      });
      setTimeout(() => scrollToBottom('smooth'), 50);
    } catch (err: unknown) {
      pendingSendsRef.current = pendingSendsRef.current.filter(p => p.tempId !== tempId);
      setMessages(prev => prev.filter(m => m.id !== tempId));
      alert(err instanceof Error ? err.message : 'Falha ao processar imagem');
    } finally {
      sendingCountRef.current = Math.max(0, sendingCountRef.current - 1);
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (sendingCountRef.current === 0) {
        loadMessages(false, true);
      }
    }
  };

  const formatMsgTime = (dateInput: Date | string) => {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  if (userLoading) {
    return (
      <div className="min-h-screen bg-[#fefccf]/20 flex flex-col items-center justify-center font-sans">
        <Loader2 className="animate-spin text-[#103569] mb-4" size={40} />
        <p className="text-[#103569] font-bold">Verificando credenciais...</p>
      </div>
    );
  }

  if (!isLogged) return null;

  if (loading || !details) {
    return (
      <div className="min-h-screen bg-[#fefccf]/20 flex flex-col items-center justify-center font-sans">
        <Loader2 className="animate-spin text-[#103569] mb-4" size={40} />
        <p className="text-[#103569] font-bold">Carregando sala de chat segura...</p>
      </div>
    );
  }

  const isCompleted = details.status === 'CONCLUIDO';
  const isProfessional = details.myRole === 'professional';

  return (
    <div className="h-screen bg-[#fefccf]/10 flex flex-col font-sans relative overflow-hidden">
      
      {/* Appointment Modal */}
      {appointmentModalOpen && (
        <AppointmentModal
          orderId={orderId}
          serviceType={details.serviceType}
          clientName={details.clientName}
          suggestedAt={suggestedAt}
          existingAppointment={existingAppointment}
          onClose={() => setAppointmentModalOpen(false)}
          onSuccess={() => loadMessages(false, true)}
        />
      )}

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div className="fixed inset-0 bg-black/95 z-150 flex items-center justify-center animate-in fade-in duration-300">
          <button 
            onClick={() => setLightboxImage(null)}
            className="absolute top-6 right-6 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 p-3 rounded-full transition-all border-none cursor-pointer"
          >
            <X size={24} />
          </button>
          <Image 
            src={lightboxImage} 
            alt="Visualização aproximada" 
            width={1200}
            height={900}
            unoptimized
            className="w-auto h-auto max-w-[90%] max-h-[85%] object-contain rounded-xl shadow-2xl border border-white/10 animate-in zoom-in duration-200"
          />
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-[#103569] text-white shadow-md border-b border-white/10 shrink-0">
        <div className="max-w-250 mx-auto px-4 py-2.5 md:py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-4">
          
          {/* Back & Interlocutor Info */}
          <div className="flex items-center gap-2.5 min-w-0 md:shrink-0">
            <button 
              onClick={() => {
                if (details.myRole === 'professional') {
                  router.push('/dashboard/profissional/pedidos');
                } else {
                  router.push('/chats');
                }
              }}
              className="text-white hover:text-[#f7941d] transition-colors bg-transparent border-none cursor-pointer p-1.5 rounded-lg hover:bg-white/10 shrink-0"
              title="Voltar"
            >
              <ArrowLeft size={18} />
            </button>

            <div className="w-9 h-9 rounded-full bg-[#f7941d] text-white font-black text-sm flex items-center justify-center shadow-sm border border-white/20 shrink-0 uppercase">
              {details.interlocutor.name.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0">
              <h3 className="font-bold text-sm leading-tight truncate md:whitespace-normal md:overflow-visible md:text-clip">
                {details.interlocutor.name}
              </h3>
              <p className="text-[11px] text-white/70 font-medium leading-tight truncate md:whitespace-normal md:overflow-visible md:text-clip mt-0.5">
                <span className="text-white/90 font-semibold">{details.interlocutor.role}</span>
                {' · '}
                <span className="text-[#fddfa2] font-semibold">{details.serviceType}</span>
                {' · '}
                <span className="text-white/50">#{details.orderId.substring(0, 8)}</span>
              </p>
            </div>
          </div>

          {/* Quick Order Info Tags */}
          <div className="flex flex-col items-start md:items-end gap-1 w-full md:w-auto md:min-w-0 border-t md:border-t-0 border-white/10 pt-2 md:pt-0">
            <div className="flex flex-wrap md:justify-end items-center gap-1.5 w-full md:w-auto">
              {details.status === 'EM_ANDAMENTO' ? (
                <span className="flex items-center gap-1 text-[10px] font-bold text-blue-200 bg-blue-900/40 px-2 py-1 rounded-lg border border-blue-700/50 uppercase tracking-wider shrink-0">
                  <TrendingUp size={10} /> Em Andamento
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[10px] font-bold text-green-200 bg-green-900/40 px-2 py-1 rounded-lg border border-green-700/50 uppercase tracking-wider shrink-0">
                  <CheckCircle size={10} /> Concluído
                </span>
              )}

              {/* Controle manual de notificações */}
              {notificationPermission !== 'granted' ? (
                <button
                  type="button"
                  onClick={handleRequestNotification}
                  className="flex items-center gap-1 text-[10px] font-semibold text-white bg-white/10 hover:bg-white/20 px-2 py-1 rounded-lg border border-white/10 transition-colors cursor-pointer shrink-0"
                  title={
                    notificationPermission === 'denied'
                      ? 'Notificações bloqueadas no navegador. Clique para instruções.'
                      : notificationPermission === 'unsupported'
                      ? 'Navegador sem suporte a notificações.'
                      : 'Ativar notificações de mensagens'
                  }
                >
                  <Bell size={10} className={notificationPermission === 'denied' ? 'text-red-300' : 'text-[#f7941d]'} />
                  <span>Ativar notificações</span>
                </button>
              ) : (
                <span
                  className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300 bg-emerald-950/40 px-2 py-1 rounded-lg border border-emerald-500/30 shrink-0"
                  title="Notificações ativadas"
                >
                  <Bell size={10} className="text-emerald-400" />
                  <span>Ativas</span>
                </span>
              )}

              {/* Agendamento badge — se existir appointment confirmado */}
              {existingAppointment && (
                <button
                  onClick={() => isProfessional && setAppointmentModalOpen(true)}
                  className={`flex items-center gap-1 text-[10px] font-bold text-[#fddfa2] bg-[#f7941d]/20 px-2 py-1 rounded-lg border border-[#f7941d]/30 tracking-wide shrink-0 ${isProfessional ? 'cursor-pointer hover:bg-[#f7941d]/30 transition-colors' : 'cursor-default'}`}
                  title={isProfessional ? 'Reagendar' : 'Horário agendado'}
                >
                  <Calendar size={10} />
                  {new Date(existingAppointment.scheduledAt).toLocaleString('pt-BR', {
                    timeZone: 'America/Sao_Paulo',
                    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
                  })}
                </button>
              )}

              <span className="flex items-center gap-1 text-[10px] font-bold text-[#fddfa2] bg-white/5 px-2 py-1 rounded-lg border border-white/10 tracking-wide shrink-0">
                <CircleDollarSign size={10} /> {details.agreedPrice}
              </span>

              {/* Contato do interlocutor (estilo Airbnb + WhatsApp) */}
              {!details.interlocutor.contactReleased ? (
                <span 
                  className="flex items-center gap-1 text-[10px] font-semibold text-white/75 bg-white/5 px-2 py-1 rounded-lg border border-white/10 tracking-wide shrink-0"
                  title="Contato liberado quando o serviço estiver em andamento"
                >
                  <Lock size={10} className="text-white/60" />
                  <span>Contato em andamento</span>
                </span>
              ) : (() => {
                const rawDigits = details.interlocutor.phone ? details.interlocutor.phone.replace(/\D/g, '') : '';
                const isValidPhone = rawDigits.length === 10 || rawDigits.length === 11;

                if (!isValidPhone) {
                  return (
                    <span
                      className="text-[10px] font-semibold text-white/60 bg-white/5 px-2 py-1 rounded-lg border border-white/10 shrink-0"
                      title="🔒 Seu número é compartilhado com o outro participante durante o serviço em andamento."
                    >
                      Telefone não informado
                    </span>
                  );
                }

                const formattedPhone = rawDigits.length === 11
                  ? `(${rawDigits.slice(0, 2)}) ${rawDigits.slice(2, 7)}-${rawDigits.slice(7)}`
                  : `(${rawDigits.slice(0, 2)}) ${rawDigits.slice(2, 6)}-${rawDigits.slice(6)}`;

                if (details.interlocutor.hasWhatsapp && rawDigits.length === 11) {
                  return (
                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      title="🔒 Seu número é compartilhado com o outro participante durante o serviço em andamento."
                    >
                      <span className="text-[10px] font-bold text-[#fddfa2] bg-white/5 px-2 py-1 rounded-lg border border-white/10 tracking-wide">
                        {formattedPhone}
                      </span>
                      <a
                        href={`https://wa.me/55${rawDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-[10px] font-bold text-white bg-[#25D366] hover:bg-[#20ba59] px-2.5 py-1 rounded-lg border border-[#25D366]/40 no-underline transition-colors shrink-0 uppercase tracking-wider shadow-sm"
                        title="Conversar no WhatsApp — Seu número é compartilhado com o outro participante durante o serviço em andamento."
                      >
                        <MessageCircle size={10} className="fill-white/20" /> WhatsApp
                      </a>
                    </div>
                  );
                }

                return (
                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    title="🔒 Seu número é compartilhado com o outro participante durante o serviço em andamento."
                  >
                    <span className="text-[10px] font-bold text-[#fddfa2] bg-white/5 px-2 py-1 rounded-lg border border-white/10 tracking-wide">
                      {formattedPhone}
                    </span>
                    <a
                      href={`tel:+55${rawDigits}`}
                      className="flex items-center gap-1 text-[10px] font-bold text-white hover:text-[#f7941d] bg-white/5 hover:bg-white/15 px-2.5 py-1 rounded-lg border border-white/10 no-underline transition-colors shrink-0 uppercase tracking-wider"
                      title="Ligar — Seu número é compartilhado com o outro participante durante o serviço em andamento."
                    >
                      <Phone size={10} /> Ligar
                    </a>
                  </div>
                );
              })()}
            </div>
            <p className="text-[10px] text-white/50 font-medium leading-tight md:hidden">
              🔒 Seu número é compartilhado com o outro participante durante o serviço em andamento.
            </p>
          </div>
        </div>
      </div>

      {/* Message Body Container */}
      <div className="flex-1 overflow-y-auto w-full px-4 py-4 md:py-6">
        <div className="max-w-200 w-full mx-auto min-h-full flex flex-col space-y-4">
          {messages.length === 0 ? (
            <div className="bg-white/60 backdrop-blur-sm rounded-3xl p-8 max-w-md mx-auto text-center border border-slate-100 shadow-sm space-y-4 my-auto">
              <div className="w-16 h-16 bg-[#103569]/5 rounded-full flex items-center justify-center text-[#103569] mx-auto border border-[#103569]/10">
                <MessageSquare size={28} />
              </div>
              <div className="space-y-2">
                <h4 className="font-black text-[#103569] text-md">Inicie a conversa!</h4>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                  Este é o canal seguro de comunicação do ClickServiço. Combine datas, detalhes, valores e envie imagens locais com facilidade.
                </p>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              // ── Mensagem de sistema ──────────────────────────────────────
              if (msg.type === 'sistema') {
                return (
                  <div key={msg.id} className="flex items-center justify-center gap-3 my-2 w-full animate-in fade-in duration-300">
                    <div className="h-px bg-slate-100 flex-1 max-w-16 sm:max-w-24" />
                    <div className="flex items-center justify-center gap-2 bg-[#103569]/5 text-[#103569] text-xs font-black px-4 py-2 rounded-2xl sm:rounded-full border border-[#103569]/10 text-center max-w-full">
                      <Calendar size={12} className="text-[#f7941d] shrink-0" />
                      <span>{msg.content}</span>
                    </div>
                    <div className="h-px bg-slate-100 flex-1 max-w-16 sm:max-w-24" />
                  </div>
                );
              }

              // ── Mensagem normal ──────────────────────────────────────────
              return (
                <div 
                  key={msg.id}
                  className={`flex flex-col max-w-[75%] sm:max-w-[60%] ${msg.isMe ? 'self-end items-end' : 'self-start items-start'} space-y-1 animate-in fade-in duration-300`}
                >
                  {!msg.isMe && (
                    <span className="text-[10px] font-black text-slate-400 ml-2">
                      {msg.senderName.split(' ')[0]}
                    </span>
                  )}
                  <div 
                    className={`p-3.5 md:p-4 rounded-3xl shadow-sm border ${
                      msg.isMe 
                        ? 'bg-[#103569] text-white border-[#103569]/5 rounded-tr-none' 
                        : 'bg-white text-slate-800 border-slate-100 rounded-tl-none'
                    }`}
                  >
                    {msg.type === 'imagem' ? (
                      <div className="relative group cursor-zoom-in">
                        <Image 
                          src={msg.content} 
                          alt="Imagem enviada no chat" 
                          width={400}
                          height={300}
                          unoptimized
                          onClick={() => setLightboxImage(msg.content)}
                          className="rounded-2xl max-w-full max-h-75 w-auto h-auto object-cover transition-opacity duration-200 hover:opacity-90 shadow-inner"
                        />
                      </div>
                    ) : (
                      <p className="text-sm font-semibold leading-relaxed whitespace-pre-wrap select-text">
                        {msg.content}
                      </p>
                    )}
                  </div>
                  <span className={`text-[9px] font-bold text-slate-400 ${msg.isMe ? 'mr-2' : 'ml-2'} flex items-center gap-1`}>
                    {formatMsgTime(msg.createdAt)}
                    {msg.isMe && (
                      <>
                        {msg.status === 'sending' ? (
                          <span className="w-2 h-2 rounded-full bg-slate-300 animate-pulse inline-block" title="Enviando..." />
                        ) : (
                          // "sent" (confirmado servidor) = Check simples.
                          // Não mostramos CheckCheck sem confirmação real de leitura.
                          <span title="Enviada"><Check size={12} className="text-slate-400 inline" /></span>
                        )}
                      </>
                    )}
                  </span>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Floating Action footer input bar */}
      <div className="sticky bottom-0 z-30 bg-[#fefccf]/10 backdrop-blur-md border-t border-slate-200/40 shrink-0 px-4 pt-2 pb-3">
        <div className="max-w-200 mx-auto">
          {isCompleted ? (
            <div className="bg-[#103569] text-white p-4 rounded-2xl shadow-lg border border-[#f7941d]/10 flex items-center justify-center gap-3 text-center animate-in fade-in zoom-in duration-300">
              <Lock className="text-[#f7941d] shrink-0" size={18} />
              <p className="text-xs font-black uppercase tracking-wider">
                Este serviço foi concluído. O histórico de mensagens está disponível para consulta.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSendText} className="flex items-center gap-2 bg-white rounded-2xl shadow-lg border border-slate-100 p-2">
              
              {/* Hidden file input */}
              <input 
                type="file"
                ref={fileInputRef}
                onChange={handleImageUpload}
                accept="image/*"
                className="hidden"
                disabled={sending || uploading}
              />

              {/* "+" Button with expandable action menu */}
              <div className="relative shrink-0" ref={actionMenuRef}>
                <button
                  type="button"
                  onClick={() => setActionMenuOpen(prev => !prev)}
                  disabled={sending || uploading}
                  className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all border-none cursor-pointer shrink-0 ${
                    actionMenuOpen
                      ? 'bg-[#103569] text-white rotate-45'
                      : 'text-slate-400 hover:text-[#103569] hover:bg-slate-50 bg-transparent'
                  } disabled:opacity-50`}
                  title="Mais ações"
                >
                  {uploading ? (
                    <Loader2 className="animate-spin text-[#f7941d]" size={20} />
                  ) : (
                    <Plus size={20} className="transition-transform duration-200" />
                  )}
                </button>

                {/* Expandable menu */}
                {actionMenuOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-56 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-50 animate-in fade-in zoom-in slide-in-from-bottom-2 duration-150">
                    {/* Enviar Foto */}
                    <button
                      type="button"
                      onClick={() => {
                        setActionMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-[#103569] hover:bg-slate-50 transition-colors border-none bg-transparent cursor-pointer text-left"
                    >
                      <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500">
                        <ImageIcon size={16} />
                      </div>
                      Enviar Foto
                    </button>

                    {/* Definir Agendamento — apenas para profissional */}
                    {isProfessional && (
                      <button
                        type="button"
                        onClick={() => {
                          setActionMenuOpen(false);
                          setAppointmentModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-[#103569] hover:bg-slate-50 transition-colors border-none bg-transparent cursor-pointer text-left"
                      >
                        <div className="w-8 h-8 rounded-xl bg-orange-50 flex items-center justify-center text-[#f7941d]">
                          <Calendar size={16} />
                        </div>
                        <span>
                          {existingAppointment ? 'Reagendar Serviço' : 'Definir Data e Horário'}
                        </span>
                      </button>
                    )}

                    {/* Definir Preço — apenas para profissional */}
                    {isProfessional && (
                      <button
                        type="button"
                        onClick={() => {
                          setActionMenuOpen(false);
                          setPriceModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-[#103569] hover:bg-slate-50 transition-colors border-none bg-transparent cursor-pointer text-left"
                      >
                        <div className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center text-green-600">
                          <CircleDollarSign size={16} />
                        </div>
                        <span>Definir Preço</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Text Input area */}
              <input 
                ref={inputRef}
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={uploading ? 'Aguarde o upload da imagem...' : 'Digite sua mensagem...'}
                disabled={sending || uploading}
                className="w-full bg-transparent border-none outline-none text-slate-800 placeholder-slate-400 font-semibold text-sm px-2 focus:ring-0"
              />

              {/* Send Button */}
              <Button
                type="submit"
                disabled={!textInput.trim() || sending || uploading}
                className="bg-[#103569] hover:bg-[#103569]/90 text-white rounded-xl w-10 h-10 flex items-center justify-center p-0 shrink-0 shadow-md transition-all active:scale-95 border-none cursor-pointer disabled:opacity-50 disabled:scale-100"
                title="Enviar"
              >
                {sending ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <Send size={16} />
                )}
              </Button>
            </form>
          )}
        </div>
      </div>

      {/* Modal de Definir Preço */}
      {priceModalOpen && (
        <div className="fixed inset-0 bg-[#103569]/60 backdrop-blur-sm z-100 flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-[2.5rem] p-8 md:p-10 shadow-2xl border border-slate-100 max-w-md w-full space-y-6 animate-in zoom-in duration-200">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600">
                  <CircleDollarSign size={20} />
                </div>
                <h3 className="text-xl font-black text-[#103569]">Definir Preço</h3>
              </div>
              <button 
                onClick={() => setPriceModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 bg-transparent border-none cursor-pointer p-1"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-slate-500 font-bold text-sm leading-relaxed">
              Defina ou reajuste o valor total acordado para a realização deste serviço. A alteração será enviada imediatamente ao cliente.
            </p>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-[#103569] uppercase tracking-widest ml-1">Valor do Serviço</label>
              <input
                type="text"
                value={priceInput}
                onChange={(e) => setPriceInput(formatBRLMask(e.target.value))}
                placeholder="R$ 0,00"
                className="w-full bg-[#fefccf]/30 border-none rounded-2xl px-5 py-4 focus:ring-2 focus:ring-[#103569]/10 outline-none transition-all font-black text-2xl text-[#103569] placeholder:text-[#103569]/20"
              />
              <p className="text-[10px] text-slate-400 font-bold mt-1 ml-1 uppercase tracking-wider">
                Exemplos: R$ 150,00 / R$ 350,50 / R$ 1.200,00
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <Button 
                onClick={() => setPriceModalOpen(false)}
                variant="outline" 
                className="flex-1 h-12 rounded-xl font-bold border-slate-200 text-slate-500"
              >
                Cancelar
              </Button>
              <Button 
                onClick={async () => {
                  if (priceSubmitting) return;
                  const numericValue = getNumericPrice(priceInput);
                  if (isNaN(numericValue) || numericValue <= 0) {
                    alert('Por favor, digite um valor válido maior que R$ 0,00');
                    return;
                  }
                  
                  setPriceSubmitting(true);
                  try {
                    const res = await updateOrderPriceAction(orderId, numericValue);
                    if (res.error) {
                      alert(res.error);
                    } else {
                      setPriceModalOpen(false);
                      // Atualizar detalhes e mensagens locais de forma prioritária
                      await loadDetails();
                      await loadMessages(false, true);
                    }
                  } finally {
                    setPriceSubmitting(false);
                  }
                }}
                disabled={priceSubmitting}
                className="flex-1 h-12 rounded-xl font-black bg-green-600 hover:bg-green-700 text-white shadow-md border-none cursor-pointer"
              >
                {priceSubmitting ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  'Confirmar Preço'
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
