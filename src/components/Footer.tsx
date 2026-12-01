'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CONTROLLER } from '@/lib/legal-config';

// Estilo base dos links do footer com animação de escala no hover
const footerLinkStyle: React.CSSProperties = {
  color: 'rgba(255,255,255,0.8)',
  textDecoration: 'none',
  fontSize: '0.95rem',
  display: 'inline-block',
  marginBottom: 10,
  transition: 'transform 0.2s ease, color 0.2s ease',
};

interface FooterLinkProps {
  href: string;
  children: React.ReactNode;
}

function FooterLink({ href, children }: FooterLinkProps) {
  return (
    <Link
      href={href}
      style={footerLinkStyle}
      className="hover:text-white hover:scale-105 no-underline block"
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1.07)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1)'; }}
    >
      {children}
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="w-full" style={{ backgroundColor: '#103569', padding: '50px 0', color: '#fff' }}>
      <div className="mx-auto" style={{ width: '90%', maxWidth: 1300 }}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12 mb-8">

          {/* Sobre */}
          <div className="flex flex-col">
            <h3 className="font-semibold uppercase mb-4" style={{ fontSize: '1.15rem' }}>Sobre</h3>
            <FooterLink href="/quem-somos">Quem Somos</FooterLink>
            <FooterLink href="/missao">Missão</FooterLink>
          </div>

          {/* Legal */}
          <div className="flex flex-col">
            <h3 className="font-semibold uppercase mb-4" style={{ fontSize: '1.15rem' }}>Legal</h3>
            <FooterLink href="/termos-de-uso">Termos de Uso</FooterLink>
            <FooterLink href="/politica-de-privacidade">Privacidade (LGPD)</FooterLink>
          </div>

          {/* Contato */}
          <div className="flex flex-col">
            <h3 className="font-semibold uppercase mb-4" style={{ fontSize: '1.15rem' }}>Contato</h3>
            <FooterLink href={`mailto:${CONTROLLER.contactEmail}`}>📧 {CONTROLLER.contactEmail}</FooterLink>
            <FooterLink href="/suporte">Atendimento</FooterLink>
          </div>

          {/* Siga-nos */}
          <div className="flex flex-col">
            <h3 className="font-semibold uppercase mb-4" style={{ fontSize: '1.15rem' }}>Siga-nos</h3>
            <div className="flex items-center gap-4">
              {[{ name: 'instagram', label: 'Instagram' }, { name: 'linkedin', label: 'LinkedIn' }].map(({ name, label }) => (
                <a
                  key={name}
                  href="#"
                  aria-label={label}
                  className="relative block"
                  style={{ width: 42, height: 42, transition: 'transform 0.2s ease' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1.1)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1)'; }}
                >
                  <Image src={`/imgs/icons/${name}.png`} alt={label} fill className="object-contain" />
                </a>
              ))}
            </div>
          </div>

        </div>

        <div style={{ borderTop: '1px solid rgba(255,255,255,0.2)', paddingTop: 16, textAlign: 'center' }}>
          <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)' }}>
            © {new Date().getFullYear()} {CONTROLLER.projectName} — Projeto acadêmico sem fins lucrativos.
          </p>
        </div>
      </div>
    </footer>
  );
}
