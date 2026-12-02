import React from 'react';
import { Star } from 'lucide-react';

interface RecommendedBadgeProps {
  className?: string;
}

/**
 * Selo visual "Recomendado" (simulação do plano Premium no mesmo estilo da tela de planos).
 */
export function RecommendedBadge({ className = '' }: RecommendedBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 bg-[#f7941d] text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest shadow-md shrink-0 ${className}`.trim()}
    >
      <Star className="w-3 h-3 fill-white shrink-0" aria-hidden="true" />
      Recomendado
    </span>
  );
}
