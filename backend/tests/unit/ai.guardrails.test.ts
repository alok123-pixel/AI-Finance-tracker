import {
  anomalyOutputSchema,
  budgetSuggestionOutputSchema,
  categorySuggestionOutputSchema,
  monthlySummaryOutputSchema,
  parseAndValidateAIJson,
} from '../../services/ai/ai.guardrails.js';
import { AppError } from '../../utils/AppError.js';

describe('AI Guardrails (services/ai/ai.guardrails.ts)', () => {
  it('parses valid JSON wrapped in Markdown ```json code fences', () => {
    const raw = `\`\`\`json
    {
      "categoryId": "67112233445566778899aabb",
      "categoryName": "Food & Dining",
      "confidence": 0.94,
      "reason": "Coffee shop purchase"
    }
    \`\`\``;

    const parsed = parseAndValidateAIJson(raw, categorySuggestionOutputSchema);
    expect(parsed.categoryName).toBe('Food & Dining');
    expect(parsed.confidence).toBe(0.94);
  });

  it('throws 502 AppError when LLM returns malformed JSON', () => {
    expect(() =>
      parseAndValidateAIJson('not valid json {', categorySuggestionOutputSchema)
    ).toThrow(AppError);

    try {
      parseAndValidateAIJson('not valid json {', categorySuggestionOutputSchema);
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(502);
      expect((err as AppError).message).toContain('malformed JSON');
    }
  });

  it('throws 502 AppError with Zod validation details when schema constraints fail', () => {
    const invalidPayload = JSON.stringify({
      categoryId: 'abc',
      categoryName: 'Food',
      confidence: 1.8, // invalid: max 1
      reason: 'Guess',
    });

    try {
      parseAndValidateAIJson(invalidPayload, categorySuggestionOutputSchema);
      throw new Error('Expected schema validation error');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      const appErr = err as AppError;
      expect(appErr.statusCode).toBe(502);
      expect(appErr.details).toBeDefined();
      expect(appErr.details?.[0]?.path).toBe('confidence');
    }
  });

  it('validates monthly summary, budget suggestions, and anomaly schemas', () => {
    const summary = parseAndValidateAIJson(
      JSON.stringify({
        headline: 'Strong Savings Month',
        summary: 'You saved 42% of your income.',
        highlights: ['Dining spend dropped 12%'],
        watchouts: [],
      }),
      monthlySummaryOutputSchema
    );
    expect(summary.headline).toBe('Strong Savings Month');

    const budgets = parseAndValidateAIJson(
      JSON.stringify({
        rationale: 'Based on 3-month trailing averages.',
        suggestions: [
          {
            categoryId: 'cat1',
            categoryName: 'Groceries',
            suggestedLimit: 400,
            reason: 'Average spend was $380.',
          },
        ],
      }),
      budgetSuggestionOutputSchema
    );
    expect(budgets.suggestions).toHaveLength(1);

    const anomalies = parseAndValidateAIJson(
      JSON.stringify({
        summary: 'One high-value travel charge detected.',
        findings: [
          {
            title: 'Flight booking spike',
            severity: 'high',
            explanation: '3.5x higher than monthly travel average.',
          },
        ],
      }),
      anomalyOutputSchema
    );
    expect(anomalies.findings[0]?.severity).toBe('high');
  });
});
