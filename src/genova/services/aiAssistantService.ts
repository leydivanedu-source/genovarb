/**
 * ARQUITETURA PLANEJADA — ASSISTENTE DE IA (PLANEJAMENTO FUTURO - GENOVA)
 *
 * Em conformidade estrita com as diretrizes da versão 1.1.4.0:
 * Esta interface documenta a especificação técnica da camada de serviço que será integrada
 * futuramente para expansão procedural de cartas e mentoria executiva.
 *
 * ESPECIFICAÇÃO DO MODELO PLANEJADO:
 * - Identificador de Modelo: "diffusiongemma-26b-a4b-it"
 * - Provedor / Endpoint Pretendido: NVIDIA NIM
 *
 * RESTRIÇÕES VIGENTES NA VERSÃO 1.1.4.0:
 * - Nenhuma chamada de API externa é executada nesta versão.
 * - Nenhuma chave de API (API Key) é requerida ou armazenada.
 * - Nenhum SDK específico do NVIDIA NIM foi instalado.
 * - Nenhum botão simulado ou fictício foi inserido na interface do usuário.
 * - As cartas desta versão são 100% estáticas, revisadas e nativas em TypeScript.
 */

import { ChallengeCard, ChallengeCategory } from '../types/cards';

export interface AIAssistantGenerationRequest {
  category: ChallengeCategory;
  difficulty?: 'intro' | 'intermediate' | 'advanced';
  topicPrompt?: string;
  targetDistrict?: string;
}

export interface AIAssistantQARequest {
  cardId: string;
  playerQuestion: string;
}

export interface AIAssistantQAResponse {
  cardId: string;
  answerExplanation: string;
  businessPrinciple: string;
}

/**
 * Contrato de serviço da futura integração com NVIDIA NIM ("diffusiongemma-26b-a4b-it").
 * Será implementado na fase apropriada após homologação de infraestrutura.
 */
export interface IAIAssistantService {
  isConfigured(): boolean;
  generateChallengeCard?(request: AIAssistantGenerationRequest): Promise<ChallengeCard>;
  explainConcept?(request: AIAssistantQARequest): Promise<AIAssistantQAResponse>;
}

export const AIAssistantServicePlaceholder: IAIAssistantService = {
  isConfigured: () => false,
};
