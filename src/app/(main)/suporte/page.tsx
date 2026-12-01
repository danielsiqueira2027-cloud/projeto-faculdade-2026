import React from 'react';
import type { Metadata } from 'next';
import { Clock, HelpCircle, Mail } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { SuporteForm } from './SuporteForm';

export const metadata: Metadata = {
  title: 'Suporte Técnico — ClickServiço',
  description:
    'Precisa de ajuda? Fale com a equipe de suporte técnico do ClickServiço.',
};

const perguntasFrequentes = [
  {
    pergunta: 'Como pedir orçamento?',
    resposta:
      'Acesse a área de serviços ou escolha um profissional, descreva o que precisa e envie sua solicitação diretamente pela plataforma.',
  },
  {
    pergunta: 'Como recuperar a senha?',
    resposta:
      'Na tela de login, clique em "Esqueci minha senha" e informe seu e-mail cadastrado para receber as instruções de redefinição.',
  },
  {
    pergunta: 'Como falar com um profissional?',
    resposta:
      'Depois de enviar um pedido ou solicitar um orçamento, você pode conversar diretamente com o profissional pelo chat da plataforma.',
  },
];

export default function SuportePage() {
  return (
    <main className="mx-auto my-10 w-full max-w-[1300px] px-4 sm:px-5 md:my-[90px]">
      <section className="rounded-[14px] bg-white p-6 shadow-[0_2px_8px_rgba(0,0,0,0.08)] sm:p-10">
        {/* Cabeçalho */}
        <div className="mb-8 text-center sm:mb-10">
          <h1 className="mb-3 text-[clamp(1.5rem,4vw,2rem)] font-bold text-[#0A1A2F]">
            Suporte Técnico
          </h1>
          <p className="mx-auto max-w-2xl text-base text-[#444]">
            Está com alguma dúvida ou encontrou um problema na plataforma? Envie
            sua mensagem para a nossa equipe e responderemos o mais rápido
            possível.
          </p>
        </div>

        {/* Formulário + Bloco de Contato */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
          <Card className="border-slate-200 lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-xl text-[#0A1A2F]">
                Envie sua mensagem
              </CardTitle>
              <CardDescription>
                Preencha os campos obrigatórios abaixo para abrir seu
                atendimento.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SuporteForm />
            </CardContent>
          </Card>

          <aside className="space-y-6">
            <Card className="border-[#fddfa2] bg-[#FFF7D6]">
              <CardHeader>
                <CardTitle className="text-lg text-[#0A1A2F]">
                  Canais de Atendimento
                </CardTitle>
                <CardDescription className="text-[#0A1A2F]/80">
                  Prefere entrar em contato diretamente? Confira nossos dados de
                  atendimento.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 text-sm text-[#0A1A2F]">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#103569]" />
                  <div>
                    <p className="font-semibold">E-mail de suporte</p>
                    <a
                      href="mailto:contato@clickservico.com.br"
                      className="break-all text-[#103569] underline-offset-4 hover:underline"
                    >
                      contato@clickservico.com.br
                    </a>
                  </div>
                </div>

                <div className="h-[2px] w-10 bg-[#fddfa2]" />

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#103569]" />
                  <div>
                    <p className="font-semibold">Horário de atendimento</p>
                    <p className="text-[#333]">Segunda a sexta, 8h às 18h</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>

        {/* Perguntas Frequentes */}
        <div className="mt-10 border-t border-slate-100 pt-8 sm:mt-12 sm:pt-10">
          <div className="mb-6 flex items-center justify-center gap-2 text-center">
            <HelpCircle className="h-6 w-6 text-[#103569]" />
            <h2 className="text-[clamp(1.25rem,3.5vw,1.625rem)] font-bold text-[#0A1A2F]">
              Perguntas frequentes
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {perguntasFrequentes.map((item) => (
              <Card key={item.pergunta} className="border-slate-200 bg-slate-50/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold text-[#0A1A2F]">
                    {item.pergunta}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-[#444]">
                    {item.resposta}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
