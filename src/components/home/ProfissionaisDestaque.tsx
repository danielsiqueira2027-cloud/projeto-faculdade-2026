import React from 'react';
import Link from 'next/link';
import { getTopProfessionals } from '@/app/actions/professionals';
import { getCurrentUser } from '@/lib/auth';
import { isDemoPremiumProfessional, sortDemoPremiumFirst } from '@/lib/premium-demo';
import { RecommendedBadge } from '@/components/RecommendedBadge';

/* ── Subcomponente: StarRating ───────────────────────────── */

function StarRating({ nota }: { nota: number }) {
  if (nota === 0) {
    return (
      <div className="flex items-center" style={{ gap: 4 }}>
        <span style={{ fontSize: '0.85rem', color: '#f59e0b' }}>★</span>
        <span style={{ fontSize: '0.8rem', color: '#666', fontWeight: 600 }}>Novo</span>
      </div>
    );
  }
  const cheias = Math.floor(nota);
  return (
    <div className="flex items-center" style={{ gap: 2 }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <span key={s} style={{ fontSize: '0.85rem', color: s <= cheias ? '#f59e0b' : '#d1d5db' }}>
          ★
        </span>
      ))}
      <span style={{ fontSize: '0.8rem', color: '#666', marginLeft: 4 }}>{nota.toFixed(1)}</span>
    </div>
  );
}

/* ── Subcomponente: ProfissionalCard ─────────────────────── */

interface DestaqueProfessional {
  id: string;
  userId?: string;
  name: string;
  role: string;
  rating: number;
  distance: number;
  location: string;
  avatarUrl?: string | null;
}

function ProfissionalCard({ pro, isSelf = false }: { pro: DestaqueProfessional; isSelf?: boolean }) {
  const cityText = pro.location.split(' - ')[0];
  const isPremiumDemo = isDemoPremiumProfessional(pro.id);

  return (
    <Link
      href={`/perfil-profissional?id=${pro.id}`}
      className="h-full flex flex-col no-underline"
      style={{ textDecoration: 'none' }}
      aria-label={`Ver perfil de ${pro.name}, ${pro.role}`}
    >
      <div
        className="relative h-full w-full flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(0,0,0,0.12)] hover:border-[#103569]"
        style={{
          background: '#fff',
          borderRadius: 14,
          padding: '22px 20px',
          boxShadow: '0 3px 12px rgba(0,0,0,0.07)',
          border: '1px solid transparent',
          cursor: 'pointer',
          gap: 12,
        }}
      >
        {isPremiumDemo && (
          <RecommendedBadge className="absolute -top-3 right-4" />
        )}
        {/* Topo: avatar + info principal */}
        <div className="flex items-center min-w-0" style={{ gap: 14 }}>
          {/* Avatar com inicial */}
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #103569, #1a4a8a)',
              color: '#fddfa2',
              fontWeight: 700,
              fontSize: '1.1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {pro.name.charAt(0)}
          </div>

          <div className="min-w-0" style={{ overflow: 'hidden', flex: 1 }}>
            <div className="flex items-center justify-between gap-1 min-w-0">
              <div
                title={pro.name}
                className="truncate min-w-0"
                style={{
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  color: '#0A1A2F',
                }}
              >
                {pro.name}
              </div>
              {isSelf && (
                <span className="text-[9px] font-black uppercase tracking-wider bg-[#f7941d]/15 text-[#f7941d] px-1.5 py-0.5 rounded-md shrink-0">
                  Você
                </span>
              )}
            </div>
            <div
              title={pro.role}
              className="truncate min-w-0"
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: '#103569',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              {pro.role}
            </div>
          </div>
        </div>

        {/* Avaliação */}
        <StarRating nota={pro.rating} />

        {/* Divisor */}
        <hr style={{ border: 0, borderTop: '1px solid #f0f0f0', margin: 0 }} />

        {/* Rodapé: distância + localização */}
        <div className="mt-auto flex items-center justify-between gap-2 min-w-0">
          <span
            className="truncate min-w-0"
            title={pro.location}
            style={{ fontSize: '0.82rem', color: '#666' }}
          >
            📍 {cityText}
          </span>
          <span
            className="shrink-0 whitespace-nowrap ml-auto"
            style={{
              fontSize: '0.78rem',
              fontWeight: 600,
              background: '#f0f5ff',
              color: '#103569',
              padding: '3px 10px',
              borderRadius: 20,
            }}
          >
            {pro.distance} km
          </span>
        </div>
      </div>
    </Link>
  );
}

/* ── Componente principal ────────────────────────────────── */

export async function ProfissionaisDestaque() {
  const [rawDestaques, currentUser] = await Promise.all([
    getTopProfessionals(20),
    getCurrentUser(),
  ]);
  const destaques = sortDemoPremiumFirst(rawDestaques).slice(0, 4);

  return (
    <section className="w-full" style={{ padding: '70px 20px', backgroundColor: '#ebebeb' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        {/* Cabeçalho */}
        <div
          className="flex flex-wrap items-end justify-between"
          style={{ marginBottom: 36, gap: 16 }}
        >
          <div>
            <span
              style={{
                display: 'inline-block',
                background: '#103569',
                color: '#fddfa2',
                fontWeight: 700,
                fontSize: '0.75rem',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                padding: '4px 14px',
                borderRadius: 20,
                marginBottom: 10,
              }}
            >
              Bem avaliados
            </span>
            <h2
              style={{ fontSize: 'clamp(1.5rem, 3vw, 1.9rem)', fontWeight: 700, color: '#0A1A2F' }}
            >
              Profissionais em destaque
            </h2>
          </div>
          <Link
            href="/buscas"
            style={{
              color: '#103569',
              fontWeight: 600,
              fontSize: '0.9rem',
              textDecoration: 'none',
              borderBottom: '1px solid #103569',
              paddingBottom: 2,
            }}
          >
            Ver todos →
          </Link>
        </div>

        {/* Grid de cards */}
        <div
          className="grid items-stretch"
          style={{
            gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
            gap: 20,
          }}
        >
          {destaques.map((pro) => (
            <ProfissionalCard
              key={pro.id}
              pro={pro}
              isSelf={Boolean(currentUser && pro.userId === currentUser.id)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
