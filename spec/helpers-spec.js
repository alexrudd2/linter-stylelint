const path = require('node:path');
const helpers = require('../lib/helpers.cjs');

const fixtures = path.join(__dirname, 'fixtures');
const fixturesLocal = path.join(fixtures, 'local-stylelint');
const autofixableBadFilePath = path.join(fixtures, 'autofix', 'bad.css');
const autofixableGoodFilePath = path.join(fixtures, 'autofix', 'good.css');

describe('Helpers', () => {
  describe('getStylelintPath', () => {
    it('finds a local stylelint when available', async () => {
      const foundStylelint = await helpers.getStylelintPath(fixturesLocal);
      const expectedStylelintPath = path.join(fixturesLocal, 'node_modules', 'stylelint', 'lib', 'index.js');
      expect(foundStylelint).toBe(expectedStylelintPath);
    });

    it('falls back to the packaged stylelint when no local stylelint is found', async () => {
      const filePath = 'not/a/real/path';
      const foundStylelint = await helpers.getStylelintPath(filePath);
      const expectedBundledPath = require.resolve('stylelint');
      expect(foundStylelint).toBe(expectedBundledPath);
    });
  });

  describe('getStylelintInstance', () => {
    // this feature may not even work since the local stylelint is likely to be v15+ ESM-only
    xit('tries to find a local stylelint', async () => {
      atom.project.addPath(fixturesLocal);
      const stylelint = await helpers.getStylelintInstance(path.join(fixturesLocal, 'good.css'));
      expect(stylelint).toBe('located');
    });
  });

  describe('killWorker', () => {
    const filePath = path.join(fixtures, 'good', 'good.css');

    beforeEach(() => {
      // Pulsar's test runner fakes timers, but starting the worker relies on them
      jasmine.useRealClock();
    });

    afterEach(() => {
      helpers.killWorker();
    });

    it('does not let a killed worker disrupt its replacement', async () => {
      await helpers.resolveStylelintConfig(filePath, false);
      helpers.killWorker();
      const response = await helpers.resolveStylelintConfig(filePath, false);
      expect(response.type).toBe('config');
    });
  });

  describe('applyFixedStyles', () => {
    const fixedText = `.style {
    color: blue;
    margin: 0;
}
`;

    beforeEach(async () => {
      atom.workspace.destroyActivePaneItem();
    });

    it('sets the editor text to the linting results', async () => {
      const editor = await atom.workspace.open(autofixableBadFilePath);
      await helpers.applyFixedStyles(editor, fixedText);
      expect(editor.getText()).toBe(fixedText);
      expect(editor.isModified()).toBe(true);
    });

    it('does not change the editor if results match the existing text', async () => {
      const editor = await atom.workspace.open(autofixableGoodFilePath);
      await helpers.applyFixedStyles(editor, fixedText);
      expect(editor.getText()).toBe(fixedText);
      expect(editor.isModified()).toBe(false);
    });

    it('restores multiple cursors to their positions if possible', async () => {
      const { Point } = require('atom');
      const editor = await atom.workspace.open(autofixableBadFilePath);
      const firstCursorPosition = editor.getCursorBufferPosition();
      const secondCursorPosition = new Point(1, 0);
      editor.addCursorAtBufferPosition(secondCursorPosition);
      await helpers.applyFixedStyles(editor, fixedText);
      const actualBufferPositions = editor.getCursorBufferPositions();
      expect(actualBufferPositions.length).toBe(2);
      expect(actualBufferPositions).toEqual([firstCursorPosition, secondCursorPosition]);
    });
  });
});
