'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const ASSUNTOS = [
  'Dúvida',
  'Problema técnico',
  'Sugestão',
  'Outro',
] as const;

export function SuporteForm() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [assunto, setAssunto] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [enviado, setEnviado] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const nomeTrim = nome.trim();
    const emailTrim = email.trim();
    const assuntoTrim = assunto.trim();
    const mensagemTrim = mensagem.trim();

    if (!nomeTrim || !emailTrim || !assuntoTrim || !mensagemTrim) {
      setErro('Por favor, preencha todos os campos obrigatórios.');
      setEnviado(false);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setErro('Por favor, informe um e-mail válido.');
      setEnviado(false);
      return;
    }

    setErro('');
    setEnviado(true);
    setNome('');
    setEmail('');
    setAssunto('');
    setMensagem('');
  }

  function limparFeedback() {
    if (erro) setErro('');
    if (enviado) setEnviado(false);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {enviado && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <p className="font-medium">
            Mensagem enviada! Responderemos em até 24 horas.
          </p>
        </div>
      )}

      {erro && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <p className="font-medium">{erro}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="suporte-nome" className="text-[#0A1A2F]">
            Nome <span className="text-red-600">*</span>
          </Label>
          <Input
            id="suporte-nome"
            name="nome"
            type="text"
            required
            placeholder="Seu nome completo"
            value={nome}
            onChange={(e) => {
              limparFeedback();
              setNome(e.target.value);
            }}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="suporte-email" className="text-[#0A1A2F]">
            E-mail <span className="text-red-600">*</span>
          </Label>
          <Input
            id="suporte-email"
            name="email"
            type="email"
            required
            placeholder="seuemail@exemplo.com"
            value={email}
            onChange={(e) => {
              limparFeedback();
              setEmail(e.target.value);
            }}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="suporte-assunto" className="text-[#0A1A2F]">
          Assunto <span className="text-red-600">*</span>
        </Label>
        <select
          id="suporte-assunto"
          name="assunto"
          required
          value={assunto}
          onChange={(e) => {
            limparFeedback();
            setAssunto(e.target.value);
          }}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="" disabled>
            Selecione um assunto
          </option>
          {ASSUNTOS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="suporte-mensagem" className="text-[#0A1A2F]">
          Mensagem <span className="text-red-600">*</span>
        </Label>
        <Textarea
          id="suporte-mensagem"
          name="mensagem"
          required
          rows={5}
          placeholder="Descreva sua dúvida, problema técnico ou sugestão..."
          value={mensagem}
          onChange={(e) => {
            limparFeedback();
            setMensagem(e.target.value);
          }}
        />
      </div>

      <Button
        type="submit"
        size="lg"
        className="h-11 w-full bg-[#103569] text-white hover:bg-[#0A1A2F] sm:w-auto sm:px-6"
      >
        <Send className="h-4 w-4" />
        Enviar mensagem
      </Button>
    </form>
  );
}
