import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/crm/server', () => ({ addNote: vi.fn(), loadPeople: vi.fn(), loadPerson: vi.fn(), moveStage: vi.fn(), updatePerson: vi.fn() }));
import { CRM_MCP_TOOLS, CRM_MCP_TOOL_NAMES, isCrmMcpTool, parseCrmLog, pickCrmPerson, type CrmKnown, type CrmLogInput } from './crm-tools';
import { MCP_TOOL_NAMES_ALLOWED } from './tools';

const person = (id: string, name: string, over: Partial<CrmKnown> = {}): CrmKnown => ({ id, name, company: null, email: null, phone: null, stage: 'new', ...over });
const input = (over: Record<string, unknown> = {}) => parseCrmLog({ name: 'Ada Obi', note: 'Replied.', ...over }) as CrmLogInput;

describe('CRM tools over MCP', () => {
  it('stay off the customer allow-list', () => {
    expect(CRM_MCP_TOOLS.map((tool) => tool.name)).toEqual([...CRM_MCP_TOOL_NAMES]);
    for (const name of CRM_MCP_TOOL_NAMES) expect(MCP_TOOL_NAMES_ALLOWED as readonly string[]).not.toContain(name);
    expect(isCrmMcpTool('list_releases')).toBe(false);
  });

  it('needs a name and a note, and refuses a broken phone', () => {
    expect(parseCrmLog({ name: 'Ada' })).toHaveProperty('error');
    expect(parseCrmLog({ name: 'Ada', note: 'x', phone: '12' })).toHaveProperty('error');
  });

  it('matches on phone, however it is written', () => {
    const people = [person('1', 'Adaeze O', { phone: '+2348023014961' })];
    expect(pickCrmPerson(people, input({ phone: '08023014961' }))).toEqual({ do: 'update', id: '1' });
  });

  it('never decides two people are one on a name alone', () => {
    const people = [person('1', 'Ada Obi')];
    expect(pickCrmPerson(people, input())).toEqual({ do: 'ask', people });
    expect(pickCrmPerson(people, input({ isNew: true }))).toEqual({ do: 'create' });
    expect(pickCrmPerson(people, input({ personId: '1' }))).toEqual({ do: 'update', id: '1' });
    expect(pickCrmPerson([], input())).toEqual({ do: 'create' });
  });
});
