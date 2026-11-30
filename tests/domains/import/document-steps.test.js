import { describe, it, expect, vi } from 'vitest';
import { applyDocumentPlan, runSteps } from '@domains/import/document-steps.js';

/**
 * @returns {{ calls: string[], deleteEmbeddedDocuments: Function, updateEmbeddedDocuments: Function, createEmbeddedDocuments: Function }}
 */
function parent() {
  const calls = [];
  const record = (name) =>
    vi.fn(async (documentName, data) => {
      calls.push(`${name} ${documentName} ${JSON.stringify(data)}`);
    });
  return {
    calls,
    deleteEmbeddedDocuments: record('delete'),
    updateEmbeddedDocuments: record('update'),
    createEmbeddedDocuments: record('create'),
  };
}

describe('applyDocumentPlan', () => {
  it('deletes, updates and creates in that order', async () => {
    const doc = parent();

    await applyDocumentPlan(doc, 'Item', {
      toCreate: [{ name: 'Neu' }],
      toUpdate: [{ _id: 'u1' }],
      toDeleteIds: ['d1'],
    });

    expect(doc.calls).toEqual([
      'delete Item ["d1"]',
      'update Item [{"_id":"u1"}]',
      'create Item [{"name":"Neu"}]',
    ]);
  });

  it('writes nothing for an empty plan', async () => {
    const doc = parent();

    await applyDocumentPlan(doc, 'ActiveEffect', {
      toCreate: [],
      toUpdate: [],
      toDeleteIds: [],
    });

    expect(doc.calls).toEqual([]);
  });
});

describe('runSteps', () => {
  it('runs every step and reports the failed ones', async () => {
    const ran = [];

    const failures = await runSteps([
      { step: 'a', run: () => ran.push('a') },
      {
        step: 'b',
        run: async () => {
          throw new Error('kaputt');
        },
      },
      { step: 'c', run: async () => ran.push('c') },
    ]);

    expect(ran).toEqual(['a', 'c']);
    expect(failures).toEqual([{ step: 'b', message: 'kaputt' }]);
  });
});
