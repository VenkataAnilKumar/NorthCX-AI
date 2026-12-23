import { describe, expect, it } from 'vitest';

import { checkCanvasMermaid } from '../mermaid';
import { CANVAS_LIMITS } from '../project/limits';
import { CANVAS_COMPONENTS } from '../schema/components';
import { validateCanvasProject } from './validateCanvasProject';

const page = (body: string) =>
  `<!doctype html><html><head><title>R</title></head><body>${body}</body></html>`;

const run = (files: Record<string, string | Uint8Array>) =>
  validateCanvasProject(Object.entries(files).map(([path, content]) => ({ content, path })));

const rules = (files: Record<string, string | Uint8Array>) => run(files).issues.map((i) => i.rule);

describe('validateCanvasProject', () => {
  it('accepts a valid multi-file project', () => {
    const result = run({
      'data/cost.json': '[{"m":"Sep","v":1}]',
      'index.html': page(`
        <northcx-alert type="info" title="Up 23%">Opus drove it.</northcx-alert>
        <northcx-grid rows="3" gap="12">
          <northcx-stat title="Total" value="18420" prefix="$" trend="up"></northcx-stat>
        </northcx-grid>
        <northcx-line-chart index="m" categories='["v"]' data-src="./data/cost.json"></northcx-line-chart>
        <northcx-select id="r" value="7d"><northcx-option value="7d">7 days</northcx-option></northcx-select>
        <img src="assets/logo.png">
        <a href="detail.html">Detail</a>
        <script src="./app.js"></script>
      `),
      'app.js': 'document.querySelector("#r").addEventListener("northcx-change", () => {});',
      'assets/logo.png': new Uint8Array([1, 2, 3]),
      'detail.html': page('<p>detail</p>'),
    });

    expect(result.issues).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('accepts the field, title and format attributes on existing components', () => {
    const result = run({
      'index.html': page(`
        <northcx-grid columns="4"><northcx-stat title="Cost" value="1" icon="coins" caption="USD" tone="warning"></northcx-stat></northcx-grid>
        <northcx-table title="Teams" page-size="10" searchable columns='[{"title":"Status","key":"s","format":"badge"},{"title":"Due","key":"d","format":"date"}]' data='[]'></northcx-table>
        <northcx-descriptions title="Meta" items='[{"label":"Period","value":"Oct","hint":"UTC"}]'></northcx-descriptions>
        <northcx-progress percent="40" label="Budget" caption="40 of 100"></northcx-progress>
        <northcx-select label="Range" value="7d"><northcx-option value="7d">7 days</northcx-option></northcx-select>
        <northcx-segmented label="View" value="a"><northcx-option value="a">A</northcx-option></northcx-segmented>
        <northcx-radio-group label="Sort" value="a"><northcx-option value="a">A</northcx-option></northcx-radio-group>
        <northcx-input label="Query"></northcx-input>
        <northcx-slider label="Share" value="4"></northcx-slider>
        <northcx-line-chart title="Cost" subtitle="USD" index="m" categories='["v"]' data='[]'></northcx-line-chart>
        <northcx-donut-chart title="Share" index="m" category="v" data='[]'></northcx-donut-chart>
        <northcx-code language="ts" filename="cost.ts">const a = 1;</northcx-code>
      `),
    });

    expect(result.issues).toEqual([]);
  });

  it('accepts every component added for the A2UI catalog', () => {
    const result = run({
      'img/a.png': new Uint8Array([1]),
      'index.html': page(`
        <northcx-section title="Cost" eyebrow="October" description="All teams" icon="coins"><p>x</p></northcx-section>
        <northcx-callout title="Tip" icon="lightbulb" type="info" action-label="Open">Cache prompts.</northcx-callout>
        <northcx-quote author="Ana" role="CFO">Costs are under control.</northcx-quote>
        <northcx-kbd keys='["Cmd","K"]' label="Search"></northcx-kbd>
        <northcx-link-card href="https://example.com" title="NorthCX" description="Docs" image-src="img/a.png" domain="example.com"></northcx-link-card>
        <northcx-empty title="No incidents" description="Nothing broke" icon="circle-check" action-label="Refresh"></northcx-empty>
        <northcx-math block>E = mc^2</northcx-math>
        <northcx-stat-group items='[{"label":"Cost","value":"$1","delta":"+2%","trend":"up"}]'></northcx-stat-group>
        <northcx-comparison-table title="Plans" options='["Pro","Team"]' rows='[{"feature":"SSO","values":[false,true]}]' highlight="1"></northcx-comparison-table>
        <northcx-timeline items='[{"title":"Launch","time":"Oct 3","status":"done"}]'></northcx-timeline>
        <northcx-agenda title="Week" days='[{"date":"2026-10-05","events":[{"title":"Review","time":"10:00"}]}]'></northcx-agenda>
        <northcx-list marker="number" direction="vertical" connector="line" start="1"><northcx-list-item label="Collect" value="a" description="Usage" icon="database" disabled>Detail</northcx-list-item></northcx-list>
        <northcx-entity-card title="Plan" subtitle="Team" description="All in" image-src="img/a.png" meta="$29 / month" badge="Popular" rating="4.5" rating-count="120" href="https://example.com" layout="horizontal"></northcx-entity-card>
        <northcx-rating value="4.5" count="120" label="Reviews"></northcx-rating>
        <northcx-avatar name="Ana" src="img/a.png" subtitle="CFO" size="md" shape="circle"></northcx-avatar>
        <northcx-avatar-group people='[{"name":"Ana"}]' max="3" label="Owners"></northcx-avatar-group>
        <northcx-image-gallery columns="3"><northcx-image src="img/a.png" caption="Before"></northcx-image></northcx-image-gallery>
        <northcx-gauge value="72" min="0" max="100" label="Score" title="Health" value-format="number" unit="pt"></northcx-gauge>
        <northcx-treemap title="Spend" subtitle="USD" height="240" value-format="currency" unit="" data='[{"name":"Opus","value":11,"group":"Anthropic"}]'></northcx-treemap>
        <northcx-sankey-chart title="Flow" links='[{"source":"Budget","target":"Opus","value":11}]'></northcx-sankey-chart>
        <northcx-candlestick-chart title="Price" data='[{"date":"2026-10-01","open":1,"high":2,"low":0.5,"close":1.5}]'></northcx-candlestick-chart>
        <northcx-category-bar data='[{"name":"Used","value":61},{"name":"Free","value":39}]' colors='["blue","gray"]'></northcx-category-bar>
        <northcx-textarea label="Notes" placeholder="Write" rows="3" value="" disabled></northcx-textarea>
        <northcx-chip-select label="Models" value='["opus"]'><northcx-option value="opus">Opus</northcx-option></northcx-chip-select>
        <northcx-date-picker label="Start" value="2026-10-01" placeholder="Pick"></northcx-date-picker>
        <northcx-combobox label="Team" value="core" placeholder="Search"><northcx-option value="core">Core</northcx-option></northcx-combobox>
      `),
    });

    expect(result.issues).toEqual([]);
  });

  it('keeps list items and gallery images inside their parents', () => {
    expect(
      rules({ 'index.html': page('<northcx-list-item label="a"></northcx-list-item>') }),
    ).toEqual(['misplaced-component']);
    expect(
      rules({
        'img/a.png': new Uint8Array([1]),
        'index.html': page('<northcx-image src="img/a.png"></northcx-image>'),
      }),
    ).toEqual(['misplaced-component']);
  });

  it('requires a section title', () => {
    expect(rules({ 'index.html': page('<northcx-section><p>x</p></northcx-section>') })).toEqual([
      'missing-attribute',
    ]);
  });

  it('rejects a grid column count outside 1 to 4', () => {
    expect(rules({ 'index.html': page('<northcx-grid columns="6"></northcx-grid>') })).toEqual([
      'invalid-attribute',
    ]);
  });

  it('requires an index.html entry', () => {
    expect(rules({ 'a.html': page('') })).toContain('entry-missing');
  });

  it('rejects unknown northcx tags with a suggestion', () => {
    const { issues } = run({
      'index.html': page('<northcx-stats title="a" value="1"></northcx-stats>'),
    });

    expect(issues[0]).toMatchObject({ file: 'index.html', rule: 'unknown-component' });
    expect(issues[0].message).toContain('northcx-stat');
  });

  it('reports the line of the offending tag', () => {
    const { issues } = run({
      'index.html': '<html>\n<body>\n<northcx-nope></northcx-nope>\n</body></html>',
    });

    expect(issues[0]).toMatchObject({ line: 3, rule: 'unknown-component' });
  });

  it('rejects unknown attributes but allows global ones', () => {
    expect(
      rules({
        'index.html': page(
          '<northcx-tag color="green" id="t" data-x="1" aria-label="t">x</northcx-tag>',
        ),
      }),
    ).toEqual([]);
    expect(rules({ 'index.html': page('<northcx-tag colour="green">x</northcx-tag>') })).toEqual([
      'unknown-attribute',
    ]);
  });

  it('checks attribute types', () => {
    expect(
      rules({ 'index.html': page('<northcx-stat title="a" value="lots"></northcx-stat>') }),
    ).toEqual(['invalid-attribute']);
    expect(rules({ 'index.html': page('<northcx-alert type="danger">x</northcx-alert>') })).toEqual(
      ['invalid-attribute'],
    );
    expect(
      rules({
        'index.html': page(`<northcx-table columns='[{"title":"a"' data='[]'></northcx-table>`),
      }),
    ).toEqual(['invalid-attribute']);
    expect(
      rules({ 'index.html': page('<northcx-switch checked="yes"></northcx-switch>') }),
    ).toEqual(['invalid-attribute']);
  });

  it('requires required attributes from an attribute, a -src file or a JSON child script', () => {
    expect(rules({ 'index.html': page('<northcx-stat title="a"></northcx-stat>') })).toEqual([
      'missing-attribute',
    ]);
    expect(
      rules({
        'index.html': page(`
          <northcx-bar-list>
            <script type="application/json" data-prop="data">[{"name":"a","value":1}]</script>
          </northcx-bar-list>`),
      }),
    ).toEqual([]);
    expect(
      rules({
        'index.html': page('<northcx-bar-list data-src="missing.json"></northcx-bar-list>'),
      }),
    ).toEqual(['broken-reference']);
  });

  it('rejects invalid JSON in a -src file and in a JSON child script', () => {
    expect(
      rules({
        'bad.json': '{nope',
        'index.html': page('<northcx-bar-list data-src="bad.json"></northcx-bar-list>'),
      }),
    ).toEqual(['invalid-attribute']);
    expect(
      rules({
        'index.html': page(
          '<northcx-bar-list><script type="application/json" data-prop="data">{nope</script></northcx-bar-list>',
        ),
      }),
    ).toEqual(['invalid-attribute']);
  });

  it('only allows option-like children inside their parents', () => {
    expect(rules({ 'index.html': page('<northcx-option value="a">A</northcx-option>') })).toEqual([
      'misplaced-component',
    ]);
  });

  it('rejects chart colors outside the palette', () => {
    expect(
      rules({
        'index.html': page(
          `<northcx-bar-chart index="a" categories='["b"]' data='[]' colors='["#ff0000"]'></northcx-bar-chart>`,
        ),
      }),
    ).toEqual(['invalid-attribute']);
  });

  it('rejects hard-coded colors in inline styles of northcx components', () => {
    expect(
      rules({
        'index.html': page('<northcx-card style="background:#fff;padding:8px">x</northcx-card>'),
      }),
    ).toEqual(['hard-coded-color']);
    expect(
      rules({ 'index.html': page('<northcx-card style="color: rgb(0,0,0)">x</northcx-card>') }),
    ).toEqual(['hard-coded-color']);
    expect(
      rules({
        'index.html': page('<northcx-card style="color: var(--lobe-color-text)">x</northcx-card>'),
      }),
    ).toEqual([]);
  });

  it('rejects network APIs in inline scripts and JS files', () => {
    expect(rules({ 'index.html': page('<script>fetch("https://x.dev")</script>') })).toEqual([
      'network-api',
    ]);
    expect(
      rules({
        'index.html': page('<script src="a.js"></script>'),
        'a.js': 'const ws = new WebSocket("wss://x")',
      }),
    ).toEqual(['network-api']);
  });

  it('rejects remote resources but allows data URIs and external links', () => {
    expect(
      rules({ 'index.html': page('<script src="https://cdn.example.com/x.js"></script>') }),
    ).toEqual(['remote-resource']);
    expect(rules({ 'index.html': page('<img src="https://example.com/a.png">') })).toEqual([
      'remote-resource',
    ]);
    expect(
      rules({
        'index.html': page(
          '<img src="data:image/png;base64,AA=="><a href="https://example.com">x</a>',
        ),
      }),
    ).toEqual([]);
  });

  it('rejects broken relative references', () => {
    expect(rules({ 'index.html': page('<img src="./a.png">') })).toEqual(['broken-reference']);
    expect(
      rules({
        'index.html': page('<link rel="stylesheet" href="css/app.css">'),
        'css/app.css': 'body{background:url(../img/bg.png)}',
      }),
    ).toEqual(['broken-reference']);
  });

  it.each(['/image.png', '/image.png?v=1#preview', '\\image.png'])(
    'rejects root-relative HTML resources even when the project has the file: %s',
    (href) => {
      expect(
        rules({
          'image.png': new Uint8Array([1, 2, 3]),
          'index.html': page(`<img src="${href}">`),
        }),
      ).toEqual(['broken-reference']);
    },
  );

  it('rejects root-relative references in CSS assets', () => {
    expect(
      rules({
        'app.css': 'body{background-image:url(/image.png)}',
        'image.png': new Uint8Array([1, 2, 3]),
        'index.html': page('<link rel="stylesheet" href="app.css">'),
      }),
    ).toEqual(['broken-reference']);
  });

  it('rejects unsafe paths and disallowed file types', () => {
    expect(rules({ '../x.html': '', 'index.html': page('') })).toEqual(['invalid-path']);
    expect(rules({ 'index.html': page(''), 'run.exe': new Uint8Array([0]) })).toEqual([
      'invalid-path',
    ]);
  });

  it('trusts a known size for files whose bytes were not loaded', () => {
    const result = validateCanvasProject([
      { content: page('<img src="big.png">'), path: 'index.html' },
      { content: new Uint8Array(0), path: 'big.png', size: CANVAS_LIMITS.maxFileBytes + 1 },
    ]);

    expect(result.issues.map((issue) => issue.rule)).toEqual(['file-too-large']);
  });

  it('enforces size and count limits', () => {
    const many: Record<string, string> = { 'index.html': page('') };
    for (let i = 0; i < CANVAS_LIMITS.maxFiles; i += 1) many[`f${i}.json`] = '[]';
    expect(rules(many)).toContain('too-many-files');

    expect(
      rules({
        'big.png': new Uint8Array(CANVAS_LIMITS.maxFileBytes + 1),
        'index.html': page(''),
      }),
    ).toContain('file-too-large');
  });
});

describe('validateCanvasProject · text components', () => {
  const runWithMermaid = (html: string) =>
    validateCanvasProject([{ content: html, path: 'index.html' }], {
      checkMermaid: checkCanvasMermaid,
    });

  it('accepts the documented code and diagram examples', () => {
    const examples = CANVAS_COMPONENTS.filter((spec) => spec.children === 'text')
      .map((spec) => spec.example)
      .join('\n');

    expect(runWithMermaid(page(examples)).issues).toEqual([]);
  });

  it('rejects markup inside code, which the browser would swallow as an element', () => {
    const { issues } = run({
      'index.html':
        '<html>\n<body>\n<northcx-code language="ts">\nconst x: Array<string> = [];\n</northcx-code></body></html>',
    });

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ line: 4, rule: 'markup-in-text' });
    expect(issues[0].message).toContain('&lt;');
  });

  it('rejects invalid Mermaid at the line the parser points at', () => {
    const { issues } = runWithMermaid(
      '<html>\n<body>\n<northcx-mermaid>\nflowchart TD\n  A[Login --&gt; B\n</northcx-mermaid></body></html>',
    );

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ file: 'index.html', line: 5, rule: 'invalid-diagram' });
    expect(issues[0].message).toContain('Parse error on line 5');
  });

  it('rejects text that is not a diagram', () => {
    expect(
      runWithMermaid(page('<northcx-mermaid>just some words</northcx-mermaid>')).issues.map(
        (issue) => issue.rule,
      ),
    ).toEqual(['invalid-diagram']);
  });

  it('skips the Mermaid check when no checker is supplied', () => {
    expect(
      rules({ 'index.html': page('<northcx-mermaid>not a diagram</northcx-mermaid>') }),
    ).toEqual([]);
  });
});
