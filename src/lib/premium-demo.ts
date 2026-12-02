/**
 * Simulação simbólica apenas no front-end do plano Premium para apresentação na banca.
 * Não há assinatura real, cobrança ou persistência no banco de dados.
 */
export const PREMIUM_DEMO_PROFESSIONAL_IDS = [
  '98025260-d064-46ec-b80a-7f1e1e890d4c', // Daniel Araujo
  'e54a65db-6d25-47ca-8a0f-7b4a7a46b866', // Pedro Lima
] as const;

const PREMIUM_DEMO_ID_SET = new Set<string>(PREMIUM_DEMO_PROFESSIONAL_IDS);

/**
 * Indica se o profissional faz parte da simulação visual do plano Premium.
 */
export function isDemoPremiumProfessional(professionalId?: string | null): boolean {
  return Boolean(professionalId && PREMIUM_DEMO_ID_SET.has(professionalId));
}

/**
 * Reordena uma lista já carregada colocando os profissionais da simulação Premium primeiro,
 * preservando a ordem relativa dos demais itens.
 */
export function sortDemoPremiumFirst<T extends { id: string }>(items: T[]): T[] {
  const premium: T[] = [];
  const regular: T[] = [];

  for (const item of items) {
    if (isDemoPremiumProfessional(item.id)) {
      premium.push(item);
    } else {
      regular.push(item);
    }
  }

  return [...premium, ...regular];
}
