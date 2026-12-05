import fs from 'node:fs';

const manifest = () => JSON.parse(fs.readFileSync('public/manifest.json', 'utf8'));

describe('manifest', () => {
  it('asks for nothing beyond what the helper needs', () => {
    const m = manifest();
    expect(m.permissions).toEqual(['activeTab', 'scripting', 'storage', 'sidePanel']);
    expect(m.host_permissions).toEqual(['https://api.anthropic.com/*']);
  });

  it('runs on no page and shows no panel until the icon is clicked', () => {
    const m = manifest();
    expect(m.content_scripts).toBeUndefined();
    expect(m.side_panel).toBeUndefined();
  });
});
