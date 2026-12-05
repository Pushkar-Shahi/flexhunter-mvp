import fs from 'node:fs';

const manifest = () => JSON.parse(fs.readFileSync('public/manifest.json', 'utf8'));

describe('manifest', () => {
  it('asks for nothing beyond what the helper needs', () => {
    const m = manifest();
    expect(m.permissions).toEqual(['activeTab', 'scripting', 'storage', 'sidePanel']);
    expect(m.host_permissions).toEqual(['https://api.anthropic.com/*']);
  });

  it('runs only on the FlexHunter website and shows no panel until the icon is clicked', () => {
    const m = manifest();
    expect(m.content_scripts).toEqual([
      { matches: ['https://pushkar-shahi.github.io/flexhunter-mvp/*'], js: ['site.js'], run_at: 'document_idle' }
    ]);
    expect(m.side_panel).toBeUndefined();
  });
});
