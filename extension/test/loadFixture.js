import fs from 'node:fs';

// Puts a saved form into the test page. Scripts in it do not run.
export function loadFixture(name) {
  const html = fs.readFileSync(`test/fixtures/${name}.html`, 'utf8');
  document.documentElement.innerHTML = html.replace(/<!doctype html>|<\/?html>/gi, '');
  return document;
}
