import { describe, expect, it } from 'vitest';
import { isGeneratedSource } from './generated-files';

describe('isGeneratedSource', () => {
  it('knows the generated database types in any path form', () => {
    expect(isGeneratedSource('types/database.ts')).toBe(true);
    expect(isGeneratedSource('/home/x/apps/web/types/database.ts')).toBe(true);
    expect(isGeneratedSource('C:\\repo\\apps\\web\\types\\database.ts')).toBe(true);
  });

  it('does not match a hand-written file with a similar name', () => {
    expect(isGeneratedSource('types/database-helpers.ts')).toBe(false);
    expect(isGeneratedSource('lib/supabase/database.ts')).toBe(false);
  });
});
