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

  it('has the icon sizes Chrome and the Web Store ask for', () => {
    const m = manifest();
    const sizes = { 16: 'icon-16.png', 32: 'icon-32.png', 48: 'icon-48.png', 128: 'icon-128.png' };
    for (const [size, file] of Object.entries(sizes)) {
      expect(m.icons[size]).toBe(file);
      expect(m.action.default_icon[size]).toBe(file);
      const png = fs.readFileSync(`public/${file}`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([Number(size), Number(size)]);
    }
  });
});
