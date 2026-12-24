import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// #1675: a scene has two loading frames, the page skeleton and the moment its
// code downloads. The second drew its own grey slabs, so fixing the first
// changed nothing a person could see. Both must draw the one outline.
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('scene loading outline', () => {
  it('every scene loaded on demand in the workspace uses the shared outline', () => {
    const view = read('components/workspace/WorkspaceView.tsx');
    const scenes = view.match(/const \w*Scene\w* = dynamic\([\s\S]*?\}\);/g) ?? [];
    expect(scenes.length).toBeGreaterThan(0);
    for (const scene of scenes) expect(scene).toContain('loading: () => <SceneLoadingSkeleton />');
  });

  it('the page skeleton and the code-download frame draw the same body', () => {
    const skeleton = read('components/loading/WorkspaceSkeleton.tsx');
    expect(skeleton.match(/<PanelBodySkeleton /g)).toHaveLength(2);
    expect(skeleton).toContain('<PitchPhoneSkeleton className="lg:hidden" />');
  });
});
